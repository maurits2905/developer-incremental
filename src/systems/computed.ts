import { Decimal, D, ONE, ZERO } from '@/engine/decimal';
import { Modifiers } from './modifiers';

/**
 * Snapshot of all derived values for the current state. Rebuilt by
 * `recompute()` whenever state changes meaningfully; `tick()` reads from it.
 */
export interface Computed {
  mods: Modifiers;
  /** Net per-second change per resource (for display / offline / ETA). */
  rates: Record<string, Decimal>;
  /** Gross production per resource (ignoring consumption), for breakdowns. */
  gross: Record<string, Decimal>;
  /** Per-producer effective output per unit per second. */
  producerOut: Record<string, Decimal>;
  /** Per-producer total output/s (amount * perUnit). */
  producerFlow: Record<string, Decimal>;
  /** Per-process effective throughput (outputs/sec capacity). */
  processCap: Record<string, Decimal>;
  /** Fully resolved per-process I/O for the tick loop. */
  processIO: Record<
    string,
    {
      cap: Decimal;
      /** When set, output scales with gross[tapSource] (non-consuming). */
      tapSource?: string;
      inputs: { res: string; per: Decimal }[];
      outputs: { res: string; per: Decimal }[];
      byproducts: { res: string; per: Decimal }[];
    }
  >;
  /** Flat per-second resource production from generic generators. */
  flat: Record<string, Decimal>;
  /** Resource storage caps (null = uncapped). */
  caps: Record<string, Decimal | null>;
  /** Code-quality multiplier applied to shipping rewards. */
  quality: Decimal;
  /** Technical-debt accrued per second (before refactor paydown). */
  debtAccrual: Decimal;
  /** Engineering XP earned per second (log-paced). */
  xpRate: Decimal;
  /** Tech-debt throughput penalty, fraction in [0,1) removed from output. */
  debtPenalty: number;
  /** Chance per incident roll, derived from debt/quality. */
  incidentRisk: number;
  grade: number;
  gradeProgress: number; // 0..1 toward next grade
  xpForNextGrade: Decimal;
  skillPointsAvailable: number;
  era: number;
  /** Set of content ids whose unlock condition currently passes. */
  unlocked: Set<string>;
  /** Active capability flags (persistent + skill/upgrade/research-derived). */
  flags: Set<string>;
  /** Global production multiplier (cached for display). */
  globalMult: Decimal;
}

export function createEmptyComputed(): Computed {
  return {
    mods: new Modifiers(),
    rates: {},
    gross: {},
    producerOut: {},
    producerFlow: {},
    processCap: {},
    processIO: {},
    flat: {},
    caps: {},
    quality: ONE,
    debtAccrual: ZERO,
    xpRate: ZERO,
    debtPenalty: 0,
    incidentRisk: 0,
    grade: 0,
    gradeProgress: 0,
    xpForNextGrade: D(100),
    skillPointsAvailable: 0,
    era: 0,
    unlocked: new Set(),
    flags: new Set(),
    globalMult: ONE,
  };
}

export { Decimal, D, ONE, ZERO };
