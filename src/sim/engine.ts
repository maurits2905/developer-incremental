/**
 * Headless simulation harness. Drives the real engine (recompute + tick +
 * purchase + prestige) with a scripted strategy so we can validate progression
 * and gather balancing data without a browser. Also the diagnostic tool future
 * sessions use to inspect pacing.
 */
import { Decimal, D, ZERO } from '@/engine/decimal';
import { createInitialState, getRes, type GameState } from '@/engine/state';
import { getContent } from '@/content';
import type { Content } from '@/content/registry';
import { recompute } from '@/systems/compute';
import { tick, runProcess } from '@/systems/production';
import { makeQuery } from '@/systems/query';
import {
  buyProducer,
  buyGenerator,
  buyUpgrade,
  startResearch,
  canStartResearch,
  canAffordUpgrade,
  buySkill,
  canBuySkill,
} from '@/systems/purchase';
import { performPrestige, canPrestige } from '@/systems/prestige';
import { checkProgression } from '@/systems/progression';
import type { Computed } from '@/systems/computed';

export interface SimStrategy {
  clicksPerSec: number;
  manualProcesses: boolean;
  buyProducers: boolean;
  buyGenerators: boolean;
  buyUpgrades: boolean;
  buyResearch: boolean;
  buySkills: boolean;
  autoPrestige: boolean;
  prestigeThresholdMult: number;
  prestigeMinRunSec: number;
}

export const ACTIVE: SimStrategy = {
  clicksPerSec: 8,
  manualProcesses: true,
  buyProducers: true,
  buyGenerators: true,
  buyUpgrades: true,
  buyResearch: true,
  buySkills: true,
  autoPrestige: true,
  prestigeThresholdMult: 2.5,
  prestigeMinRunSec: 90,
};

export interface SimEvent {
  t: number;
  msg: string;
}
export interface Checkpoint {
  t: number;
  label: string;
  loc: string;
  commits: string;
  cc: string;
  rp: string;
  debt: string;
  grade: number;
  era: number;
  rep: string;
  locRate: string;
  ccRate: string;
}

export interface SimResult {
  events: SimEvent[];
  checkpoints: Checkpoint[];
  final: GameState;
  firstCommitSec: number | null;
  firstCcSec: number | null;
  firstReleaseSec: number | null;
  prestiges: number;
  nanDetected: boolean;
}

const CHECKPOINTS_SEC = [60, 300, 900, 1800, 3600, 7200, 18000, 36000];

function snap(state: GameState, c: Computed, t: number, label: string): Checkpoint {
  return {
    t,
    label,
    loc: getRes(state, 'loc').toExponential(2),
    commits: getRes(state, 'commits').toExponential(2),
    cc: getRes(state, 'cc').toExponential(2),
    rp: getRes(state, 'rp').toExponential(2),
    debt: getRes(state, 'debt').toFixed(1),
    grade: c.grade,
    era: c.era,
    rep: (state.meta_currencies['rep'] ?? ZERO).toString(),
    locRate: (c.rates['loc'] ?? ZERO).toExponential(2),
    ccRate: (c.rates['cc'] ?? ZERO).toExponential(2),
  };
}

function hasNaN(state: GameState): boolean {
  for (const k in state.resources) {
    const v = state.resources[k]!;
    if (!isFinite(v.mag) || Number.isNaN(v.mag) || Number.isNaN(v.sign)) return true;
  }
  return false;
}

