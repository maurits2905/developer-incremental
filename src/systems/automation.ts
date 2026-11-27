import { D } from '@/engine/decimal';
import type { GameQuery } from '@/engine/types';
import type { GameState } from '@/engine/state';
import type { Content } from '@/content/registry';
import type { Computed } from './computed';
import { buyProducer, buyGenerator, buyUpgrade, startResearch, canStartResearch, canAffordUpgrade, type BuyAmount } from './purchase';
import { performPrestige, canPrestige, prestigeGain } from './prestige';
import { applyEventChoice } from './events';

function cfgNum(state: GameState, id: string, key: string, dflt: number): number {
  const v = state.automation[id]?.config?.[key];
  return typeof v === 'number' ? v : dflt;
}
function cfgStr(state: GameState, id: string, key: string, dflt: string): string {
  const v = state.automation[id]?.config?.[key];
  return typeof v === 'string' ? v : dflt;
}

/** Execute all enabled automations. Returns true if any state change occurred. */
export function runAutomation(state: GameState, content: Content, computed: Computed, q: GameQuery): boolean {
  let changed = false;

  for (const def of content.automation) {
    const auto = state.automation[def.id];
    if (!auto?.enabled) continue;
    if (!computed.flags.has(def.requiresFlag) && state.flags[def.requiresFlag] !== true) continue;

    switch (def.kind) {
      case 'buyProducer': {
        const amt = cfgStr(state, def.id, 'amount', 'max') as BuyAmount | string;
        const buyAmt: BuyAmount = amt === '1' ? 1 : amt === '10' ? 10 : amt === '100' ? 100 : 'max';
        for (const p of content.producers) {
          if (!computed.unlocked.has(p.id)) continue;
          if (buyProducer(state, content, computed, q, p.id, buyAmt) > 0) changed = true;
        }
        break;
      }
      case 'buyGenerator': {
        const amt = cfgStr(state, def.id, 'amount', 'max') as BuyAmount | string;
        const buyAmt: BuyAmount = amt === '1' ? 1 : amt === '10' ? 10 : amt === '100' ? 100 : 'max';
        for (const g of content.generators) {
          if (!computed.unlocked.has(g.id)) continue;
          if (buyGenerator(state, content, computed, q, g.id, buyAmt) > 0) changed = true;
        }
        break;
      }
      case 'buyUpgrade': {
        for (const u of content.upgrades) {
          if (!computed.unlocked.has(u.id)) continue;
          if (canAffordUpgrade(u, state, computed, q) && buyUpgrade(state, content, computed, q, u.id)) changed = true;
        }
        break;
      }
      case 'buyResearch': {
        if (state.research.active) break;
        for (const r of content.research) {
          if (!computed.unlocked.has(r.id)) continue;
          if (canStartResearch(r, state, computed, q)) {
            if (startResearch(state, content, computed, q, r.id)) changed = true;
            break;
          }
        }
        break;
      }
      case 'prestige': {
        const layerId = cfgStr(state, def.id, 'layer', content.prestige[0]?.id ?? '');
        const layer = content.prestigeById.get(layerId);
        if (!layer) break;
        const minRunSec = cfgNum(state, def.id, 'minRunSec', 120);
        const mult = cfgNum(state, def.id, 'thresholdMult', 2);
        if (q.runTimeMs() < minRunSec * 1000) break;
        if (!canPrestige(layer, q)) break;
        const gain = prestigeGain(layer, q);
        const cur = q.meta(layer.currency);
        const target = cur.lte(0) ? D(1) : cur.mul(mult);
        if (gain.gte(target) && gain.gt(0)) {
          if (performPrestige(state, content, q, layerId) !== null) changed = true;
        }
        break;
      }
      case 'resolveIncident': {
        const active = state.events.active;
        if (!active) break;
        const def2 = content.eventById.get(active.id);
        if (!def2 || def2.kind !== 'incident') break;
        const policy = cfgStr(state, def.id, 'policy', 'first');
        const choice =
          policy === 'first'
            ? def2.choices.find((c) => !c.requires || c.requires(q))
            : def2.choices.find((c) => c.id === policy) ?? def2.choices[0];
        if (choice && applyEventChoice(state, content, q, active.id, choice.id)) changed = true;
        break;
      }
      case 'allocate':
      default:
        break;
    }
  }
  return changed;
}
