import { h } from '../dom';
import { icon } from '../icons';
import { tip } from '../tooltip';
import { fmt, fmtRate } from '@/engine/format';
import { ZERO } from '@/engine/decimal';
import type { UICtx, PanelModule } from '../types';
import type { ProducerDef, ProcessDef } from '@/engine/types';
import { buyAmountSelector, kpi, groupLabel, producerPlan, resUnit } from '../widgets';

function producerRow(ctx: UICtx, def: ProducerDef): HTMLElement {
  const { game } = ctx;
  const unlocked = game.computed.unlocked.has(def.id);
  const owned = game.state.producers[def.id]?.purchased ?? 0;
  const flow = game.computed.producerFlow[def.id] ?? ZERO;
  const lower = game.content.producersByTier[def.tier - 2];
  const producesName = def.tier <= 1 ? 'LoC' : (lower?.name ?? 'LoC') + 's';
  const plan = producerPlan(game, def.id, ctx.buyAmount);
  const affordable = unlocked && plan.affordable;

  const row = h('div', {
    class: `buyrow ${affordable ? 'affordable' : ''} ${unlocked ? '' : 'locked'}`,
    style: `--rowaccent:var(--c-${def.accent ?? 'accent'})`,
    onclick: () => {
      if (affordable) {
        game.buyProducer(def.id, ctx.buyAmount);
        ctx.refresh();
      }
    },
  });

  const main = h(
    'div',
    { class: 'br-main' },
    h('div', { class: 'br-title' }, def.name, h('span', { class: 'count' }, `×${owned}`)),
    h('div', { class: 'br-desc' }, def.description),
    unlocked && flow.gt(0) ? h('div', { class: 'br-effect' }, `producing ${fmtRate(flow)} ${producesName}`) : null,
  );
  const right = h(
    'div',
    { class: 'br-right' },
    h('div', { class: `br-cost ${plan.affordable ? 'ok' : 'no'}` }, plan.count > 1 ? `${fmt(plan.cost)} ${resUnit(game, plan.costRes)} ·×${plan.count}` : `${fmt(plan.cost)} ${resUnit(game, plan.costRes)}`),
    h('div', { class: 'br-prod' }, def.tier <= 1 ? `+${fmt(game.computed.producerOut[def.id] ?? ZERO, 3)}/unit` : `tier ${def.tier}`),
  );
  row.appendChild(main);
  row.appendChild(right);

  tip(row, () => ({
    title: `${def.name} · tier ${def.tier}`,
    desc: def.description,
    rows: [
      { k: 'Owned', v: `×${owned}` },
      { k: 'Output / unit', v: `${fmt(game.computed.producerOut[def.id] ?? ZERO, 3)} ${producesName}/s` },
      { k: 'Total output', v: `${fmtRate(flow)} ${producesName}` },
      { k: `Cost (×${plan.count})`, v: `${fmt(plan.cost)} ${resUnit(game, plan.costRes)}` },
    ],
    accent: def.accent,
  }));
  return row;
}

function processRow(ctx: UICtx, def: ProcessDef): HTMLElement {
  const { game } = ctx;
  const io = game.computed.processIO[def.id];
  const auto = game.state.processes[def.id]?.auto ?? false;
  const canAuto = game.computed.flags.has(def.autoFlag);
  const gross = def.tapSource ? game.computed.gross[def.tapSource] ?? ZERO : ZERO;
  const outPreview = io
    ? io.outputs
        .map((o) => {
          const per = def.tapSource ? io.cap.mul(gross).mul(o.per) : io.cap.mul(o.per);
          const q = def.scaleByQuality ? game.computed.quality : 1;
          return `${fmtRate(per.mul(q))} ${resUnit(game, o.res)}`;
        })
        .join(', ')
    : '';
  const inPreview = io && io.inputs.length ? 'consumes ' + io.inputs.map((i) => resUnit(game, i.res)).join(', ') : def.tapSource ? `from ${resUnit(game, def.tapSource)} output` : '';

  const controls = h('div', { class: 'br-right', style: 'gap:8px' });
  if (canAuto) {
    const sw = h('div', { class: `switch ${auto ? 'on' : ''}`, role: 'switch', 'aria-checked': auto, onclick: () => { game.setProcessAuto(def.id, !auto); ctx.refresh(); } });
    tip(sw, () => ({ title: auto ? 'Automated — running continuously' : 'Enable automation' }));
    controls.appendChild(h('div', { style: 'display:flex;align-items:center;gap:6px;font-size:var(--fs-0);color:var(--text-2)' }, auto ? 'AUTO' : 'MANUAL', sw));
  }
  if (!auto) {
    controls.appendChild(
      h('button', { class: 'btn primary sm', onclick: () => { game.runProcessManual(def.id); ctx.refresh(); } }, icon('play', 13), def.verb),
    );
  }

  const row = h(
    'div',
    { class: 'buyrow', style: `--rowaccent:var(--c-${def.accent ?? 'accent'})` },
    h(
      'div',
      { class: 'br-main' },
      h('div', { class: 'br-title' }, def.name, auto ? h('span', { class: 'chip', style: 'margin-left:6px' }, h('span', { class: 'd', style: 'background:var(--ok)' }), 'live') : null),
      h('div', { class: 'br-desc' }, def.description),
      h('div', { class: 'br-effect' }, outPreview ? `${auto ? '' : 'per ' + def.verb.toLowerCase() + ': '}${outPreview}` : ''),
      h('div', { class: 'br-prod', style: 'margin-top:2px' }, inPreview),
    ),
    controls,
  );
  return row;
}

