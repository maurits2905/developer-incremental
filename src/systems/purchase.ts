import { Decimal, D, ZERO, geometricSum, maxAffordableGeometric } from '@/engine/decimal';
import type { GameQuery, ProducerDef, GeneratorDef, UpgradeDef, ResearchDef, SkillNodeDef } from '@/engine/types';
import { type GameState, getRes, spendRes, incStat } from '@/engine/state';
import type { Content } from '@/content/registry';
import type { Computed } from './computed';
import { evalNum } from './compute';

export type BuyAmount = 1 | 10 | 100 | 'max';

// ---------- producer tower ----------

function producerCostMult(id: string, computed: Computed): Decimal {
  return computed.mods
    .mult(`prod.${id}.cost`)
    .mul(computed.mods.mult('global.producerCost'))
    .mul(computed.mods.mult('global.cost'));
}

/** Cost of the single next producer purchase. */
export function producerNextCost(def: ProducerDef, state: GameState, computed: Computed, q: GameQuery): Decimal {
  const purchased = state.producers[def.id]?.purchased ?? 0;
  const base = evalNum(def.costBase, q).mul(producerCostMult(def.id, computed));
  return base.mul(D(def.costRatio).pow(purchased));
}

/** Cost of buying `k` more. */
export function producerBulkCost(
  def: ProducerDef,
  state: GameState,
  computed: Computed,
  q: GameQuery,
  k: number,
): Decimal {
  const purchased = state.producers[def.id]?.purchased ?? 0;
  const base = evalNum(def.costBase, q).mul(producerCostMult(def.id, computed)).mul(D(def.costRatio).pow(purchased));
  return geometricSum(base, def.costRatio, k);
}

export function producerMaxCount(def: ProducerDef, state: GameState, computed: Computed, q: GameQuery): number {
  const purchased = state.producers[def.id]?.purchased ?? 0;
  const budget = getRes(state, def.costRes);
  const base = evalNum(def.costBase, q).mul(producerCostMult(def.id, computed));
  return maxAffordableGeometric(budget, base, def.costRatio, purchased);
}

export function buyProducer(
  state: GameState,
  content: Content,
  computed: Computed,
  q: GameQuery,
  id: string,
  amount: BuyAmount,
): number {
  const def = content.producerById.get(id);
  if (!def) return 0;
  const purchased = state.producers[id]?.purchased ?? 0;
  const budget = getRes(state, def.costRes);
  const base = evalNum(def.costBase, q).mul(producerCostMult(id, computed));
  let k: number;
  if (amount === 'max') {
    k = maxAffordableGeometric(budget, base, def.costRatio, purchased);
  } else {
    k = amount;
    const cost = producerBulkCost(def, state, computed, q, k);
    if (budget.lt(cost)) {
      // fall back to how many we can afford up to requested
      k = Math.min(k, maxAffordableGeometric(budget, base, def.costRatio, purchased));
    }
  }
  if (k <= 0) return 0;
  const cost = producerBulkCost(def, state, computed, q, k);
  if (!spendRes(state, def.costRes, cost)) return 0;
  const st = state.producers[id] ?? { amount: ZERO, purchased: 0 };
  st.purchased += k;
  st.amount = st.amount.add(k);
  state.producers[id] = st;
  incStat(state, 'producersBought', k);
  return k;
}

// ---------- generic generators ----------

function generatorCostMult(id: string, computed: Computed): Decimal {
  return computed.mods.mult(`gen.${id}.cost`).mul(computed.mods.mult('global.genCost')).mul(computed.mods.mult('global.cost'));
}

export function generatorNextCost(def: GeneratorDef, state: GameState, computed: Computed, q: GameQuery): Decimal {
  const n = state.generators[def.id] ?? 0;
  const base = evalNum(def.costBase, q).mul(generatorCostMult(def.id, computed));
  return base.mul(D(def.costRatio).pow(n));
}

export function generatorBulkCost(
  def: GeneratorDef,
  state: GameState,
  computed: Computed,
  q: GameQuery,
  k: number,
): Decimal {
  const n = state.generators[def.id] ?? 0;
  const base = evalNum(def.costBase, q).mul(generatorCostMult(def.id, computed)).mul(D(def.costRatio).pow(n));
  return geometricSum(base, def.costRatio, k);
}

export function generatorMaxCount(def: GeneratorDef, state: GameState, computed: Computed, q: GameQuery): number {
  const n = state.generators[def.id] ?? 0;
  const budget = getRes(state, def.costRes);
  const base = evalNum(def.costBase, q).mul(generatorCostMult(def.id, computed));
  return maxAffordableGeometric(budget, base, def.costRatio, n);
}

export function buyGenerator(
  state: GameState,
  content: Content,
  computed: Computed,
  q: GameQuery,
  id: string,
  amount: BuyAmount,
): number {
  const def = content.generatorById.get(id);
  if (!def) return 0;
  const n = state.generators[id] ?? 0;
  const budget = getRes(state, def.costRes);
  const base = evalNum(def.costBase, q).mul(generatorCostMult(id, computed));
  let k: number;
  if (amount === 'max') {
    k = maxAffordableGeometric(budget, base, def.costRatio, n);
  } else {
    k = Math.min(amount, maxAffordableGeometric(budget, base, def.costRatio, n));
  }
  if (k <= 0) return 0;
  const cost = generatorBulkCost(def, state, computed, q, k);
  if (!spendRes(state, def.costRes, cost)) return 0;
  state.generators[id] = n + k;
  incStat(state, 'generatorsBought', k);
  return k;
}

// ---------- upgrades ----------

