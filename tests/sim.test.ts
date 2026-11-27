import { describe, it, expect } from 'vitest';
import { runSim, ACTIVE } from '@/sim/engine';

describe('progression simulation (active optimizer)', () => {
  const r = runSim(1800, ACTIVE);

  it('never produces NaN or Infinity', () => {
    expect(r.nanDetected).toBe(false);
  });

  it('first reward lands within seconds', () => {
    expect(r.firstCommitSec).not.toBeNull();
    expect(r.firstCommitSec!).toBeLessThan(30);
  });

  it('first Compute Credit within a few minutes', () => {
    expect(r.firstCcSec).not.toBeNull();
    expect(r.firstCcSec!).toBeLessThan(300);
  });

  it('reaches the first release within ~30 minutes of optimal play', () => {
    expect(r.firstReleaseSec).not.toBeNull();
    expect(r.firstReleaseSec!).toBeLessThan(1800);
  });

  it('advances through at least a couple of eras', () => {
    const finalEra = r.checkpoints.at(-1)?.era ?? 0;
    expect(finalEra).toBeGreaterThanOrEqual(1);
  });

  it('resource values stay finite at every checkpoint', () => {
    for (const c of r.checkpoints) {
      expect(c.loc).not.toContain('NaN');
      expect(c.loc).not.toContain('Infinity');
    }
  });
});

describe('long-run stability', () => {
  it('survives a 2-hour run without NaN', () => {
    const r = runSim(7200, ACTIVE, 1000);
    expect(r.nanDetected).toBe(false);
    expect(r.prestiges).toBeGreaterThanOrEqual(1);
  }, 60_000);
});
