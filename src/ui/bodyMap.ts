import { isNew } from '../domain/plans';
import { muscleLevel, muscleWeek, MUSCLE_LABEL, MUSCLES, type Muscle } from '../domain/muscles';
import type { Body3D } from '../body3d/body3d';
import { formatDayMonth, mondayOfKey, weekStartKey } from '../lib/dates';
import { BACK, FRONT, OUTLINE, type Part } from './anatomy';
import { h } from './h';
import type { Ctx } from './today';

const NS = 'http://www.w3.org/2000/svg';
function s(tag: string, attrs: Record<string, string | number> = {}, ...kids: (SVGElement | string)[]): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}

/** Light = little work, deep red = a lot. [centre, edge] of each level's radial fill. */
const LEVELS: [string, string][] = [
  ['#47474f', '#2e2e34'],
  ['#f2c4bc', '#d99a90'],
  ['#f59a8c', '#dd6556'],
  ['#e0443b', '#b51d21'],
  ['#b3121a', '#6e0308'],
];
/** The same in orange, for Today. */
const ORANGE: [string, string][] = [
  ['#47474f', '#2e2e34'],
  ['#a9683c', '#8a5430'],
  ['#d2752c', '#b0601f'],
  ['#f8801e', '#d96a10'],
  ['#ffa62e', '#f08a1c'],
];
const SIL = '#141417';
const SCALE = 0.78;
const FIG_W = 148 * SCALE; // a figure's drawn width (x 26–174)
const LABEL_W = 72;
const VIEW_W = LABEL_W * 2 + FIG_W * 2;
const VIEW_H = 436 * SCALE + 8;
const FRONT_X = LABEL_W - 26 * SCALE;
const BACK_X = LABEL_W + FIG_W - 26 * SCALE;
const MIRROR = 'translate(200 0) scale(-1 1)';

/** Labelled muscles: where the label sits (body units) and the point it marks (left half). */
const FRONT_LABELS: [Muscle, number, number, number][] = [
  ['chest', 92, 82, 100],
  ['biceps', 148, 52, 135],
  ['abs', 204, 93, 166],
  ['quads', 280, 78, 268],
];
const BACK_LABELS: [Muscle, number, number, number][] = [
  ['upperBack', 84, 88, 90],
  ['triceps', 128, 52, 136],
  ['lats', 172, 76, 152],
  ['glutes', 228, 82, 228],
  ['hamstrings', 290, 78, 290],
  ['calves', 368, 76, 368],
];

const fmtSets = (n: number) => (Number.isInteger(n) ? String(n) : `${Math.floor(n) || ''}½`);

/** A muscle's fill, and whether it glows. */
type Paint = (m: Muscle) => { fill: string; glow?: boolean };
const byLevel = (level: (m: Muscle) => number, set = 'l'): Paint => (m) => ({ fill: `url(#bm-${set}${level(m)})`, glow: level(m) >= 3 });

function figure(x: number, parts: Part[], paint: Paint): SVGElement {
  const g = s('g', { transform: `translate(${x} ${-8 * SCALE + 4}) scale(${SCALE})` });
  const fill = OUTLINE.replace(/^M92 56/, 'M100 56 L92 56') + ' Z';
  g.append(
    s('ellipse', { cx: 100, cy: 32, rx: 16, ry: 20, fill: SIL, stroke: '#62626b', 'stroke-width': 1.2 }),
    s('path', { d: fill, fill: SIL }),
    s('path', { d: fill, fill: SIL, transform: MIRROR }),
    s('path', { d: OUTLINE, fill: 'none', stroke: '#62626b', 'stroke-width': 1.2 }),
    s('path', { d: OUTLINE, fill: 'none', stroke: '#62626b', 'stroke-width': 1.2, transform: MIRROR }),
  );
  for (const [m, d] of parts) {
    const p = m ? paint(m) : { fill: '#26262b' };
    const attrs: Record<string, string | number> = {
      d,
      fill: p.fill,
      stroke: SIL,
      'stroke-width': 1.6,
      'stroke-linejoin': 'round',
      ...(p.glow ? { filter: 'url(#bm-glow)' } : {}),
      ...(m ? { 'data-muscle': m } : {}),
    };
    g.append(s('path', attrs), s('path', { ...attrs, transform: MIRROR }));
  }
  return g;
}

