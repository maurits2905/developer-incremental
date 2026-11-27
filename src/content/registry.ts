import type {
  Effect,
  ResourceDef,
  ProducerDef,
  ProcessDef,
  GeneratorDef,
  UpgradeDef,
  ResearchDef,
  SkillTreeDef,
  SkillNodeDef,
  PrestigeLayerDef,
  AutomationDef,
  AchievementDef,
  ContractDef,
  ChallengeDef,
  GameEventDef,
  EraDef,
} from '@/engine/types';

export interface RawContent {
  resources: ResourceDef[];
  producers: ProducerDef[];
  processes: ProcessDef[];
  generators: GeneratorDef[];
  upgrades: UpgradeDef[];
  research: ResearchDef[];
  skillTrees: SkillTreeDef[];
  skills: SkillNodeDef[];
  prestige: PrestigeLayerDef[];
  automation: AutomationDef[];
  achievements: AchievementDef[];
  contracts: ContractDef[];
  challenges: ChallengeDef[];
  events: GameEventDef[];
  eras: EraDef[];
  /** Always-applied modifier effects (prestige-currency passives, base formulas). */
  globals: Effect[];
}

export interface Content extends RawContent {
  resourceById: Map<string, ResourceDef>;
  producerById: Map<string, ProducerDef>;
  processById: Map<string, ProcessDef>;
  generatorById: Map<string, GeneratorDef>;
  upgradeById: Map<string, UpgradeDef>;
  researchById: Map<string, ResearchDef>;
  skillById: Map<string, SkillNodeDef>;
  skillTreeById: Map<string, SkillTreeDef>;
  prestigeById: Map<string, PrestigeLayerDef>;
  automationById: Map<string, AutomationDef>;
  achievementById: Map<string, AchievementDef>;
  contractById: Map<string, ContractDef>;
  challengeById: Map<string, ChallengeDef>;
  eventById: Map<string, GameEventDef>;
  /** producers sorted bottom(1)->top for coupled advancement. */
  producersByTier: ProducerDef[];
}

function index<T extends { id: string }>(arr: T[]): Map<string, T> {
  const m = new Map<string, T>();
  for (const x of arr) {
    if (m.has(x.id)) throw new Error(`Duplicate content id: ${x.id}`);
    m.set(x.id, x);
  }
  return m;
}

export function buildContent(raw: RawContent): Content {
  return {
    ...raw,
    resourceById: index(raw.resources),
    producerById: index(raw.producers),
    processById: index(raw.processes),
    generatorById: index(raw.generators),
    upgradeById: index(raw.upgrades),
    researchById: index(raw.research),
    skillById: index(raw.skills),
    skillTreeById: index(raw.skillTrees),
    prestigeById: index(raw.prestige),
    automationById: index(raw.automation),
    achievementById: index(raw.achievements),
    contractById: index(raw.contracts),
    challengeById: index(raw.challenges),
    eventById: index(raw.events),
    producersByTier: [...raw.producers].sort((a, b) => a.tier - b.tier),
  };
}
