import type { AchievementDef } from '@/engine/types';

const a = (
  id: string,
  name: string,
  description: string,
  category: string,
  condition: AchievementDef['condition'],
  extra: Partial<AchievementDef> = {},
): AchievementDef => ({ id, name, description, category, condition, ...extra });

/**
 * Milestones. Each adds a small permanent global-production bump (see globals).
 * Some are secret and carry the quiet developer humor the theme calls for.
 */
export const achievements: AchievementDef[] = [
  a('ach_hello', 'Hello, World', 'Write your very first line of code.', 'progress', (q) => q.lifetime('loc').gte(1)),
  a('ach_kilo', 'Kilo-Coder', 'Write 1,000 lines of code.', 'progress', (q) => q.lifetime('loc').gte(1000)),
  a('ach_mega', 'Megabase', 'Write 1,000,000 lines of code.', 'progress', (q) => q.lifetime('loc').gte(1e6)),
  a('ach_giga', 'It Compiles', 'Write 1e9 lines of code.', 'progress', (q) => q.lifetime('loc').gte(1e9)),
  a('ach_astro', 'Astronomical', 'Reach 1e30 lifetime lines of code.', 'progress', (q) => q.lifetime('loc').gte(1e30)),
  a('ach_breakinf', 'break_infinity', 'Hold more than 1e308 of any resource — the old ceiling.', 'progress', (q) =>
    q.res('loc').gte('1e308') || q.res('cc').gte('1e308'),
    { secret: true },
  ),
  a('ach_init', 'git init', 'Mint your first commit.', 'pipeline', (q) => q.lifetime('commits').gte(1)),
  a('ach_commitment', 'Commit-ment Issues', 'Mint 1,000 commits.', 'pipeline', (q) => q.lifetime('commits').gte(1000)),
  a('ach_shipit', 'Ship It', 'Complete your first deploy.', 'pipeline', (q) => q.stat('units.deploy') >= 1),
  a('ach_monetized', 'Monetized', 'Earn your first Compute Credit.', 'pipeline', (q) => q.lifetime('cc').gte(1)),
  a('ach_rich', 'Series A', 'Earn 1e6 Compute Credits.', 'pipeline', (q) => q.lifetime('cc').gte(1e6)),
  a('ach_rack', 'Rack and Stack', 'Own 10 pieces of infrastructure.', 'infra', (q) => q.totalGenerators() >= 10),
  a('ach_datacenter', 'Hyperscaler', 'Own 25 pieces of infrastructure.', 'infra', (q) => q.totalGenerators() >= 25),
  a('ach_turtles', 'Turtles All The Way Down', 'Own a Self-Modifying Kernel at the top of the tower.', 'tower', (q) => q.count('kernel') >= 1),
  a('ach_dragons', 'Here Be Dragons', 'Accumulate 200 Technical Debt at once.', 'debt', (q) => q.res('debt').gte(200)),
  a('ach_paid', 'Paid in Full', 'Pay 500 lifetime Technical Debt back down.', 'debt', (q) => q.lifetime('debt').gte(500) && q.hasResearch('rnd_refactoring')),
  a('ach_nines', 'Five Nines', 'Reach 5 Reliability.', 'quality', (q) => q.res('reliability').gte(5)),
  a('ach_rubberduck', 'Rubber Duck', 'Write code by hand 1,000 times.', 'fun', (q) => q.stat('clicks') >= 1000, { secret: true }),
  a('ach_overclock', "It's Over 9000", 'Reach Overclock level 20.', 'optimization', (q) => q.upgradeLevel('opt_overclock') >= 20),
  a('ach_senior', 'Senior Engineer', 'Reach Engineering Grade 10.', 'career', (q) => q.grade() >= 10),
  a('ach_staff', 'Staff Engineer', 'Reach Engineering Grade 25.', 'career', (q) => q.grade() >= 25),
  a('ach_principal', 'Principal Engineer', 'Reach Engineering Grade 50.', 'career', (q) => q.grade() >= 50),
  a('ach_keystone', 'Opinionated', 'Commit to a keystone specialization.', 'skills', (q) =>
    q.hasSkill('eng_specialist') || q.hasSkill('eng_generalist') || q.hasSkill('ops_scaleup') || q.hasSkill('ops_scaleout'),
  ),
  a('ach_v1', 'v1.0.0', 'Ship your first Major Release.', 'prestige', (q) => q.prestigeCount('release') >= 1),
  a('ach_semver', 'Semantic Versioning', 'Ship 10 Major Releases.', 'prestige', (q) => q.prestigeCount('release') >= 10),
  a('ach_rewrite', 'Rewrite It In Rust', 'Perform your first Architecture Migration.', 'prestige', (q) => q.prestigeCount('migrate') >= 1),
  a('ach_secondsystem', 'Second System', 'Choose an architecture paradigm.', 'prestige', (q) =>
    q.flag('arch.monolith') || q.flag('arch.microservices') || q.flag('arch.serverless') || q.flag('arch.eventdriven'),
  ),
  a('ach_singularity', "I'm Sorry, Dave", 'Initialize the Singularity.', 'prestige', (q) => q.prestigeCount('singularity') >= 1, { secret: true }),
  a('ach_automate', 'Automate All The Things', 'Unlock the full CI/CD pipeline automation.', 'automation', (q) =>
    q.flag('auto.commit') && q.flag('auto.deploy') && q.flag('auto.refactor'),
  ),
  a('ach_agents', 'Agentic', 'Unlock autonomous optimization and research agents.', 'automation', (q) => q.flag('auto.buyUpgrade') && q.flag('auto.buyResearch')),
  a('ach_chaos', 'Chaos Monkey', 'Resolve 10 incidents.', 'incident', (q) => q.stat('incidentsResolved') >= 10, { secret: true }),
  a('ach_touchgrass', 'Touch Grass', 'Return from an offline session with background progress.', 'fun', (q) => q.stat('offlineReturns') >= 1),
  a('ach_startup', 'Ramen Profitable', 'Reach the Startup era.', 'progress', (q) => q.era() >= 2),
  a('ach_platform', 'Platform Play', 'Reach the Platform era.', 'progress', (q) => q.era() >= 4),
];
