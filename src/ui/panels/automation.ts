import { h } from '../dom';
import { icon } from '../icons';
import { tip } from '../tooltip';
import type { UICtx, PanelModule } from '../types';
import type { AutomationDef, AutomationConfigField } from '@/engine/types';
import { groupLabel, emptyState } from '../widgets';

function configField(ctx: UICtx, autoId: string, f: AutomationConfigField): HTMLElement {
  const { game } = ctx;
  const cur = game.state.automation[autoId]?.config?.[f.key] ?? f.default;
  const label = h('label', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:var(--fs-1);color:var(--text-1)' }, h('span', null, f.label));
  if (f.type === 'select') {
    const sel = h('select', { onchange: (e: Event) => ctx.game.setAutomationConfig(autoId, f.key, (e.target as HTMLSelectElement).value) }, ...(f.options ?? []).map((o) => h('option', { value: o.value, selected: String(cur) === o.value }, o.label)));
    label.appendChild(sel);
  } else if (f.type === 'number') {
    const inp = h('input', { type: 'number', value: String(cur), min: f.min, max: f.max, style: 'width:90px', onchange: (e: Event) => ctx.game.setAutomationConfig(autoId, f.key, Number((e.target as HTMLInputElement).value)) });
    label.appendChild(inp);
  }
  return label;
}

function automationCard(ctx: UICtx, def: AutomationDef): HTMLElement {
  const { game } = ctx;
  const enabled = game.state.automation[def.id]?.enabled ?? false;
  const sw = h('div', { class: `switch ${enabled ? 'on' : ''}`, role: 'switch', 'aria-checked': enabled, onclick: () => { game.toggleAutomation(def.id, !enabled); ctx.refresh(); } });
  const card = h(
    'div',
    { class: 'card hoverable' },
    h(
      'div',
      { style: 'display:flex;justify-content:space-between;align-items:center;gap:12px' },
      h('div', null, h('div', { style: 'font-weight:600;display:flex;align-items:center;gap:8px' }, icon('zap', 15), def.name), h('div', { style: 'color:var(--text-2);font-size:var(--fs-1);margin-top:2px' }, def.description)),
      sw,
    ),
  );
  if (def.config?.length) {
    const cfg = h('div', { style: 'margin-top:10px;display:grid;gap:8px;padding-top:10px;border-top:1px solid var(--border-0)' });
    for (const f of def.config) cfg.appendChild(configField(ctx, def.id, f));
    card.appendChild(cfg);
  }
  return card;
}

export const automationPanel: PanelModule = {
  meta: {
    id: 'automation',
    title: 'Automation',
    icon: 'cpu',
    group: 'advance',
    unlock: (g) =>
      g.content.processes.some((p) => g.computed.flags.has(p.autoFlag)) || g.content.automation.some((a) => g.computed.flags.has(a.requiresFlag)),
  },
  render(ctx) {
    const { game } = ctx;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'Automation'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Earned, not given. Each automation frees you from a loop you have already mastered, so your attention moves to the next system.'));

    // pipeline process automation
    const autoProcs = game.content.processes.filter((p) => game.computed.unlocked.has(p.id) && game.computed.flags.has(p.autoFlag));
    if (autoProcs.length) {
      panel.appendChild(groupLabel('Pipeline Stages'));
      const grid = h('div', { style: 'display:grid;gap:8px' });
      for (const p of autoProcs) {
        const auto = game.state.processes[p.id]?.auto ?? false;
        const alloc = game.state.processes[p.id]?.allocation ?? 1;
        const sw = h('div', { class: `switch ${auto ? 'on' : ''}`, onclick: () => { game.setProcessAuto(p.id, !auto); ctx.refresh(); } });
        const card = h(
          'div',
          { class: 'card' },
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, h('div', null, h('span', { style: 'font-weight:600' }, p.name), h('div', { style: 'color:var(--text-2);font-size:var(--fs-1)' }, auto ? 'Running continuously' : 'Paused — run manually in Workspace')), sw),
        );
        if (auto && p.tapSource) {
          card.appendChild(
            h('div', { class: 'alloc', style: 'margin-top:10px' }, h('span', { style: 'font-size:var(--fs-0);color:var(--text-2)' }, 'Allocation'), h('input', { type: 'range', min: 0, max: 100, value: String(Math.round(alloc * 100)), oninput: (e: Event) => { game.setProcessAllocation(p.id, Number((e.target as HTMLInputElement).value) / 100); } }), h('span', { class: 'pill' }, `${Math.round(alloc * 100)}%`)),
          );
        }
        grid.appendChild(card);
      }
      panel.appendChild(grid);
    }

    // agent automations
    const autos = game.content.automation.filter((a) => game.computed.flags.has(a.requiresFlag));
    if (autos.length) {
      panel.appendChild(groupLabel('Autobuyers & Agents'));
      const grid = h('div', { class: 'cards' });
      for (const a of autos.sort((x, y) => (x.order ?? 0) - (y.order ?? 0))) grid.appendChild(automationCard(ctx, a));
      panel.appendChild(grid);
    }

    if (!autoProcs.length && !autos.length) {
      panel.appendChild(emptyState('cpu', 'No automation unlocked yet', 'Research Continuous Integration in the R&D Pipeline to automate your first stage.'));
    }
    const tipEl = h('div', { style: 'margin-top:16px;color:var(--text-3);font-size:var(--fs-1)' }, icon('info', 13), ' Keystones and research unlock further automation — eventually autonomous agents run the whole loop.');
    tip(tipEl, () => ({ title: 'Tip' }));
    panel.appendChild(tipEl);
    return panel;
  },
};
