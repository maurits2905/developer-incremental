import { h } from './dom';
import { icon } from './icons';
import { tip, type TipContent } from './tooltip';
import { fmt, fmtInt } from '@/engine/format';
import { Decimal } from '@/engine/decimal';
import type { Game } from '@/engine/game';
import type { BuyAmount } from '@/systems/purchase';
import type { UICtx } from './types';

export function resColor(game: Game, resId: string): string {
  return game.content.resourceById.get(resId)?.color ?? 'accent';
}
export function resName(game: Game, resId: string): string {
  return game.content.resourceById.get(resId)?.name ?? resId;
}
export function resUnit(game: Game, resId: string): string {
  return game.content.resourceById.get(resId)?.unit ?? resId;
}

export function dot(colorToken: string): HTMLElement {
  return h('span', { class: 'dotcolor', style: `background:var(--c-${colorToken})` });
}

/** A cost span that colors red if any component is unaffordable. */
export function costEl(game: Game, costs: { res: string; amount: Decimal }[]): HTMLElement {
  const parts = costs.map((c) => {
    const ok = game.res(c.res).gte(c.amount);
    return h('span', { class: ok ? 'ok' : 'no', style: ok ? '' : 'color:var(--err)' }, `${fmt(c.amount)} ${resUnit(game, c.res)}`);
  });
  const wrap = h('span', { class: 'br-cost' });
  parts.forEach((p, i) => {
    if (i > 0) wrap.appendChild(h('span', { style: 'color:var(--text-3)' }, ' + '));
    wrap.appendChild(p);
  });
  return wrap;
}

export function buyAmountSelector(ctx: UICtx): HTMLElement {
  const amounts: BuyAmount[] = [1, 10, 100, 'max'];
  const g = h('div', { class: 'btngroup' });
  for (const a of amounts) {
    g.appendChild(
      h(
        'button',
        {
          class: `btn sm ${ctx.buyAmount === a ? 'sel' : ''}`,
          onclick: () => ctx.setBuyAmount(a),
        },
        a === 'max' ? 'Max' : `×${a}`,
      ),
    );
  }
  return g;
}

export function kpi(label: string, value: string, sub?: string, iconName?: string, accent?: string): HTMLElement {
  return h(
    'div',
    { class: 'kpi' },
    h('div', { class: 'kpi-label' }, iconName ? icon(iconName, 12) : null, label),
    h('div', { class: 'kpi-value', style: accent ? `color:var(--c-${accent})` : '' }, value),
    sub ? h('div', { class: 'kpi-sub' }, sub) : null,
  );
}

export function meter(frac: number, cls = ''): HTMLElement {
  const pct = Math.max(0, Math.min(1, frac)) * 100;
  return h('div', { class: 'meter' }, h('div', { class: `fill ${cls}`, style: `width:${pct}%` }));
}

export function groupLabel(text: string, hint?: string): HTMLElement {
  return h('div', { class: 'grouplabel' }, text, hint ? h('span', { class: 'hint' }, hint) : null);
}

export function emptyState(iconName: string, title: string, sub: string): HTMLElement {
  return h(
    'div',
    { class: 'empty' },
    h('div', { class: 'emoji', style: 'color:var(--text-3)' }, icon(iconName, 32)),
    h('div', { class: 'et' }, title),
    h('div', { class: 'es' }, sub),
  );
}

export function withTip(el: HTMLElement, content: () => TipContent | HTMLElement | string | null): HTMLElement {
  return tip(el, content);
}

import {
  producerNextCost,
  producerBulkCost,
  producerMaxCount,
  generatorNextCost,
  generatorBulkCost,
  generatorMaxCount,
} from '@/systems/purchase';

export interface BuyPlan {
  count: number;
  cost: Decimal;
  costRes: string;
  affordable: boolean;
}

export function producerPlan(game: Game, id: string, amount: BuyAmount): BuyPlan {
  const def = game.content.producerById.get(id)!;
  const budget = game.res(def.costRes);
  let count = amount === 'max' ? producerMaxCount(def, game.state, game.computed, game.q) : amount;
  if (count < 1) count = 1; // show the next single purchase cost when unaffordable
  const cost = count === 1 ? producerNextCost(def, game.state, game.computed, game.q) : producerBulkCost(def, game.state, game.computed, game.q, count);
  return { count, cost, costRes: def.costRes, affordable: budget.gte(cost) };
}

export function generatorPlan(game: Game, id: string, amount: BuyAmount): BuyPlan {
  const def = game.content.generatorById.get(id)!;
  const budget = game.res(def.costRes);
  let count = amount === 'max' ? generatorMaxCount(def, game.state, game.computed, game.q) : amount;
  if (count < 1) count = 1;
  const cost = count === 1 ? generatorNextCost(def, game.state, game.computed, game.q) : generatorBulkCost(def, game.state, game.computed, game.q, count);
  return { count, cost, costRes: def.costRes, affordable: budget.gte(cost) };
}

export { fmt, fmtInt };
