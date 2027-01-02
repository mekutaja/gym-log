import type { Body3D } from '../body3d/body3d';
import type { Muscle } from '../domain/muscles';
import { h } from './h';

const SIDES: [string, number][] = [['Front', 0], ['Side', -Math.PI / 2], ['Back', Math.PI]];
const BEHIND: Muscle[] = ['rearDelt', 'triceps', 'upperBack', 'lats', 'lowerBack', 'glutes', 'hamstrings', 'calves'];

/** A muscle's colour, 0–255 each, and how much it glows (0–1). */
export type Coat = { rgb: [number, number, number]; glow: number };
/** The same, lit up because it was tapped. Null is marble. */
export const lit = (p: Coat | null): Coat => ({
  rgb: (p?.rgb ?? [176, 172, 166]).map((v) => Math.min(255, v * 1.2 + 36)) as Coat['rgb'],
  glow: Math.max(p?.glow ?? 0, 0.6),
});

let body: Body3D | null = null;
let cantDraw = false;

export interface Stage {
  el: HTMLElement;
  /** Call when a muscle's colour changed. */
  repaint(): void;
  /** Turns him to the side where this muscle is. */
  face(m: Muscle): void;
}

/** The 3D body with something beside it, and Front / Side / Back. Phones that can't draw it get `flat` instead. */
export function bodyStage(o: {
  beside: HTMLElement;
  label: string;
  coat: (m: Muscle) => Coat | null;
  onTap: (m: Muscle | null) => void;
  flat: () => HTMLElement;
  /** Don't load him yet. */
  wait?: boolean;
}): Stage {
  const stage = h('div.bm-stage', null, body ? null : h('p.muted.small', null, 'Loading…'));
  const sides = SIDES.map(([label, yaw]) => ({ yaw, el: h('button.seg-btn', { type: 'button', onclick: () => body?.turnTo(yaw) }, label) }));
  const repaint = () => body?.paint(o.coat);
  const face = (m: Muscle) => body?.turnTo(BEHIND.includes(m) ? Math.PI : 0);
  if (cantDraw) return { el: o.flat(), repaint, face };
  const wrap = h('div.bm-3d', null,
    h('div.bm-pair', null, stage, o.beside),
    h('div.seg.bm-sides', { role: 'group', 'aria-label': 'Side' }, sides.map((x) => x.el)));
  const goFlat = () => wrap.replaceWith(o.flat());

  const marks = (b: Body3D) => {
    for (const x of sides) {
      const on = Math.cos(b.yaw - x.yaw) > 0.8;
      x.el.classList.toggle('on', on);
      x.el.setAttribute('aria-pressed', String(on));
    }
  };
  const show = (b: Body3D) => {
    b.onTurn = () => marks(b);
    b.onTap = o.onTap;
    b.onLost = () => {
      body = null;
      goFlat();
    };
    b.canvas.tabIndex = 0;
    b.canvas.setAttribute('role', 'img');
    b.canvas.setAttribute('aria-label', o.label);
    stage.replaceChildren(b.canvas);
    marks(b);
    repaint();
    requestAnimationFrame(() => b.show());
  };
  const load = () => import('../body3d/body3d').then((x) => x.body3d()).then((b) => {
    body = b;
    if (wrap.isConnected) show(b);
  }, (e) => {
    console.warn('No 3D body, showing the flat one.', e);
    cantDraw = true; // until the app is opened again
    goFlat();
  });
  if (body) show(body);
  else if (!o.wait) {
    // Only when he is about to be seen: making him ready takes a moment, and the app must answer taps from the start.
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((x) => x.isIntersecting)) return;
      near.disconnect();
      void load();
    }, { rootMargin: '200px' });
    near.observe(wrap);
  }
  return { el: wrap, repaint, face };
}
