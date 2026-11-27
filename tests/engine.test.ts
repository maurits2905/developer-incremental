import { describe, it, expect } from 'vitest';
import { D, geometricSum, maxAffordableGeometric, softcap } from '@/engine/decimal';
import { fmt, fmtDuration, setNotation } from '@/engine/format';
import { Modifiers } from '@/systems/modifiers';
import { tick } from '@/systems/production';
import {
  buyProducer,
  buyGenerator,
  buyUpgrade,
  producerBulkCost,
  buySkill,
  canBuySkill,
  startResearch,
} from '@/systems/purchase';
import { setup, grant } from './helpers';

describe('decimal helpers', () => {
  it('geometric sum matches manual', () => {
    // 10*(1 + 1.5 + 2.25) = 47.5
    expect(geometricSum(10, 1.5, 3).toNumber()).toBeCloseTo(47.5, 5);
  });
  it('maxAffordableGeometric is correct', () => {
    // cost of k items at base 10 ratio 2: 10,20,40 -> 70 for 3
    expect(maxAffordableGeometric(70, 10, 2, 0)).toBe(3);
    expect(maxAffordableGeometric(69, 10, 2, 0)).toBe(2);
    expect(maxAffordableGeometric(5, 10, 2, 0)).toBe(0);
  });
  it('softcap compresses above threshold', () => {
    expect(softcap(100, 100, 0.5).toNumber()).toBeCloseTo(100, 5);
    expect(softcap(10000, 100, 0.5).toNumber()).toBeLessThan(10000);
  });
  it('handles very large numbers without overflow', () => {
    const big = D('1e500').mul('1e500');
    expect(big.toString()).toContain('e1000');
    expect(isFinite(big.mag)).toBe(true);
  });
});

describe('format', () => {
  it('formats small and large numbers', () => {
    setNotation('scientific');
    expect(fmt(0)).toBe('0');
    expect(fmt(42)).toBe('42');
    expect(fmt(1234)).toBe('1,234');
    expect(fmt(1.23e9)).toMatch(/e9/);
  });
  it('standard notation uses suffixes', () => {
    setNotation('standard');
    expect(fmt(1500)).toMatch(/K/);
    expect(fmt(2.5e6)).toMatch(/M/);
    setNotation('scientific');
  });
  it('durations', () => {
    expect(fmtDuration(500)).toBe('500ms');
    expect(fmtDuration(90_000)).toBe('1m 30s');
  });
});

describe('modifier aggregation', () => {
  it('folds base -> add -> mult -> pow in order', () => {
    const m = new Modifiers();
    m.contribute('x', 'add', 0.5);
    m.contribute('x', 'mult', 2);
    // base 1, +0.5 = 1.5, *2 = 3
    expect(m.get('x', 1).toNumber()).toBe(3);
  });
  it('multiple mults multiply, pow applies last', () => {
    const m = new Modifiers();
    m.contribute('y', 'mult', 2);
    m.contribute('y', 'mult', 3);
    m.contribute('y', 'pow', 2);
    // (1*2*3)^2 = 36
    expect(m.get('y', 1).toNumber()).toBe(36);
  });
  it('caches and invalidates on new contribution', () => {
    const m = new Modifiers();
    m.contribute('z', 'mult', 2);
    expect(m.get('z').toNumber()).toBe(2);
    m.contribute('z', 'mult', 2);
    expect(m.get('z').toNumber()).toBe(4);
  });
});

describe('producer purchases + production', () => {
  it('buys a producer and produces LoC via tick', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1000);
    const n = buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 1);
    expect(n).toBe(1);
    ctx.recompute();
    const before = ctx.state.resources['loc']!;
    tick(ctx.state, ctx.content, ctx.computed, 1);
    expect(ctx.state.resources['loc']!.gt(before)).toBe(true);
  });

  it('bulk + max buy respect the geometric cost curve', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1e9);
    const cost10 = producerBulkCost(ctx.content.producerById.get('snippet')!, ctx.state, ctx.computed, ctx.q, 10);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 10);
    expect(ctx.state.producers['snippet']!.purchased).toBe(10);
    // spent at least the bulk cost
    expect(ctx.state.resources['loc']!.lte(D(1e9).sub(cost10).add(1))).toBe(true);
  });

  it('cannot buy without funds', () => {
    const ctx = setup();
    const n = buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 1);
    expect(n).toBe(0);
  });

  it('tower couples: tier 2 feeds tier 1 amount', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1e9);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 1);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'script', 1);
    ctx.recompute();
    const snippetBefore = ctx.state.producers['snippet']!.amount;
    tick(ctx.state, ctx.content, ctx.computed, 5);
    expect(ctx.state.producers['snippet']!.amount.gt(snippetBefore)).toBe(true);
  });
});

