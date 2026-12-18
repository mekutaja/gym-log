type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown> | null;

/**
 * Tiny element builder. h('button.primary', { onclick }, 'Go').
 * Text always goes in as text, never as HTML.
 */
export function h<T extends HTMLElement = HTMLElement>(sel: string, attrs: Attrs = null, ...children: (Child | Child[])[]): T {
  const [tag, ...classes] = sel.split('.');
  const el = document.createElement(tag || 'div') as T;
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = [el.className, v].filter(Boolean).join(' ');
    else if (k in el && k !== 'list') (el as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
