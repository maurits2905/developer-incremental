import { describe, it, expect } from 'vitest';
import { performPrestige, canPrestige } from '@/systems/prestige';
import { buyProducer, buyUpgrade } from '@/systems/purchase';
import { setup, grant } from './helpers';
import { D } from '@/engine/decimal';

describe('prestige: Ship Release (layer 1)', () => {
  it('is gated until enough CC', () => {
    const ctx = setup();
    const rel = ctx.content.prestigeById.get('release')!;
    expect(canPrestige(rel, ctx.q)).toBe(false);
    grant(ctx, 'cc', 1e5);
    expect(canPrestige(rel, ctx.q)).toBe(true);
  });

  it('grants logarithmic REP and resets the codebase but keeps skills/research/xp', () => {
    const ctx = setup();
    grant(ctx, 'cc', 1e6);
    grant(ctx, 'loc', 1e6);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 5);
    ctx.state.research.completed['rnd_ci'] = true;
    ctx.state.skills['eng_clean_code'] = 1;
    ctx.state.lifetime['xp'] = D(5000);
    ctx.state.resources['xp'] = D(5000);
    ctx.recompute();

    const gain = performPrestige(ctx.state, ctx.content, ctx.q, 'release');
    expect(gain).not.toBeNull();
    // log10(1e6) - 3 = 3, *4 = 12
    expect(gain!.toNumber()).toBe(12);
    expect((ctx.state.meta_currencies['rep'] ?? D(0)).toNumber()).toBe(12);

    // codebase reset
    expect((ctx.state.resources['loc'] ?? D(0)).toNumber()).toBe(0);
    expect((ctx.state.resources['cc'] ?? D(0)).toNumber()).toBe(0);
    expect(ctx.state.producers['snippet']!.purchased).toBe(0);
    // kept
    expect(ctx.state.research.completed['rnd_ci']).toBe(true);
    expect(ctx.state.skills['eng_clean_code']).toBe(1);
    expect((ctx.state.resources['xp'] ?? D(0)).toNumber()).toBe(5000);
    expect(ctx.state.prestige['release']!.count).toBe(1);
  });

  it('persistent prestige-shop upgrades survive the reset', () => {
    const ctx = setup();
    grant(ctx, 'rep', 50);
    ctx.state.prestige['release'] = { count: 1, best: '0', lastAt: 0 };
    ctx.recompute();
    buyUpgrade(ctx.state, ctx.content, ctx.computed, ctx.q, 'rep_buildbot');
    expect(ctx.state.upgrades['rep_buildbot']).toBe(1);
    grant(ctx, 'cc', 1e6);
    performPrestige(ctx.state, ctx.content, ctx.q, 'release');
    expect(ctx.state.upgrades['rep_buildbot']).toBe(1); // persisted
  });

  it('REP passive boosts global production', () => {
    const ctx = setup();
    const before = ctx.computed.globalMult;
    ctx.state.meta_currencies['rep'] = D(10);
    ctx.recompute();
    expect(ctx.computed.globalMult.gt(before)).toBe(true);
  });
});

describe('prestige: Architecture Migration (layer 2)', () => {
  it('resets research + reputation + architecture flags', () => {
    const ctx = setup();
    ctx.state.meta_currencies['rep'] = D(200);
    ctx.state.research.completed['rnd_ci'] = true;
    ctx.state.flags['arch.monolith'] = true;
    ctx.state.prestige['release'] = { count: 5, best: '0', lastAt: 0 };
    ctx.recompute();
    const gain = performPrestige(ctx.state, ctx.content, ctx.q, 'migrate');
    expect(gain).not.toBeNull();
    expect((ctx.state.meta_currencies['arc'] ?? D(0)).gt(0)).toBe(true);
    expect((ctx.state.meta_currencies['rep'] ?? D(0)).toNumber()).toBe(0);
    expect(ctx.state.research.completed['rnd_ci']).toBeUndefined();
    expect(ctx.state.flags['arch.monolith']).toBeUndefined();
  });
});
