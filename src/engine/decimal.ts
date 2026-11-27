import Decimal from 'break_eternity.js';

/**
 * Central Decimal re-export + ergonomic helpers.
 *
 * All large, unbounded game quantities (resource amounts, production rates,
 * costs, prestige currencies) use break_eternity.js `Decimal`, which stays
 * exact-ish far beyond 1e308 via layered exponents. Small bounded quantities
 * (building counts, levels, percentages) stay as plain `number`.
 */
export { Decimal };
export type DecimalSource = Decimal | number | string;

export const D = (v: DecimalSource = 0): Decimal => new Decimal(v);

export const ZERO: Decimal = new Decimal(0);
export const ONE: Decimal = new Decimal(1);
export const TEN: Decimal = new Decimal(10);

export const dMax = (a: DecimalSource, b: DecimalSource): Decimal => Decimal.max(a, b);
export const dMin = (a: DecimalSource, b: DecimalSource): Decimal => Decimal.min(a, b);

/** Clamp a Decimal into [lo, hi]. */
export const clamp = (v: DecimalSource, lo: DecimalSource, hi: DecimalSource): Decimal =>
  Decimal.max(lo, Decimal.min(hi, v));

/** Sum of a geometric series: base * (ratio^0 + ... + ratio^(n-1)). */
export function geometricSum(base: DecimalSource, ratio: DecimalSource, n: number): Decimal {
  const r = D(ratio);
  const b = D(base);
  if (n <= 0) return ZERO;
  if (r.eq(1)) return b.mul(n);
  // base * (ratio^n - 1) / (ratio - 1)
  return b.mul(r.pow(n).sub(1)).div(r.sub(1));
}

/**
 * Largest integer k such that base * (ratio^start + ... + ratio^(start+k-1)) <= budget.
 * Used for "buy max" against a geometric cost curve. Returns 0 if none affordable.
 */
export function maxAffordableGeometric(
  budget: DecimalSource,
  base: DecimalSource,
  ratio: DecimalSource,
  start: number,
): number {
  const r = D(ratio);
  const b = D(base).mul(r.pow(start));
  const money = D(budget);
  if (money.lt(b)) return 0;
  if (r.eq(1)) return Decimal.min(money.div(b).floor(), 1e9).toNumber();
  // Solve base*(r^k - 1)/(r-1) <= budget  =>  k <= log_r( budget*(r-1)/base + 1 )
  const inner = money.mul(r.sub(1)).div(b).add(1);
  const k = inner.log10().div(r.log10()).floor();
  return Decimal.max(0, Decimal.min(k, 1e9)).toNumber();
}

/** Linear interpolation on Decimals. */
export function lerp(a: DecimalSource, b: DecimalSource, t: number): Decimal {
  return D(a).add(D(b).sub(a).mul(t));
}

/** Soft cap: values above `start` are compressed by `power` (0<power<1). */
export function softcap(value: DecimalSource, start: DecimalSource, power: number): Decimal {
  const v = D(value);
  const s = D(start);
  if (v.lte(s)) return v;
  return s.mul(v.div(s).pow(power));
}
