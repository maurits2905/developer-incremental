import { h } from '../dom';
import { tip } from '../tooltip';
import type { UICtx, PanelModule } from '../types';
import type { UpgradeDef } from '@/engine/types';
import { groupLabel, costEl, emptyState } from '../widgets';
import { upgradeCost, canAffordUpgrade } from '@/systems/purchase';

const CAT_LABEL: Record<string, string> = {
  editor: 'Editor & Tooling',
  quality: 'Quality & Testing',
  pipeline: 'Pipeline',
  optimization: 'Performance',
  career: 'Career Track (Reputation)',
  architecture: 'Architecture Perks',
  singularity: 'Singularity',
};

function upgradeRow(ctx: UICtx, def: UpgradeDef): HTMLElement {
  const { game } = ctx;
  const level = game.state.upgrades[def.id] ?? 0;
  const max = def.maxLevel ?? 1;
  const maxed = level >= max;
  const costs = upgradeCost(def, game.state, game.computed, game.q);
  const afford = !maxed && canAffordUpgrade(def, game.state, game.computed, game.q);
  const effect = typeof def.effectText === 'function' ? def.effectText(game.q) : def.effectText ?? '';

  const row = h('div', {
    class: `buyrow ${afford ? 'affordable' : ''} ${maxed ? '' : ''}`,
    style: '--rowaccent:var(--c-amber)',
    onclick: () => { if (afford) { game.buyUpgrade(def.id); ctx.refresh(); } },
  });
  row.appendChild(
    h(
      'div',
      { class: 'br-main' },
      h('div', { class: 'br-title' }, def.name, def.repeatable ? h('span', { class: 'count' }, `${level}/${max}`) : level > 0 ? h('span', { class: 'chip', style: 'margin-left:6px' }, 'owned') : null),
      h('div', { class: 'br-desc' }, def.description),
      effect ? h('div', { class: 'br-effect' }, effect) : null,
    ),
  );
  row.appendChild(
    maxed
      ? h('div', { class: 'br-right' }, h('span', { class: 'chip' }, 'MAX'))
      : h('div', { class: 'br-right' }, costEl(game, costs)),
  );
  tip(row, () => ({ title: def.name, desc: def.description, footer: effect, accent: 'amber' }));
  return row;
}

export const optimizePanel: PanelModule = {
  meta: {
    id: 'optimize',
    title: 'Optimizations',
    icon: 'bolt',
    group: 'optimize',
    unlock: (g) => g.content.upgrades.some((u) => g.computed.unlocked.has(u.id)),
    badge: (g) => g.content.upgrades.filter((u) => g.computed.unlocked.has(u.id) && (u.maxLevel ?? 1) > (g.state.upgrades[u.id] ?? 0) && canAffordUpgrade(u, g.state, g.computed, g.q)).length || null,
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'Optimizations'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'One-time and repeatable upgrades. Prestige-shop (Career / Architecture) optimizations persist across every reset.'));

    const cats = ['editor', 'quality', 'pipeline', 'optimization', 'career', 'architecture', 'singularity'];
    let anyShown = false;
    for (const cat of cats) {
      const defs = game.content.upgrades.filter((u) => u.category === cat && game.computed.unlocked.has(u.id));
      if (defs.length === 0) continue;
      anyShown = true;
      panel.appendChild(groupLabel(CAT_LABEL[cat] ?? cat));
      const grid = h('div', { style: 'display:grid;gap:8px' });
      for (const def of defs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) grid.appendChild(upgradeRow(ctx, def));
      panel.appendChild(grid);
    }
    if (!anyShown) panel.appendChild(emptyState('bolt', 'No optimizations available yet', 'Mint a few commits to unlock your first editor optimizations.'));
    return panel;
  },
};
