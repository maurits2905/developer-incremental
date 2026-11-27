import { h } from '../dom';
import { icon } from '../icons';
import type { UICtx, PanelModule } from '../types';
import type { ContractDef } from '@/engine/types';
import { emptyState } from '../widgets';

function contractCard(ctx: UICtx, def: ContractDef): HTMLElement {
  const { game } = ctx;
  const active = game.state.contracts.active[def.id] === true;
  const completed = (game.state.contracts.completed[def.id] ?? 0) > 0;
  const met = def.objective(game.q);

  const card = h('div', { class: 'card', style: `border-left:3px solid var(--c-${completed ? 'green' : active ? 'cyan' : 'violet'})` });
  card.appendChild(
    h(
      'div',
      { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px' },
      h('div', null, h('div', { style: 'font-weight:650;display:flex;align-items:center;gap:8px' }, icon('clipboard', 15), def.name), h('div', { style: 'color:var(--text-3);font-size:var(--fs-0);text-transform:uppercase;letter-spacing:0.04em' }, def.client)),
      completed ? h('span', { class: 'chip', style: 'color:var(--ok)' }, icon('check', 12), 'Delivered') : active ? h('span', { class: 'chip' }, 'Accepted') : null,
    ),
  );
  card.appendChild(h('div', { style: 'color:var(--text-1);font-size:var(--fs-1);margin:8px 0' }, def.description));
  const obj = h('div', { style: 'display:grid;gap:3px;margin-bottom:8px' });
  for (const o of def.objectiveText) obj.appendChild(h('div', { style: `font-size:var(--fs-1);color:${met ? 'var(--ok)' : 'var(--text-2)'}` }, icon(met ? 'checkCircle' : 'target', 12), ' ' + o));
  card.appendChild(obj);
  const rw = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px' });
  for (const r of def.rewardText) rw.appendChild(h('span', { class: 'chip', style: 'color:var(--accent-text)' }, r));
  card.appendChild(rw);

  if (!active && !completed) card.appendChild(h('button', { class: 'btn primary sm', onclick: () => { game.acceptContract(def.id); ctx.refresh(); } }, 'Accept work item'));
  else if (active && met) card.appendChild(h('div', { style: 'font-size:var(--fs-1);color:var(--ok)' }, 'Objective met — completing automatically…'));
  else if (active) card.appendChild(h('div', { style: 'font-size:var(--fs-1);color:var(--text-2)' }, 'In progress'));
  return card;
}

export const contractsPanel: PanelModule = {
  meta: {
    id: 'contracts',
    title: 'Work Items',
    icon: 'clipboard',
    group: 'meta',
    unlock: (g) => g.content.contracts.some((c) => !c.unlock || c.unlock(g.q)),
    badge: (g) => {
      const n = g.content.contracts.filter((c) => !g.state.contracts.active[c.id] && (g.state.contracts.completed[c.id] ?? 0) === 0 && (!c.unlock || c.unlock(g.q))).length;
      return n || null;
    },
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'Work Items'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Accept client work for unique one-off rewards. Objectives complete automatically once met.'));
    const avail = game.content.contracts.filter((c) => !c.unlock || c.unlock(game.q));
    if (avail.length === 0) { panel.appendChild(emptyState('clipboard', 'No work items yet', 'Work items appear as your project matures.')); return panel; }
    const grid = h('div', { class: 'cards' });
    for (const def of avail.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) grid.appendChild(contractCard(ctx, def));
    panel.appendChild(grid);
    return panel;
  },
};
