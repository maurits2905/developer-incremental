import { describe, it, expect } from 'vitest';
import { serialize, deserialize, exportSave, importSave, SaveError } from '@/engine/save';
import { createInitialState } from '@/engine/state';
import { D } from '@/engine/decimal';
import { setup, grant } from './helpers';

describe('save serialization', () => {
  it('round-trips state with Decimals intact', () => {
    const ctx = setup();
    grant(ctx, 'loc', '1.234e567');
    ctx.state.resources['cc'] = D(42);
    ctx.state.producers['snippet'] = { amount: D('1e30'), purchased: 17 };
    ctx.state.upgrades['opt_profiler'] = 1;
    ctx.state.skills['eng_clean_code'] = 1;
    ctx.state.meta_currencies['rep'] = D(99);

    const restored = deserialize(serialize(ctx.state));
    expect(restored.resources['loc']!.toString()).toBe(ctx.state.resources['loc']!.toString());
    expect(restored.resources['cc']!.toNumber()).toBe(42);
    expect(restored.producers['snippet']!.amount.toString()).toBe('1e30');
    expect(restored.producers['snippet']!.purchased).toBe(17);
    expect(restored.upgrades['opt_profiler']).toBe(1);
    expect(restored.skills['eng_clean_code']).toBe(1);
    expect(restored.meta_currencies['rep']!.toNumber()).toBe(99);
  });

  it('export/import is lossless', () => {
    const ctx = setup();
    grant(ctx, 'loc', '5e100');
    ctx.state.meta.playtimeMs = 123456;
    const str = exportSave(ctx.state);
    expect(str.startsWith('CORELOOP:')).toBe(true);
    const restored = importSave(str);
    expect(restored.resources['loc']!.toString()).toBe(ctx.state.resources['loc']!.toString());
    expect(restored.meta.playtimeMs).toBe(123456);
  });

  it('rejects corrupted export (checksum mismatch)', () => {
    const ctx = setup();
    const str = exportSave(ctx.state);
    const corrupted = str.slice(0, -4) + 'XXXX';
    expect(() => importSave(corrupted)).toThrow(SaveError);
  });

  it('tolerant of bare JSON import', () => {
    const state = createInitialState(0, 1);
    const json = JSON.stringify(serialize(state));
    const restored = importSave(json);
    expect(restored.version).toBe(state.version);
  });

  it('deserialize fills defaults for missing fields', () => {
    const restored = deserialize({ v: 1, resources: { loc: '10' } });
    expect(restored.resources['loc']!.toNumber()).toBe(10);
    expect(restored.settings.theme).toBeTruthy();
    expect(restored.research.completed).toEqual({});
    expect(Array.isArray(restored.log)).toBe(true);
  });

  it('handles garbage decimal strings gracefully', () => {
    const restored = deserialize({ v: 1, resources: { loc: 'not-a-number' } });
    expect(restored.resources['loc']!.toNumber()).toBe(0);
  });
});
