import { Decimal, D, ONE, ZERO, type DecimalSource } from '@/engine/decimal';

export interface Contribution {
  op: 'add' | 'mult' | 'pow' | 'base';
  value: Decimal;
  label: string;
}

export interface ChannelBreakdown {
  target: string;
  base: Decimal;
  value: Decimal;
  parts: Contribution[];
}

/**
 * Collects numeric contributions into named channels and folds them with a
 * fixed, predictable order: base -> (+adds) -> (x mults) -> (^ pows).
 *
 * Multiplier channels default to base 1; additive channels pass defaultBase 0.
 * Rebuilt whenever game state meaningfully changes (purchases, unlocks,
 * prestige, expiring temp effects), never every frame.
 */
export class Modifiers {
  private channels = new Map<string, Contribution[]>();
  private cache = new Map<string, Decimal>();

  clear(): void {
    this.channels.clear();
    this.cache.clear();
  }

  contribute(target: string, op: Contribution['op'], value: DecimalSource, label = ''): void {
    const v = D(value);
    // Skip no-op contributions to keep breakdowns clean.
    if (op === 'mult' && v.eq(1)) return;
    if (op === 'add' && v.eq(0)) return;
    if (op === 'pow' && v.eq(1)) return;
    let arr = this.channels.get(target);
    if (!arr) {
      arr = [];
      this.channels.set(target, arr);
    }
    arr.push({ op, value: v, label });
    this.cache.delete(target);
  }

  has(target: string): boolean {
    return this.channels.has(target);
  }

  /** Fold a channel to its effective value. defaultBase: 1 for mult, 0 for additive. */
  get(target: string, defaultBase: DecimalSource = 1): Decimal {
    const cached = this.cache.get(target);
    if (cached) return cached;
    const parts = this.channels.get(target);
    let base = D(defaultBase);
    if (parts) {
      for (const p of parts) if (p.op === 'base') base = Decimal.max(base, p.value);
      for (const p of parts) if (p.op === 'add') base = base.add(p.value);
      for (const p of parts) if (p.op === 'mult') base = base.mul(p.value);
      for (const p of parts) if (p.op === 'pow') base = base.pow(p.value);
    }
    this.cache.set(target, base);
    return base;
  }

  /** Like get() but returns the full breakdown for inspector tooltips. */
  breakdown(target: string, defaultBase: DecimalSource = 1): ChannelBreakdown {
    const parts = (this.channels.get(target) ?? []).slice();
    const value = this.get(target, defaultBase);
    return { target, base: D(defaultBase), value, parts };
  }

  /** Convenience: multiplier channel (default 1). */
  mult(target: string): Decimal {
    return this.get(target, ONE);
  }
  /** Convenience: additive channel (default 0). */
  additive(target: string): Decimal {
    return this.get(target, ZERO);
  }
}
