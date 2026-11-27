import { D } from '@/engine/decimal';
import type { GameQuery, Notification } from '@/engine/types';
import { type GameState, addRes, pushLog, incStat } from '@/engine/state';
import type { Content } from '@/content/registry';
import type { Computed } from './computed';
import { evalNum } from './compute';

const NOTIFY_UNLOCK_KINDS = new Set(['resource', 'process', 'prestige', 'skillTree']);

/**
 * Post-tick bookkeeping: research queue advance, unlock reveals, era changes,
 * achievement + contract completion. Returns notifications and a changed flag.
 */
export function checkProgression(
  state: GameState,
  content: Content,
  computed: Computed,
  q: GameQuery,
): { notes: Notification[]; changed: boolean } {
  const notes: Notification[] = [];
  let changed = false;

  // --- research queue advance ---
  if (!state.research.active && state.research.queue.length > 0) {
    const nextId = state.research.queue.shift()!;
    const def = content.researchById.get(nextId);
    if (def && !state.research.completed[nextId]) {
      const durationMs = def.durationMs ? evalNum(def.durationMs, q).toNumber() : 0;
      if (durationMs <= 0) {
        state.research.completed[nextId] = true;
        incStat(state, 'researchCompleted', 1);
      } else {
        state.research.active = { id: nextId, remainingMs: durationMs };
      }
      changed = true;
    }
  }

  // --- unlock reveals ---
  for (const id of computed.unlocked) {
    if (state.unlocked[id]) continue;
    state.unlocked[id] = true;
    changed = true;
    let kind: string | null = null;
    let title = '';
    if (content.resourceById.has(id)) {
      kind = 'resource';
      title = `Resource online: ${content.resourceById.get(id)!.name}`;
    } else if (content.processById.has(id)) {
      kind = 'process';
      title = `Pipeline stage available: ${content.processById.get(id)!.name}`;
    } else if (content.prestigeById.has(id)) {
      kind = 'prestige';
      title = `Milestone reachable: ${content.prestigeById.get(id)!.name}`;
    } else if (content.skillTreeById.has(id)) {
      kind = 'skillTree';
      title = `Specialization unlocked: ${content.skillTreeById.get(id)!.name}`;
    }
    if (kind && NOTIFY_UNLOCK_KINDS.has(kind)) {
      notes.push({ level: 'success', kind: 'unlock', title, msg: '', ref: id });
      pushLog(state, { level: 'success', channel: 'unlock', msg: title });
    }
  }

  // --- era advancement ---
  const seenEra = state.stats['era'] ?? 0;
  if (computed.era > seenEra) {
    state.stats['era'] = computed.era;
    const eraDef = content.eras.find((e) => e.index === computed.era);
    if (eraDef) {
      notes.push({
        level: 'success',
        kind: 'milestone',
        title: `Era: ${eraDef.name}`,
        msg: eraDef.tagline,
      });
      pushLog(state, { level: 'success', channel: 'era', msg: `Entered era: ${eraDef.name}` });
    }
    changed = true;
  }

  // --- achievements ---
  for (const a of content.achievements) {
    if (state.achievements[a.id] !== undefined) continue;
    if (a.condition(q)) {
      state.achievements[a.id] = Date.now();
      changed = true;
      notes.push({ level: 'success', kind: 'achievement', title: `Milestone: ${a.name}`, msg: a.description });
      pushLog(state, { level: 'success', channel: 'milestone', msg: a.name });
    }
  }

  // --- contracts (auto-complete active when objective met) ---
  for (const id in state.contracts.active) {
    const def = content.contractById.get(id);
    if (!def) continue;
    if (!def.objective(q)) continue;
    delete state.contracts.active[id];
    state.contracts.completed[id] = (state.contracts.completed[id] ?? 0) + 1;
    const reward = def.reward(q);
    if (reward.resources) for (const r of reward.resources) addRes(state, r.res, D(r.amount));
    if (reward.meta) for (const m of reward.meta) {
      state.meta_currencies[m.res] = (state.meta_currencies[m.res] ?? D(0)).add(D(m.amount));
    }
    if (reward.flags) for (const f of reward.flags) state.flags[f] = true;
    if (reward.skillPoints) state.stats['spBonus'] = (state.stats['spBonus'] ?? 0) + reward.skillPoints;
    changed = true;
    notes.push({ level: 'success', kind: 'contract', title: `Work item delivered: ${def.name}`, msg: def.rewardText.join(' · ') });
    pushLog(state, { level: 'success', channel: 'contract', msg: `Completed: ${def.name}` });
  }

  return { notes, changed };
}