function labels(list: [Muscle, number, number, number][], side: 'left' | 'right', figX: number, sets: Record<Muscle, number>): SVGElement {
  const g = s('g', { class: 'bm-labels' });
  const ty = (y: number) => -8 * SCALE + 4 + y * SCALE;
  for (const [m, labelY, ax, ay] of list) {
    const pointX = figX + (side === 'left' ? ax : 200 - ax) * SCALE;
    const y = ty(labelY);
    const textX = side === 'left' ? 0 : VIEW_W;
    const anchor = side === 'left' ? 'start' : 'end';
    const lineFrom = side === 'left' ? LABEL_W - 16 : VIEW_W - LABEL_W + 16;
    g.append(
      s('line', { x1: lineFrom, y1: y - 4, x2: pointX, y2: ty(ay), class: 'bm-leader' }),
      s('circle', { cx: pointX, cy: ty(ay), r: 1.8, class: 'bm-dot' }),
      s('text', { x: textX, y: y - 8, 'text-anchor': anchor, class: 'bm-name' }, MUSCLE_LABEL[m]),
      s('text', { x: textX, y: y + 10, 'text-anchor': anchor, class: sets[m] ? 'bm-num' : 'bm-num zero' }, fmtSets(sets[m])),
    );
  }
  return g;
}

const makeDefs = () => s('defs', {},
  ...Object.entries({ l: LEVELS, o: ORANGE }).flatMap(([set, levels]) => levels.map(([c, e], i) =>
    s('radialGradient', { id: `bm-${set}${i}`, cx: '50%', cy: '42%', r: '70%' },
      s('stop', { offset: 0, 'stop-color': c }), s('stop', { offset: 1, 'stop-color': e })))),
  s('filter', { id: 'bm-glow', x: '-60%', y: '-60%', width: '220%', height: '220%' },
    s('feGaussianBlur', { stdDeviation: 3.5, result: 'b' }),
    s('feMerge', {}, s('feMergeNode', { in: 'b' }), s('feMergeNode', { in: 'SourceGraphic' }))));

/** Front and back without labels, each muscle at the given level (0–4). */
export function bodyFigures(level: (m: Muscle) => number, label: string): SVGElement {
  return bodyPainted(byLevel(level), label);
}

/** Front and back without labels, in any colours. */
export function bodyPainted(paint: Paint, label: string): SVGElement {
  return s('svg', { viewBox: `0 0 ${FIG_W * 2} ${VIEW_H}`, class: 'bm-svg', role: 'img', 'aria-label': label },
    makeDefs(), figure(-26 * SCALE, FRONT, paint), figure(FIG_W - 26 * SCALE, BACK, paint));
}

/** Front and back with labels: for phones that can't draw the 3D body. */
function flatMap(sets: Record<Muscle, number>): HTMLElement {
  const paint = byLevel((m) => muscleLevel(sets[m]), 'o');
  return s('svg', { viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, class: 'bm-svg', role: 'img', 'aria-label': 'Muscles trained, front and back' },
    makeDefs(),
    s('text', { x: FRONT_X + 100 * SCALE, y: 0, 'text-anchor': 'middle', class: 'bm-fig' }, 'FRONT'),
    s('text', { x: BACK_X + 100 * SCALE, y: 0, 'text-anchor': 'middle', class: 'bm-fig' }, 'BACK'),
    figure(FRONT_X, FRONT, paint),
    figure(BACK_X, BACK, paint),
    labels(FRONT_LABELS, 'left', FRONT_X, sets),
    labels(BACK_LABELS, 'right', BACK_X, sets)) as unknown as HTMLElement;
}

/** The 3D body's colour and glow for levels 1 to 4. Level 0 stays marble. */
const HEAT: { rgb: [number, number, number]; glow: number }[] = [
  { rgb: [169, 104, 60], glow: 0.06 },
  { rgb: [210, 117, 44], glow: 0.25 },
  { rgb: [248, 128, 30], glow: 0.75 },
  { rgb: [255, 150, 46], glow: 1 },
];
const SIDES: [string, number][] = [['Front', 0], ['Side', -Math.PI / 2], ['Back', Math.PI]];
/** A full bar in the list: where the strongest colour starts. */
const FULL_BAR = 12;

let body: Body3D | null = null;
let cantDraw = false;
let picked: Muscle | null = null;

