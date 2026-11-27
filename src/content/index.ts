import { buildContent, type Content, type RawContent } from './registry';

// Placeholder: real content modules are assembled here (see task 3/4).
const raw: RawContent = {
  resources: [],
  producers: [],
  processes: [],
  generators: [],
  upgrades: [],
  research: [],
  skillTrees: [],
  skills: [],
  prestige: [],
  automation: [],
  achievements: [],
  contracts: [],
  challenges: [],
  events: [],
  eras: [],
  globals: [],
};

let cached: Content | null = null;
export function getContent(): Content {
  if (!cached) cached = buildContent(raw);
  return cached;
}
