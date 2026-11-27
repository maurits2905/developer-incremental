import { Decimal, D, ZERO } from '@/engine/decimal';
import type { GameQuery, ResetSpec, PrestigeLayerDef } from '@/engine/types';
import { type GameState, pushLog, incStat } from '@/engine/state';
import type { Content } from '@/content/registry';

/** Resource ids always preserved across any prestige reset. */
const ALWAYS_KEEP = new Set(['xp']);

/** Apply a reset spec to the state. Lifetime totals are never wiped. */
export function applyReset(state: GameState, content: Content, spec: ResetSpec): void {
  const keep = new Set<string>([...ALWAYS_KEEP, ...(spec.keepResources ?? [])]);

  if (spec.resources) {
    const ids = spec.resources === 'all' ? content.resources.map((r) => r.id) : spec.resources;
    for (const id of ids) {
      if (keep.has(id)) continue;
      const def = content.resourceById.get(id);
      if (!def || def.kind === 'meta') continue;
      state.resources[id] = def.startAmount !== undefined ? D(def.startAmount) : ZERO;
    }
  }
  if (spec.producers) {
    const ids = spec.producers === 'all' ? content.producers.map((p) => p.id) : spec.producers;
    for (const id of ids) state.producers[id] = { amount: ZERO, purchased: 0 };
  }
  if (spec.generators) {
    const ids = spec.generators === 'all' ? content.generators.map((g) => g.id) : spec.generators;
    for (const id of ids) state.generators[id] = 0;
  }
  if (spec.upgrades) {
    const ids = spec.upgrades === 'all' ? content.upgrades.map((u) => u.id) : spec.upgrades;
    for (const id of ids) {
      // never wipe persistent prestige-shop upgrades
      if (content.upgradeById.get(id)?.persistent) continue;
      delete state.upgrades[id];
    }
  }
  if (spec.research) {
    state.research = { completed: {}, active: null, queue: [] };
  }
  if (spec.challenge) {
    state.challenge.active = null;
  }
  if (spec.meta) {
    for (const id of spec.meta) state.meta_currencies[id] = ZERO;
  }
  if (spec.flags) {
    for (const id of spec.flags) delete state.flags[id];
  }
  // Automation toggles and process config persist as a QoL convenience.
  state.events.temp = [];
}

/** Can the given prestige layer be performed right now? */
export function canPrestige(def: PrestigeLayerDef, q: GameQuery): boolean {
  if (def.unlock && !def.unlock(q)) return false;
  return def.canPrestige(q);
}

export function prestigeGain(def: PrestigeLayerDef, q: GameQuery): Decimal {
  return def.gainFormula(q);
}

/**
 * Perform a prestige. Returns the currency gained, or null if not allowed.
 * Caller must recompute afterward.
 */
export function performPrestige(
  state: GameState,
  content: Content,
  q: GameQuery,
  layerId: string,
): Decimal | null {
  const def = content.prestigeById.get(layerId);
  if (!def) return null;
  if (!canPrestige(def, q)) return null;

  const gain = def.gainFormula(q);
  if (gain.lte(0) && (state.prestige[layerId]?.count ?? 0) > 0) {
    // allow zero-gain only on the very first prestige for pedagogy
    return null;
  }

  // Grant currency
  const cur = state.meta_currencies[def.currency] ?? ZERO;
  state.meta_currencies[def.currency] = cur.add(gain);
  state.lifetime[def.currency] = (state.lifetime[def.currency] ?? ZERO).add(gain);

  // Apply this layer's reset + any lower layers it also triggers
  applyReset(state, content, def.reset);
  if (def.alsoResets) {
    for (const lowerId of def.alsoResets) {
      const lower = content.prestigeById.get(lowerId);
      if (lower) applyReset(state, content, lower.reset);
    }
  }

  // Stats
  const ps = state.prestige[layerId] ?? { count: 0, best: '0', lastAt: 0 };
  ps.count += 1;
  if (gain.gt(new Decimal(ps.best))) ps.best = gain.toString();
  ps.lastAt = state.meta.playtimeMs;
  state.prestige[layerId] = ps;
  incStat(state, `prestige.${layerId}`, 1);

  // Reset the run timer for layer-1-style resets.
  state.meta.runStartedPlaytimeMs = state.meta.playtimeMs;

  pushLog(state, {
    level: 'success',
    channel: def.name,
    msg: `${def.actionLabel} complete — gained ${gain.toString()} ${def.currency.toUpperCase()}.`,
  });
  return gain;
}
