import { Decimal, D, ONE, ZERO, clamp } from '@/engine/decimal';
import type { GameQuery, Effect, NumberProvider } from '@/engine/types';
import { type GameState, getRes, getLifetime, skillPointsEarned } from '@/engine/state';
import type { Content } from '@/content/registry';
import { Modifiers } from './modifiers';
import { makeQuery } from './query';
import { type Computed, createEmptyComputed } from './computed';

/** Resolve a NumberProvider against a query. */
export function evalNum(v: NumberProvider, q: GameQuery): Decimal {
  return typeof v === 'function' ? D(v(q)) : D(v);
}

function applyEffects(mods: Modifiers, effects: Effect[] | undefined, q: GameQuery, label: string): void {
  if (!effects) return;
  for (const e of effects) {
    if (e.when && !e.when(q)) continue;
    mods.contribute(e.target, e.op, evalNum(e.value, q), label);
  }
}

// --- grade / XP curve ---
const GRADE_BASE = 100;
const GRADE_RATIO = 1.7;
const GRADE_LOG_RATIO = Math.log10(GRADE_RATIO);
const MAX_GRADE = 2000;

/** Cumulative lifetime XP required to have reached grade g. */
export function cumulativeXpForGrade(g: number): Decimal {
  if (g <= 0) return ZERO;
  return D(GRADE_RATIO).pow(g).sub(1).div(GRADE_RATIO - 1).mul(GRADE_BASE);
}

export function gradeForXp(xp: Decimal): number {
  if (xp.lte(0)) return 0;
  // g <= log_ratio( xp*(ratio-1)/base + 1 )
  const inner = xp.mul(GRADE_RATIO - 1).div(GRADE_BASE).add(1);
  const g = Math.floor(inner.log10().toNumber() / GRADE_LOG_RATIO);
  return Math.max(0, Math.min(MAX_GRADE, g));
}

/**
 * Full recompute: fold all modifier sources and derive every value the tick
 * loop and UI need. Called only when state changes meaningfully.
 */
