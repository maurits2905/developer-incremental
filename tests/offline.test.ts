import { describe, it, expect } from 'vitest';
import { simulateOffline } from '@/engine/offline';
import { buyProducer } from '@/systems/purchase';
import { setup, grant } from './helpers';

describe('offline progression', () => {
  it('accrues resources over elapsed time', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1e6);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 20);
    const before = ctx.state.resources['loc']!;
    const report = simulateOffline(ctx.state, ctx.content, 60 * 60 * 1000, ['loc']);
    expect(ctx.state.resources['loc']!.gt(before)).toBe(true);
    expect(report.gains.length).toBeGreaterThan(0);
    expect(report.simulatedMs).toBe(60 * 60 * 1000);
  });

  it('respects the offline cap', () => {
    const ctx = setup();
    ctx.state.settings.offlineCapHours = 2;
    grant(ctx, 'loc', 1e6);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 10);
    const report = simulateOffline(ctx.state, ctx.content, 10 * 60 * 60 * 1000, ['loc']);
    expect(report.capped).toBe(true);
    expect(report.simulatedMs).toBe(2 * 60 * 60 * 1000);
  });

  it('produces nothing when offline progress disabled but advances clock', () => {
    const ctx = setup();
    ctx.state.settings.offlineProgress = false;
    grant(ctx, 'loc', 1e6);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 20);
    const before = ctx.state.resources['loc']!;
    const ptBefore = ctx.state.meta.playtimeMs;
    simulateOffline(ctx.state, ctx.content, 60 * 60 * 1000, ['loc']);
    expect(ctx.state.resources['loc']!.eq(before)).toBe(true);
    expect(ctx.state.meta.playtimeMs).toBeGreaterThan(ptBefore);
  });

  it('is bounded in work regardless of elapsed time (no millions of ticks)', () => {
    const ctx = setup();
    ctx.state.settings.offlineCapHours = 1000;
    grant(ctx, 'loc', 1e6);
    buyProducer(ctx.state, ctx.content, ctx.computed, ctx.q, 'snippet', 10);
    const t0 = Date.now();
    simulateOffline(ctx.state, ctx.content, 1000 * 60 * 60 * 1000, ['loc']);
    // should complete quickly (bounded steps), not iterate per-second
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});
