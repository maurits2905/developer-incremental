import type { PrestigeLayerDef } from '@/engine/types';
import { ZERO } from '@/engine/decimal';

/**
 * The nesting-doll prestige spine, themed to version control & org growth:
 *   Ship Release (L1) -> Architecture Migration (L2) -> Singularity (L3).
 * Each layer resets more, grants a rarer currency, and unlocks a new system.
 */
export const prestige: PrestigeLayerDef[] = [
  {
    id: 'release',
    name: 'Major Release',
    actionLabel: 'Ship Release',
    icon: 'tag',
    accent: 'gold',
    order: 1,
    currency: 'rep',
    description:
      'Cut a versioned release. Resets the codebase, producers, infrastructure and optimizations ' +
      'for permanent Reputation — but your R&D knowledge and skills carry over.',
    keepsText: [
      'Keeps: Engineering XP, Grade & Skills',
      'Keeps: completed R&D (automation stays unlocked)',
      'Keeps: Reputation, milestones, benchmarks',
      'Resets: LoC, Commits, CC, RP, the tower, infrastructure & optimizations',
    ],
    unlock: (q) => q.lifetime('cc').gte(5000),
    canPrestige: (q) => q.res('cc').gte(1e4),
    // Logarithmic: REP scales with the *exponent* of CC, so resets stay paced
    // and the gain never outstrips what you can spend.
    gainFormula: (q) => {
      const cc = q.res('cc');
      if (cc.lt(1e4)) return ZERO;
      return cc.log10().sub(3).mul(4).floor();
    },
    reset: {
      resources: 'all',
      producers: 'all',
      generators: 'all',
      upgrades: 'all',
      keepResources: ['xp'],
    },
  },
  {
    id: 'migrate',
    name: 'Architecture Migration',
    actionLabel: 'Migrate Architecture',
    icon: 'git-branch',
    accent: 'magenta',
    order: 2,
    currency: 'arc',
    description:
      'Re-platform from scratch onto a new architecture. A full rewrite: resets releases, R&D and ' +
      'Reputation for Architecture Tokens, and lets you choose a paradigm that reshapes production.',
    keepsText: [
      'Keeps: Engineering XP, Grade & Skills',
      'Keeps: Architecture Tokens, milestones, benchmarks',
      'Resets: everything the codebase layer resets, PLUS R&D and Reputation',
      'Unlocks: architecture paradigms (Monolith / Microservices / Serverless / Event-Driven)',
    ],
    unlock: (q) => q.prestigeCount('release') >= 4 || q.meta('rep').gte(120),
    canPrestige: (q) => q.meta('rep').gte(80),
    gainFormula: (q) => {
      const rep = q.meta('rep');
      if (rep.lt(80)) return ZERO;
      return rep.add(1).log10().sub(1).mul(3).floor();
    },
    reset: {
      resources: 'all',
      producers: 'all',
      generators: 'all',
      upgrades: 'all',
      research: true,
      meta: ['rep'],
      flags: ['arch.monolith', 'arch.microservices', 'arch.serverless', 'arch.eventdriven'],
      keepResources: ['xp'],
    },
    alsoResets: ['release'],
  },
  {
    id: 'singularity',
    name: 'Technological Singularity',
    actionLabel: 'Initialize Singularity',
    icon: 'infinity',
    accent: 'iris',
    order: 3,
    currency: 'sing',
    description:
      'Hand the objective to a recursively self-improving system. The deepest reset: wipes releases, ' +
      'migrations, R&D, Reputation and Architecture Tokens for Singularity Shards and the Autonomous era.',
    keepsText: [
      'Keeps: Engineering XP, Grade & Skills',
      'Keeps: Singularity Shards, milestones, benchmarks',
      'Resets: everything a migration resets, PLUS Architecture Tokens',
    ],
    unlock: (q) => q.prestigeCount('migrate') >= 2 || q.meta('arc').gte(12),
    canPrestige: (q) => q.meta('arc').gte(8),
    gainFormula: (q) => {
      const arc = q.meta('arc');
      if (arc.lt(8)) return ZERO;
      return arc.add(1).log10().mul(2).floor();
    },
    reset: {
      resources: 'all',
      producers: 'all',
      generators: 'all',
      upgrades: 'all',
      research: true,
      meta: ['rep', 'arc'],
      keepResources: ['xp'],
    },
    alsoResets: ['release', 'migrate'],
  },
];
