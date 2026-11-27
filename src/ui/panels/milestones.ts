import { h } from '../dom';
import { icon } from '../icons';
import { tip } from '../tooltip';
import type { PanelModule } from '../types';
import { kpi } from '../widgets';

export const milestonesPanel: PanelModule = {
  meta: {
    id: 'milestones',
    title: 'Milestones',
    icon: 'award',
    group: 'meta',
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    const total = game.content.achievements.length;
    const got = Object.keys(game.state.achievements).length;

    panel.appendChild(h('div', { class: 'section-title' }, 'Milestones'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Every milestone grants a small permanent production bonus. Some are secret — you will know them when you see them.'));
    const kpis = h('div', { class: 'kpis' });
    kpis.appendChild(kpi('Unlocked', `${got} / ${total}`, `${Math.round((got / total) * 100)}% complete`, 'award', 'gold'));
    kpis.appendChild(kpi('Production bonus', `+${Math.round(got * 2)}%`, 'from milestones', 'trendingUp', 'green'));
    panel.appendChild(kpis);

    const grid = h('div', { class: 'cards', style: 'grid-template-columns:repeat(auto-fill,minmax(230px,1fr))' });
    for (const a of game.content.achievements) {
      const unlocked = game.state.achievements[a.id] !== undefined;
      const secret = a.secret && !unlocked;
      const card = h(
        'div',
        { class: 'card', style: `opacity:${unlocked ? 1 : 0.6};${unlocked ? 'border-left:3px solid var(--c-gold)' : ''}` },
        h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('span', { style: `color:${unlocked ? 'var(--c-gold)' : 'var(--text-3)'}` }, icon(unlocked ? 'award' : secret ? 'lock' : 'target', 16)), h('span', { style: 'font-weight:600;font-size:var(--fs-2)' }, secret ? 'Secret Milestone' : a.name)),
        h('div', { style: 'color:var(--text-2);font-size:var(--fs-1);margin-top:4px' }, secret ? 'Keep exploring to reveal this one.' : unlocked ? a.description : a.hint ?? a.description),
      );
      tip(card, () => ({ title: secret ? '???' : a.name, desc: secret ? 'Hidden until unlocked.' : a.description, footer: unlocked ? `Unlocked ${new Date(game.state.achievements[a.id]!).toLocaleDateString()}` : 'Locked' }));
      grid.appendChild(card);
    }
    panel.appendChild(grid);
    return panel;
  },
};
