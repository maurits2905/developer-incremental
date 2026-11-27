import type { Effect, NumberProvider, Condition, ResCost, GameQuery } from '@/engine/types';
import { Decimal, D } from '@/engine/decimal';

export const mult = (target: string, value: NumberProvider, when?: Condition): Effect => ({
  target,
  op: 'mult',
  value,
  ...(when ? { when } : {}),
});
export const add = (target: string, value: NumberProvider, when?: Condition): Effect => ({
  target,
  op: 'add',
  value,
  ...(when ? { when } : {}),
});
export const pow = (target: string, value: NumberProvider, when?: Condition): Effect => ({
  target,
  op: 'pow',
  value,
  ...(when ? { when } : {}),
});
export const base = (target: string, value: NumberProvider): Effect => ({ target, op: 'base', value });

export const rc = (res: string, amount: NumberProvider): ResCost => ({ res, amount });

/** Condition: a resource's lifetime total has reached `n`. */
export const lifeAtLeast = (res: string, n: NumberProvider): Condition => (q) => q.lifetime(res).gte(D(typeof n === 'function' ? n(q) : n));
/** Condition: current amount of a resource >= n. */
export const resAtLeast = (res: string, n: NumberProvider): Condition => (q) => q.res(res).gte(D(typeof n === 'function' ? n(q) : n));
/** Condition: a flag is set. */
export const flagSet = (id: string): Condition => (q) => q.flag(id);
/** Condition: research completed. */
export const researched = (id: string): Condition => (q) => q.hasResearch(id);
/** Condition: era reached. */
export const eraAtLeast = (n: number): Condition => (q) => q.era() >= n;
/** Combine conditions (AND). */
export const all = (...cs: Condition[]): Condition => (q) => cs.every((c) => c(q));
/** Combine conditions (OR). */
export const any = (...cs: Condition[]): Condition => (q) => cs.some((c) => c(q));

/** Diminishing boost: 1 + log10(1 + x/scale) * weight. Great for prestige currencies. */
export function logBoost(amount: Decimal, scale: number, weight: number): Decimal {
  return D(1).add(amount.div(scale).add(1).log10().mul(weight));
}

/** Number provider: linear per-level scaling of an upgrade. */
export const perLevel = (upgradeId: string, perLevelValue: number, flat = 0): NumberProvider => (q: GameQuery) =>
  flat + perLevelValue * q.upgradeLevel(upgradeId);

/** Number provider: geometric per-level (value^level). */
export const perLevelMult = (upgradeId: string, factorPerLevel: number): NumberProvider => (q: GameQuery) =>
  D(factorPerLevel).pow(q.upgradeLevel(upgradeId));

/** Number provider scaling by a skill's level. */
export const perSkill = (skillId: string, perLevelValue: number, flat = 0): NumberProvider => (q: GameQuery) =>
  flat + perLevelValue * q.skillLevel(skillId);
