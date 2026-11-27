import type { GameEventDef } from '@/engine/types';
import { mult } from '../helpers';

const MIN = 60_000;

/**
 * Dynamic events. Incidents are weighted by current incident risk (debt-driven);
 * opportunities and discoveries reward engagement. Choices carry real trade-offs;
 * ignored events auto-resolve to the safe option.
 */
export const events: GameEventDef[] = [
  // ---------------- incidents ----------------
  {
    id: 'ev_memleak',
    kind: 'incident',
    title: 'Memory Leak in Production',
    body: 'RSS is climbing and the OOM killer is circling. How do you respond?',
    weight: 10,
    cooldownMs: 4 * MIN,
    autoMs: 90_000,
    eligible: (q) => q.lifetime('cc').gt(50),
    choices: [
      {
        id: 'restart',
        label: 'Restart the service',
        description: 'Quick and dirty. Lose a little revenue, move on.',
        apply: (q) => ({
          log: 'Rolling restart bought time. Some requests dropped.',
          resources: [{ res: 'cc', amount: q.res('cc').mul(-0.05) }],
        }),
      },
      {
        id: 'profile',
        label: 'Profile and fix it properly',
        description: 'Takes focus, but you harden the system (+Reliability, −throughput briefly).',
        apply: () => ({
          log: 'Found the leak in a cache with no eviction. Classic.',
          resources: [{ res: 'reliability', amount: 0.5 }],
          tempEffects: [mult('global.tput', 0.75)],
          durationMs: 60_000,
        }),
      },
    ],
  },
  {
    id: 'ev_outage',
    kind: 'incident',
    title: 'Production Outage',
    body: 'A bad deploy took prod down. Every second costs money.',
    weight: 9,
    cooldownMs: 5 * MIN,
    autoMs: 75_000,
    eligible: (q) => q.stat('units.deploy') >= 10,
    choices: [
      {
        id: 'rollback',
        label: 'Roll back immediately',
        description: 'Safe. Lose the last bit of revenue but no lasting harm.',
        apply: (q) => ({
          log: 'Rolled back to the last known-good release.',
          resources: [{ res: 'cc', amount: q.res('cc').mul(-0.08) }],
        }),
      },
      {
        id: 'hotfix',
        label: 'Hotfix forward',
        description: 'Keep the revenue, but ship under pressure (+Technical Debt).',
        apply: () => ({
          log: 'Hotfixed in prod. It works on my machine.',
          resources: [{ res: 'debt', amount: 25 }],
        }),
      },
    ],
  },
  {
    id: 'ev_vuln',
    kind: 'incident',
    title: 'Dependency Vulnerability',
    body: 'A transitive dependency just got a critical CVE. The clock is ticking.',
    weight: 7,
    cooldownMs: 6 * MIN,
    autoMs: 90_000,
    eligible: (q) => q.lifetime('rp').gte(20),
    choices: [
      {
        id: 'patch',
        label: 'Patch and re-test',
        description: 'Spend Research Points to patch cleanly.',
        requires: (q) => q.res('rp').gte(30),
        apply: () => ({ log: 'Bumped the dep, ran the suite, shipped the patch.', resources: [{ res: 'rp', amount: -30 }] }),
      },
      {
        id: 'ignore',
        label: 'Accept the risk for now',
        description: 'No cost today, but incident risk rises for a while.',
        apply: () => ({
          log: 'Added it to the backlog. It will be fine. Probably.',
          tempEffects: [mult('incident.risk', 2)],
          durationMs: 120_000,
        }),
      },
    ],
  },

  // ---------------- opportunities ----------------
  {
    id: 'ev_viral',
    kind: 'opportunity',
    title: 'Front Page of Hacker News',
    body: 'Your project is trending. Traffic is pouring in.',
    weight: 8,
    cooldownMs: 5 * MIN,
    autoMs: 120_000,
    eligible: (q) => q.lifetime('cc').gte(500),
    choices: [
      {
        id: 'scale',
        label: 'Scale up to meet demand',
        description: 'Spend Compute Credits now for a bigger, longer production surge.',
        requires: (q) => q.res('cc').gte(200),
        apply: (q) => ({
          log: 'Autoscaled gracefully. The numbers went up and stayed up.',
          resources: [{ res: 'cc', amount: q.res('cc').mul(-0.1) }],
          tempEffects: [mult('global.prod', 3)],
          durationMs: 120_000,
        }),
      },
      {
        id: 'ride',
        label: 'Ride it out',
        description: 'A smaller free production boost.',
        apply: () => ({ log: 'Served what you could. Still a great day.', tempEffects: [mult('global.prod', 1.75)], durationMs: 90_000 }),
      },
    ],
  },
  {
    id: 'ev_grant',
    kind: 'opportunity',
    title: 'Research Grant',
    body: 'A foundation wants to fund your work.',
    weight: 6,
    cooldownMs: 6 * MIN,
    autoMs: 60_000,
    eligible: (q) => q.lifetime('rp').gte(10),
    choices: [
      {
        id: 'accept',
        label: 'Accept the grant',
        description: 'A lump of Research Points, no strings attached.',
        apply: (q) => ({ log: 'Grant approved. Back to the lab.', resources: [{ res: 'rp', amount: q.res('rp').mul(0.5).add(50) }] }),
      },
    ],
  },
  {
    id: 'ev_opensource',
    kind: 'opportunity',
    title: 'A Drive-By Pull Request',
    body: 'A stranger on the internet submitted a surprisingly good PR.',
    weight: 6,
    cooldownMs: 5 * MIN,
    autoMs: 60_000,
    eligible: (q) => q.lifetime('commits').gte(20),
    choices: [
      {
        id: 'merge',
        label: 'Merge it',
        description: 'Free commits — and a little goodwill.',
        apply: (q) => ({ log: 'LGTM. Merged. Thanked them profusely.', resources: [{ res: 'commits', amount: q.lifetime('commits').mul(0.02).add(5) }] }),
      },
      {
        id: 'review',
        label: 'Request changes',
        description: 'Hold the line on quality (+a little Reliability).',
        apply: () => ({ log: 'Left seven comments. They came back stronger.', resources: [{ res: 'reliability', amount: 0.2 }] }),
      },
    ],
  },

  // ---------------- discoveries ----------------
  {
    id: 'ev_legacy',
    kind: 'discovery',
    title: 'Legacy System Discovered',
    body: 'You found an old service still quietly running in production. Nobody knows who wrote it.',
    weight: 5,
    cooldownMs: 7 * MIN,
    autoMs: 60_000,
    eligible: (q) => q.lifetime('loc').gte(5000),
    choices: [
      {
        id: 'harvest',
        label: 'Harvest its code',
        description: 'Salvage a surprising amount of working Lines of Code.',
        apply: (q) => ({ log: 'Copied, pasted, apologized to no one.', resources: [{ res: 'loc', amount: q.res('loc').mul(0.15).add(100) }] }),
      },
      {
        id: 'rewrite',
        label: 'Rewrite it cleanly',
        description: 'Less immediate gain, but you retire some Technical Debt.',
        apply: (q) => ({ log: 'Rewrote it in a weekend. Felt great.', resources: [{ res: 'debt', amount: q.res('debt').mul(-0.2) }, { res: 'reliability', amount: 0.3 }] }),
      },
    ],
  },
  {
    id: 'ev_stackoverflow',
    kind: 'discovery',
    title: 'The Perfect Stack Overflow Answer',
    body: 'You found the exact answer to the exact problem. Accepted, 2011, 4,000 upvotes.',
    weight: 5,
    cooldownMs: 4 * MIN,
    autoMs: 45_000,
    eligible: (q) => q.lifetime('loc').gte(200),
    choices: [
      {
        id: 'apply',
        label: 'Apply it',
        description: 'A short, strong boost to coding by hand.',
        apply: () => ({ log: 'Copied with attribution (in a comment nobody reads).', tempEffects: [mult('click.power', 4)], durationMs: 45_000, resources: [{ res: 'xp', amount: 25 }] }),
      },
    ],
  },

  // ---------------- ambient / humor ----------------
  {
    id: 'ev_coffee',
    kind: 'ambient',
    title: 'Fresh Pot',
    body: 'Someone made a fresh pot of coffee. The good stuff.',
    weight: 4,
    cooldownMs: 4 * MIN,
    autoMs: 30_000,
    choices: [
      {
        id: 'sip',
        label: 'Caffeinate',
        description: 'A brief burst of manual coding speed.',
        apply: () => ({ log: 'Ascended, briefly.', tempEffects: [mult('click.power', 3)], durationMs: 30_000 }),
      },
    ],
  },
  {
    id: 'ev_meeting',
    kind: 'ambient',
    title: 'A Meeting That Could Have Been an Email',
    body: 'Thirty minutes you will never get back.',
    weight: 4,
    cooldownMs: 5 * MIN,
    autoMs: 30_000,
    eligible: (q) => q.era() >= 1,
    choices: [
      {
        id: 'attend',
        label: 'Attend (camera off)',
        description: 'Throughput dips briefly while you nod along.',
        apply: () => ({ log: 'You said "let us take that offline" and meant it.', tempEffects: [mult('global.tput', 0.8)], durationMs: 45_000 }),
      },
      {
        id: 'skip',
        label: 'Decline politely',
        description: 'Protect your focus. No effect.',
        apply: () => ({ log: 'Declined with a calendar note. Freedom.' }),
      },
    ],
  },
];
