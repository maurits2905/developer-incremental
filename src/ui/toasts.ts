import { h } from './dom';
import { icon } from './icons';
import type { Notification } from '@/engine/types';

let container: HTMLElement | null = null;
let reduced = false;

export function initToasts(reducedMotion: boolean): void {
  reduced = reducedMotion;
  container = h('div', { class: 'toasts', 'aria-live': 'polite' });
  document.body.appendChild(container);
}

export function setToastReducedMotion(v: boolean): void {
  reduced = v;
}

const ICON: Record<string, string> = {
  unlock: 'package',
  achievement: 'award',
  event: 'zap',
  contract: 'clipboard',
  incident: 'alertTriangle',
  milestone: 'trendingUp',
  system: 'info',
};

export function toast(n: Notification): void {
  if (!container) return;
  const lvl = n.level === 'error' ? 'error' : n.level === 'warn' ? 'warn' : n.level === 'success' ? 'success' : 'info';
  const el = h(
    'div',
    { class: `toast ${lvl}`, role: 'status' },
    h('span', { class: 'tz-icon' }, icon(ICON[n.kind] ?? 'info', 16)),
    h('div', null, h('div', { class: 'tz-title' }, n.title), n.msg ? h('div', { class: 'tz-msg' }, n.msg) : null),
  );
  container.appendChild(el);
  const life = n.kind === 'incident' ? 7000 : 4200;
  const remove = () => {
    if (!el.parentNode) return;
    el.style.transition = reduced ? 'none' : 'opacity 200ms, transform 200ms';
    el.style.opacity = '0';
    el.style.transform = 'translateX(12px)';
    setTimeout(() => el.remove(), reduced ? 0 : 220);
  };
  el.addEventListener('click', remove);
  setTimeout(remove, life);
  // cap stack
  while (container.children.length > 5) container.firstChild?.remove();
}
