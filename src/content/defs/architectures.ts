export interface ArchitectureOption {
  id: string;
  flag: string;
  name: string;
  description: string;
  effectText: string;
  accent: string;
  icon: string;
}

/** Paradigms chosen after an Architecture Migration (mutually exclusive). */
export const architectures: ArchitectureOption[] = [
  {
    id: 'monolith',
    flag: 'arch.monolith',
    name: 'Monolith',
    icon: 'box',
    accent: 'amber',
    description: 'One deployable, one codebase. Simple and extremely fast, hard to parallelize.',
    effectText: 'Global production ×3, throughput ×0.8',
  },
  {
    id: 'microservices',
    flag: 'arch.microservices',
    name: 'Microservices',
    icon: 'network',
    accent: 'green',
    description: 'Many small services. Massively parallel; rewards heavy infrastructure.',
    effectText: 'Throughput ×3, +1% production per infra unit',
  },
  {
    id: 'serverless',
    flag: 'arch.serverless',
    name: 'Serverless',
    icon: 'cloud',
    accent: 'cyan',
    description: 'Scales to zero. Pays beautifully while idle; slightly lower active output.',
    effectText: 'CC gain ×2.5, offline ×1.6, production ×0.9',
  },
  {
    id: 'eventdriven',
    flag: 'arch.eventdriven',
    name: 'Event-Driven',
    icon: 'activity',
    accent: 'violet',
    description: 'Reactive and decoupled. Balanced, resilient, research-friendly.',
    effectText: 'Production ×1.6, research ×1.5, incidents ×0.7',
  },
];
