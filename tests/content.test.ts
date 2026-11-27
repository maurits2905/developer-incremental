import { describe, it, expect } from 'vitest';
import { getContent } from '@/content';

const content = getContent();

describe('content integrity', () => {
  const resIds = new Set(content.resources.map((r) => r.id));
  const skillIds = new Set(content.skills.map((s) => s.id));
  const researchIds = new Set(content.research.map((r) => r.id));

  it('builds without duplicate ids', () => {
    expect(content.resources.length).toBeGreaterThan(5);
  });

  it('producer tiers are contiguous starting at 1', () => {
    const tiers = content.producers.map((p) => p.tier).sort((a, b) => a - b);
    tiers.forEach((t, i) => expect(t).toBe(i + 1));
  });

  it('every producer references existing cost + output resources', () => {
    for (const p of content.producers) {
      expect(resIds.has(p.costRes)).toBe(true);
      expect(resIds.has(p.outputRes)).toBe(true);
    }
  });

  it('every process references existing resources', () => {
    for (const pr of content.processes) {
      for (const io of [...pr.inputs, ...pr.outputs, ...(pr.byproducts ?? [])]) expect(resIds.has(io.res)).toBe(true);
      if (pr.tapSource) expect(resIds.has(pr.tapSource)).toBe(true);
    }
  });

  it('every generator references existing resources', () => {
    for (const g of content.generators) {
      expect(resIds.has(g.costRes)).toBe(true);
      expect(resIds.has(g.outputRes)).toBe(true);
    }
  });

  it('skill prerequisites and exclusions reference existing skills', () => {
    for (const s of content.skills) {
      for (const r of s.requires ?? []) expect(skillIds.has(r)).toBe(true);
      for (const e of s.exclusiveWith ?? []) expect(skillIds.has(e)).toBe(true);
    }
  });

  it('no skill requires two mutually-exclusive nodes (reachability)', () => {
    for (const s of content.skills) {
      const reqs = s.requires ?? [];
      for (const a of reqs) {
        const defA = content.skillById.get(a);
        for (const b of reqs) {
          if (a === b) continue;
          expect(defA?.exclusiveWith?.includes(b) ?? false).toBe(false);
        }
      }
    }
  });

  it('research prerequisites reference existing research', () => {
    for (const r of content.research) for (const req of r.requires ?? []) expect(researchIds.has(req)).toBe(true);
  });

  it('prestige currencies are declared resources of kind meta', () => {
    for (const p of content.prestige) {
      const r = content.resourceById.get(p.currency);
      expect(r).toBeTruthy();
      expect(r?.kind).toBe('meta');
    }
  });

  it('automation requiresFlag is granted by some research/skill/upgrade', () => {
    const grantedFlags = new Set<string>();
    for (const r of content.research) for (const f of r.grantsFlags ?? []) grantedFlags.add(f);
    for (const s of content.skills) for (const f of s.grantsFlags ?? []) grantedFlags.add(f);
    for (const u of content.upgrades) for (const f of u.grantsFlags ?? []) grantedFlags.add(f);
    for (const a of content.automation) expect(grantedFlags.has(a.requiresFlag)).toBe(true);
  });

  it('every process autoFlag is grantable', () => {
    const grantedFlags = new Set<string>();
    for (const r of content.research) for (const f of r.grantsFlags ?? []) grantedFlags.add(f);
    for (const s of content.skills) for (const f of s.grantsFlags ?? []) grantedFlags.add(f);
    for (const pr of content.processes) expect(grantedFlags.has(pr.autoFlag)).toBe(true);
  });

  it('every skill tree has at least one root node (no requires)', () => {
    for (const t of content.skillTrees) {
      const roots = content.skills.filter((s) => s.tree === t.id && (!s.requires || s.requires.length === 0));
      expect(roots.length).toBeGreaterThan(0);
    }
  });
});
