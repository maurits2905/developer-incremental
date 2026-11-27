import { Decimal, D, type DecimalSource } from './decimal';

export type Notation = 'scientific' | 'engineering' | 'standard' | 'mixed';

// Short-scale suffixes for "standard"/"mixed" notation up to a sensible point.
const SUFFIXES = [
  '',
  'K',
  'M',
  'B',
  'T',
  'Qa',
  'Qi',
  'Sx',
  'Sp',
  'Oc',
  'No',
  'Dc',
  'UDc',
  'DDc',
  'TDc',
  'QaDc',
  'QiDc',
  'SxDc',
  'SpDc',
  'OcDc',
  'NoDc',
  'Vg',
];

let currentNotation: Notation = 'scientific';
export function setNotation(n: Notation): void {
  currentNotation = n;
}
export function getNotation(): Notation {
  return currentNotation;
}

function formatScientific(d: Decimal, places: number): string {
  // break_eternity: use mantissa/exponent. Handle layered numbers (very large).
  if (d.layer >= 1 && Math.abs(d.mag) > 1e9) {
    // extremely large: show as e(e..)
    return `e${formatScientific(D(d.mag), 2)}`;
  }
  const exp = d.exponent;
  if (exp < 3 && exp > -4) {
    return trimNum(d.toNumber(), places);
  }
  const mantissa = d.mantissa;
  return `${trimNum(mantissa, places)}e${exp}`;
}

function formatEngineering(d: Decimal, places: number): string {
  if (d.layer >= 1 && Math.abs(d.mag) > 1e9) {
    return `e${formatEngineering(D(d.mag), 2)}`;
  }
  let exp = d.exponent;
  const mod = ((exp % 3) + 3) % 3;
  const engExp = exp - mod;
  const mantissa = d.mantissa * Math.pow(10, mod);
  if (engExp === 0) return trimNum(d.toNumber(), places);
  return `${trimNum(mantissa, places)}e${engExp}`;
}

function formatStandard(d: Decimal, places: number): string {
  const exp = d.exponent;
  if (exp < 3) return trimNum(d.toNumber(), exp < 0 ? places + 1 : places);
  const tier = Math.floor(exp / 3);
  if (tier >= SUFFIXES.length) {
    return formatScientific(d, places);
  }
  const scaled = d.div(D(10).pow(tier * 3)).toNumber();
  return `${trimNum(scaled, places)}${SUFFIXES[tier]}`;
}

function trimNum(n: number, places: number): string {
  if (!isFinite(n)) return n > 0 ? '∞' : '-∞';
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return n.toLocaleString('en-US');
  const fixed = n.toFixed(places);
  // strip trailing zeros but keep at least integer part
  return parseFloat(fixed).toLocaleString('en-US', { maximumFractionDigits: places });
}

/**
 * Primary number formatter. Chooses display based on magnitude and the
 * user-selected notation. Small numbers always render readably.
 */
export function fmt(value: DecimalSource, places = 2): string {
  const d = D(value);
  if (d.sign < 0) return `-${fmt(d.neg(), places)}`;
  if (d.eq(0)) return '0';
  if (d.lt(0.001)) return formatScientific(d, places);
  if (d.lt(1000)) {
    const n = d.toNumber();
    if (Number.isInteger(n)) return n.toLocaleString('en-US');
    return trimNum(n, places);
  }

  switch (currentNotation) {
    case 'standard':
      return formatStandard(d, places);
    case 'mixed':
      return d.lt(D(10).pow(SUFFIXES.length * 3)) ? formatStandard(d, places) : formatScientific(d, places);
    case 'engineering':
      // show full numbers (with grouping) up to 1e6, then engineering notation
      if (d.lt(1e6)) return Math.round(d.toNumber()).toLocaleString('en-US');
      return formatEngineering(d, places);
    case 'scientific':
    default:
      if (d.lt(1e6)) return Math.round(d.toNumber()).toLocaleString('en-US');
      return formatScientific(d, places);
  }
}

/** Integer-style formatting (counts). */
export function fmtInt(value: DecimalSource): string {
  const d = D(value);
  if (d.lt(1e6)) return Math.floor(d.toNumber()).toLocaleString('en-US');
  return fmt(d.floor(), 2);
}

/** Format a per-second rate with sign and unit. */
export function fmtRate(value: DecimalSource, places = 2): string {
  const d = D(value);
  const sign = d.sign < 0 ? '-' : d.gt(0) ? '+' : '';
  return `${sign}${fmt(d.abs(), places)}/s`;
}

/** Format a multiplier like ×1.25 or ×3.4e6. */
export function fmtMult(value: DecimalSource, places = 2): string {
  return `×${fmt(value, places)}`;
}

/** Percentage from a 0..1 fraction. */
export function fmtPct(fraction: number, places = 1): string {
  return `${(fraction * 100).toFixed(places)}%`;
}

/** Human-readable duration from milliseconds. */
export function fmtDuration(ms: number): string {
  if (!isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)}s`;
  const m = s / 60;
  if (m < 60) return `${Math.floor(m)}m ${Math.floor(s % 60)}s`;
  const h = m / 60;
  if (h < 24) return `${Math.floor(h)}h ${Math.floor(m % 60)}m`;
  const days = h / 24;
  if (days < 365) return `${Math.floor(days)}d ${Math.floor(h % 24)}h`;
  const years = days / 365;
  if (years < 1e6) return `${years.toFixed(1)}y`;
  return `${fmt(D(years), 1)}y`;
}

/** Estimate time (ms) to reach `target` from `current` at `rate`/s. */
export function etaMs(current: DecimalSource, target: DecimalSource, rate: DecimalSource): number {
  const need = D(target).sub(current);
  const r = D(rate);
  if (need.lte(0)) return 0;
  if (r.lte(0)) return Infinity;
  return need.div(r).mul(1000).toNumber();
}
