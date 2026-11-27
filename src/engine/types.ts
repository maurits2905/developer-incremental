import type { Decimal, DecimalSource } from './decimal';

/**
 * Read-only query surface passed to every content closure (effects, costs,
 * unlock conditions). Keeping all content logic behind this interface means
 * the engine can evaluate declarative definitions without content touching
 * mutable state directly.
 */
export interface GameQuery {
  /** Current spendable amount of a resource. */
  res(id: string): Decimal;
  /** Lifetime total ever earned of a resource (never decreases). */
  lifetime(id: string): Decimal;
  /** Number of a generator currently owned. */
  count(genId: string): number;
  /** Live amount of a producer-tower tier. */
  producerAmount(id: string): Decimal;
  /** Total generators owned across all generators. */
  totalGenerators(): number;
  hasUpgrade(id: string): boolean;
  upgradeLevel(id: string): number;
  hasResearch(id: string): boolean;
  skillLevel(id: string): number;
  hasSkill(id: string): boolean;
  flag(id: string): boolean;
  /** Times a prestige layer has been performed. */
  prestigeCount(layerId: string): number;
  /** A prestige / meta currency amount. */
  meta(id: string): Decimal;
  achievementUnlocked(id: string): boolean;
  milestoneCount(): number;
  challengeActive(id: string | null): boolean;
  anyChallengeActive(): boolean;
  challengeCompletions(id: string): number;
  contractActive(id: string): boolean;
  contractCompleted(id: string): boolean;
  stat(key: string): number;
  /** Total real time this save has been played, ms. */
  playtimeMs(): number;
  /** Time since the current prestige-layer run started, ms. */
  runTimeMs(): number;
  /** Effective (post-modifier) production rate of a resource, per second. */
  rate(id: string): Decimal;
  /** Era index the player has reached (gated narrative/content tiers). */
  era(): number;
  /** Engineering Grade (derived career level). */
  grade(): number;
}

export type NumberProvider = DecimalSource | ((q: GameQuery) => DecimalSource);
export type Condition = (q: GameQuery) => boolean;

/** A single numeric contribution to a named modifier channel. */
export interface Effect {
  /** Channel key, e.g. "res.loc.prod", "gen.intern.out", "global.prod". */
  target: string;
  op: 'add' | 'mult' | 'pow' | 'base';
  value: NumberProvider;
  /** Optional: only apply when this is true. */
  when?: Condition;
}

/** Flat resource cost (used by upgrades, research, contracts). */
export interface ResCost {
  res: string;
  amount: NumberProvider;
}

export type ResourceKind = 'primary' | 'currency' | 'quality' | 'meta' | 'debt' | 'hidden';

export interface ResourceDef {
  id: string;
  name: string;
  /** Short unit/symbol shown inline, e.g. "LoC", "CC". */
  unit: string;
  kind: ResourceKind;
  /** Narrative one-liner for tooltips. */
  description: string;
  /** Display color token (css var name without leading --). */
  color?: string;
  /** Hard cap (optional). */
  cap?: NumberProvider;
  /** If true, value can decrease over time / be consumed (default true). */
  spendable?: boolean;
  /** When revealed in the UI. Omit = always once unlocked by first gain. */
  unlock?: Condition;
  /** Starting amount for a fresh save. */
  startAmount?: DecimalSource;
  /** Display order within its panel. */
  order?: number;
}

export interface GeneratorInput {
  res: string;
  /** Units consumed per unit of output produced. */
  per: NumberProvider;
}

export interface GeneratorDef {
  id: string;
  name: string;
  description: string;
  /** Resource this generator outputs. */
  outputRes: string;
  /** Base output per generator per second (before modifiers). */
  baseOutput: NumberProvider;
  /** Optional inputs consumed to produce output (production chains). */
  inputs?: GeneratorInput[];
  /** Resource used to buy it. */
  costRes: string;
  costBase: NumberProvider;
  /** Geometric cost growth per purchase. */
  costRatio: number;
  /** Every `milestoneEvery` owned multiplies output by `milestoneMult`. */
  milestoneEvery?: number;
  milestoneMult?: number;
  /** Category / tab grouping. */
  category: string;
  /** Count-scaled modifier effects (author reads q.count(id) for scaling). */
  effects?: Effect[];
  unlock?: Condition;
  /** When true, hidden entirely until unlock passes (vs greyed). */
  secret?: boolean;
  order?: number;
  /** Tier controls production ordering (lower produces first within a tick). */
  tier?: number;
}

/**
 * A tier in the coupled "producer tower" (Antimatter-Dimensions-style).
 * Each tier's amount produces the tier below it; tier 1 produces `outputRes`.
 * Buying a tier raises both its purchased count and its live amount.
 */
