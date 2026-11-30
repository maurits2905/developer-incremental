import { h } from '../dom';
import { fmt, fmtDuration, fmtPct } from '@/engine/format';
import { ZERO } from '@/engine/decimal';
import type { UICtx, PanelModule } from '../types';
import { kpi, groupLabel } from '../widgets';

const samples: { loc: number; cc: number }[] = [];
let lastSample = 0;

function pushSample(ctx: UICtx): void {
  const now = performance.now();
  if (now - lastSample < 1000) return;
  lastSample = now;
  samples.push({
    loc: (ctx.game.computed.gross['loc'] ?? ZERO).add(1).log10().toNumber(),
    cc: (ctx.game.computed.rates['cc'] ?? ZERO).add(1).log10().toNumber(),
  });
  while (samples.length > 120) samples.shift();
}

function drawChart(canvas: HTMLCanvasElement): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  // Fixed backing-store size (CSS scales it to 100%); drawn synchronously so it
  // is ready before insertion and never flickers under DOM morphing.
  const w = canvas.width;
  const hgt = canvas.height;
  g.clearRect(0, 0, w, hgt);
  const style = getComputedStyle(document.documentElement);
  const grid = style.getPropertyValue('--chart-grid').trim() || 'rgba(255,255,255,0.06)';
  const accent = style.getPropertyValue('--accent').trim() || '#2ea043';
  const blue = style.getPropertyValue('--c-green').trim() || '#3fb950';
  // grid
  g.strokeStyle = grid;
  g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = (i / 4) * (hgt - 20) + 10;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  if (samples.length < 2) return;
  const maxv = Math.max(...samples.map((s) => Math.max(s.loc, s.cc)), 1);
  const line = (key: 'loc' | 'cc', color: string) => {
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    g.beginPath();
    samples.forEach((s, i) => {
      const x = (i / (samples.length - 1)) * w;
      const y = hgt - 12 - (s[key] / maxv) * (hgt - 24);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.stroke();
  };
  line('loc', accent);
  line('cc', blue);
}

export const statsPanel: PanelModule = {
  meta: { id: 'stats', title: 'Telemetry', icon: 'gauge', group: 'meta' },
  render(ctx) {
    const { game } = ctx;
    pushSample(ctx);
    const c = game.computed;
    const s = game.state.stats;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'Telemetry'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Live metrics and lifetime statistics for this workspace.'));

    const kpis = h('div', { class: 'kpis' });
    kpis.appendChild(kpi('Uptime', fmtDuration(game.state.meta.playtimeMs), 'this save', 'clock'));
    kpis.appendChild(kpi('Global production', `×${fmt(c.globalMult)}`, undefined, 'trendingUp', 'green'));
    kpis.appendChild(kpi('Run time', fmtDuration(game.q.runTimeMs()), 'since last release', 'refresh'));
    kpis.appendChild(kpi('Keystrokes', fmt(s['clicks'] ?? 0), 'lines written by hand', 'braces'));
    panel.appendChild(kpis);

    // chart
    panel.appendChild(groupLabel('Throughput (log scale)', 'LoC/s · CC/s'));
    const canvas = document.createElement('canvas');
    canvas.className = 'chart';
    canvas.width = 2000;
    canvas.height = 320;
    canvas.style.width = '100%';
    canvas.style.height = '160px';
    drawChart(canvas);
    const chartCard = h('div', { class: 'card', style: 'padding:10px' }, canvas, h('div', { style: 'display:flex;gap:16px;margin-top:6px;font-size:var(--fs-0);color:var(--text-2)' }, h('span', null, h('span', { style: 'color:var(--accent)' }, '■ '), 'LoC/s'), h('span', null, h('span', { style: 'color:var(--c-green)' }, '■ '), 'CC/s')));
    panel.appendChild(chartCard);

    // modifier inspector
    panel.appendChild(groupLabel('Production Inspector'));
    const inspector = h('div', { class: 'card' });
    const bd = c.mods.breakdown('global.prod', 1);
    const rows: [string, string][] = [
      ['Base', '×1.00'],
      ...bd.parts.filter((p) => p.op === 'mult').slice(0, 10).map((p): [string, string] => [p.label || 'modifier', `×${fmt(p.value, 2)}`]),
      ['= Global production', `×${fmt(bd.value)}`],
    ];
    for (const [k, v] of rows) inspector.appendChild(h('div', { class: 'statline' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v)));
    panel.appendChild(inspector);

    // lifetime stats
    panel.appendChild(groupLabel('Lifetime'));
    const table = h('table', { class: 'dtable' });
    const stat = (k: string, v: string) => table.appendChild(h('tr', null, h('td', null, k), h('td', { class: 'mono' }, v)));
    stat('Lines of Code written', fmt(game.state.lifetime['loc'] ?? 0));
    stat('Commits minted', fmt(game.state.lifetime['commits'] ?? 0));
    stat('Compute Credits earned', fmt(game.state.lifetime['cc'] ?? 0));
    stat('Deploys shipped', fmt(s['units.deploy'] ?? 0));
    stat('Releases shipped', String(game.state.prestige['release']?.count ?? 0));
    stat('Architecture migrations', String(game.state.prestige['migrate']?.count ?? 0));
    stat('Incidents resolved', String(s['incidentsResolved'] ?? 0));
    stat('Research completed', String(s['researchCompleted'] ?? 0));
    stat('Milestones unlocked', String(Object.keys(game.state.achievements).length));
    stat('Code Quality', `×${fmt(c.quality, 2)}`);
    stat('Debt throughput penalty', fmtPct(c.debtPenalty));
    stat('Offline rate', fmtPct(Math.min(1, c.mods.mult('offline.rate').toNumber())));
    panel.appendChild(table);
    return panel;
  },
};