/** The 3D body, and beside it every muscle with its sets. Without 3D it becomes the flat picture. */
function bodyAndList(ctx: Ctx, sets: Record<Muscle, number>): HTMLElement {
  if (cantDraw) return flatMap(sets);
  const top = Math.max(FULL_BAR, ...Object.values(sets));
  const rows = [...MUSCLES].sort((a, b) => sets[b] - sets[a]).map((m) => {
    const lv = muscleLevel(sets[m]);
    const bar = h('i');
    if (lv) {
      bar.style.width = `${(sets[m] / top) * 100}%`;
      bar.style.background = `rgb(${HEAT[lv - 1].rgb})`;
    }
    return { m, el: h(lv ? 'li' : 'li.zero', { 'data-muscle': m }, h('span', null, MUSCLE_LABEL[m]), h('b', null, fmtSets(sets[m])), h('span.bm-track', null, bar)) };
  });
  const stage = h('div.bm-stage', null, body ? null : h('p.muted.small', null, 'Loading…'));
  const sides = SIDES.map(([label, yaw]) => ({ yaw, el: h('button.seg-btn', { type: 'button', onclick: () => body?.turnTo(yaw) }, label) }));
  const wrap = h('div.bm-3d', null,
    h('div.bm-pair', null, stage, h('ul.bm-list', null, rows.map((r) => r.el))),
    h('div.seg.bm-sides', { role: 'group', 'aria-label': 'Side' }, sides.map((x) => x.el)));
  const goFlat = () => wrap.replaceWith(flatMap(sets));

  const marks = (b: Body3D) => {
    for (const x of sides) {
      const on = Math.cos(b.yaw - x.yaw) > 0.8;
      x.el.classList.toggle('on', on);
      x.el.setAttribute('aria-pressed', String(on));
    }
  };
  const show = (b: Body3D) => {
    const paint = () => {
      b.paint((m) => {
        const lv = muscleLevel(sets[m]);
        const p = lv ? HEAT[lv - 1] : null;
        if (m !== picked) return p;
        const rgb = (p?.rgb ?? [176, 172, 166]).map((v) => Math.min(255, v * 1.2 + 36)) as [number, number, number];
        return { rgb, glow: Math.max(p?.glow ?? 0, 0.6) };
      });
      for (const r of rows) r.el.classList.toggle('on', r.m === picked);
    };
    b.onTurn = () => marks(b);
    b.onTap = (m) => {
      picked = m === picked ? null : m;
      paint();
    };
    b.onLost = () => {
      body = null;
      goFlat();
    };
    b.canvas.tabIndex = 0;
    b.canvas.setAttribute('role', 'img');
    b.canvas.setAttribute('aria-label', 'Muscles trained. Drag to turn the body, tap a muscle to find it in the list.');
    stage.replaceChildren(b.canvas);
    marks(b);
    paint();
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
  else if (!isNew(ctx.store.data)) { // the first questions cover the screen then
    // Only when he is about to be seen: making him ready takes a moment, and the app must answer taps from the start.
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((x) => x.isIntersecting)) return;
      near.disconnect();
      void load();
    }, { rootMargin: '200px' });
    near.observe(wrap);
  }
  return wrap;
}

let lastWeek = false;

/** Front and back body, each muscle coloured by its logged sets this week (or last). */
export function bodyMap(ctx: Ctx): HTMLElement {
  const now = new Date();
  const when = lastWeek ? new Date(now.getTime() - 7 * 86_400_000) : now;
  const week = muscleWeek(ctx.store.data.sessions, when, ctx.store.data.exercises);
  const monday = mondayOfKey(weekStartKey(when));
  const sunday = new Date(Date.parse(`${monday}T12:00:00Z`) + 6 * 86_400_000);
  const range = `${formatDayMonth(new Date(`${monday}T12:00:00Z`))} – ${formatDayMonth(sunday)}`;

  const trained = MUSCLES.filter((m) => week.sets[m] > 0).sort((a, b) => week.sets[b] - week.sets[a]);
  const missed = MUSCLES.filter((m) => week.sets[m] === 0);
  const seg = h('div.seg.seg-2', { role: 'tablist' },
    ([['This week', false], ['Last week', true]] as const).map(([label, v]) =>
      h(v === lastWeek ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'tab', 'aria-selected': String(v === lastWeek),
        onclick: () => { lastWeek = v; picked = null; ctx.rerender(); },
      }, label)));
  const stat = (label: string, value: string) => h('div', null, h('span', null, label), h('strong', null, value));
  const names = (ids: string[]) => ids.map((id) => ctx.store.exercise(id)?.name ?? id).join(', ');

  return h('section.body-card', null,
    h('div.body-head', null,
      h('div', null, h('h2', null, 'Muscles'), h('p.body-range', null, range)),
      seg),
    bodyAndList(ctx, week.sets),
    h('div.bm-scale', null, h('span', null, 'Less'), h('span.bm-bar'), h('span', null, 'More')),
    trained.length
      ? h('div.bm-sum', null,
          stat('Most', `${MUSCLE_LABEL[trained[0]]} ${fmtSets(week.sets[trained[0]])}`),
          stat('Least', `${MUSCLE_LABEL[trained.at(-1)!]} ${fmtSets(week.sets[trained.at(-1)!])}`),
          stat('Missed', missed.length ? missed.map((m) => MUSCLE_LABEL[m]).join(', ') : 'None'))
      : h('p.muted.small', null, lastWeek ? 'Nothing logged last week.' : 'Nothing logged yet this week.'),
    h('p.muted.small', null, 'Sets per muscle. Helper muscles count half. Aim for about 10 a week.'),
    week.unmapped.length ? h('p.muted.small', null, `Not counted: ${names(week.unmapped)}.`) : null);
}
