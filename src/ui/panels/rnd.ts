import { h } from '../dom';
import { icon } from '../icons';
import { tip } from '../tooltip';
import { fmt, fmtDuration } from '@/engine/format';
import type { UICtx, PanelModule } from '../types';
import type { ResearchDef } from '@/engine/types';
import { groupLabel, costEl, meter, emptyState, resUnit } from '../widgets';
import { researchCostResolved, canStartResearch } from '@/systems/purchase';
import { evalNum } from '@/systems/compute';

const CAT: Record<string, string> = {
  delivery: 'Delivery',
  automation: 'Automation',
  quality: 'Quality',
  rnd: 'Research',
  ai: 'Artificial Intelligence',
};

function researchRow(ctx: UICtx, def: ResearchDef): HTMLElement {
  const { game } = ctx;
  const done = game.state.research.completed[def.id] === true;
  const active = game.state.research.active?.id === def.id;
  const prereqOk = !def.requires || def.requires.every((r) => game.state.research.completed[r]);
  const costs = researchCostResolved(def, game.computed, game.q);
  const canStart = canStartResearch(def, game.state, game.computed, game.q);
  const durationMs = def.durationMs ? evalNum(def.durationMs, game.q).toNumber() : 0;

  const row = h('div', { class: `buyrow ${canStart ? 'affordable' : ''} ${done || prereqOk ? '' : 'locked'}`, style: '--rowaccent:var(--c-cyan)' });
  const main = h(
    'div',
    { class: 'br-main' },
    h('div', { class: 'br-title' }, done ? icon('checkCircle', 14) : prereqOk ? null : icon('lock', 13), def.name, done ? h('span', { class: 'chip', style: 'margin-left:6px' }, 'complete') : null),
    h('div', { class: 'br-desc' }, def.description),
    def.effectText ? h('div', { class: 'br-effect' }, def.effectText) : null,
  );
  if (active) {
    const total = durationMs || 1;
    const rem = game.state.research.active!.remainingMs;
    main.appendChild(h('div', { style: 'margin-top:8px' }, meter(1 - rem / total), h('div', { class: 'br-prod', style: 'margin-top:3px' }, `running · ${fmtDuration(Math.max(0, rem))} remaining`)));
  }
  row.appendChild(main);

  if (!done && !active) {
    const right = h('div', { class: 'br-right' });
    right.appendChild(costEl(game, costs));
    if (durationMs > 0) right.appendChild(h('div', { class: 'br-prod' }, `⏲ ${fmtDuration(durationMs)}`));
    right.appendChild(
      h('button', { class: 'btn primary sm', disabled: !canStart, onclick: () => { game.startResearch(def.id); ctx.refresh(); } }, 'Research'),
    );
    row.appendChild(right);
  }
  tip(row, () => ({
    title: def.name,
    desc: def.description,
    rows: [
      ...(def.requires ? [{ k: 'Requires', v: def.requires.map((r) => game.content.researchById.get(r)?.name ?? r).join(', ') }] : []),
      { k: 'Cost', v: costs.map((c) => `${fmt(c.amount)} ${resUnit(game, c.res)}`).join(' + ') },
      ...(durationMs ? [{ k: 'Duration', v: fmtDuration(durationMs) }] : []),
    ],
    footer: def.effectText,
    accent: 'cyan',
  }));
  return row;
}

export const rndPanel: PanelModule = {
  meta: {
    id: 'rnd',
    title: 'R&D Pipeline',
    icon: 'flask',
    group: 'optimize',
    unlock: (g) => g.lifetimeGt0('rp') || g.computed.unlocked.has('rp'),
    badge: (g) => (g.state.research.active ? '•' : g.content.research.some((r) => canStartResearch(r, g.state, g.computed, g.q)) ? '!' : null),
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'R&D Pipeline'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Spend Research Points on timed projects. This is how you unlock automation — from CI/CD to autonomous agents.'));

    const active = game.state.research.active;
    if (active) {
      const def = game.content.researchById.get(active.id);
      const total = def?.durationMs ? evalNum(def.durationMs, game.q).toNumber() : 1;
      panel.appendChild(
        h(
          'div',
          { class: 'card', style: 'border-left:3px solid var(--c-cyan);margin-bottom:12px' },
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, h('div', { style: 'font-weight:600' }, `Running: ${def?.name ?? active.id}`), h('span', { class: 'pill' }, `${fmtDuration(Math.max(0, active.remainingMs))} left`)),
          h('div', { style: 'margin-top:8px' }, meter(1 - active.remainingMs / total)),
        ),
      );
    }

    for (const cat of ['delivery', 'automation', 'quality', 'rnd', 'ai']) {
      const defs = game.content.research.filter((r) => r.category === cat && (game.computed.unlocked.has(r.id) || game.state.research.completed[r.id]));
      if (defs.length === 0) continue;
      panel.appendChild(groupLabel(CAT[cat] ?? cat));
      const grid = h('div', { style: 'display:grid;gap:8px' });
      for (const def of defs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) grid.appendChild(researchRow(ctx, def));
      panel.appendChild(grid);
    }
    if (!game.computed.unlocked.has('rp') && !game.lifetimeGt0('rp')) {
      panel.appendChild(emptyState('flask', 'No Research Points yet', 'Provision a Dev Workstation (Infrastructure) to start generating Research Points.'));
    }
    return panel;
  },
};
