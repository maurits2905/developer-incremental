import { Decimal, D, ZERO } from '@/engine/decimal';
import { type GameState, addRes, getRes, setRes, incStat } from '@/engine/state';
import type { Content } from '@/content/registry';
import type { Computed } from './computed';

export interface TickResult {
  /** True if research completed this tick (caller should recompute). */
  researchCompleted: string | null;
}

/**
 * Advance the simulation by `dt` seconds using the cached `computed` snapshot.
 * Mutates state. Does NOT recompute modifiers (caller decides when).
 */
export function tick(state: GameState, content: Content, computed: Computed, dt: number): TickResult {
  if (dt <= 0) return { researchCompleted: null };

  // --- 1. Producer tower (snapshot amounts to avoid intra-tick compounding) ---
  const tiers = content.producersByTier;
  const amts: Decimal[] = tiers.map((p) => state.producers[p.id]?.amount ?? ZERO);
  for (let i = tiers.length - 1; i >= 0; i--) {
    const p = tiers[i]!;
    const per = computed.producerOut[p.id] ?? ZERO;
    if (per.lte(0)) continue;
    const flow = amts[i]!.mul(per).mul(dt);
    if (flow.lte(0)) continue;
    if (p.tier <= 1 || i === 0) {
      addRes(state, p.outputRes, flow);
    } else {
      const lower = tiers[i - 1]!;
      const lst = state.producers[lower.id] ?? { amount: ZERO, purchased: 0 };
      lst.amount = lst.amount.add(flow);
      state.producers[lower.id] = lst;
    }
  }

  // --- 2. Flat generic generator production ---
  for (const id in computed.flat) {
    const v = computed.flat[id]!;
    if (v.gt(0)) addRes(state, id, v.mul(dt));
  }

  // --- 3. Pipeline processes (automated continuous run) ---
  for (const pr of content.processes) {
    const pst = state.processes[pr.id];
    if (!pst?.auto) continue;
    const io = computed.processIO[pr.id];
    if (!io || io.cap.lte(0)) continue;
    const alloc = Math.max(0, Math.min(1, pst.allocation));
    if (alloc <= 0) continue;
    // taps scale with the live production rate of their source; converters are absolute
    const units = io.tapSource
      ? io.cap.mul(alloc).mul(computed.gross[io.tapSource] ?? ZERO).mul(dt)
      : io.cap.mul(alloc).mul(dt);
    runProcess(state, pr.id, io, pr.scaleByQuality ? computed.quality : D(1), units);
  }

  // --- 3b. Technical debt + XP accrual ---
  if (computed.debtAccrual.gt(0)) addRes(state, 'debt', computed.debtAccrual.mul(dt));
  if (computed.xpRate.gt(0)) addRes(state, 'xp', computed.xpRate.mul(dt));

  // --- 4. Clamp resources to caps ---
  for (const id in computed.caps) {
    const cap = computed.caps[id];
    if (cap == null) continue;
    const cur = getRes(state, id);
    if (cur.gt(cap)) setRes(state, id, cap);
  }

  // --- 5. Research progress (completion handled; queue/duration init by caller) ---
  let researchCompleted: string | null = null;
  const active = state.research.active;
  if (active) {
    const speed = computed.mods.mult('research.speed').toNumber() || 1;
    active.remainingMs -= dt * 1000 * speed;
    if (active.remainingMs <= 0) {
      state.research.completed[active.id] = true;
      incStat(state, 'researchCompleted', 1);
      researchCompleted = active.id;
      state.research.active = null;
    }
  }

  // --- 6. Time bookkeeping ---
  state.meta.playtimeMs += dt * 1000;

  return { researchCompleted };
}

/**
 * Run a process for up to `maxUnits` outputs, clamped by input availability.
 * Returns units actually produced.
 */
export function runProcess(
  state: GameState,
  procId: string,
  io: Computed['processIO'][string],
  quality: Decimal,
  maxUnits: Decimal,
): Decimal {
  let units = maxUnits;
  for (const inp of io.inputs) {
    if (inp.per.lte(0)) continue;
    const avail = getRes(state, inp.res);
    const maxByInput = avail.div(inp.per);
    if (maxByInput.lt(units)) units = maxByInput;
  }
  if (units.lte(0)) return ZERO;

  for (const inp of io.inputs) {
    if (inp.per.lte(0)) continue;
    const spend = inp.per.mul(units);
    setRes(state, inp.res, Decimal.max(0, getRes(state, inp.res).sub(spend)));
  }
  for (const out of io.outputs) {
    addRes(state, out.res, out.per.mul(units).mul(quality));
  }
  for (const bp of io.byproducts) {
    addRes(state, bp.res, bp.per.mul(units));
  }
  incStat(state, `units.${procId}`, units.toNumber() || 0);
  return units;
}
