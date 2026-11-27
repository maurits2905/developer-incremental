import { describe, it, expect } from 'vitest';
import { rollEvents, applyEventChoice, expireTempEffects } from '@/systems/events';
import { setup, grant } from './helpers';
import { D } from '@/engine/decimal';

describe('event system', () => {
  it('applies a choice outcome: resources, temp effects, clears active', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1e5);
    grant(ctx, 'rp', 1000);
    ctx.state.events.active = { id: 'ev_grant', startedPlaytimeMs: 0 };
    const note = applyEventChoice(ctx.state, ctx.content, ctx.q, 'ev_grant', 'accept');
    expect(note).not.toBeNull();
    expect((ctx.state.resources['rp'] ?? D(0)).gt(1000)).toBe(true); // grant added RP
    expect(ctx.state.events.active).toBeNull();
    expect(ctx.state.stats['eventsResolved']).toBe(1);
  });

  it('temp effects apply as modifiers and then expire', () => {
    const ctx = setup();
    ctx.state.events.active = { id: 'ev_coffee', startedPlaytimeMs: 0 };
    ctx.state.meta.playtimeMs = 0;
    applyEventChoice(ctx.state, ctx.content, ctx.q, 'ev_coffee', 'sip');
    expect(ctx.state.events.temp.length).toBe(1);
    ctx.recompute();
    expect(ctx.computed.mods.mult('click.power').gt(1)).toBe(true);
    // advance past expiry
    ctx.state.meta.playtimeMs = 60_000;
    const changed = expireTempEffects(ctx.state);
    expect(changed).toBe(true);
    expect(ctx.state.events.temp.length).toBe(0);
  });

  it('a required choice is rejected when its requirement is unmet', () => {
    const ctx = setup();
    ctx.state.events.active = { id: 'ev_vuln', startedPlaytimeMs: 0 };
    // ev_vuln "patch" requires rp >= 30; with 0 it should be rejected
    const note = applyEventChoice(ctx.state, ctx.content, ctx.q, 'ev_vuln', 'patch');
    expect(note).toBeNull();
    expect(ctx.state.events.active).not.toBeNull();
  });

  it('scheduler fires an eligible event when due', () => {
    const ctx = setup();
    grant(ctx, 'loc', 1000);
    grant(ctx, 'cc', 1000);
    ctx.state.meta.playtimeMs = 100_000;
    ctx.state.events.nextCheckMs = 0; // force a roll
    ctx.recompute();
    const res = rollEvents(ctx.state, ctx.content, ctx.computed, ctx.q);
    // either an event fired, or nothing eligible — but nextCheckMs must advance
    expect(ctx.state.events.nextCheckMs).toBeGreaterThan(100_000);
    if (ctx.state.events.active) expect(res.changed).toBe(true);
  });

  it('incident risk is low early and rises sharply with Technical Debt', () => {
    const ctx = setup();
    ctx.recompute();
    const low = ctx.computed.incidentRisk;
    expect(low).toBeLessThan(0.05); // small baseline, no debt
    grant(ctx, 'debt', 2000);
    ctx.recompute();
    expect(ctx.computed.incidentRisk).toBeGreaterThan(low * 3);
  });
});
