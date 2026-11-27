import { h, clear } from './dom';
import { icon } from './icons';
import { getNotation, setNotation, type Notation } from '@/engine/format';
import type { UICtx, PanelModule } from './types';

interface Cmd {
  id: string;
  label: string;
  cat: string;
  icon: string;
  run: () => void;
}

export function openCommandPalette(ctx: UICtx, panels: PanelModule[]): void {
  const cmds: Cmd[] = [];
  for (const p of panels) {
    if (p.meta.unlock && !p.meta.unlock(ctx.game)) continue;
    cmds.push({ id: `go:${p.meta.id}`, label: `Go to ${p.meta.title}`, cat: 'Navigation', icon: p.meta.icon, run: () => ctx.open(p.meta.id) });
  }
  cmds.push({ id: 'save', label: 'Save now', cat: 'Workspace', icon: 'hardDrive', run: () => ctx.game.save() });
  cmds.push({ id: 'export', label: 'Export save', cat: 'Workspace', icon: 'download', run: () => ctx.open('settings') });
  cmds.push({ id: 'notation', label: 'Cycle number notation', cat: 'Workspace', icon: 'activity', run: () => {
    const order: Notation[] = ['scientific', 'engineering', 'standard', 'mixed'];
    const next = order[(order.indexOf(getNotation()) + 1) % order.length]!;
    setNotation(next);
    ctx.game.setSetting('notation', next);
  } });
  for (const [k, v] of [['buy1', 1], ['buy10', 10], ['buy100', 100], ['buymax', 'max']] as const) {
    cmds.push({ id: k, label: `Set buy amount: ${v === 'max' ? 'Max' : '×' + v}`, cat: 'Workspace', icon: 'grid', run: () => ctx.setBuyAmount(v) });
  }

  let query = '';
  let selected = 0;

  const input = h('input', { type: 'text', placeholder: 'Type a command…  (Esc to close)', 'aria-label': 'Command palette' }) as HTMLInputElement;
  const list = h('div', { class: 'palette-list' });
  const palette = h('div', { class: 'palette' }, input, list);
  const overlay = h('div', { class: 'palette-overlay', onclick: (e: Event) => { if (e.target === overlay) close(); } }, palette);

  function filtered(): Cmd[] {
    const q = query.trim().toLowerCase();
    if (!q) return cmds;
    return cmds.filter((c) => c.label.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q));
  }
  function renderList(): void {
    clear(list);
    const items = filtered();
    if (selected >= items.length) selected = Math.max(0, items.length - 1);
    items.forEach((c, i) => {
      list.appendChild(
        h(
          'div',
          { class: `palette-item ${i === selected ? 'sel' : ''}`, onclick: () => { c.run(); close(); }, onmouseenter: () => { selected = i; markSel(); } },
          icon(c.icon, 15),
          h('span', null, c.label),
          h('span', { class: 'pi-cat' }, c.cat),
        ),
      );
    });
    if (items.length === 0) list.appendChild(h('div', { class: 'palette-item' }, 'No matching commands'));
  }
  function markSel(): void {
    Array.from(list.children).forEach((el, i) => el.classList.toggle('sel', i === selected));
  }
  function close(): void {
    overlay.remove();
  }

  input.addEventListener('input', () => { query = input.value; selected = 0; renderList(); });
  input.addEventListener('keydown', (e) => {
    const items = filtered();
    if (e.key === 'ArrowDown') { e.preventDefault(); selected = Math.min(items.length - 1, selected + 1); markSel(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selected = Math.max(0, selected - 1); markSel(); }
    else if (e.key === 'Enter') { e.preventDefault(); items[selected]?.run(); close(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });

  document.body.appendChild(overlay);
  renderList();
  input.focus();
}
