import { h } from '../dom';
import { icon } from '../icons';
import { setNotation, type Notation } from '@/engine/format';
import { importSave, clearLocal } from '@/engine/save';
import type { UICtx, PanelModule } from '../types';
import type { Settings } from '@/engine/state';
import { applyTheme, applyReducedMotion } from '../theme';
import { groupLabel } from '../widgets';
import { toast } from '../toasts';

function settingRow(label: string, desc: string, control: HTMLElement): HTMLElement {
  return h(
    'div',
    { class: 'card', style: 'display:flex;justify-content:space-between;align-items:center;gap:16px' },
    h('div', null, h('div', { style: 'font-weight:600' }, label), h('div', { style: 'color:var(--text-2);font-size:var(--fs-1)' }, desc)),
    control,
  );
}

function selectControl<T extends string>(value: T, options: { value: T; label: string }[], onchange: (v: T) => void): HTMLElement {
  return h('select', { onchange: (e: Event) => onchange((e.target as HTMLSelectElement).value as T) }, ...options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));
}

function switchControl(on: boolean, onToggle: (v: boolean) => void): HTMLElement {
  return h('div', { class: `switch ${on ? 'on' : ''}`, role: 'switch', 'aria-checked': on, onclick: (e: Event) => { onToggle(!on); (e.currentTarget as HTMLElement).classList.toggle('on'); } });
}

export const settingsPanel: PanelModule = {
  meta: { id: 'settings', title: 'Preferences', icon: 'sliders', group: 'meta', staticRender: true },
  render(ctx) {
    const { game } = ctx;
    const st = game.state.settings;
    const panel = h('div', { class: 'panel' });
    panel.appendChild(h('div', { class: 'section-title' }, 'Workspace Preferences'));
    panel.appendChild(h('div', { class: 'section-sub' }, 'Appearance, number formatting, saving and data management.'));

    const set = <K extends keyof Settings>(k: K, v: Settings[K]) => game.setSetting(k, v);

    panel.appendChild(groupLabel('Appearance'));
    const appear = h('div', { style: 'display:grid;gap:8px' });
    appear.appendChild(
      settingRow('Theme', 'Color scheme for the workspace.', selectControl(st.theme, [
        { value: 'dark', label: 'Dark' },
        { value: 'light', label: 'Light' },
        { value: 'midnight', label: 'Midnight (OLED)' },
        { value: 'contrast', label: 'High Contrast' },
      ], (v) => { set('theme', v as Settings['theme']); applyTheme(v); ctx.refresh(); })),
    );
    appear.appendChild(
      settingRow('Number notation', 'How large numbers are displayed.', selectControl(st.notation, [
        { value: 'scientific', label: 'Scientific (1.23e45)' },
        { value: 'engineering', label: 'Engineering' },
        { value: 'standard', label: 'Standard (K, M, B…)' },
        { value: 'mixed', label: 'Mixed' },
      ], (v) => { set('notation', v as Notation); setNotation(v as Notation); ctx.refresh(); })),
    );
    appear.appendChild(settingRow('Reduced motion', 'Disable animations and transitions.', switchControl(st.reducedMotion, (v) => { set('reducedMotion', v); applyReducedMotion(v); })));
    appear.appendChild(settingRow('Confirm prestige', 'Ask before performing a reset.', switchControl(st.confirmPrestige, (v) => set('confirmPrestige', v))));
    panel.appendChild(appear);

    panel.appendChild(groupLabel('Saving & Offline'));
    const saving = h('div', { style: 'display:grid;gap:8px' });
    saving.appendChild(
      settingRow('Autosave interval', 'How often the game saves automatically.', selectControl(String(st.autosaveSec), [
        { value: '10', label: 'Every 10s' },
        { value: '20', label: 'Every 20s' },
        { value: '60', label: 'Every 60s' },
      ], (v) => set('autosaveSec', Number(v)))),
    );
    saving.appendChild(settingRow('Offline progress', 'Accumulate production while away.', switchControl(st.offlineProgress, (v) => set('offlineProgress', v))));
    saving.appendChild(
      settingRow('Offline cap', 'Maximum simulated offline time.', selectControl(String(st.offlineCapHours), [
        { value: '8', label: '8 hours' },
        { value: '24', label: '24 hours' },
        { value: '72', label: '72 hours' },
      ], (v) => set('offlineCapHours', Number(v)))),
    );
    panel.appendChild(saving);

    panel.appendChild(groupLabel('Save Data'));
    const data = h('div', { class: 'card', style: 'display:flex;flex-wrap:wrap;gap:8px' });
    data.appendChild(h('button', { class: 'btn', onclick: () => game.save() && toast({ level: 'success', kind: 'system', title: 'Saved', msg: 'Workspace saved to this browser.' }) }, icon('hardDrive', 14), 'Save now'));
    data.appendChild(h('button', { class: 'btn', onclick: () => exportSave(ctx) }, icon('download', 14), 'Export save'));
    data.appendChild(h('button', { class: 'btn', onclick: () => importDialog(ctx) }, icon('upload', 14), 'Import save'));
    data.appendChild(h('button', { class: 'btn danger', onclick: () => hardResetDialog(ctx) }, icon('alertTriangle', 14), 'Hard reset'));
    panel.appendChild(data);

    panel.appendChild(
      h(
        'div',
        { style: 'margin-top:24px;color:var(--text-3);font-size:var(--fs-1);line-height:1.6' },
        h('div', { style: 'font-weight:600;color:var(--text-2)' }, 'coreloop'),
        'A throughput engineering simulator. All data is stored locally in your browser; nothing is sent anywhere.',
        h('div', { style: 'margin-top:6px' }, 'Shortcuts: ', h('kbd', null, 'Ctrl/⌘ P'), ' command palette · ', h('kbd', null, '1–7'), ' switch views · ', h('kbd', null, '`'), ' toggle terminal'),
      ),
    );
    return panel;
  },
};