export function recompute(state: GameState, content: Content): Computed {
  const c = createEmptyComputed();
  const mods = c.mods;
  const q = makeQuery(state, () => c);

  // --- 0. Active capability flags (persistent + derived from skills/upgrades/research) ---
  const flags = c.flags;
  for (const id in state.flags) if (state.flags[id]) flags.add(id);
  for (const id in state.skills) {
    if ((state.skills[id] ?? 0) <= 0) continue;
    const def = content.skillById.get(id);
    if (def?.grantsFlags) for (const f of def.grantsFlags) flags.add(f);
  }
  for (const id in state.upgrades) {
    if ((state.upgrades[id] ?? 0) <= 0) continue;
    const def = content.upgradeById.get(id);
    if (def?.grantsFlags) for (const f of def.grantsFlags) flags.add(f);
  }
  for (const id in state.research.completed) {
    const def = content.researchById.get(id);
    if (def?.grantsFlags) for (const f of def.grantsFlags) flags.add(f);
  }

  // --- 1. Era (gates content; evaluated before conditional effects) ---
  let era = 0;
  for (const e of content.eras) {
    if (e.reached(q)) era = Math.max(era, e.index);
  }
  c.era = era;

  // --- 2. Gather modifier contributions ---
  applyEffects(mods, content.globals, q, 'base');

  for (const id in state.upgrades) {
    if ((state.upgrades[id] ?? 0) <= 0) continue;
    const def = content.upgradeById.get(id);
    if (def) applyEffects(mods, def.effects, q, def.name);
  }
  for (const id in state.research.completed) {
    const def = content.researchById.get(id);
    if (def) applyEffects(mods, def.effects, q, def.name);
  }
  for (const id in state.skills) {
    if ((state.skills[id] ?? 0) <= 0) continue;
    const def = content.skillById.get(id);
    if (def) applyEffects(mods, def.effects, q, def.name);
  }
  for (const id in state.achievements) {
    const def = content.achievementById.get(id);
    if (def) applyEffects(mods, def.effects, q, def.name);
  }
  // generic generators: count-scaled effects
  for (const g of content.generators) {
    const n = state.generators[g.id] ?? 0;
    if (n > 0) applyEffects(mods, g.effects, q, g.name);
  }
  // active challenge rule mutations (handicaps)
  if (state.challenge.active) {
    const ch = content.challengeById.get(state.challenge.active);
    if (ch) applyEffects(mods, ch.effects, q, `Benchmark: ${ch.name}`);
  }
  // completed challenge permanent rewards
  for (const ch of content.challenges) {
    if ((state.challenge.completions[ch.id] ?? 0) > 0) {
      applyEffects(mods, ch.reward, q, `Benchmark reward: ${ch.name}`);
    }
  }
  // temporary (event) effects
  for (const t of state.events.temp) {
    for (const ctr of t.contribs) {
      mods.contribute(ctr.target, ctr.op, new Decimal(ctr.value), t.label);
    }
  }

  // --- 3. Derived scalars ---
  c.globalMult = mods.mult('global.prod');
  c.quality = Decimal.max(D(0.1), mods.get('quality', 1));

  const debt = getRes(state, 'debt');
  const free = mods.get('debt.free', 25);
  const tol = mods.get('debt.tolerance', 100);
  const effDebt = Decimal.max(0, debt.sub(free));
  c.debtPenalty = effDebt.gt(0) ? Math.min(0.9, effDebt.div(effDebt.add(tol)).toNumber()) : 0;
  const debtFactor = 1 - c.debtPenalty;

  c.incidentRisk = clamp(
    mods.mult('incident.risk').mul(0.015 + 0.5 * c.debtPenalty).div(Decimal.max(1, c.quality.sqrt())),
    0,
    0.95,
  ).toNumber();

  // grade / skill points
  const xp = getLifetime(state, 'xp');
  c.grade = gradeForXp(xp);
  state.grade = c.grade;
  const cumCur = cumulativeXpForGrade(c.grade);
  const cumNext = cumulativeXpForGrade(c.grade + 1);
  c.xpForNextGrade = cumNext;
  const span = cumNext.sub(cumCur);
  c.gradeProgress = span.gt(0) ? clamp(xp.sub(cumCur).div(span), 0, 1).toNumber() : 1;
  c.skillPointsAvailable = skillPointsEarned(state) - state.skillPointsSpent;

  // --- 4. Resource caps ---
  for (const r of content.resources) {
    const channel = `cap.${r.id}`;
    if (r.cap !== undefined || mods.has(channel)) {
      const base = r.cap !== undefined ? evalNum(r.cap, q) : ZERO;
      c.caps[r.id] = mods.get(channel, base);
    } else {
      c.caps[r.id] = null;
    }
  }

  // --- 5. Producer tower outputs (per-unit/sec) ---
  for (const p of content.producers) {
    const st = state.producers[p.id];
    const amount = st?.amount ?? ZERO;
    const purchased = st?.purchased ?? 0;
    let per = evalNum(p.baseProd, q).mul(mods.mult(`prod.${p.id}.out`));
    if (p.milestoneEvery && p.milestoneMult) {
      const steps = Math.floor(purchased / p.milestoneEvery);
      if (steps > 0) per = per.mul(D(p.milestoneMult).pow(steps));
    }
    if (p.tier === 1) {
      // Bottom tier produces outputRes: apply global tower mult, global prod, debt, resource gain.
      per = per
        .mul(mods.mult('producer.out'))
        .mul(c.globalMult)
        .mul(debtFactor)
        .mul(mods.mult(`res.${p.outputRes}.gain`));
    }
    c.producerOut[p.id] = per;
    c.producerFlow[p.id] = amount.mul(per);
  }

  // --- 6. Generic generator flat production ---
  for (const g of content.generators) {
    const n = state.generators[g.id] ?? 0;
    if (n <= 0) continue;
    const out = evalNum(g.baseOutput, q)
      .mul(n)
      .mul(mods.mult(`gen.${g.id}.out`))
      .mul(c.globalMult)
      .mul(mods.mult(`res.${g.outputRes}.gain`));
    c.flat[g.outputRes] = (c.flat[g.outputRes] ?? ZERO).add(out);
  }

  // --- 7. Process throughput + resolved I/O ---
  for (const pr of content.processes) {
    const channel = pr.throughputChannel ?? `proc.${pr.id}.tput`;
    // Taps scale with their source's production rate (which already carries
    // global/debt), so they only take the throughput multiplier. Converters
    // get the full global production factor.
    const cap = pr.tapSource
      ? evalNum(pr.baseThroughput, q).mul(mods.mult(channel))
      : evalNum(pr.baseThroughput, q).mul(mods.mult(channel)).mul(c.globalMult).mul(debtFactor);
    c.processCap[pr.id] = cap;
    c.processIO[pr.id] = {
      cap,
      ...(pr.tapSource ? { tapSource: pr.tapSource } : {}),
      inputs: pr.inputs.map((io) => ({ res: io.res, per: evalNum(io.per, q) })),
      // bake per-resource gain into outputs & byproducts so the tick loop stays generic
      outputs: pr.outputs.map((io) => ({ res: io.res, per: evalNum(io.per, q).mul(mods.mult(`res.${io.res}.gain`)) })),
      byproducts: (pr.byproducts ?? []).map((io) => ({
        res: io.res,
        per: evalNum(io.per, q).mul(mods.mult(`res.${io.res}.gain`)),
      })),
    };
  }

  // --- 8. Net display rates (approximate: assumes inputs available) ---
  const rates: Record<string, Decimal> = {};
  const gross: Record<string, Decimal> = {};
  const add = (map: Record<string, Decimal>, id: string, v: Decimal) => {
    map[id] = (map[id] ?? ZERO).add(v);
  };
  // tower tier-1 -> outputRes
  for (const p of content.producers) {
    if (p.tier === 1) {
      add(rates, p.outputRes, c.producerFlow[p.id] ?? ZERO);
      add(gross, p.outputRes, c.producerFlow[p.id] ?? ZERO);
    }
  }
  // flat gens
  for (const id in c.flat) {
    add(rates, id, c.flat[id] ?? ZERO);
    add(gross, id, c.flat[id] ?? ZERO);
  }
  // processes (only when automated; taps scale with their source's gross rate)
  for (const pr of content.processes) {
    const io = c.processIO[pr.id];
    if (!io) continue;
    const auto = state.processes[pr.id]?.auto ?? false;
    if (!auto) continue;
    const alloc = state.processes[pr.id]?.allocation ?? 1;
    const run = io.tapSource ? io.cap.mul(alloc).mul(gross[io.tapSource] ?? ZERO) : io.cap.mul(alloc);
    for (const inp of io.inputs) add(rates, inp.res, run.mul(inp.per).neg());
    const qmul = pr.scaleByQuality ? c.quality : ONE;
    for (const out of io.outputs) {
      const v = run.mul(out.per).mul(qmul);
      add(rates, out.res, v);
      add(gross, out.res, v);
    }
    for (const bp of io.byproducts) add(rates, bp.res, run.mul(bp.per));
  }
  c.rates = rates;
  c.gross = gross;

  // --- 8b. Technical debt + XP accrual (log-paced so they don't explode) ---
  // Debt accrues only from shipping (writing+deploying fast), so it is 0 before
  // the pipeline is running. XP comes from both coding and shipping activity.
  const ccRate = rates['cc'] ?? ZERO;
  const locRate = gross['loc'] ?? ZERO;
  const shipLog = ccRate.gt(0) ? ccRate.add(1).log10() : ZERO;
  const codeLog = locRate.gt(0) ? locRate.add(1).log10() : ZERO;
  c.debtAccrual = mods.mult('res.debt.gain').mul(shipLog.mul(0.5 + 0.2 * c.era));
  c.xpRate = mods.mult('res.xp.gain').mul(shipLog.mul(1.3).add(codeLog.mul(0.3)));

  // --- 9. Unlock set for UI gating ---
  const unlocked = c.unlocked;
  const checkUnlock = (id: string, cond?: (qq: GameQuery) => boolean) => {
    if (!cond || cond(q)) unlocked.add(id);
  };
  for (const r of content.resources) checkUnlock(r.id, r.unlock);
  for (const p of content.producers) checkUnlock(p.id, p.unlock);
  for (const pr of content.processes) checkUnlock(pr.id, pr.unlock);
  for (const g of content.generators) checkUnlock(g.id, g.unlock);
  for (const u of content.upgrades) checkUnlock(u.id, u.unlock);
  for (const r of content.research) checkUnlock(r.id, r.unlock);
  for (const t of content.skillTrees) checkUnlock(t.id, t.unlock);
  for (const s of content.skills) checkUnlock(s.id, s.unlock);
  for (const pl of content.prestige) checkUnlock(pl.id, pl.unlock);
  for (const a of content.automation) if (q.flag(a.requiresFlag)) unlocked.add(a.id);
  for (const ch of content.challenges) checkUnlock(ch.id, ch.unlock);
  for (const ct of content.contracts) checkUnlock(ct.id, ct.unlock);

  return c;
}

export { ONE };
