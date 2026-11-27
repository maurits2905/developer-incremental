import type { ChallengeDef } from '@/engine/types';
import { mult } from '../helpers';

/**
 * Benchmarks: optional constrained runs. Entering resets the current codebase
 * layer and applies a handicap; clearing the goal grants a permanent reward.
 * Rewards favour creative strategy over waiting.
 */
const RESET = {
  resources: 'all' as const,
  producers: 'all' as const,
  generators: 'all' as const,
  upgrades: 'all' as const,
  keepResources: ['xp'],
};

export const challenges: ChallengeDef[] = [
  {
    id: 'bm_constrained',
    name: 'Constrained Compute',
    description: 'Run with a fraction of the usual throughput. Optimize, do not brute-force.',
    goalText: 'Reach 100,000 lifetime LoC this run',
    effects: [mult('global.tput', 0.3)],
    goal: (q) => q.res('loc').gte(100000),
    rewardText: ['Permanent: all throughput ×1.5'],
    reward: [mult('global.tput', 1.5)],
    resetOnEnter: RESET,
    unlock: (q) => q.lifetime('loc').gte(50000),
    order: 1,
  },
  {
    id: 'bm_debt',
    name: 'Legacy Codebase',
    description: 'Debt accrues five times faster and your tolerance is thin. Keep shipping anyway.',
    goalText: 'Earn 20,000 Compute Credits this run',
    effects: [mult('res.debt.gain', 5)],
    goal: (q) => q.res('cc').gte(20000),
    rewardText: ['Permanent: debt accrual −30%'],
    reward: [mult('res.debt.gain', 0.7)],
    resetOnEnter: RESET,
    unlock: (q) => q.lifetime('cc').gte(10000),
    order: 2,
  },
  {
    id: 'bm_bare_metal',
    name: 'Bare Metal',
    description: 'No infrastructure bonuses. The tower and your hands are all you have.',
    goalText: 'Earn 50,000 Compute Credits this run',
    effects: [mult('global.prod', 0.5)],
    challengeFlags: [],
    goal: (q) => q.res('cc').gte(50000),
    rewardText: ['Permanent: Research Point gain ×2'],
    reward: [mult('res.rp.gain', 2)],
    resetOnEnter: RESET,
    unlock: (q) => q.prestigeCount('release') >= 1,
    order: 3,
  },
  {
    id: 'bm_manual',
    name: 'Artisanal Software',
    description: 'The metaprogramming tower is disabled. Everything must flow from your own hands.',
    goalText: 'Write 25,000 LoC this run',
    effects: [mult('producer.out', 0), mult('click.power', 5)],
    goal: (q) => q.res('loc').gte(25000),
    rewardText: ['Permanent: manual code ×3'],
    reward: [mult('click.power', 3)],
    resetOnEnter: RESET,
    unlock: (q) => q.prestigeCount('release') >= 1,
    order: 4,
  },
  {
    id: 'bm_frugal',
    name: 'Frugal Architecture',
    description: 'Global production is heavily taxed. Lean on throughput and quality instead.',
    goalText: 'Earn 250,000 Compute Credits this run',
    effects: [mult('global.prod', 0.2)],
    goal: (q) => q.res('cc').gte(250000),
    rewardText: ['Permanent: global production ×1.75'],
    reward: [mult('global.prod', 1.75)],
    resetOnEnter: RESET,
    unlock: (q) => q.prestigeCount('release') >= 3,
    order: 5,
  },
];
