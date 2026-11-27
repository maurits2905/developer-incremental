import { h } from '../dom';
import { icon } from '../icons';
import type { UICtx, PanelModule } from '../types';
import type { ChallengeDef } from '@/engine/types';
import { emptyState } from '../widgets';

function challengeCard(ctx: UICtx, def: ChallengeDef): HTMLElement {
  const { game } = ctx;
  const active = game.state.challenge.active === def.id;
  const done = (game.state.challenge.completions[def.id] ?? 0) > 0;
  const met = active && def.goal(game.q);
  const otherActive = game.state.challenge.active !== null && !active;

  const card = h('div', { class: 'card', style: `border-left:3px solid var(--c-${done ? 'green' : active ? 'amber' : 'red'})` });
  card.appendChild(
    h(
      'div',
      { style: 'display:flex;justify-content:space-between;align-items:center' },
      h('div', { style: 'font-weight:650;display:flex;align-items:center;gap:8px' }, icon('target', 15), def.name),
      done ? h('span', { class: 'chip', style: 'color:var(--ok)' }, icon('check', 12), 'Cleared') : active ? h('span', { class: 'chip', style: 'color:var(--warn)' }, 'Active') : null,
    ),
  );
  card.appendChild(h('div', { style: 'color:var(--text-1);font-size:var(--fs-1);margin:8px 0' }, def.description));
  card.appendChild(h('div', { style: `font-size:var(--fs-1);margin-bottom:6px;color:${met ? 'var(--ok)' : 'var(--text-2)'}` }, icon('target', 12), ' Goal: ' + def.goalText));
  const rw = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px' });
  for (const r of def.rewardText) rw.appendChild(h('span', { class: 'chip', style: 'color:var(--accent-text)' }, r));
  card.appendChild(rw);

  if (active) {
    card.appendChild(h('button', { class: `btn ${met ? 'primary' : 'danger'} sm`, onclick: () => { game.exitChallenge(); ctx.refresh(); } }, met ? 'Claim & exit' : 'Abandon benchmark'));
  } else {
    card.appendChild(h('button', { class: 'btn sm', disabled: otherActive, onclick: () => confirmEnter(ctx, def) }, done ? 'Re-run' : 'Enter benchmark'));
  }
  return card;
}

function confirmEnter(ctx: UICtx, def: ChallengeDef): void {
  const modal = h(
    'div',
    { class: 'modal' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt' }, `Enter: ${def.name}`), h('div', { class: 'ms' }, 'Entering resets your current codebase layer (producers, infrastructure, optimizations) and applies the handicap. Skills, R&D and prestige currencies are kept.'))),
    h('div', { class: 'modal-foot' }, h('button', { class: 'btn', onclick: () => ctx.closeModal() }, 'Cancel'), h('button', { class: 'btn primary', onclick: () => { ctx.game.enterChallenge(def.id); ctx.closeModal(); ctx.open('workspace'); } }, 'Enter')),
  );
  ctx.openModal(modal);
}

export const benchmarksPanel: PanelModule = {
  meta: {
    id: 'benchmarks',
    title: 'Benchmarks',
    icon: 'target',
    group: 'meta',
    unlock: (g) => g.content.challenges.some((c) => !c.unlock || c.unlock(g.q)),
    alert: (g) => g.state.challenge.active !== null,
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'Benchmarks'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Optional constrained runs with modified rules. Clear the goal for a permanent reward. Only one benchmark can run at a time.'));
    const avail = game.content.challenges.filter((c) => !c.unlock || c.unlock(game.q));
    if (avail.length === 0) { panel.appendChild(emptyState('target', 'No benchmarks available', 'Benchmarks unlock as you progress — the first appears once your output grows.')); return panel; }
    const grid = h('div', { class: 'cards' });
    for (const def of avail.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) grid.appendChild(challengeCard(ctx, def));
    panel.appendChild(grid);
    return panel;
  },
};