export const workspacePanel: PanelModule = {
  meta: { id: 'workspace', title: 'Workspace', icon: 'braces', group: 'build' },
  render(ctx) {
    const { game } = ctx;
    const c = game.computed;
    const panel = h('div', { class: 'panel' });

    panel.appendChild(
      h(
        'div',
        { class: 'panel-header' },
        h('div', null, h('div', { class: 'section-title' }, 'Workspace'), h('div', { class: 'section-sub' }, 'Write code, grow the metaprogramming tower, and ship it down the pipeline.')),
        h('div', { style: 'display:flex;gap:8px;align-items:center' }, buyAmountSelector(ctx)),
      ),
    );

    // KPIs
    const kpis = h('div', { class: 'kpis' });
    kpis.appendChild(kpi('Lines of Code', fmt(game.res('loc')), `${fmtRate(c.gross['loc'] ?? ZERO)}`, 'code', 'accent'));
    if (game.computed.unlocked.has('commits')) kpis.appendChild(kpi('Commits', fmt(game.res('commits')), fmtRate(c.rates['commits'] ?? ZERO), 'gitCommit', 'violet'));
    if (game.computed.unlocked.has('cc')) kpis.appendChild(kpi('Compute Credits', fmt(game.res('cc')), fmtRate(c.rates['cc'] ?? ZERO), 'dollar', 'green'));
    kpis.appendChild(kpi('Code Quality', `×${fmt(c.quality, 2)}`, undefined, 'checkCircle', 'teal'));
    if (game.res('debt').gt(0)) kpis.appendChild(kpi('Technical Debt', fmt(game.res('debt')), `−${Math.round(c.debtPenalty * 100)}% throughput`, 'bug', c.debtPenalty > 0.3 ? 'red' : 'amber'));
    panel.appendChild(kpis);

    // manual code
    const clickVal = game.clickValue();
    const codeCard = h(
      'div',
      { class: 'card', style: 'display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:8px' },
      h('div', null, h('div', { style: 'font-weight:600' }, 'Write code by hand'), h('div', { style: 'color:var(--text-2);font-size:var(--fs-1)' }, `Each keystroke adds ${fmt(clickVal)} LoC. Active play outpaces idle.`)),
      h('button', { class: 'btn primary', style: 'padding:10px 20px;font-size:var(--fs-3)', onclick: () => { game.writeCode(); ctx.refresh(); } }, icon('braces', 16), `Write Code  +${fmt(clickVal)}`),
    );
    panel.appendChild(codeCard);

    // tower
    panel.appendChild(groupLabel('Metaprogramming Tower', 'each tier builds the one below it'));
    const tower = h('div', { style: 'display:grid;gap:8px' });
    const sortedProducers = [...game.content.producersByTier];
    let shownLocked = false;
    for (const def of sortedProducers) {
      if (game.computed.unlocked.has(def.id)) tower.appendChild(producerRow(ctx, def));
      else if (!shownLocked) {
        shownLocked = true;
        tower.appendChild(lockedTeaser(def.name, 'Metaprogramming tier', def.accent ?? 'accent'));
      }
    }
    panel.appendChild(tower);

    // pipeline
    const anyProc = game.content.processes.some((p) => game.computed.unlocked.has(p.id));
    if (anyProc) {
      panel.appendChild(groupLabel('CI/CD Pipeline', 'convert code output into shipped value'));
      const pipe = h('div', { style: 'display:grid;gap:8px' });
      for (const def of game.content.processes) if (game.computed.unlocked.has(def.id)) pipe.appendChild(processRow(ctx, def));
      panel.appendChild(pipe);
    }

    return panel;
  },
};

export function lockedTeaser(name: string, kind: string, accent: string): HTMLElement {
  return h(
    'div',
    { class: 'buyrow locked', style: `--rowaccent:var(--c-${accent})` },
    h('div', { class: 'br-main' }, h('div', { class: 'br-title' }, icon('lock', 13), `${name}`), h('div', { class: 'br-desc' }, `${kind} — keep progressing to unlock.`)),
  );
}