export interface ProducerDef {
  id: string;
  name: string;
  description: string;
  tier: number; // 1 = bottom (produces outputRes)
  /** Resource the bottom tier outputs (ignored for tier>1, which feeds tier-1). */
  outputRes: string;
  /** Output per unit per second (of the tier below, or outputRes for tier 1). */
  baseProd: NumberProvider;
  costRes: string;
  costBase: NumberProvider;
  costRatio: number;
  /** Every N purchased grants x`milestoneMult` output. */
  milestoneEvery?: number;
  milestoneMult?: number;
  unlock?: Condition;
  accent?: string;
}

/**
 * A pipeline stage that consumes input resources and emits outputs at a
 * throughput (outputs/sec), clamped by input availability. Manual until
 * an automation flag is unlocked.
 */
export interface ProcessDef {
  id: string;
  name: string;
  description: string;
  /**
   * If set, this is a non-consuming "tap": output scales with the production
   * rate of this resource (e.g. Deploy earns CC proportional to LoC output),
   * rather than draining an input stock. Converters leave this undefined and
   * use `inputs`.
   */
  tapSource?: string;
  inputs: { res: string; per: NumberProvider }[];
  outputs: { res: string; per: NumberProvider }[];
  /** Outputs produced per second at full capacity (before modifiers). */
  baseThroughput: NumberProvider;
  /** Modifier channel multiplying throughput (auto-derived if omitted). */
  throughputChannel?: string;
  /** Manual batch size when clicked before automation. */
  manualBatch?: NumberProvider;
  /** Flag that enables continuous automation. */
  autoFlag: string;
  /** Side effects per output unit (e.g. tech debt, xp) added directly. */
  byproducts?: { res: string; per: NumberProvider }[];
  /** Multiply outputs (not byproducts) by Code Quality (e.g. Deploy). */
  scaleByQuality?: boolean;
  unlock?: Condition;
  category: string;
  order?: number;
  accent?: string;
  verb: string; // button label e.g. "Commit", "Deploy"
}

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  /** Human-readable effect summary; falls back to generated text. */
  effectText?: string | ((q: GameQuery) => string);
  cost: ResCost[];
  /** Max purchases; default 1. */
  maxLevel?: number;
  /** For repeatable upgrades, cost grows by this ratio per level. */
  costRatio?: number;
  effects?: Effect[];
  grantsFlags?: string[];
  category: string;
  unlock?: Condition;
  /** Fully hidden until unlock passes. */
  secret?: boolean;
  /** Repeatable upgrades show a buy-bulk control. */
  repeatable?: boolean;
  /** Prestige-shop upgrades: never wiped by resets. */
  persistent?: boolean;
  order?: number;
}

export interface ResearchDef {
  id: string;
  name: string;
  description: string;
  cost: ResCost[];
  /** Research takes time to complete once started (ms). 0 = instant. */
  durationMs?: NumberProvider;
  requires?: string[];
  effects?: Effect[];
  grantsFlags?: string[];
  grantsUnlocks?: string[];
  category: string;
  unlock?: Condition;
  effectText?: string;
  order?: number;
}

export type SkillNodeKind = 'normal' | 'keystone' | 'notable' | 'gateway';

export interface SkillNodeDef {
  id: string;
  tree: string;
  name: string;
  description: string;
  kind?: SkillNodeKind;
  cost: NumberProvider; // in skill points (SP)
  maxLevel?: number;
  costRatio?: number;
  requires?: string[];
  /** Mutually exclusive with these nodes (picking one locks the others). */
  exclusiveWith?: string[];
  effects?: Effect[];
  grantsFlags?: string[];
  /** Grid position in the tree view. */
  pos: { x: number; y: number };
  unlock?: Condition;
  effectText?: string | ((q: GameQuery) => string);
}

export interface SkillTreeDef {
  id: string;
  name: string;
  description: string;
  /** Icon token. */
  icon: string;
  accent: string;
  unlock?: Condition;
}

/** Reset specification: which state buckets a prestige wipes. */
export interface ResetSpec {
  resources?: 'all' | string[];
  producers?: 'all' | string[];
  generators?: 'all' | string[];
  upgrades?: 'all' | string[];
  research?: boolean;
  /** Also clear completed challenges' effects / active challenge. */
  challenge?: boolean;
  /** Meta/prestige currencies to reset to zero (e.g. a migration wipes Reputation). */
  meta?: string[];
  /** Capability flags to clear (e.g. a migration clears the chosen architecture). */
  flags?: string[];
  /** Keep these resource ids even under 'all'. */
  keepResources?: string[];
}