describe('taps scale with source production', () => {
  it('deploy earns CC proportional to LoC output', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1e6);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 50);
    ctx.state.processes['deploy'] = { auto: true, allocation: 1 };
    ctx.state.processes['commit'] = { auto: true, allocation: 1 };
    ctx.recompute();
    const ccBefore = ctx.state.resources['cc'] ?? D(0);
    tick(ctx.state, ctx.content, ctx.computed, 2);
    expect((ctx.state.resources['cc'] ?? D(0)).gt(ccBefore)).toBe(true);
  });
});

describe('upgrades', () => {
  it('applies a global production multiplier', () => {
    const ctx = setup();
    grant(ctx, 'commits', 100);
    grant(ctx, 'cc', 1000);
    const before = ctx.computed.globalMult;
    buyUpgrade(ctx.state, ctx.content, ctx.computed, ctx.q, 'opt_profiler');
    ctx.recompute();
    expect(ctx.computed.globalMult.gt(before)).toBe(true);
  });
  it('repeatable upgrade scales with level', () => {
    const ctx = setup();
    grant(ctx, 'cc', 1e9);
    buyUpgrade(ctx.state, ctx.content, ctx.computed, ctx.q, 'opt_overclock');
    ctx.recompute();
    const m1 = ctx.computed.globalMult;
    buyUpgrade(ctx.state, ctx.content, ctx.computed, ctx.q, 'opt_overclock');
    ctx.recompute();
    expect(ctx.computed.globalMult.gt(m1)).toBe(true);
  });
});

describe('skills: prerequisites + mutual exclusivity', () => {
  it('cannot buy a node without its prerequisite', () => {
    const ctx = setup();
    ctx.state.stats['spBonus'] = 100; // plenty of SP
    ctx.state.grade = 100;
    ctx.recompute();
    expect(canBuySkill(ctx.content.skillById.get('eng_typing')!, ctx.state, ctx.computed, ctx.q)).toBe(false);
    // buy root first
    expect(buySkill(ctx.state, ctx.content, ctx.computed, ctx.q, 'eng_clean_code')).toBe(true);
    ctx.recompute();
    expect(canBuySkill(ctx.content.skillById.get('eng_typing')!, ctx.state, ctx.computed, ctx.q)).toBe(true);
  });

  it('mutually exclusive keystones lock each other', () => {
    const ctx = setup();
    ctx.state.stats['spBonus'] = 100;
    ctx.state.grade = 100;
    ctx.recompute();
    for (const id of ['eng_clean_code', 'eng_typing', 'eng_perf']) buySkill(ctx.state, ctx.content, ctx.computed, ctx.q, id), ctx.recompute();
    expect(buySkill(ctx.state, ctx.content, ctx.computed, ctx.q, 'eng_specialist')).toBe(true);
    ctx.recompute();
    // the exclusive partner should now be unbuyable
    expect(canBuySkill(ctx.content.skillById.get('eng_generalist')!, ctx.state, ctx.computed, ctx.q)).toBe(false);
  });
});

describe('research', () => {
  it('instant research completes and grants a flag', () => {
    const ctx = setup();
    grant(ctx, 'rp', 1000);
    // rnd_ci has a duration; force duration 0 by granting then checking active
    const ok = startResearch(ctx.state, ctx.content, ctx.computed, ctx.q, 'rnd_ci');
    expect(ok).toBe(true);
    expect(ctx.state.research.active?.id).toBe('rnd_ci');
    // advance time
    ctx.recompute();
    tick(ctx.state, ctx.content, ctx.computed, 60);
    expect(ctx.state.research.completed['rnd_ci']).toBe(true);
    ctx.recompute();
    expect(ctx.computed.flags.has('auto.commit')).toBe(true);
  });
});

describe('generators (infrastructure)', () => {
  it('produces RP and raises process throughput', () => {
    const ctx = setup();
    grant(ctx, 'cc', 1e6);
    buyGenerator(ctx.state, ctx.content, ctx.computed, ctx.q, 'workstation', 5);
    ctx.recompute();
    expect((ctx.computed.flat['rp'] ?? D(0)).gt(0)).toBe(true);
    expect(ctx.computed.mods.mult('proc.commit.tput').gt(1)).toBe(true);
  });
});

describe('resource caps', () => {
  it('clamps a resource that has a cap channel', () => {
    const ctx = setup();
    // artificially cap loc at 50 and overfill
    ctx.computed.caps['loc'] = D(50);
    ctx.state.resources['loc'] = D(999);
    tick(ctx.state, ctx.content, ctx.computed, 0.001);
    expect(ctx.state.resources['loc']!.lte(50)).toBe(true);
  });
});
