import { D } from '@/engine/decimal';
import type { GameQuery, Notification, GameEventDef } from '@/engine/types';
import { type GameState, addRes, pushLog, incStat } from '@/engine/state';
import type { Content } from '@/content/registry';
import type { Computed } from './computed';
import { evalNum } from './compute';

/** Seeded PRNG (mulberry32) so event rolls are reproducible per save. */
function rng(state: GameState): number {
  let s = (state.meta.seed |= 0);
  s = (s + 0x6d2b79f5) | 0;
  state.meta.seed = s;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const MIN_GAP_MS = 90_000;
const MAX_GAP_MS = 230_000;

export function expireTempEffects(state: GameState): boolean {
  const now = state.meta.playtimeMs;
  const before = state.events.temp.length;
  state.events.temp = state.events.temp.filter((t) => t.expiresAt > now);
  return state.events.temp.length !== before;
}

function eligiblePool(state: GameState, content: Content, computed: Computed, q: GameQuery): GameEventDef[] {
  const now = state.meta.playtimeMs;
  const pool: GameEventDef[] = [];
  for (const e of content.events) {
    if (e.eligible && !e.eligible(q)) continue;
    const last = state.events.history[e.id];
    if (last !== undefined && e.cooldownMs && now - last < e.cooldownMs) continue;
    if (e.kind === 'incident' && computed.incidentRisk <= 0.0001) continue;
    pool.push(e);
  }
  return pool;
}

function weightOf(e: GameEventDef, computed: Computed): number {
  if (e.kind === 'incident') return e.weight * (0.2 + computed.incidentRisk * 4);
  return e.weight;
}

/**
 * Roll the event scheduler: expire temp effects, auto-resolve stale events,
 * and possibly fire a new one. Returns notifications for the UI.
 */
export function rollEvents(
  state: GameState,
  content: Content,
  computed: Computed,
  q: GameQuery,
): { notes: Notification[]; changed: boolean } {
  const notes: Notification[] = [];
  let changed = expireTempEffects(state);
  const now = state.meta.playtimeMs;

  // auto-resolve a stale active event
  if (state.events.active) {
    const def = content.eventById.get(state.events.active.id);
    if (def?.autoMs && now - state.events.active.startedPlaytimeMs >= def.autoMs) {
      const choice = def.choices.find((ch) => !ch.requires || ch.requires(q)) ?? def.choices[0];
      if (choice) {
        applyEventChoice(state, content, q, def.id, choice.id);
        notes.push({
          level: 'warn',
          kind: 'event',
          title: def.title,
          msg: `Auto-resolved: ${choice.label}.`,
        });
        changed = true;
      }
    }
    return { notes, changed };
  }

  if (now < state.events.nextCheckMs) return { notes, changed };
  // schedule next check regardless of whether we fire
  state.events.nextCheckMs = now + MIN_GAP_MS + rng(state) * (MAX_GAP_MS - MIN_GAP_MS);

  const pool = eligiblePool(state, content, computed, q);
  if (pool.length === 0) return { notes, changed };

  const total = pool.reduce((a, e) => a + weightOf(e, computed), 0);
  let r = rng(state) * total;
  let chosen = pool[0]!;
  for (const e of pool) {
    r -= weightOf(e, computed);
    if (r <= 0) {
      chosen = e;
      break;
    }
  }

  state.events.active = { id: chosen.id, startedPlaytimeMs: now };
  state.events.history[chosen.id] = now;
  changed = true;
  notes.push({
    level: chosen.kind === 'incident' ? 'error' : chosen.kind === 'opportunity' ? 'success' : 'info',
    kind: chosen.kind === 'incident' ? 'incident' : 'event',
    title: chosen.title,
    msg: chosen.body,
    ref: chosen.id,
  });
  pushLog(state, {
    level: chosen.kind === 'incident' ? 'warn' : 'info',
    channel: chosen.kind === 'incident' ? 'incident' : 'event',
    msg: chosen.title,
  });
  return { notes, changed };
}

/** Apply a player-chosen (or auto) event outcome. */
export function applyEventChoice(
  state: GameState,
  content: Content,
  q: GameQuery,
  eventId: string,
  choiceId: string,
): Notification | null {
  const def = content.eventById.get(eventId);
  if (!def || state.events.active?.id !== eventId) return null;
  const choice = def.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  if (choice.requires && !choice.requires(q)) return null;

  const outcome = choice.apply(q);
  if (outcome.resources) {
    for (const r of outcome.resources) addRes(state, r.res, D(r.amount));
  }
  if (outcome.flags) for (const f of outcome.flags) state.flags[f] = true;
  if (outcome.tempEffects && outcome.durationMs) {
    const contribs = outcome.tempEffects.map((e) => ({
      target: e.target,
      op: e.op,
      value: evalNum(e.value, q).toString(),
    }));
    state.events.temp.push({
      id: `${eventId}:${Date.now()}`,
      label: def.title,
      contribs,
      startedAt: state.meta.playtimeMs,
      expiresAt: state.meta.playtimeMs + outcome.durationMs,
    });
  }
  state.events.active = null;
  incStat(state, 'eventsResolved', 1);
  if (def.kind === 'incident') incStat(state, 'incidentsResolved', 1);
  pushLog(state, { level: 'info', channel: def.kind, msg: outcome.log });
  return { level: 'info', kind: 'event', title: def.title, msg: outcome.log };
}
