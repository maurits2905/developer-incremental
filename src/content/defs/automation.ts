import type { AutomationDef } from '@/engine/types';

const amountField = {
  key: 'amount',
  label: 'Buy amount',
  type: 'select' as const,
  default: 'max',
  options: [
    { value: '1', label: '×1' },
    { value: '10', label: '×10' },
    { value: '100', label: '×100' },
    { value: 'max', label: 'Max' },
  ],
};

/**
 * Configurable automations (the "AI agents" tier). Process automation (Commit/
 * Deploy/Refactor/Provision) is toggled per-stage; these cover the autobuyers,
 * automated releases, and incident policy.
 */
export const automation: AutomationDef[] = [
  {
    id: 'autob_producer',
    name: 'Producer Autobuyer',
    description: 'Automatically buys tower producers whenever affordable.',
    kind: 'buyProducer',
    requiresFlag: 'auto.buyProducer',
    category: 'build',
    config: [amountField],
    order: 1,
  },
  {
    id: 'autob_generator',
    name: 'Infrastructure Autobuyer',
    description: 'Automatically provisions infrastructure whenever affordable.',
    kind: 'buyGenerator',
    requiresFlag: 'auto.buyGenerator',
    category: 'build',
    config: [amountField],
    order: 2,
  },
  {
    id: 'autob_upgrade',
    name: 'Optimization Agent',
    description: 'Automatically buys any affordable optimization.',
    kind: 'buyUpgrade',
    requiresFlag: 'auto.buyUpgrade',
    category: 'agents',
    order: 3,
  },
  {
    id: 'autob_research',
    name: 'Research Agent',
    description: 'Automatically starts the next available R&D project.',
    kind: 'buyResearch',
    requiresFlag: 'auto.buyResearch',
    category: 'agents',
    order: 4,
  },
  {
    id: 'auto_release',
    name: 'Release Manager',
    description: 'Automatically ships a release when the payoff is worthwhile.',
    kind: 'prestige',
    requiresFlag: 'auto.prestige',
    category: 'agents',
    config: [
      {
        key: 'layer',
        label: 'Layer',
        type: 'select',
        default: 'release',
        options: [
          { value: 'release', label: 'Ship Release' },
          { value: 'migrate', label: 'Migrate Architecture' },
        ],
      },
      { key: 'thresholdMult', label: 'Only when gain ≥ ×current', type: 'number', default: 2, min: 1, max: 100 },
      { key: 'minRunSec', label: 'Min run length (s)', type: 'number', default: 120, min: 10, max: 7200 },
    ],
    order: 5,
  },
  {
    id: 'auto_incident',
    name: 'On-Call Automation',
    description: 'Automatically resolves incidents with a chosen default policy.',
    kind: 'resolveIncident',
    requiresFlag: 'auto.incident',
    category: 'agents',
    config: [{ key: 'policy', label: 'Policy', type: 'select', default: 'first', options: [{ value: 'first', label: 'Safest option' }] }],
    order: 6,
  },
];
