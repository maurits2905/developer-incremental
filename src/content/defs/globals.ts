import type { Effect } from '@/engine/types';
import { D } from '@/engine/decimal';
import { mult } from '../helpers';

/**
 * Always-applied modifiers: prestige-currency passives and base formulas.
 * These are what make a reset feel like progress rather than loss.
 */
export const globals: Effect[] = [
  // Offline production runs at 50% of active rate by default (skills can raise it).
  mult('offline.rate', 0.5),

  // Reputation (L1): a steady global multiplier for every release shipped.
  mult('global.prod', (q) => q.meta('rep').mul(0.2).add(1)),
  // Reputation also sweetens revenue.
  mult('res.cc.gain', (q) => q.meta('rep').mul(0.05).add(1)),

  // Architecture Tokens (L2): each is a strong multiplicative step (they are rare).
  mult('global.prod', (q) => D(1.5).pow(q.meta('arc'))),

  // Singularity Shards (L3): diminishing but unbounded late-game scaling.
  mult('global.prod', (q) => q.meta('sing').add(1).log10().mul(3).add(1)),

  // Milestones: each achievement is a small permanent production bump.
  mult('global.prod', (q) => 1 + q.milestoneCount() * 0.02),

  // --- Architecture paradigms (chosen after a migration; mutually exclusive) ---
  // Monolith: one fat, fast line — big production, weaker parallelism.
  mult('global.prod', 3, (q) => q.flag('arch.monolith')),
  mult('global.tput', 0.8, (q) => q.flag('arch.monolith')),
  // Microservices: parallelism — big throughput, infra matters more.
  mult('global.tput', 3, (q) => q.flag('arch.microservices')),
  mult('global.prod', (q) => 1 + 0.01 * q.totalGenerators(), (q) => q.flag('arch.microservices')),
  // Serverless: scales to zero — superb idle economy, slightly lower active output.
  mult('res.cc.gain', 2.5, (q) => q.flag('arch.serverless')),
  mult('offline.rate', 1.6, (q) => q.flag('arch.serverless')),
  mult('global.prod', 0.9, (q) => q.flag('arch.serverless')),
  // Event-Driven: balanced and resilient.
  mult('global.prod', 1.6, (q) => q.flag('arch.eventdriven')),
  mult('research.speed', 1.5, (q) => q.flag('arch.eventdriven')),
  mult('incident.risk', 0.7, (q) => q.flag('arch.eventdriven')),
];
