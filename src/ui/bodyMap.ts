import { muscleLevel, muscleWeek, MUSCLE_LABEL, MUSCLES, type Muscle } from '../domain/muscles';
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
const byLevel = (level: (m: Muscle) => number): Paint => (m) => ({ fill: `url(#bm-l${level(m)})`, glow: level(m) >= 3 });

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
  ...LEVELS.map(([c, e], i) => s('radialGradient', { id: `bm-l${i}`, cx: '50%', cy: '42%', r: '70%' },
    s('stop', { offset: 0, 'stop-color': c }), s('stop', { offset: 1, 'stop-color': e }))),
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

let lastWeek = false;

/** Front and back body, each muscle coloured by its logged sets this week (or last). */
export function bodyMap(ctx: Ctx): HTMLElement {
  const now = new Date();
  const when = lastWeek ? new Date(now.getTime() - 7 * 86_400_000) : now;
  const week = muscleWeek(ctx.store.data.sessions, when, ctx.store.data.exercises);
  const level = (m: Muscle) => muscleLevel(week.sets[m]);
  const monday = mondayOfKey(weekStartKey(when));
  const sunday = new Date(Date.parse(`${monday}T12:00:00Z`) + 6 * 86_400_000);
  const range = `${formatDayMonth(new Date(`${monday}T12:00:00Z`))} – ${formatDayMonth(sunday)}`;

  const defs = makeDefs();
  const svg = s('svg', { viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, class: 'bm-svg', role: 'img', 'aria-label': 'Muscles trained, front and back' },
    defs,
    s('text', { x: FRONT_X + 100 * SCALE, y: 0, 'text-anchor': 'middle', class: 'bm-fig' }, 'FRONT'),
    s('text', { x: BACK_X + 100 * SCALE, y: 0, 'text-anchor': 'middle', class: 'bm-fig' }, 'BACK'),
    figure(FRONT_X, FRONT, byLevel(level)),
    figure(BACK_X, BACK, byLevel(level)),
    labels(FRONT_LABELS, 'left', FRONT_X, week.sets),
    labels(BACK_LABELS, 'right', BACK_X, week.sets));

  const trained = MUSCLES.filter((m) => week.sets[m] > 0).sort((a, b) => week.sets[b] - week.sets[a]);
  const missed = MUSCLES.filter((m) => week.sets[m] === 0);
  const seg = h('div.seg.seg-2', { role: 'tablist' },
    ([['This week', false], ['Last week', true]] as const).map(([label, v]) =>
      h(v === lastWeek ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'tab', 'aria-selected': String(v === lastWeek),
        onclick: () => { lastWeek = v; ctx.rerender(); },
      }, label)));
  const stat = (label: string, value: string) => h('div', null, h('span', null, label), h('strong', null, value));
  const names = (ids: string[]) => ids.map((id) => ctx.store.exercise(id)?.name ?? id).join(', ');

  return h('section.body-card', null,
    h('div.body-head', null,
      h('div', null, h('h2', null, 'Muscles'), h('p.body-range', null, range)),
      seg),
    svg as unknown as HTMLElement,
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
