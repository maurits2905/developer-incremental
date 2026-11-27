import type { EraDef } from '@/engine/types';

/**
 * Eras gate content tiers and give the long game a narrative shape:
 * solo dev -> team -> startup -> scale-up -> platform -> autonomous.
 * Each is reached by lifetime economy milestones and/or prestige progress.
 */
export const eras: EraDef[] = [
  {
    index: 0,
    id: 'solo',
    name: 'Solo Developer',
    tagline: 'One engineer, one editor, infinite ambition.',
    reached: () => true,
  },
  {
    index: 1,
    id: 'team',
    name: 'Small Team',
    tagline: 'You are not alone anymore. The pipeline hums.',
    reached: (q) => q.lifetime('cc').gte(150),
  },
  {
    index: 2,
    id: 'startup',
    name: 'Startup',
    tagline: 'Ship fast, raise the stakes, mind the debt.',
    reached: (q) => q.lifetime('rep').gt(0) || q.lifetime('cc').gte(100_000),
  },
  {
    index: 3,
    id: 'scaleup',
    name: 'Scale-up',
    tagline: 'Distributed systems, real traffic, real consequences.',
    reached: (q) => q.prestigeCount('release') >= 3 || q.lifetime('cc').gte(1e9),
  },
  {
    index: 4,
    id: 'platform',
    name: 'Platform',
    tagline: 'You are the infrastructure everyone else builds on.',
    reached: (q) => q.prestigeCount('migrate') >= 1 || q.lifetime('cc').gte(1e15),
  },
  {
    index: 5,
    id: 'autonomous',
    name: 'Autonomous',
    tagline: 'The system writes itself now. You set the objective.',
    reached: (q) => q.prestigeCount('singularity') >= 1 || q.lifetime('cc').gte(1e24),
  },
];
