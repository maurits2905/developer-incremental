import { h } from './dom';
import { icon } from './icons';
import { fmt, fmtDuration } from '@/engine/format';
import type { UICtx } from './types';
import type { OfflineReport } from '@/engine/offline';
import { resName, resUnit } from './widgets';

const KIND_ACCENT: Record<string, string> = {
  incident: 'red',
  opportunity: 'green',
  discovery: 'cyan',
  ambient: 'violet',
};

export function showEventModal(ctx: UICtx, eventId: string): void {
  const { game } = ctx;
  const def = game.content.eventById.get(eventId);
  if (!def) return;
  const accent = KIND_ACCENT[def.kind] ?? 'violet';
  const choices = h('div', { class: 'modal-body', style: 'display:grid;gap:8px' });
  for (const c of def.choices) {
    const available = !c.requires || c.requires(game.q);
    choices.appendChild(
      h(
        'button',
        {
          class: 'card hoverable',
          style: `text-align:left;cursor:pointer;${available ? '' : 'opacity:0.5;pointer-events:none'}`,
          onclick: () => { game.resolveEvent(c.id); ctx.closeModal(); },
        },
        h('div', { style: 'font-weight:600' }, c.label),
        h('div', { style: 'color:var(--text-2);font-size:var(--fs-1);margin-top:2px' }, c.description),
      ),
    );
  }
  const modal = h(
    'div',
    { class: 'modal', style: `border-top:3px solid var(--c-${accent})` },
    h(
      'div',
      { class: 'modal-head' },
      h('div', null, h('div', { class: 'mt', style: 'display:flex;align-items:center;gap:8px' }, icon(def.kind === 'incident' ? 'alertTriangle' : def.kind === 'opportunity' ? 'zap' : def.kind === 'discovery' ? 'search' : 'coffee', 18), def.title), h('div', { class: 'ms' }, def.body)),
      h('span', { class: 'chip', style: `color:var(--c-${accent})` }, def.kind),
    ),
    choices,
  );
  ctx.openModal(modal);
}

export function showOfflineModal(ctx: UICtx, report: OfflineReport): void {
  const { game } = ctx;
  const gains = report.gains.slice(0, 8);
  const body = h('div', { class: 'modal-body' });
  body.appendChild(
    h(
      'div',
      { style: 'display:flex;gap:12px;align-items:center;margin-bottom:12px' },
      h('div', { style: 'color:var(--accent-text)' }, icon('clock', 22)),
      h('div', null, h('div', { style: 'font-weight:600' }, `You were away for ${fmtDuration(report.elapsedMs)}`), h('div', { style: 'color:var(--text-2);font-size:var(--fs-1)' }, report.capped ? `Simulated the first ${fmtDuration(report.simulatedMs)} (offline cap).` : `Your CI kept running at ${Math.round(report.rate ? 100 : 0)}% while you were gone.`)),
    ),
  );
  if (gains.length) {
    const table = h('table', { class: 'dtable' });
    table.appendChild(h('tr', null, h('th', null, 'Resource'), h('th', null, 'Gained'), h('th', null, 'Now')));
    for (const g of gains) {
      table.appendChild(h('tr', null, h('td', null, resName(game, g.res)), h('td', { class: 'mono', style: 'color:var(--accent-text)' }, `+${fmt(g.delta)} ${resUnit(game, g.res)}`), h('td', { class: 'mono' }, fmt(g.after))));
    }
    body.appendChild(table);
  } else {
    body.appendChild(h('div', { style: 'color:var(--text-2)' }, 'No significant background production this time.'));
  }
  if (report.researchCompleted.length) {
    body.appendChild(h('div', { style: 'margin-top:10px;font-size:var(--fs-1);color:var(--text-1)' }, `Completed research: ${report.researchCompleted.map((r) => game.content.researchById.get(r)?.name ?? r).join(', ')}`));
  }
  const modal = h(
    'div',
    { class: 'modal', style: 'border-top:3px solid var(--accent)' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt' }, 'Background Processing'), h('div', { class: 'ms' }, 'A summary of what ran while you were away.'))),
    body,
    h('div', { class: 'modal-foot' }, h('button', { class: 'btn primary', onclick: () => ctx.closeModal() }, 'Resume work')),
  );
  ctx.openModal(modal);
}
