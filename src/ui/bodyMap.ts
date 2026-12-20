import { muscleLevel, muscleWeek, MUSCLE_LABEL, MUSCLES, type Muscle } from '../domain/muscles';
import { h } from './h';
import type { Ctx } from './today';

const NS = 'http://www.w3.org/2000/svg';
type Attrs = Record<string, string | number>;

function s(tag: string, attrs: Attrs = {}, ...kids: SVGElement[]): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}

type Shape = [tag: 'ellipse' | 'path' | 'rect' | 'circle', attrs: Attrs];
const ell = (cx: number, cy: number, rx: number, ry: number, rot = 0): Shape =>
  ['ellipse', { cx, cy, rx, ry, ...(rot ? { transform: `rotate(${rot} ${cx} ${cy})` } : {}) }];
const path = (d: string): Shape => ['path', { d }];

/** Body outline, left half (mirrored for the right). Original, simple shapes. */
const BASE_LEFT: Shape[] = [
  ell(52, 112, 12, 40, 8), // upper arm
  ell(44, 182, 10, 36, 8), // forearm
  ell(38, 228, 7, 10, 8), // hand
  ell(84, 268, 17, 54), // thigh
  ell(84, 358, 12, 42), // lower leg
  ell(84, 403, 10, 5), // foot
];
const BASE_MID: Shape[] = [
  ['circle', { cx: 100, cy: 32, r: 19 }],
  ['rect', { x: 91, y: 46, width: 18, height: 18, rx: 4 }],
  path('M60 66 Q100 58 140 66 Q146 84 142 110 Q134 150 130 198 L70 198 Q66 150 58 110 Q54 84 60 66Z'),
  path('M70 194 L130 194 Q136 212 134 228 L66 228 Q64 212 70 194Z'),
];

/** Muscles per view. Mirrored ones are drawn on both sides. */
const FRONT: [Muscle, Shape, boolean][] = [
  ['chest', path('M74 78 Q86 72 98 76 L98 108 Q86 116 74 106 Q70 92 74 78Z'), true],
  ['frontDelt', ell(65, 80, 8, 12, 10), true],
  ['sideDelt', ell(54, 82, 7, 13, 18), true],
  ['biceps', ell(51, 120, 8, 22, 8), true],
  ['forearms', ell(45, 180, 7, 27, 8), true],
  ['abs', ['rect', { x: 87, y: 116, width: 26, height: 72, rx: 9 }], false],
  ['quads', ell(84, 262, 13, 42), true],
];
const BACK: [Muscle, Shape, boolean][] = [
  ['rearDelt', ell(61, 80, 10, 12, 10), true],
  ['lats', path('M71 92 L90 112 L95 168 Q84 176 77 166 Q66 130 71 92Z'), true],
  ['upperBack', path('M100 58 L124 72 L114 110 L100 122 L86 110 L76 72Z'), false],
  ['lowerBack', ['rect', { x: 89, y: 140, width: 22, height: 48, rx: 7 }], false],
  ['triceps', ell(51, 120, 8, 22, 8), true],
  ['forearms', ell(45, 180, 7, 27, 8), true],
  ['glutes', ell(86, 214, 15, 16), true],
  ['hamstrings', ell(84, 270, 12, 40), true],
  ['calves', ell(84, 350, 10, 27), true],
];

const MIRROR = 'translate(200 0) scale(-1 1)';

function figure(x: number, parts: [Muscle, Shape, boolean][], level: (m: Muscle) => number, sets: (m: Muscle) => string): SVGElement {
  const g = s('g', { transform: `translate(${x} 0)` });
  const base = s('g', { class: 'body-base' });
  for (const [tag, a] of BASE_MID) base.append(s(tag, a));
  for (const [tag, a] of BASE_LEFT) {
    base.append(s(tag, a));
    base.append(s('g', { transform: MIRROR }, s(tag, a)));
  }
  g.append(base);
  for (const [m, [tag, a], mirrored] of parts) {
    const cls = `muscle lv${level(m)}`;
    const one = (wrap?: string) => {
      const el = s(tag, { ...a, class: cls, 'data-muscle': m });
      const t = s('title');
      t.textContent = `${MUSCLE_LABEL[m]}: ${sets(m)} sets`;
      el.append(t);
      return wrap ? s('g', { transform: wrap }, el) : el;
    };
    g.append(one());
    if (mirrored) g.append(one(MIRROR));
  }
  return g;
}

const fmtSets = (n: number) => (Number.isInteger(n) ? String(n) : `${Math.floor(n) || ''}½`);

let lastWeek = false;

/** Which muscles got how many sets this week (or last), as a front and back body. */
export function bodyMap(ctx: Ctx): HTMLElement {
  const now = new Date();
  const when = lastWeek ? new Date(now.getTime() - 7 * 86_400_000) : now;
  const week = muscleWeek(ctx.store.data.sessions, when);
  const level = (m: Muscle) => muscleLevel(week.sets[m]);
  const setsOf = (m: Muscle) => fmtSets(week.sets[m]);

  const svg = s('svg', { viewBox: '0 0 400 412', class: 'body-svg', role: 'img', 'aria-label': 'Muscles trained, front and back' },
    figure(0, FRONT, level, setsOf), figure(200, BACK, level, setsOf));

  const trained = MUSCLES.filter((m) => week.sets[m] > 0).sort((a, b) => week.sets[b] - week.sets[a]);
  const untrained = MUSCLES.filter((m) => week.sets[m] === 0);
  const names = (ids: string[]) => ids.map((id) => ctx.store.exercise(id)?.name ?? id).join(', ');

  const seg = h('div.seg.seg-2', { role: 'tablist' },
    [['This week', false], ['Last week', true]].map(([label, v]) =>
      h(v === lastWeek ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'tab', 'aria-selected': String(v === lastWeek),
        onclick: () => { lastWeek = v as boolean; ctx.rerender(); },
      }, label as string)));

  return h('section.panel.body-card', null,
    h('div.body-head', null, h('h2', null, 'Muscles'), seg),
    h('div.body-figs', null, h('span.fig-label', null, 'Front'), h('span.fig-label', null, 'Back')),
    svg as unknown as HTMLElement,
    h('div.legend', null,
      ['0', '1–3', '4–7', '8–11', '12+'].map((t, i) => h('span.legend-item', null, h(`span.swatch.lv${i}`), t)),
      h('span.legend-unit', null, 'sets')),
    trained.length
      ? h('ul.muscle-list', null, trained.map((m) =>
          h('li', null, h(`span.swatch.lv${level(m)}`), h('span.muscle-name', null, MUSCLE_LABEL[m]), h('span.muscle-sets', null, setsOf(m)))))
      : h('p.muted.small', null, lastWeek ? 'Nothing logged last week.' : 'Nothing logged yet this week.'),
    trained.length && untrained.length ? h('p.muted.small', null, `Not trained: ${untrained.map((m) => MUSCLE_LABEL[m]).join(', ')}.`) : null,
    h('p.muted.small', null, 'A set counts fully for the main muscle and half for helpers. Growth needs roughly 10+ hard sets per muscle a week.'),
    week.unmapped.length ? h('p.muted.small', null, `Not counted (no muscles set): ${names(week.unmapped)}.`) : null);
}
