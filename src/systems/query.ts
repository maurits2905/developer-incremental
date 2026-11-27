import { ZERO } from '@/engine/decimal';
import type { GameQuery } from '@/engine/types';
import {
  type GameState,
  getRes,
  getLifetime,
  getMeta,
  skillPointsAvailable as spAvail,
} from '@/engine/state';
import type { Computed } from './computed';

/**
 * Build a read-only GameQuery over the current state + latest computed
 * snapshot. Passed to every content closure so definitions never touch
 * mutable state directly.
 */
export function makeQuery(state: GameState, getComputed: () => Computed): GameQuery {
  return {
    res: (id) => getRes(state, id),
    lifetime: (id) => getLifetime(state, id),
    count: (id) => state.generators[id] ?? 0,
    totalGenerators: () => {
      let n = 0;
      for (const k in state.generators) n += state.generators[k] ?? 0;
      return n;
    },
    hasUpgrade: (id) => (state.upgrades[id] ?? 0) > 0,
    upgradeLevel: (id) => state.upgrades[id] ?? 0,
    hasResearch: (id) => state.research.completed[id] === true,
    skillLevel: (id) => state.skills[id] ?? 0,
    hasSkill: (id) => (state.skills[id] ?? 0) > 0,
    flag: (id) => getComputed().flags.has(id) || state.flags[id] === true,
    prestigeCount: (id) => state.prestige[id]?.count ?? 0,
    meta: (id) => getMeta(state, id),
    achievementUnlocked: (id) => state.achievements[id] !== undefined,
    milestoneCount: () => Object.keys(state.achievements).length,
    challengeActive: (id) => state.challenge.active === id,
    anyChallengeActive: () => state.challenge.active !== null,
    challengeCompletions: (id) => state.challenge.completions[id] ?? 0,
    contractActive: (id) => state.contracts.active[id] === true,
    contractCompleted: (id) => (state.contracts.completed[id] ?? 0) > 0,
    stat: (key) => state.stats[key] ?? 0,
    playtimeMs: () => state.meta.playtimeMs,
    runTimeMs: () => state.meta.playtimeMs - state.meta.runStartedPlaytimeMs,
    rate: (id) => getComputed().rates[id] ?? ZERO,
    era: () => getComputed().era,
    grade: () => state.grade,
    producerAmount: (id) => state.producers[id]?.amount ?? ZERO,
  };
}

export function availableSkillPoints(state: GameState): number {
  return spAvail(state);
}