/** Resolved cost of an upgrade at its current level (for repeatable, scaled). */
export function upgradeCost(
  def: UpgradeDef,
  state: GameState,
  computed: Computed,
  q: GameQuery,
): { res: string; amount: Decimal }[] {
  const level = state.upgrades[def.id] ?? 0;
  const ratio = def.costRatio ?? 1;
  const costMult = computed.mods.mult('upg.cost').mul(computed.mods.mult('global.cost'));
  return def.cost.map((c) => ({
    res: c.res,
    amount: evalNum(c.amount, q).mul(D(ratio).pow(level)).mul(costMult),
  }));
}

export function canAffordUpgrade(def: UpgradeDef, state: GameState, computed: Computed, q: GameQuery): boolean {
  const level = state.upgrades[def.id] ?? 0;
  if (level >= (def.maxLevel ?? 1)) return false;
  return upgradeCost(def, state, computed, q).every((c) => getRes(state, c.res).gte(c.amount));
}

export function buyUpgrade(state: GameState, content: Content, computed: Computed, q: GameQuery, id: string): boolean {
  const def = content.upgradeById.get(id);
  if (!def) return false;
  const level = state.upgrades[id] ?? 0;
  if (level >= (def.maxLevel ?? 1)) return false;
  const costs = upgradeCost(def, state, computed, q);
  if (!costs.every((c) => getRes(state, c.res).gte(c.amount))) return false;
  for (const c of costs) spendRes(state, c.res, c.amount);
  state.upgrades[id] = level + 1;
  // flags granted by upgrades are derived during recompute (so they are respec-safe)
  incStat(state, 'upgradesBought', 1);
  return true;
}

// ---------- research ----------

export function researchCostResolved(def: ResearchDef, computed: Computed, q: GameQuery): { res: string; amount: Decimal }[] {
  const costMult = computed.mods.mult('research.cost').mul(computed.mods.mult('global.cost'));
  return def.cost.map((c) => ({ res: c.res, amount: evalNum(c.amount, q).mul(costMult) }));
}

export function canStartResearch(def: ResearchDef, state: GameState, computed: Computed, q: GameQuery): boolean {
  if (state.research.completed[def.id]) return false;
  if (state.research.active?.id === def.id) return false;
  if (def.requires && !def.requires.every((r) => state.research.completed[r])) return false;
  if (state.research.active) return false; // one at a time (queue otherwise)
  return researchCostResolved(def, computed, q).every((c) => getRes(state, c.res).gte(c.amount));
}

export function startResearch(state: GameState, content: Content, computed: Computed, q: GameQuery, id: string): boolean {
  const def = content.researchById.get(id);
  if (!def) return false;
  if (state.research.completed[id]) return false;
  if (def.requires && !def.requires.every((r) => state.research.completed[r])) return false;
  const costs = researchCostResolved(def, computed, q);
  if (!costs.every((c) => getRes(state, c.res).gte(c.amount))) return false;
  if (state.research.active) {
    if (state.research.queue.includes(id) || state.research.active.id === id) return false;
    // queue it (cost paid on dequeue); for simplicity pay now and queue
  }
  for (const c of costs) spendRes(state, c.res, c.amount);
  const durationMs = def.durationMs ? evalNum(def.durationMs, q).toNumber() : 0;
  if (!state.research.active) {
    state.research.active = { id, remainingMs: durationMs };
    if (durationMs <= 0) {
      state.research.completed[id] = true;
      state.research.active = null;
      incStat(state, 'researchCompleted', 1);
    }
  } else {
    state.research.queue.push(id);
  }
  return true;
}

// ---------- skills ----------

export function skillCost(def: SkillNodeDef, state: GameState, q: GameQuery): number {
  const level = state.skills[def.id] ?? 0;
  const ratio = def.costRatio ?? 1;
  return Math.ceil(evalNum(def.cost, q).toNumber() * Math.pow(ratio, level));
}

export function canBuySkill(def: SkillNodeDef, state: GameState, computed: Computed, q: GameQuery): boolean {
  const level = state.skills[def.id] ?? 0;
  if (level >= (def.maxLevel ?? 1)) return false;
  if (def.unlock && !def.unlock(q)) return false;
  if (def.requires && !def.requires.every((r) => (state.skills[r] ?? 0) > 0)) return false;
  if (def.exclusiveWith && def.exclusiveWith.some((e) => (state.skills[e] ?? 0) > 0)) return false;
  return computed.skillPointsAvailable >= skillCost(def, state, q);
}

export function buySkill(state: GameState, content: Content, computed: Computed, q: GameQuery, id: string): boolean {
  const def = content.skillById.get(id);
  if (!def) return false;
  if (!canBuySkill(def, state, computed, q)) return false;
  const cost = skillCost(def, state, q);
  state.skillPointsSpent += cost;
  state.skills[id] = (state.skills[id] ?? 0) + 1;
  // flags granted by skills are derived during recompute (so respec removes them)
  incStat(state, 'skillsBought', 1);
  return true;
}

/** Refund all skill points in a tree (or all trees). */
export function respecSkills(state: GameState, content: Content, treeId?: string): void {
  for (const s of content.skills) {
    if (treeId && s.tree !== treeId) continue;
    if ((state.skills[s.id] ?? 0) > 0) {
      state.skills[s.id] = 0;
    }
  }
  // Recompute spent from remaining skills.
  let spent = 0;
  const q = { res: () => ZERO } as unknown as GameQuery;
  for (const s of content.skills) {
    const lvl = state.skills[s.id] ?? 0;
    for (let i = 0; i < lvl; i++) {
      spent += Math.ceil(evalNum(s.cost, q).toNumber() * Math.pow(s.costRatio ?? 1, i));
    }
  }
  state.skillPointsSpent = spent;
  // skill-granted flags are derived on recompute, so clearing skills clears them.
}
