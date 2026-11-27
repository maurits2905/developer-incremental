import { h } from '../dom';
import { tip } from '../tooltip';
import { fmt, fmtRate } from '@/engine/format';
import { ZERO } from '@/engine/decimal';
import type { UICtx, PanelModule } from '../types';
import type { GeneratorDef } from '@/engine/types';
import { buyAmountSelector, kpi, generatorPlan, resUnit, emptyState } from '../widgets';
import { lockedTeaser } from './workspace';

function infraRow(ctx: UICtx, def: GeneratorDef): HTMLElement {
  const { game } = ctx;
  const n = game.state.generators[def.id] ?? 0;
  const plan = generatorPlan(game, def.id, ctx.buyAmount);
  const affordable = plan.affordable;
  const base = typeof def.baseOutput === 'number' ? def.baseOutput : 0;
  const ownContribution = game.computed.globalMult.mul(base * n);

  const row = h('div', {
    class: `buyrow ${affordable ? 'affordable' : ''}`,
    style: '--rowaccent:var(--c-blue)',
    onclick: () => { if (affordable) { game.buyGenerator(def.id, ctx.buyAmount); ctx.refresh(); } },
  });
  row.appendChild(
    h(
      'div',
      { class: 'br-main' },
      h('div', { class: 'br-title' }, def.name, h('span', { class: 'count' }, `×${n}`)),
      h('div', { class: 'br-desc' }, def.description),
      n > 0 ? h('div', { class: 'br-effect' }, `contributing ${fmtRate(ownContribution)} ${resUnit(game, def.outputRes)}`) : null,
    ),
  );
  row.appendChild(
    h(
      'div',
      { class: 'br-right' },
      h('div', { class: `br-cost ${plan.affordable ? 'ok' : 'no'}` }, `${fmt(plan.cost)} ${resUnit(game, plan.costRes)}${plan.count > 1 ? ` ·×${plan.count}` : ''}`),
      h('div', { class: 'br-prod' }, `+${fmt(base, 2)} ${resUnit(game, def.outputRes)}/ea`),
    ),
  );
  tip(row, () => ({
    title: def.name,
    desc: def.description,
    rows: [
      { k: 'Owned', v: `×${n}` },
      { k: `Cost (×${plan.count})`, v: `${fmt(plan.cost)} ${resUnit(game, plan.costRes)}` },
    ],
    accent: 'blue',
  }));
  return row;
}

export const infraPanel: PanelModule = {
  meta: {
    id: 'infra',
    title: 'Infrastructure',
    icon: 'server',
    group: 'build',
    unlock: (g) => g.content.generators.some((x) => g.computed.unlocked.has(x.id)) || g.lifetimeGt0('cc'),
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(
      h(
        'div',
        { class: 'panel-header' },
        h('div', null, h('div', { class: 'section-title' }, 'Infrastructure'), h('div', { class: 'section-sub' }, 'Reinvest Compute Credits into servers that generate Research Points and amplify production.')),
        buyAmountSelector(ctx),
      ),
    );
    const kpis = h('div', { class: 'kpis' });
    kpis.appendChild(kpi('Research Points', fmt(game.res('rp')), fmtRate(game.computed.rates['rp'] ?? ZERO), 'flask', 'cyan'));
    kpis.appendChild(kpi('Infrastructure', String(game.q.totalGenerators()), 'total units', 'server', 'blue'));
    kpis.appendChild(kpi('Compute Credits', fmt(game.res('cc')), fmtRate(game.computed.rates['cc'] ?? ZERO), 'dollar', 'green'));
    panel.appendChild(kpis);

    const list = h('div', { style: 'display:grid;gap:8px' });
    let shownLocked = false;
    let any = false;
    for (const def of game.content.generators) {
      if (game.computed.unlocked.has(def.id)) { list.appendChild(infraRow(ctx, def)); any = true; }
      else if (!shownLocked) { shownLocked = true; list.appendChild(lockedTeaser(def.name, 'Infrastructure', 'blue')); }
    }
    if (!any) panel.appendChild(emptyState('server', 'No infrastructure yet', 'Ship a few deploys to earn Compute Credits, then provision your first Dev Workstation.'));
    else panel.appendChild(list);
    return panel;
  },
};
