/**
 * Minimal DOM morphing. Updates an existing tree in place to match a freshly
 * built one, preserving element identity wherever possible. This is what makes
 * the live re-render stable: buttons keep their identity across frames, so
 * clicks never break mid-interaction, hover/focus persist, and there is no
 * flicker. Event handlers and tooltip providers are set as element properties
 * (see dom.ts / tooltip.ts) so the latest ones transfer onto kept elements.
 */

const HANDLER_PROPS = [
  'onclick',
  'oninput',
  'onchange',
  'onmousedown',
  'onmouseup',
  'onmouseenter',
  'onmouseleave',
  'onkeydown',
  'onkeyup',
  'onfocus',
  'onblur',
] as const;

const FORM = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

function copyHandlers(from: Element, to: Element): void {
  const f = from as unknown as Record<string, unknown>;
  const t = to as unknown as Record<string, unknown>;
  for (const k of HANDLER_PROPS) if (f[k] !== t[k]) f[k] = t[k];
  if (f['__tipProvider'] !== t['__tipProvider']) f['__tipProvider'] = t['__tipProvider'];
}

function morphAttrs(from: Element, to: Element): void {
  const fa = from.attributes;
  for (let i = fa.length - 1; i >= 0; i--) {
    const name = fa[i]!.name;
    if (!to.hasAttribute(name)) from.removeAttribute(name);
  }
  const ta = to.attributes;
  for (let i = 0; i < ta.length; i++) {
    const a = ta[i]!;
    if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
  }
  if (FORM.has(from.nodeName)) {
    const f = from as HTMLInputElement;
    const t = to as HTMLInputElement;
    if (f.disabled !== t.disabled) f.disabled = t.disabled;
    // don't clobber what the user is editing
    if (from !== document.activeElement) {
      if (from.nodeName === 'SELECT') {
        if (f.value !== t.value) f.value = t.value;
      } else {
        if (t.value !== undefined && f.value !== t.value) f.value = t.value;
        if (f.checked !== t.checked) f.checked = t.checked;
      }
    }
  } else if (from.nodeName === 'BUTTON') {
    const f = from as HTMLButtonElement;
    const t = to as HTMLButtonElement;
    if (f.disabled !== t.disabled) f.disabled = t.disabled;
  }
}

function sameType(a: Node, b: Node): boolean {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType === Node.ELEMENT_NODE) return a.nodeName === (b as Element).nodeName;
  return true;
}

export function morphElement(from: Element, to: Element): Element {
  // Canvases are drawn imperatively on the fresh node; always take the new one.
  if (from.nodeName !== to.nodeName || to.nodeName === 'CANVAS') {
    from.replaceWith(to);
    return to;
  }
  morphAttrs(from, to);
  copyHandlers(from, to);
  morphChildren(from, to);
  return from;
}

/** Morph `from`'s children to match `to`'s children (consumes `to`'s nodes). */
export function morphChildren(from: Node, to: Node): void {
  let cf = from.firstChild;
  let ct = to.firstChild;
  while (ct) {
    const nextT = ct.nextSibling;
    if (!cf) {
      from.appendChild(ct); // moves ct into from
      ct = nextT;
      continue;
    }
    const nextF = cf.nextSibling;
    if (sameType(cf, ct)) {
      if (cf.nodeType === Node.ELEMENT_NODE) {
        morphElement(cf as Element, ct as Element);
      } else if (cf.nodeValue !== ct.nodeValue) {
        cf.nodeValue = ct.nodeValue;
      }
      cf = nextF;
      ct = nextT;
    } else {
      from.insertBefore(ct, cf); // moves ct into from before cf
      ct = nextT;
    }
  }
  while (cf) {
    const n = cf.nextSibling;
    (cf as ChildNode).remove();
    cf = n;
  }
}

/** Rebuild into a detached container, then morph `container` to match. */
export function patch(container: HTMLElement, build: (scratch: HTMLElement) => void): void {
  const scratch = document.createElement(container.tagName);
  build(scratch);
  morphChildren(container, scratch);
}
