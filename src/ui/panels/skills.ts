import { h } from '../dom';
import { icon } from '../icons';
import { tip } from '../tooltip';
import type { UICtx, PanelModule } from '../types';
import type { SkillNodeDef } from '@/engine/types';
import { emptyState } from '../widgets';
import { skillCost, canBuySkill } from '@/systems/purchase';

let activeTree = 'eng';

const COLW = 160;
const ROWH = 116;
const PADX = 84;
const PADY = 64;

function nodePos(n: SkillNodeDef): { x: number; y: number } {
  return { x: n.pos.x * COLW + PADX, y: n.pos.y * ROWH + PADY };
}

function nodeState(ctx: UICtx, n: SkillNodeDef): 'owned' | 'available' | 'excluded' | 'locked' {
  const { game } = ctx;
  const level = game.state.skills[n.id] ?? 0;
  if (level > 0) return 'owned';
  if (n.exclusiveWith?.some((e) => (game.state.skills[e] ?? 0) > 0)) return 'excluded';
  if (canBuySkill(n, game.state, game.computed, game.q)) return 'available';
  return 'locked';
}

function buildTree(ctx: UICtx, treeId: string): HTMLElement {
  const { game } = ctx;
  const tree = game.content.skillTreeById.get(treeId)!;
  const nodes = game.content.skills.filter((s) => s.tree === treeId);
  const maxX = Math.max(...nodes.map((n) => n.pos.x)) * COLW + PADX * 2;
  const maxY = Math.max(...nodes.map((n) => n.pos.y)) * ROWH + PADY * 2;

  const wrap = h('div', { class: 'tree-wrap', style: `--treeaccent:var(--c-${tree.accent})` });
  const canvas = h('div', { class: 'tree-canvas', style: `width:${maxX}px;height:${maxY}px` });

  // edges
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'tree-svg');
  svg.setAttribute('viewBox', `0 0 ${maxX} ${maxY}`);
  for (const n of nodes) {
    if (!n.requires) continue;
    const to = nodePos(n);
    for (const reqId of n.requires) {
      const parent = game.content.skillById.get(reqId);
      if (!parent || parent.tree !== treeId) continue;
      const from = nodePos(parent);
      const owned = (game.state.skills[n.id] ?? 0) > 0;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const midY = (from.y + to.y) / 2;
      path.setAttribute('d', `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`);
      path.setAttribute('class', `tree-edge ${owned ? 'active' : ''}`);
      svg.appendChild(path);
    }
  }
  canvas.appendChild(svg as unknown as Node);

  // nodes
  for (const n of nodes) {
    if (n.unlock && !n.unlock(game.q) && (game.state.skills[n.id] ?? 0) === 0) {
      // keep hidden nodes out until unlocked (secret depth)
      continue;
    }
    const st = nodeState(ctx, n);
    const pos = nodePos(n);
    const level = game.state.skills[n.id] ?? 0;
    const cost = skillCost(n, game.state, game.q);
    const node = h(
      'div',
      {
        class: `node ${n.kind ?? 'normal'} ${st}`,
        style: `left:${pos.x}px;top:${pos.y}px`,
        onclick: () => {
          if (st === 'available') { game.buySkill(n.id); ctx.refresh(); }
        },
      },
      n.kind && n.kind !== 'normal' ? h('div', { class: 'n-kind' }, n.kind) : null,
      h('div', { class: 'n-name' }, n.name),
      h('div', { class: 'n-cost' }, st === 'owned' ? (n.maxLevel && n.maxLevel > 1 ? `lvl ${level}/${n.maxLevel}` : '✓ learned') : `${cost} SP`),
    );
    tip(node, () => ({
      title: n.name + (n.kind && n.kind !== 'normal' ? ` · ${n.kind}` : ''),
      desc: n.description,
      rows: [
        ...(st !== 'owned' ? [{ k: 'Cost', v: `${cost} SP` }] : []),
        ...(n.exclusiveWith ? [{ k: 'Excludes', v: n.exclusiveWith.map((e) => game.content.skillById.get(e)?.name ?? e).join(', ') }] : []),
      ],
      footer: typeof n.effectText === 'function' ? n.effectText(game.q) : n.effectText,
      accent: tree.accent,
    }));
    canvas.appendChild(node);
  }
  wrap.appendChild(canvas);
  return wrap;
}

