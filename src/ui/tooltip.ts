import { h, clear } from './dom';

export interface TipRow {
  k: string;
  v: string;
  cls?: string;
}
export interface TipContent {
  title?: string;
  desc?: string;
  rows?: TipRow[];
  footer?: string;
  accent?: string;
}
type TipProvider = () => TipContent | HTMLElement | string | null;

let elMain: HTMLElement | null = null;
let current: Element | null = null;
let holding = false;

function getProvider(el: Element | null): TipProvider | undefined {
  return el ? ((el as unknown as Record<string, unknown>)['__tipProvider'] as TipProvider | undefined) : undefined;
}

/**
 * Register a tooltip provider on an element. Stored as a property (not a
 * WeakMap) so DOM morphing can transfer the latest provider onto a preserved
 * element, keeping tooltips live across re-renders.
 */
export function tip(el: HTMLElement, provider: TipProvider): HTMLElement {
  (el as unknown as Record<string, unknown>)['__tipProvider'] = provider;
  el.classList.add('has-tip');
  return el;
}

export function isTooltipHeld(): boolean {
  return holding;
}

function render(content: TipContent | HTMLElement | string): HTMLElement {
  if (content instanceof HTMLElement) return content;
  if (typeof content === 'string') return h('div', null, content);
  const box = h('div', null);
  if (content.title) box.appendChild(h('div', { class: 'tt-title', style: content.accent ? `color:var(--c-${content.accent})` : '' }, content.title));
  if (content.desc) box.appendChild(h('div', { class: 'tt-desc' }, content.desc));
  if (content.rows?.length) {
    if (content.title || content.desc) box.appendChild(h('div', { class: 'tt-sep' }));
    for (const r of content.rows) {
      box.appendChild(h('div', { class: `tt-row ${r.cls ?? ''}` }, h('span', null, r.k), h('span', { class: 'v' }, r.v)));
    }
  }
  if (content.footer) {
    box.appendChild(h('div', { class: 'tt-sep' }));
    box.appendChild(h('div', { class: 'tt-desc', style: 'color:var(--text-2);margin:0' }, content.footer));
  }
  return box;
}

function show(el: Element, x: number, y: number): void {
  const provider = getProvider(el);
  if (!provider) return hide();
  const content = provider();
  if (!content) return hide();
  if (!elMain) {
    elMain = h('div', { class: 'tooltip', role: 'tooltip' });
    document.body.appendChild(elMain);
  }
  clear(elMain);
  elMain.appendChild(render(content));
  elMain.style.visibility = 'hidden';
  elMain.style.display = 'block';
  const r = elMain.getBoundingClientRect();
  let left = x + 14;
  let top = y + 16;
  if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
  if (top + r.height > window.innerHeight - 8) top = y - r.height - 16;
  elMain.style.left = `${Math.max(8, left)}px`;
  elMain.style.top = `${Math.max(8, top)}px`;
  elMain.style.visibility = 'visible';
  holding = true;
  current = el;
}

function hide(): void {
  if (elMain) elMain.style.display = 'none';
  holding = false;
  current = null;
}

export function initTooltips(): void {
  document.addEventListener('mousemove', (e) => {
    const target = (e.target as Element | null)?.closest('.has-tip');
    if (target && getProvider(target)) {
      if (target !== current) show(target, e.clientX, e.clientY);
      else if (elMain) {
        // reposition on move
        const r = elMain.getBoundingClientRect();
        let left = e.clientX + 14;
        let top = e.clientY + 16;
        if (left + r.width > window.innerWidth - 8) left = e.clientX - r.width - 14;
        if (top + r.height > window.innerHeight - 8) top = e.clientY - r.height - 16;
        elMain.style.left = `${Math.max(8, left)}px`;
        elMain.style.top = `${Math.max(8, top)}px`;
      }
    } else if (current) {
      hide();
    }
  });
  document.addEventListener('mouseleave', hide);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('blur', hide);
}