export interface PrestigeLayerDef {
  id: string;
  name: string;
  /** The action verb, e.g. "Ship Release", "Migrate Architecture". */
  actionLabel: string;
  description: string;
  /** Currency gained by prestiging. */
  currency: string;
  /** Requirement resource to even unlock the layer. */
  unlock?: Condition;
  /** Minimum to allow a prestige (soft gate shown to player). */
  canPrestige: Condition;
  /** Formula: how much currency a reset yields right now. */
  gainFormula: (q: GameQuery) => Decimal;
  /** What the reset wipes. */
  reset: ResetSpec;
  /** Higher layers also trigger lower-layer resets. */
  alsoResets?: string[];
  order: number;
  accent: string;
  icon: string;
  /** Short preview lines of what's kept across the reset. */
  keepsText?: string[];
}

export type AutomationKind =
  | 'buyProducer'
  | 'buyGenerator'
  | 'buyUpgrade'
  | 'buyResearch'
  | 'allocate'
  | 'prestige'
  | 'resolveIncident';

export interface AutomationDef {
  id: string;
  name: string;
  description: string;
  kind: AutomationKind;
  /** Flag that must be set (via research/skill) before it can be enabled. */
  requiresFlag: string;
  /** Default config knobs exposed in the UI. */
  config?: AutomationConfigField[];
  category: string;
  order?: number;
}

export interface AutomationConfigField {
  key: string;
  label: string;
  type: 'toggle' | 'number' | 'select' | 'percent';
  default: number | boolean | string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  help?: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  /** Flavor shown after unlock. */
  description: string;
  /** Hint shown before unlock (optional, keeps some secret). */
  hint?: string;
  condition: Condition;
  effects?: Effect[];
  secret?: boolean;
  category: string;
  /** Point value toward the global milestone-score multiplier. */
  points?: number;
}

export interface ContractDef {
  id: string;
  name: string;
  client: string;
  description: string;
  /** Objectives are conditions; all must hold to complete. */
  objective: Condition;
  objectiveText: string[];
  /** One-time rewards on completion. */
  rewardText: string[];
  reward: (q: GameQuery) => ContractReward;
  requires?: string[];
  unlock?: Condition;
  repeatable?: boolean;
  order?: number;
}

export interface ContractReward {
  resources?: { res: string; amount: DecimalSource }[];
  flags?: string[];
  meta?: { res: string; amount: DecimalSource }[];
  skillPoints?: number;
}

export interface ChallengeDef {
  id: string;
  name: string;
  description: string;
  /** Rule mutations applied while active. */
  effects?: Effect[];
  /** Flags forced on/off while active (e.g. disable passive). */
  challengeFlags?: string[];
  goal: Condition;
  goalText: string;
  rewardText: string[];
  reward?: Effect[];
  grantsFlags?: string[];
  maxCompletions?: number;
  /** For repeatable challenges, scaling per completion. */
  scaling?: (completions: number) => { goalMult: Decimal; rewardMult: Decimal };
  unlock?: Condition;
  /** Resets this layer-equivalent on enter/exit. */
  resetOnEnter?: ResetSpec;
  order?: number;
}

export type EventKind = 'incident' | 'opportunity' | 'discovery' | 'ambient';

export interface GameEventChoiceDef {
  id: string;
  label: string;
  description: string;
  /** Apply immediate consequences. Return a short log line. */
  apply: (q: GameQuery) => EventOutcome;
  requires?: Condition;
}

export interface EventOutcome {
  log: string;
  resources?: { res: string; amount: DecimalSource }[];
  /** Temporary modifier applied for `durationMs`. */
  tempEffects?: Effect[];
  durationMs?: number;
  flags?: string[];
}

export interface GameEventDef {
  id: string;
  kind: EventKind;
  title: string;
  body: string;
  /** Relative weight in the random pool when eligible. */
  weight: number;
  /** Only eligible when this holds. */
  eligible?: Condition;
  /** Minimum ms between two of this same event. */
  cooldownMs?: number;
  choices: GameEventChoiceDef[];
  /** If true, auto-resolves first choice if ignored for `autoMs`. */
  autoMs?: number;
}

export interface Notification {
  level: 'info' | 'success' | 'warn' | 'error';
  kind: 'unlock' | 'achievement' | 'event' | 'contract' | 'incident' | 'milestone' | 'system';
  title: string;
  msg: string;
  /** Optional id for UI routing (e.g., open the event modal). */
  ref?: string;
}

export interface EraDef {
  index: number;
  id: string;
  name: string;
  tagline: string;
  /** Reached when this holds. */
  reached: Condition;
}