export const skillsPanel: PanelModule = {
  meta: {
    id: 'skills',
    title: 'Architecture',
    icon: 'sparkles',
    group: 'advance',
    unlock: (g) => g.content.skillTrees.some((t) => !t.unlock || t.unlock(g.q)),
    badge: (g) => (g.computed.skillPointsAvailable > 0 ? g.computed.skillPointsAvailable : null),
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel panel-wide' });
    const sp = game.computed.skillPointsAvailable;

    panel.appendChild(
      h(
        'div',
        { class: 'panel-header' },
        h('div', null, h('div', { class: 'section-title' }, 'Architecture Configuration'), h('div', { class: 'section-sub' }, 'Spend Skill Points (earned from Engineering Grade) on specializations. Keystones and exclusive choices define your build.')),
        h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('span', { class: 'chip', style: 'font-size:var(--fs-1)' }, icon('sparkles', 13), `${sp} SP available`), h('button', { class: 'btn sm danger', onclick: () => confirmRespec(ctx) }, 'Respec')),
      ),
    );

    // tree tabs
    const tabs = h('div', { class: 'tree-tabs' });
    for (const t of game.content.skillTrees) {
      const unlocked = !t.unlock || t.unlock(game.q);
      const spent = game.content.skills.filter((s) => s.tree === t.id).reduce((a, s) => a + ((game.state.skills[s.id] ?? 0) > 0 ? 1 : 0), 0);
      const total = game.content.skills.filter((s) => s.tree === t.id).length;
      const tabEl = h(
        'div',
        {
          class: `tree-tab ${activeTree === t.id ? 'active' : ''}`,
          style: `--treeaccent:var(--c-${t.accent})`,
          onclick: () => { if (unlocked) { activeTree = t.id; ctx.refresh(); } },
        },
        icon(t.icon, 15),
        unlocked ? t.name : 'Locked',
        h('span', { class: 'pill', style: 'margin-left:4px' }, unlocked ? `${spent}/${total}` : icon('lock', 11)),
      );
      tabs.appendChild(tabEl);
    }
    panel.appendChild(tabs);

    const current = game.content.skillTreeById.get(activeTree);
    if (!current || (current.unlock && !current.unlock(game.q))) {
      activeTree = game.content.skillTrees.find((t) => !t.unlock || t.unlock(game.q))?.id ?? 'eng';
    }
    const treeDef = game.content.skillTreeById.get(activeTree)!;
    if (treeDef.unlock && !treeDef.unlock(game.q)) {
      panel.appendChild(emptyState('lock', `${treeDef.name} is locked`, treeDef.description));
    } else {
      panel.appendChild(h('div', { style: 'color:var(--text-2);font-size:var(--fs-1);margin-bottom:10px' }, treeDef.description));
      panel.appendChild(buildTree(ctx, activeTree));
    }
    return panel;
  },
};

function confirmRespec(ctx: UICtx): void {
  const modal = h(
    'div',
    { class: 'modal' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt' }, 'Respec skill tree'), h('div', { class: 'ms' }, `Refund all points in ${ctx.game.content.skillTreeById.get(activeTree)?.name}? You can reallocate them freely.`))),
    h(
      'div',
      { class: 'modal-foot' },
      h('button', { class: 'btn', onclick: () => ctx.closeModal() }, 'Cancel'),
      h('button', { class: 'btn danger', onclick: () => { ctx.game.respec(activeTree); ctx.closeModal(); ctx.refresh(); } }, 'Respec this tree'),
    ),
  );
  ctx.openModal(modal);
}
