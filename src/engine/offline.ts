import { Decimal, ZERO } from './decimal';
import type { GameState } from './state';
import { getRes } from './state';
import type { Content } from '@/content/registry';
import { recompute } from '@/systems/compute';
import { tick } from '@/systems/production';
import type { Computed } from '@/systems/computed';

export interface OfflineGain {
  res: string;
  before: Decimal;
  after: Decimal;
  delta: Decimal;
}

export interface OfflineReport {
  elapsedMs: number;
  simulatedMs: number;
  rate: number;
  gains: OfflineGain[];
  researchCompleted: string[];
  capped: boolean;
}

function scaleComputed(c: Computed, rate: number): void {
  for (const id in c.producerOut) c.producerOut[id] = c.producerOut[id]!.mul(rate);
  for (const id in c.flat) c.flat[id] = c.flat[id]!.mul(rate);
  for (const id in c.processIO) c.processIO[id]!.cap = c.processIO[id]!.cap.mul(rate);
  for (const id in c.processCap) c.processCap[id] = c.processCap[id]!.mul(rate);
}

/**
 * Advance the simulation to account for `elapsedMs` of real time away.
 * Uses a bounded number of coarse steps (recomputing periodically) rather than
 * replaying millions of ticks, scaling production by the offline rate.
 */
export function simulateOffline(
  state: GameState,
  content: Content,
  elapsedMs: number,
  trackResources: string[],
): OfflineReport {
  const capMs = Math.max(0, state.settings.offlineCapHours) * 3600_000;
  const capped = elapsedMs > capMs;
  const simMs = Math.min(elapsedMs, capMs);
  const rate = state.settings.offlineProgress ? 1 : 0;

  const before = new Map<string, Decimal>();
  for (const id of trackResources) before.set(id, getRes(state, id));

  const researchCompleted: string[] = [];

  if (simMs >= 1000 && rate > 0) {
    const totalSec = simMs / 1000;
    const steps = Math.max(1, Math.min(600, Math.ceil(totalSec)));
    const dt = totalSec / steps;
    const recomputeEvery = Math.max(1, Math.floor(steps / 20));
    let c = recompute(state, content);
    const offlineRate = Math.max(0, Math.min(1, c.mods.mult('offline.rate').toNumber()));
    scaleComputed(c, offlineRate);
    for (let i = 0; i < steps; i++) {
      if (i > 0 && i % recomputeEvery === 0) {
        c = recompute(state, content);
        scaleComputed(c, offlineRate);
      }
      const res = tick(state, content, c, dt);
      if (res.researchCompleted) researchCompleted.push(res.researchCompleted);
    }
  } else {
    // still advance the clock even if offline production is disabled
    state.meta.playtimeMs += simMs;
  }

  const gains: OfflineGain[] = [];
  for (const id of trackResources) {
    const b = before.get(id) ?? ZERO;
    const a = getRes(state, id);
    if (a.gt(b)) gains.push({ res: id, before: b, after: a, delta: a.sub(b) });
  }
  gains.sort((x, y) => (y.delta.gt(x.delta) ? 1 : -1));

  return { elapsedMs, simulatedMs: simMs, rate, gains, researchCompleted, capped };
}
