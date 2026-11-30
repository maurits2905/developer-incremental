import { h, clear } from './dom';
import { icon } from './icons';
import { tip } from './tooltip';
import { morphElement, patch } from './morph';
import { toast } from './toasts';
import { fmt, fmtRate, fmtDuration, setNotation, getNotation, type Notation } from '@/engine/format';
import { ZERO } from '@/engine/decimal';
import type { Game } from '@/engine/game';
import type { Notification } from '@/engine/types';
import type { BuyAmount } from '@/systems/purchase';
import type { PanelModule, UICtx } from './types';
import { PANELS } from './panels';
import { openCommandPalette } from './palette';
import { showEventModal, showOfflineModal } from './modals';

const PANEL_BY_ID = new Map(PANELS.map((p) => [p.meta.id, p]));

export { applyTheme, applyReducedMotion } from './theme';

export function mountApp(game: Game, boot: { warning?: string }): void {
  const root = document.getElementById('app')!;
  let activeId = 'workspace';
  let openTabs: string[] = ['workspace'];
  let buyAmount: BuyAmount = game.state.settings.defaultBuyAmount === 'max' ? 'max' : (Number(game.state.settings.defaultBuyAmount) as BuyAmount);
  let bottomTab: 'terminal' | 'problems' = 'terminal';
  let bottomCollapsed = false;
  let modalHost: HTMLElement;
  let eventModalFor: string | null = null;

  // ---- structural DOM ----
  const sidebarBody = h('div', { class: 'sidebar-body' });
  const sidebar = h(
    'div',
    { class: 'sidebar' },
    h('div', { class: 'sidebar-head' }, h('span', null, 'Resource Registry'), h('span', { class: 'pill', id: 'era-pill' }, '')),
    sidebarBody,
  );
  const tabsEl = h('div', { class: 'tabs' });
  const panelScroll = h('div', { class: 'panel-scroll' });
  const editorMain = h('div', { class: 'editor-main' }, panelScroll);
  const bottomBody = h('div', { class: 'bottompanel-body' });
  const bottomPanel = buildBottomPanel();
  const editor = h('div', { class: 'editor' }, tabsEl, editorMain, bottomPanel);
  const activityBar = h('div', { class: 'activitybar' });
  const statusBar = h('div', { class: 'statusbar' });
  const crumbs = h('div', { class: 'crumbs' });
  const titlebar = h(
    'div',
    { class: 'titlebar' },
    h('div', { class: 'brand' }, h('span', { class: 'dot' }), 'coreloop'),
    crumbs,
    h('div', { class: 'spacer' }),
    h(
      'div',
      { class: 'tb-actions' },
      tipBtn('command', 'Command Palette  (Ctrl/⌘ P)', () => openCommandPalette(ctx, PANELS)),
      tipBtn('download', 'Export / Import save', () => ctx.open('settings')),
      tipBtn('sliders', 'Workspace Preferences', () => ctx.open('settings')),
    ),
  );
  const shell = h('div', { class: 'shell' }, titlebar, h('div', { class: 'body' }, activityBar, sidebar, editor), statusBar);
  modalHost = h('div', { id: 'modal-host' });

  clear(root);
  root.appendChild(shell);
  root.appendChild(modalHost);
  root.setAttribute('aria-busy', 'false');

  // ---- context ----
  const ctx: UICtx = {
    game,
    get buyAmount() {
      return buyAmount;
    },
    setBuyAmount(a) {
      buyAmount = a;
      renderActivePanel(true);
    },
    open: (id) => openPanel(id),
    openModal: (el) => openModal(el),
    closeModal: () => closeModal(),
    refresh: () => renderActivePanel(true),
  };

  function buildBottomPanel(): HTMLElement {
    const collapseBtn = h('button', { class: 'bottompanel-tab', onclick: () => toggleBottom() }, icon('chevronDown', 14));
    const tabs = h(
      'div',
      { class: 'bottompanel-tabs' },
      h('button', { class: 'bottompanel-tab active', id: 'bp-terminal', onclick: () => setBottomTab('terminal') }, 'Terminal'),
      h('button', { class: 'bottompanel-tab', id: 'bp-problems', onclick: () => setBottomTab('problems') }, 'Problems'),
      h('div', { class: 'bp-spacer' }),
      collapseBtn,
    );
    return h('div', { class: 'bottompanel' }, tabs, bottomBody);
  }
  function toggleBottom(): void {
    bottomCollapsed = !bottomCollapsed;
    bottomPanel.classList.toggle('collapsed', bottomCollapsed);
  }
  function setBottomTab(t: 'terminal' | 'problems'): void {
    bottomTab = t;
    if (bottomCollapsed) toggleBottom();
    bottomPanel.querySelector('#bp-terminal')?.classList.toggle('active', t === 'terminal');
    bottomPanel.querySelector('#bp-problems')?.classList.toggle('active', t === 'problems');
    renderBottom();
  }

  function tipBtn(ic: string, label: string, onclick: () => void): HTMLElement {
    const b = h('button', { class: 'tb-btn', onclick, 'aria-label': label }, icon(ic, 16));
    tip(b, () => ({ title: label }));
    return b;
  }

  // ---- activity bar ----
  function renderActivityBar(): void {
    patch(activityBar, (root) => {
      const visible = PANELS.filter((p) => !p.meta.unlock || p.meta.unlock(game));
      const groups: Record<string, PanelModule[]> = { build: [], optimize: [], advance: [], meta: [] };
      for (const p of visible) groups[p.meta.group]!.push(p);
      const order: (keyof typeof groups)[] = ['build', 'optimize', 'advance', 'meta'];
      order.forEach((g, gi) => {
        if (gi === order.length - 1) root.appendChild(h('div', { class: 'sp' }));
        for (const p of groups[g]!) root.appendChild(actBtn(p));
      });
    });
  }
  function actBtn(p: PanelModule): HTMLElement {
    const badge = p.meta.badge?.(game);
    const alert = p.meta.alert?.(game);
    const el = h(
      'button',
      { class: `act ${activeId === p.meta.id ? 'active' : ''}`, onclick: () => openPanel(p.meta.id), 'aria-label': p.meta.title },
      icon(p.meta.icon, 20),
      badge != null && badge !== 0 ? h('span', { class: `badge ${alert ? 'alert' : ''}` }, String(badge)) : alert ? h('span', { class: 'badge alert' }, '!') : null,
    );
    tip(el, () => ({ title: p.meta.title }));
    return el;
  }

  // ---- tabs ----
  function openPanel(id: string): void {
    if (!PANEL_BY_ID.has(id)) return;
    activeId = id;
    if (!openTabs.includes(id)) openTabs.push(id);
    if (openTabs.length > 8) openTabs = openTabs.slice(-8);
    renderActivityBar();
    renderTabs();
    renderActivePanel(true);
  }
  function closeTab(id: string, e: Event): void {
    e.stopPropagation();
    openTabs = openTabs.filter((t) => t !== id);
    if (openTabs.length === 0) openTabs = ['workspace'];
    if (activeId === id) activeId = openTabs[openTabs.length - 1]!;
    renderTabs();
    renderActivePanel(true);
    renderActivityBar();
  }
  function renderTabs(): void {
    clear(tabsEl);
    for (const id of openTabs) {
      const p = PANEL_BY_ID.get(id);
      if (!p) continue;
      const tabEl = h(
        'div',
        { class: `tab ${activeId === id ? 'active' : ''}`, onclick: () => openPanel(id) },
        h('span', { class: 'tab-icon' }, icon(p.meta.icon, 14)),
        h('span', null, fileName(p)),
        openTabs.length > 1 ? h('span', { class: 'tab-close', onclick: (e: Event) => closeTab(id, e) }, icon('x', 12)) : null,
      );
      tabsEl.appendChild(tabEl);
    }
    clear(crumbs);
    const p = PANEL_BY_ID.get(activeId);
    crumbs.appendChild(h('span', null, 'coreloop'));
    crumbs.appendChild(h('span', { class: 'sep' }, icon('chevronRight', 12)));
    crumbs.appendChild(h('span', { style: 'color:var(--text-1)' }, p ? fileName(p) : ''));
  }
  function fileName(p: PanelModule): string {
    const ext: Record<string, string> = {
      workspace: 'workspace.ts',
      infra: 'infrastructure.yaml',
      optimize: 'optimizations.ts',
      rnd: 'research.md',
      skills: 'architecture.json',
      automation: 'pipeline.yml',
      prestige: 'releases.ts',
      milestones: 'milestones.log',
      contracts: 'work-items.md',
      benchmarks: 'benchmarks.test.ts',
      stats: 'telemetry.json',
      settings: 'preferences.json',
    };
    return ext[p.meta.id] ?? p.meta.title;
  }

  // ---- active panel ----
  let lastRenderedPanel = '';
  function renderActivePanel(force = false): void {
    const p = PANEL_BY_ID.get(activeId);
    if (!p) return;
    if (!force && p.meta.staticRender) return;
    const scroll = panelScroll.scrollTop;
    let next: HTMLElement;
    try {
      next = p.render(ctx);
    } catch (err) {
      next = h('div', { class: 'panel' }, h('div', { class: 'empty' }, 'Panel error: ' + (err as Error).message));
      console.error(err);
    }
    const cur = panelScroll.firstElementChild;
    // Same panel => morph in place (keeps element identity: no flicker, clicks
    // and focus survive). Panel switch => full swap.
    if (cur && lastRenderedPanel === activeId && cur.nodeName === next.nodeName) {
      morphElement(cur, next);
    } else {
      panelScroll.replaceChildren(next);
    }
    lastRenderedPanel = activeId;
    panelScroll.scrollTop = scroll;
  }

  // ---- sidebar registry ----
  function renderSidebar(): void {
    patch(sidebarBody, (root) => {
      const reg = h('div', { class: 'registry' });
      const unlocked = game.content.resources.filter(
        (r) => game.computed.unlocked.has(r.id) && (r.kind === 'primary' || game.res(r.id).gt(0) || game.lifetimeGt0(r.id)),
      );
      const groups: { label: string; kinds: string[] }[] = [
        { label: 'Primary', kinds: ['primary'] },
        { label: 'Currencies', kinds: ['currency'] },
        { label: 'Quality', kinds: ['quality', 'debt'] },
        { label: 'Prestige', kinds: ['meta'] },
      ];
      for (const g of groups) {
        const rows = unlocked.filter((r) => g.kinds.includes(r.kind));
        if (rows.length === 0) continue;
        reg.appendChild(h('div', { class: 'reg-group' }, g.label));
        for (const r of rows) reg.appendChild(regRow(r.id));
      }
      root.appendChild(reg);
      root.appendChild(sidebarChart());
    });
  }
  function regRow(id: string): HTMLElement {
    const def = game.content.resourceById.get(id)!;
    const val = def.kind === 'meta' ? game.state.meta_currencies[id] ?? ZERO : game.res(id);
    const rate = game.computed.rates[id] ?? ZERO;
    const cap = game.computed.caps[id];
    const row = h(
      'div',
      { class: 'reg-row' },
      h('span', { class: 'ricon', style: `background:var(--c-${def.color ?? 'accent'})` }),
      h('span', { class: 'rname' }, def.name),
      h('span', { class: 'rval' }, fmt(val)),
      rate.neq(0) ? h('span', { class: `rrate ${rate.gt(0) ? 'pos' : 'neg'}` }, fmtRate(rate)) : null,
    );
    tip(row, () => {
      const rows: { k: string; v: string }[] = [{ k: 'Amount', v: fmt(val, 3) }];
      if (rate.neq(0)) rows.push({ k: 'Rate', v: fmtRate(rate, 3) });
      if (cap) rows.push({ k: 'Capacity', v: fmt(cap) });
      rows.push({ k: 'Lifetime', v: fmt(game.state.lifetime[id] ?? ZERO) });
      return { title: `${def.name} (${def.unit})`, desc: def.description, rows, accent: def.color };
    });
    return row;
  }

  // sidebar mini chart of global production
  const chartSamples: number[] = [];
  let lastSample = 0;
  function sidebarChart(): HTMLElement {
    const wrap = h('div', { style: 'padding:12px' });
    wrap.appendChild(h('div', { class: 'reg-group', style: 'padding-left:0' }, 'LoC / sec'));
    const canvas = document.createElement('canvas');
    canvas.className = 'sparkline';
    canvas.width = 260;
    canvas.height = 42;
    wrap.appendChild(canvas);
    drawSpark(canvas, chartSamples);
    return wrap;
  }

  // ---- status bar ----
  function renderStatus(): void {
    patch(statusBar, (root) => {
    const c = game.computed;
    const era = game.content.eras.find((e) => e.index === c.era);
    const sp = c.skillPointsAvailable;
    const debt = game.res('debt');
    const add = (el: HTMLElement) => root.appendChild(el);
    add(stItem('layers', `${era?.name ?? 'Solo'} · era ${c.era}`, false, () => ({ title: 'Era', desc: era?.tagline ?? '' })));
    add(stItem('award', `Grade ${c.grade}`, false, () => ({ title: 'Engineering Grade', desc: 'Earned from shipping. Grants Skill Points.', rows: [{ k: 'Progress', v: `${Math.round(c.gradeProgress * 100)}%` }] })));
    if (sp > 0) add(stItem('sparkles', `${sp} SP`, true, () => ({ title: 'Skill Points available' }), () => ctx.open('skills')));
    add(h('div', { class: 'sb-spacer' }));
    const locRate = stItem('code', `${fmt(c.gross['loc'] ?? ZERO)} LoC/s`, false);
    locRate.classList.add('hide-narrow');
    add(locRate);
    if ((c.rates['cc'] ?? ZERO).gt(0)) {
      const ccRate = stItem('dollar', `${fmt(c.rates['cc'] ?? ZERO)} CC/s`, false);
      ccRate.classList.add('hide-narrow');
      add(ccRate);
    }
    // debt indicator
    const debtCls = c.debtPenalty > 0.5 ? 'err' : c.debtPenalty > 0.15 ? 'warn' : '';
    if (debt.gt(0)) {
      const stDebt = stItem('bug', `debt ${fmt(debt)} · −${Math.round(c.debtPenalty * 100)}%`, false, () => ({
        title: 'Technical Debt',
        desc: 'Above tolerance it taxes throughput and raises incident risk. Refactor to pay it down.',
        rows: [{ k: 'Throughput penalty', v: `−${Math.round(c.debtPenalty * 100)}%` }, { k: 'Incident risk', v: `${(c.incidentRisk * 100).toFixed(1)}%/roll` }],
      }));
      if (debtCls) stDebt.style.color = debtCls === 'err' ? '#3a0a08' : '';
      add(stDebt);
    }
    add(stItem('activity', getNotation(), true, () => ({ title: 'Number notation', desc: 'Click to cycle' }), cycleNotation));
    add(saveIndicator());
    });
  }
  function stItem(ic: string, text: string, btn: boolean, tp?: () => { title: string; desc?: string; rows?: { k: string; v: string }[] }, onclick?: () => void): HTMLElement {
    const el = h('div', { class: `st mono ${btn ? 'btn' : ''}`, ...(onclick ? { onclick } : {}) }, icon(ic, 13), text);
    if (tp) tip(el, tp);
    return el;
  }
  let lastSaveFlash = 0;
  function saveIndicator(): HTMLElement {
    const since = Date.now() - game.state.meta.lastSaved;
    const txt = since < 2500 ? 'saved' : `saved ${fmtDuration(since)} ago`;
    const el = h('div', { class: 'st btn', onclick: () => { game.save(); lastSaveFlash = Date.now(); } }, icon('hardDrive', 13), Date.now() - lastSaveFlash < 1200 ? 'saving…' : txt);
    tip(el, () => ({ title: 'Save', desc: 'Autosaves periodically. Click to save now.' }));
    return el;
  }
  function cycleNotation(): void {
    const order: Notation[] = ['scientific', 'engineering', 'standard', 'mixed'];
    const next = order[(order.indexOf(getNotation()) + 1) % order.length]!;
    setNotation(next);
    game.setSetting('notation', next);
  }

  // ---- bottom panel ----
  function renderBottom(): void {
    patch(bottomBody, (root) => {
      if (bottomTab === 'terminal') {
        const logs = game.state.log.slice(-120).reverse();
        if (logs.length === 0) root.appendChild(h('div', { style: 'color:var(--text-3)' }, '$ coreloop --watch   (system log)'));
        for (const l of logs) {
          root.appendChild(
            h('div', { class: `logline ${l.level}` }, h('span', { class: 'lt' }, new Date(l.t).toLocaleTimeString()), h('span', { class: 'lc' }, `[${l.channel}]`), h('span', { class: 'lm' }, l.msg)),
          );
        }
      } else {
        const ev = game.state.events.active ? game.content.eventById.get(game.state.events.active.id) : null;
        if (!ev) root.appendChild(h('div', { style: 'color:var(--text-3)' }, 'No problems detected. Nominal.'));
        else root.appendChild(h('div', { class: 'logline error' }, h('span', { class: 'lc' }, '[incident]'), h('span', { class: 'lm' }, `${ev.title} — ${ev.body}`)));
      }
    });
  }
  function updateBottomBadge(): void {
    const hasProblem = !!game.state.events.active && game.content.eventById.get(game.state.events.active.id)?.kind === 'incident';
    bottomPanel.querySelector('#bp-problems')?.classList.toggle('active', bottomTab === 'problems');
    const pb = bottomPanel.querySelector('#bp-problems') as HTMLElement | null;
    if (pb) pb.style.color = hasProblem ? 'var(--err)' : '';
  }

  // ---- modals ----
  function openModal(el: HTMLElement): void {
    clear(modalHost);
    const overlay = h('div', { class: 'modal-overlay', onclick: (e: Event) => { if (e.target === overlay) closeModal(); } }, el);
    modalHost.appendChild(overlay);
  }
  function closeModal(): void {
    clear(modalHost);
    eventModalFor = null;
  }

  // ---- toasts bridge ----
  game.onToast((n: Notification) => {
    toast(n);
    if (n.kind === 'incident') updateBottomBadge();
  });

  // ---- render loop ----
  function frameSample(): void {
    const now = performance.now();
    if (now - lastSample > 1000) {
      lastSample = now;
      chartSamples.push((game.computed.gross['loc'] ?? ZERO).add(1).log10().toNumber());
      while (chartSamples.length > 60) chartSamples.shift();
    }
  }
  function tickUI(): void {
    frameSample();
    renderSidebar();
    renderStatus();
    renderBottom();
    updateBottomBadge();
    renderActivityBar();
    const eraPill = document.getElementById('era-pill');
    if (eraPill) eraPill.textContent = `v${game.state.prestige['release']?.count ?? 0}.${game.state.prestige['migrate']?.count ?? 0}`;
    renderActivePanel(false);
    // auto event modal
    const active = game.state.events.active;
    if (active && eventModalFor !== active.id) {
      eventModalFor = active.id;
      showEventModal(ctx, active.id);
    }
  }

  let last = 0;
  function loop(t: number): void {
    if (t - last >= 125) {
      last = t;
      tickUI();
    }
    requestAnimationFrame(loop);
  }

  // ---- keyboard ----
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 'p' || e.key === 'k')) {
      e.preventDefault();
      openCommandPalette(ctx, PANELS);
    } else if (e.key === 'Escape') {
      closeModal();
    } else if (!mod && document.activeElement?.tagName !== 'INPUT') {
      const map: Record<string, string> = { '1': 'workspace', '2': 'infra', '3': 'optimize', '4': 'rnd', '5': 'skills', '6': 'automation', '7': 'prestige' };
      if (map[e.key]) openPanel(map[e.key]!);
      if (e.key === '`') toggleBottom();
    }
  });

  // ---- initial paint ----
  renderActivityBar();
  renderTabs();
  renderActivePanel(true);
  tickUI();
  requestAnimationFrame(loop);

  if (boot.warning) toast({ level: 'warn', kind: 'system', title: 'Save recovery', msg: boot.warning });
  if (game.pendingOffline) {
    showOfflineModal(ctx, game.pendingOffline);
    game.pendingOffline = null;
  }
}

function drawSpark(canvas: HTMLCanvasElement, samples: number[]): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const hgt = canvas.height;
  ctx.clearRect(0, 0, w, hgt);
  if (samples.length < 2) return;
  const max = Math.max(...samples, 1);
  const min = Math.min(...samples, 0);
  const range = max - min || 1;
  const style = getComputedStyle(document.documentElement);
  const accent = style.getPropertyValue('--accent').trim() || '#2ea043';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  samples.forEach((s, i) => {
    const x = (i / (samples.length - 1)) * w;
    const y = hgt - 3 - ((s - min) / range) * (hgt - 6);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  const grad = ctx.createLinearGradient(0, 0, 0, hgt);
  grad.addColorStop(0, accent + '44');
  grad.addColorStop(1, accent + '00');
  ctx.lineTo(w, hgt);
  ctx.lineTo(0, hgt);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
}
