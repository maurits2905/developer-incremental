import { h } from '../dom';
import { icon } from '../icons';
import { fmt } from '@/engine/format';
import { ZERO } from '@/engine/decimal';
import type { UICtx, PanelModule } from '../types';
import type { PrestigeLayerDef, UpgradeDef } from '@/engine/types';
import { architectures } from '@/content';
import { groupLabel, costEl, resUnit } from '../widgets';
import { upgradeCost, canAffordUpgrade } from '@/systems/purchase';

function prestigeCard(ctx: UICtx, def: PrestigeLayerDef): HTMLElement {
  const { game } = ctx;
  const gain = game.prestigeGain(def.id);
  const can = game.canPrestige(def.id);
  const metaOwned = game.state.meta_currencies[def.currency] ?? ZERO;
  const count = game.state.prestige[def.id]?.count ?? 0;

  const card = h('div', { class: 'prestige-card', style: `--pcaccent:var(--c-${def.accent})` });
  card.appendChild(
    h(
      'div',
      { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px' },
      h('div', null, h('div', { style: 'display:flex;align-items:center;gap:8px;font-weight:650;font-size:var(--fs-4)' }, icon(def.icon, 18), def.name), h('div', { style: 'color:var(--text-2);font-size:var(--fs-1);margin-top:2px' }, `Performed ${count}× · ${fmt(metaOwned)} ${resUnit(game, def.currency)} banked`)),
      h('span', { class: 'chip' }, resUnit(game, def.currency)),
    ),
  );
  card.appendChild(h('div', { style: 'color:var(--text-1);font-size:var(--fs-1);margin:10px 0' }, def.description));
  card.appendChild(h('div', { style: 'font-size:var(--fs-0);color:var(--text-2);text-transform:uppercase;letter-spacing:0.05em' }, 'Reward now'));
  card.appendChild(h('div', { class: 'pc-gain' }, `+${fmt(gain)}`));

  const keeps = h('div', { class: 'pc-keeps' });
  for (const k of def.keepsText ?? []) {
    const isReset = k.toLowerCase().startsWith('resets');
    keeps.appendChild(h('div', { class: 'pc-keep' }, icon(isReset ? 'x' : 'check', 13, ), h('span', { style: isReset ? 'color:var(--text-2)' : '' }, k)));
  }
  card.appendChild(keeps);

  const btn = h('button', { class: 'btn primary', style: 'width:100%;justify-content:center;margin-top:6px', disabled: !can, onclick: () => tryPrestige(ctx, def) }, icon(def.icon, 15), can ? def.actionLabel : 'Requirement not met');
  card.appendChild(btn);
  return card;
}

function tryPrestige(ctx: UICtx, def: PrestigeLayerDef): void {
  const { game } = ctx;
  const gain = game.prestigeGain(def.id);
  if (!game.state.settings.confirmPrestige) {
    game.performPrestige(def.id);
    ctx.refresh();
    return;
  }
  const modal = h(
    'div',
    { class: 'modal' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt' }, def.actionLabel), h('div', { class: 'ms' }, `This will reset the listed progress in exchange for ${fmt(gain)} ${resUnit(game, def.currency)}.`))),
    h('div', { class: 'modal-body' }, h('div', { class: 'pc-keeps' }, ...(def.keepsText ?? []).map((k) => h('div', { class: 'pc-keep' }, icon(k.toLowerCase().startsWith('resets') ? 'x' : 'check', 13), k)))),
    h(
      'div',
      { class: 'modal-foot' },
      h('button', { class: 'btn', onclick: () => ctx.closeModal() }, 'Cancel'),
      h('button', { class: 'btn primary', onclick: () => { game.performPrestige(def.id); ctx.closeModal(); ctx.refresh(); } }, def.actionLabel),
    ),
  );
  ctx.openModal(modal);
}

function shopRow(ctx: UICtx, def: UpgradeDef): HTMLElement {
  const { game } = ctx;
  const level = game.state.upgrades[def.id] ?? 0;
  const max = def.maxLevel ?? 1;
  const maxed = level >= max;
  const costs = upgradeCost(def, game.state, game.computed, game.q);
  const afford = !maxed && canAffordUpgrade(def, game.state, game.computed, game.q);
  const effect = typeof def.effectText === 'function' ? def.effectText(game.q) : def.effectText ?? '';
  const accent = def.category === 'architecture' ? 'magenta' : def.category === 'singularity' ? 'iris' : 'gold';
  const row = h('div', { class: `buyrow ${afford ? 'affordable' : ''}`, style: `--rowaccent:var(--c-${accent})`, onclick: () => { if (afford) { game.buyUpgrade(def.id); ctx.refresh(); } } });
  row.appendChild(h('div', { class: 'br-main' }, h('div', { class: 'br-title' }, def.name, def.repeatable ? h('span', { class: 'count' }, `${level}/${max}`) : level > 0 ? h('span', { class: 'chip', style: 'margin-left:6px' }, 'owned') : null), h('div', { class: 'br-desc' }, def.description), effect ? h('div', { class: 'br-effect' }, effect) : null));
  row.appendChild(maxed ? h('div', { class: 'br-right' }, h('span', { class: 'chip' }, 'MAX')) : h('div', { class: 'br-right' }, costEl(game, costs)));
  return row;
}

export const prestigePanel: PanelModule = {
  meta: {
    id: 'prestige',
    title: 'Releases',
    icon: 'tag',
    group: 'advance',
    unlock: (g) => g.content.prestige.some((p) => g.computed.unlocked.has(p.id)),
    badge: (g) => (g.content.prestige.some((p) => g.canPrestige(p.id) && g.prestigeGain(p.id).gt(0)) ? '!' : null),
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    const era = game.content.eras.find((e) => e.index === game.computed.era);
    panel.appendChild(h('div', { class: 'era-banner' }, h('span', { class: 'era-ic' }, icon('layers', 18)), h('div', null, h('div', { class: 'era-name' }, `Era ${game.computed.era}: ${era?.name ?? ''}`), h('div', { class: 'era-tag' }, era?.tagline ?? ''))));

    panel.appendChild(h('div', { class: 'section-title' }, 'Prestige'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Reset mastered systems for permanent power. Each layer resets more and unlocks a new one — and your skills and milestones always carry over.'));

    const cards = h('div', { style: 'display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(320px,1fr))' });
    let anyLayer = false;
    for (const def of game.content.prestige.sort((a, b) => a.order - b.order)) {
      if (game.computed.unlocked.has(def.id)) { cards.appendChild(prestigeCard(ctx, def)); anyLayer = true; }
    }
    if (anyLayer) panel.appendChild(cards);
    else panel.appendChild(h('div', { class: 'locked-note', style: 'margin:12px 0' }, 'Keep shipping — your first Major Release unlocks once you have accumulated enough Compute Credits.'));

    // architecture choice (after a migration, until chosen)
    const migrated = (game.state.prestige['migrate']?.count ?? 0) >= 1;
    if (migrated) {
      const chosen = architectures.find((a) => game.state.flags[a.flag]);
      panel.appendChild(groupLabel('Architecture Paradigm', chosen ? 'active until your next migration' : 'choose one — it reshapes production'));
      const grid = h('div', { class: 'arch-grid' });
      for (const a of architectures) {
        const isChosen = game.state.flags[a.flag] === true;
        const disabled = !!chosen && !isChosen;
        grid.appendChild(
          h(
            'div',
            { class: `arch-card ${isChosen ? 'chosen' : ''} ${disabled ? 'disabled' : ''}`, style: `--acc:var(--c-${a.accent})`, onclick: () => { if (!chosen) { game.chooseArchitecture(a.flag); ctx.refresh(); } } },
            h('div', { style: 'display:flex;align-items:center;gap:8px;font-weight:600' }, icon(a.icon, 16), a.name),
            h('div', { style: 'color:var(--text-2);font-size:var(--fs-1);margin:6px 0' }, a.description),
            h('div', { style: `font-family:var(--font-mono);font-size:var(--fs-0);color:var(--c-${a.accent})` }, a.effectText),
          ),
        );
      }
      panel.appendChild(grid);
    }

    // prestige shop
    const careerUps = game.content.upgrades.filter((u) => u.category === 'career' && game.computed.unlocked.has(u.id));
    const archUps = game.content.upgrades.filter((u) => u.category === 'architecture' && game.computed.unlocked.has(u.id));
    if (careerUps.length) {
      panel.appendChild(groupLabel('Career Track', 'permanent — persists across every reset'));
      const g = h('div', { style: 'display:grid;gap:8px' });
      for (const u of careerUps) g.appendChild(shopRow(ctx, u));
      panel.appendChild(g);
    }
    if (archUps.length) {
      panel.appendChild(groupLabel('Architecture Perks', 'permanent'));
      const g = h('div', { style: 'display:grid;gap:8px' });
      for (const u of archUps) g.appendChild(shopRow(ctx, u));
      panel.appendChild(g);
    }
    const singUps = game.content.upgrades.filter((u) => u.category === 'singularity' && game.computed.unlocked.has(u.id));
    if (singUps.length) {
      panel.appendChild(groupLabel('Singularity', 'the Autonomous era — permanent'));
      const g = h('div', { style: 'display:grid;gap:8px' });
      for (const u of singUps) g.appendChild(shopRow(ctx, u));
      panel.appendChild(g);
    }
    return panel;
  },
};
