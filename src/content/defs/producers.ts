import type { ProducerDef } from '@/engine/types';

/**
 * The metaprogramming tower (Antimatter-Dimensions-style coupled producers):
 * each tier produces the tier below it; the bottom tier emits Lines of Code.
 * "A snippet that a script wrote that a macro wrote…". Higher tiers are bought
 * with progressively more advanced currencies, so you must engage the whole
 * economy to climb it.
 *
 * Balance note: growth comes from the tier coupling alone (no milestone
 * doublings) with steep cost ratios, which keeps the curve steady-exponential
 * over hours instead of double-exponential over minutes. Tuned via src/sim.
 */
export const producers: ProducerDef[] = [
  {
    id: 'snippet',
    name: 'Snippet',
    description: 'A small reusable fragment. Emits Lines of Code directly.',
    tier: 1,
    outputRes: 'loc',
    baseProd: 0.5,
    costRes: 'loc',
    costBase: 10,
    costRatio: 1.4,
    accent: 'accent',
  },
  {
    id: 'script',
    name: 'Script',
    description: 'Automates snippet authoring. Produces Snippets.',
    tier: 2,
    outputRes: 'loc',
    baseProd: 0.28,
    costRes: 'loc',
    costBase: 180,
    costRatio: 1.46,
    unlock: (q) => q.lifetime('loc').gte(60),
    accent: 'violet',
  },
  {
    id: 'macro',
    name: 'Macro',
    description: 'Expands into scripts at compile time. Produces Scripts.',
    tier: 3,
    outputRes: 'loc',
    baseProd: 0.16,
    costRes: 'loc',
    costBase: 5200,
    costRatio: 1.52,
    unlock: (q) => q.lifetime('loc').gte(2500),
    accent: 'cyan',
  },
  {
    id: 'codegen',
    name: 'Codegen',
    description: 'Template-driven generation of macros. Produces Macros.',
    tier: 4,
    outputRes: 'loc',
    baseProd: 0.12,
    costRes: 'commits',
    costBase: 60,
    costRatio: 1.58,
    unlock: (q) => q.lifetime('commits').gte(40),
    accent: 'green',
  },
  {
    id: 'compiler',
    name: 'Compiler',
    description: 'Lowers codegen pipelines into optimized form. Produces Codegens.',
    tier: 5,
    outputRes: 'loc',
    baseProd: 0.1,
    costRes: 'commits',
    costBase: 2600,
    costRatio: 1.64,
    unlock: (q) => q.lifetime('commits').gte(1500),
    accent: 'amber',
  },
  {
    id: 'transpiler',
    name: 'Transpiler',
    description: 'Cross-compiles whole compilers. Produces Compilers.',
    tier: 6,
    outputRes: 'loc',
    baseProd: 0.1,
    costRes: 'cc',
    costBase: 500,
    costRatio: 1.72,
    unlock: (q) => q.lifetime('cc').gte(350),
    accent: 'teal',
  },
  {
    id: 'metaprogram',
    name: 'Metaprogram',
    description: 'A program that writes transpilers. Produces Transpilers.',
    tier: 7,
    outputRes: 'loc',
    baseProd: 0.1,
    costRes: 'cc',
    costBase: 60000,
    costRatio: 1.8,
    unlock: (q) => q.lifetime('cc').gte(40000),
    accent: 'magenta',
  },
  {
    id: 'kernel',
    name: 'Self-Modifying Kernel',
    description: 'Rewrites its own metaprograms at runtime. Produces Metaprograms.',
    tier: 8,
    outputRes: 'loc',
    baseProd: 0.1,
    costRes: 'cc',
    costBase: 12_000_000,
    costRatio: 1.9,
    unlock: (q) => q.lifetime('cc').gte(5_000_000),
    accent: 'iris',
  },
];