function exportSave(ctx: UICtx): void {
  const text = ctx.game.export();
  const modal = h(
    'div',
    { class: 'modal wide' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt' }, 'Export save'), h('div', { class: 'ms' }, 'Copy this string to back up or transfer your progress.'))),
    h('div', { class: 'modal-body' }, h('textarea', { class: 'mono', readonly: true, style: 'width:100%;height:160px;background:var(--bg-inset);border:1px solid var(--border-1);border-radius:6px;padding:8px;color:var(--text-1);resize:none', onclick: (e: Event) => (e.target as HTMLTextAreaElement).select() }, text)),
    h('div', { class: 'modal-foot' }, h('button', { class: 'btn', onclick: () => ctx.closeModal() }, 'Close'), h('button', { class: 'btn primary', onclick: () => { navigator.clipboard?.writeText(text); toast({ level: 'success', kind: 'system', title: 'Copied', msg: 'Save string copied to clipboard.' }); } }, 'Copy')),
  );
  ctx.openModal(modal);
}

function importDialog(ctx: UICtx): void {
  const ta = h('textarea', { class: 'mono', placeholder: 'Paste your save string here…', style: 'width:100%;height:160px;background:var(--bg-inset);border:1px solid var(--border-1);border-radius:6px;padding:8px;color:var(--text-1);resize:none' }) as HTMLTextAreaElement;
  const modal = h(
    'div',
    { class: 'modal wide' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt' }, 'Import save'), h('div', { class: 'ms' }, 'This overwrites your current progress. Export a backup first if unsure.'))),
    h('div', { class: 'modal-body' }, ta),
    h(
      'div',
      { class: 'modal-foot' },
      h('button', { class: 'btn', onclick: () => ctx.closeModal() }, 'Cancel'),
      h('button', { class: 'btn primary', onclick: () => {
        try {
          const state = importSave(ta.value);
          ctx.game.loadState(state);
          ctx.closeModal();
          toast({ level: 'success', kind: 'system', title: 'Save imported', msg: 'Welcome back.' });
        } catch (err) {
          toast({ level: 'error', kind: 'system', title: 'Import failed', msg: (err as Error).message });
        }
      } }, 'Import & overwrite'),
    ),
  );
  ctx.openModal(modal);
}

function hardResetDialog(ctx: UICtx): void {
  const modal = h(
    'div',
    { class: 'modal' },
    h('div', { class: 'modal-head' }, h('div', null, h('div', { class: 'mt', style: 'color:var(--err)' }, 'Hard reset'), h('div', { class: 'ms' }, 'This permanently erases all progress — every release, skill and milestone. This cannot be undone.'))),
    h(
      'div',
      { class: 'modal-foot' },
      h('button', { class: 'btn', onclick: () => ctx.closeModal() }, 'Cancel'),
      h('button', { class: 'btn danger', onclick: () => { clearLocal(); ctx.game.hardReset(); ctx.closeModal(); ctx.open('workspace'); toast({ level: 'warn', kind: 'system', title: 'Workspace reset', msg: 'Starting fresh.' }); } }, 'Erase everything'),
    ),
  );
  ctx.openModal(modal);
}
