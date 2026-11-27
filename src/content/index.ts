import { buildContent, type Content, type RawContent } from './registry';
import { resources } from './defs/resources';
import { producers } from './defs/producers';
import { processes } from './defs/processes';
import { generators } from './defs/generators';
import { upgrades } from './defs/upgrades';
import { prestigeUpgrades } from './defs/prestige-upgrades';
import { research } from './defs/research';
import { skillTrees, skills } from './defs/skills';
import { prestige } from './defs/prestige';
import { automation } from './defs/automation';
import { achievements } from './defs/achievements';
import { contracts } from './defs/contracts';
import { challenges } from './defs/challenges';
import { events } from './defs/events';
import { eras } from './defs/eras';
import { globals } from './defs/globals';

const raw: RawContent = {
  resources,
  producers,
  processes,
  generators,
  upgrades: [...upgrades, ...prestigeUpgrades],
  research,
  skillTrees,
  skills,
  prestige,
  automation,
  achievements,
  contracts,
  challenges,
  events,
  eras,
  globals,
};

let cached: Content | null = null;
export function getContent(): Content {
  if (!cached) cached = buildContent(raw);
  return cached;
}

export { architectures } from './defs/architectures';
export type { ArchitectureOption } from './defs/architectures';
