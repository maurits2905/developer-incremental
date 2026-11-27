import type { PanelModule } from '../types';
import { workspacePanel } from './workspace';
import { infraPanel } from './infra';
import { optimizePanel } from './optimize';
import { rndPanel } from './rnd';
import { skillsPanel } from './skills';
import { automationPanel } from './automation';
import { prestigePanel } from './prestige';
import { milestonesPanel } from './milestones';
import { contractsPanel } from './contracts';
import { benchmarksPanel } from './benchmarks';
import { statsPanel } from './stats';
import { settingsPanel } from './settings';

export const PANELS: PanelModule[] = [
  workspacePanel,
  infraPanel,
  optimizePanel,
  rndPanel,
  skillsPanel,
  automationPanel,
  prestigePanel,
  contractsPanel,
  benchmarksPanel,
  milestonesPanel,
  statsPanel,
  settingsPanel,
];