export function runSim(durationSec: number, strat: SimStrategy = ACTIVE, dtMs = 250): SimResult {
  const content: Content = getContent();
  const state = createInitialState(0, 12345);
  const q = makeQuery(state, () => computed);
  let computed = recompute(state, content);

  const events: SimEvent[] = [];
  const checkpoints: Checkpoint[] = [];
  let firstCommitSec: number | null = null;
  let firstCcSec: number | null = null;
  let firstReleaseSec: number | null = null;
  let prestiges = 0;
  let nanDetected = false;

  const dt = dtMs / 1000;
  const steps = Math.ceil(durationSec / dt);
  let nextCheckpoint = 0;
  const seen = new Set<string>();
  let clickCarry = 0;

  const log = (t: number, msg: string) => events.push({ t: Math.round(t), msg });

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    computed = recompute(state, content);

    // --- strategy: manual clicks ---
    if (strat.clicksPerSec > 0) {
      clickCarry += strat.clicksPerSec * dt;
      const clicks = Math.floor(clickCarry);
      clickCarry -= clicks;
      if (clicks > 0) {
        const cv = computed.mods.mult('click.power').mul(computed.globalMult);
        state.resources['loc'] = getRes(state, 'loc').add(cv.mul(clicks));
        state.lifetime['loc'] = (state.lifetime['loc'] ?? ZERO).add(cv.mul(clicks));
      }
    }

    // --- strategy: buy everything greedily ---
    if (strat.buyProducers) for (const p of content.producers) if (computed.unlocked.has(p.id)) buyProducer(state, content, computed, q, p.id, 'max');
    if (strat.buyGenerators) for (const g of content.generators) if (computed.unlocked.has(g.id)) buyGenerator(state, content, computed, q, g.id, 'max');
    if (strat.buyUpgrades) for (const u of content.upgrades) if (computed.unlocked.has(u.id) && canAffordUpgrade(u, state, computed, q)) buyUpgrade(state, content, computed, q, u.id);
    if (strat.buyResearch && !state.research.active) {
      for (const r of content.research) if (computed.unlocked.has(r.id) && canStartResearch(r, state, computed, q)) { startResearch(state, content, computed, q, r.id); break; }
    }
    if (strat.buySkills) for (const s of content.skills) if (computed.unlocked.has(s.id) && canBuySkill(s, state, computed, q)) buySkill(state, content, computed, q, s.id);

    // --- strategy: run/automate processes ---
    computed = recompute(state, content);
    for (const pr of content.processes) {
      if (!computed.unlocked.has(pr.id)) continue;
      const autoFlag = computed.flags.has(pr.autoFlag);
      const pst = state.processes[pr.id] ?? { auto: false, allocation: 1 };
      if (autoFlag && !pst.auto) {
        pst.auto = true;
        state.processes[pr.id] = pst;
      } else if (!autoFlag && strat.manualProcesses) {
        // simulate a diligent player clicking the manual process this step
        const io = computed.processIO[pr.id];
        if (io) runProcess(state, pr.id, io, pr.scaleByQuality ? computed.quality : D(1), io.cap.mul(dt));
      }
    }

    // --- advance the world ---
    tick(state, content, computed, dt);
    checkProgression(state, content, recompute(state, content), q);

    // --- milestone tracking ---
    if (firstCommitSec === null && getRes(state, 'commits').gt(0)) { firstCommitSec = t; log(t, 'First commit'); }
    if (firstCcSec === null && getRes(state, 'cc').gt(0)) { firstCcSec = t; log(t, 'First Compute Credit'); }
    const eraKey = `era${computed.era}`;
    if (computed.era > 0 && !seen.has(eraKey)) { seen.add(eraKey); log(t, `Reached era ${computed.era}`); }

    // --- auto prestige (release) ---
    if (strat.autoPrestige) {
      const rel = content.prestigeById.get('release')!;
      const c2 = recompute(state, content);
      if (canPrestige(rel, q) && t - state.meta.runStartedPlaytimeMs / 1000 >= strat.prestigeMinRunSec) {
        const gain = rel.gainFormula(q);
        const cur = state.meta_currencies['rep'] ?? ZERO;
        const target = cur.lte(0) ? D(1) : cur.mul(strat.prestigeThresholdMult);
        if (gain.gte(target) && gain.gt(0)) {
          performPrestige(state, content, q, 'release');
          prestiges++;
          if (firstReleaseSec === null) { firstReleaseSec = t; }
          log(t, `Ship Release #${prestiges}: +${gain.toString()} REP (total ${(state.meta_currencies['rep'] ?? ZERO).toString()})`);
          computed = recompute(state, content);
          void c2;
        }
      }
    }

    if (!nanDetected && hasNaN(state)) { nanDetected = true; log(t, '!!! NaN detected in resources'); }

    // --- checkpoints ---
    while (nextCheckpoint < CHECKPOINTS_SEC.length && t >= CHECKPOINTS_SEC[nextCheckpoint]!) {
      checkpoints.push(snap(state, recompute(state, content), t, fmtTime(CHECKPOINTS_SEC[nextCheckpoint]!)));
      nextCheckpoint++;
    }
  }

  return { events, checkpoints, final: state, firstCommitSec, firstCcSec, firstReleaseSec, prestiges, nanDetected };
}

function fmtTime(sec: number): string {
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${sec / 60}m`;
  return `${sec / 3600}h`;
}

export { Decimal, getContent };
