import type { ProcessDef } from '@/engine/types';

/**
 * The CI/CD pipeline.
 *
 * Commit and Deploy are "taps": they earn Commits and Compute Credits in
 * proportion to how fast you are producing Lines of Code, so the economy stays
 * coupled (write more code -> ship more value). Manual until a CI/CD research
 * automates them. Refactor and Provision are stock converters.
 *
 * Technical Debt and XP are handled by the engine (log-paced accrual) rather
 * than per-unit byproducts, so they never explode with the tower.
 */
export const processes: ProcessDef[] = [
  {
    id: 'commit',
    name: 'Commit',
    verb: 'Commit',
    description: 'Package your code output into reviewed commits. Earns Commits in proportion to LoC output.',
    category: 'pipeline',
    tapSource: 'loc',
    inputs: [],
    outputs: [{ res: 'commits', per: 0.03 }],
    baseThroughput: 1,
    manualBatch: 4,
    autoFlag: 'auto.commit',
    unlock: (q) => q.lifetime('loc').gte(40),
    accent: 'violet',
    order: 1,
  },
  {
    id: 'deploy',
    name: 'Deploy',
    verb: 'Deploy',
    description: 'Ship to production for Compute Credits, scaled by Code Quality. Earns in proportion to LoC output.',
    category: 'pipeline',
    tapSource: 'loc',
    inputs: [],
    outputs: [{ res: 'cc', per: 0.06 }],
    baseThroughput: 1,
    manualBatch: 4,
    autoFlag: 'auto.deploy',
    scaleByQuality: true,
    unlock: (q) => q.lifetime('commits').gte(4),
    accent: 'green',
    order: 2,
  },
  {
    id: 'refactor',
    name: 'Refactor',
    verb: 'Refactor',
    description: 'Spend Compute Credits to retire Technical Debt and build Reliability.',
    category: 'pipeline',
    inputs: [
      { res: 'debt', per: 1 },
      { res: 'cc', per: (q) => (q.hasSkill('eng_clean_code') ? 2 : 3) },
    ],
    outputs: [{ res: 'reliability', per: 0.05 }],
    baseThroughput: 2,
    manualBatch: 25,
    autoFlag: 'auto.refactor',
    unlock: (q) => q.hasResearch('rnd_refactoring'),
    accent: 'amber',
    order: 3,
  },
  {
    id: 'provision',
    name: 'Provision',
    verb: 'Provision',
    description: 'Convert Compute Credits into raw Compute Capacity for autonomous systems.',
    category: 'pipeline',
    inputs: [{ res: 'cc', per: 120 }],
    outputs: [{ res: 'compute', per: 1 }],
    baseThroughput: 0.5,
    manualBatch: 5,
    autoFlag: 'auto.provision',
    unlock: (q) => q.flag('compute.unlocked'),
    accent: 'blue',
    order: 4,
  },
];
