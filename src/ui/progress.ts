import {
  allBests, compare, count, forMuscle, liftsOf, monthAfter, monthBefore, monthKey, monthReport, monthSpan, muscleWays, RANGES, readyFor, stuckLifts,
  type Best, type Compared, type Comparison, type Range, type Ready, type Stuck, type Way,
} from '../domain/progress';
import { MUSCLE_LABEL, MUSCLES, type Muscle } from '../domain/muscles';
import { formatLastTime } from '../domain/sessionBuilder';
import type { SetEntry } from '../domain/types';
import { formatDayMonth } from '../lib/dates';
import { bodyPainted } from './bodyMap';
import { bodyStage, lit, type Coat } from './bodyStage';
import { exerciseCount } from './format';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

/** How many rows a list shows before "more". */
const SHORT = 3;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const BODY_FILL: Record<Way, string> = { up: '#0aac23', same: '#6b6b74', down: '#f87171' };
const BODY_RGB: Record<Way, Coat['rgb']> = { up: [10, 172, 35], same: [107, 107, 116], down: [248, 113, 113] };
const WAY_TEXT: Record<Way, string> = { up: 'stronger', same: 'about the same', down: 'weaker' };
const WAY_ICON: Record<Way, string> = { up: 'better', same: 'arrow', down: 'worse' };

let range: Range = RANGES[1];
/** Where the main screen was when a page was opened from it. */
let leftAt = 0;

const n = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
const setText = (s: SetEntry) => (s.kg ? `${s.kg} × ${s.reps}` : n(s.reps!, 'rep'));
/** Never rounded up, so 4.8% doesn't read as the 5% that counts. */
const percent = (by: number) => { const r = Math.trunc(by + Math.sign(by) * 1e-9); return r === 0 ? '0%' : `${r > 0 ? '+' : '−'}${Math.abs(r)}%`; };
const arrow = (way: Way, size = 18) => h(`span.pg-way.${way}`, null, icon(WAY_ICON[way], size));
const monthName = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return y === new Date().getFullYear() ? MONTHS[m - 1] : `${MONTHS[m - 1]} ${y}`;
};
const dayText = (at: number) => { const d = new Date(at); return d.getFullYear() === new Date().getFullYear() ? formatDayMonth(d) : `${formatDayMonth(d)}.${d.getFullYear()}`; };

const open = (page: string) => {
  leftAt = window.scrollY;
  location.hash = `#/progress/${page}`;
};

/** '#/progress/2026-12' is a month. */
export function renderProgress(ctx: Ctx, page?: string): HTMLElement {
  if (page === 'all') return changesPage(ctx);
  if (page === 'ready') return listPage('Ready for more weight', readyRows(ctx, readyFor(liftsOf(ctx.store.data.sessions), ctx.store.data)));
  if (page === 'stuck') return listPage('Same weight for a long time', stuckRows(ctx, stuckLifts(liftsOf(ctx.store.data.sessions), Date.now())));
  if (page === 'bests') return bestsPage(ctx);
  if (page && /^\d{4}-(0[1-9]|1[0-2])$/.test(page)) return monthPage(ctx, page);
  return mainPage(ctx);
}

const nameOf = (ctx: Ctx, id: string) => ctx.store.exercise(id)?.name ?? id;

/* ---------- The screen ---------- */

function mainPage(ctx: Ctx): HTMLElement {
  if (leftAt) {
    const y = leftAt;
    leftAt = 0;
    requestAnimationFrame(() => window.scrollTo(0, y));
  }
  const { data } = ctx.store;
  const lifts = liftsOf(data.sessions);
  const span = monthSpan(data.sessions);
  const head = h('header.page-head.pg-head', null, h('h1', null, 'Progress'));
  if (!span || !lifts.length)
    return h('main.screen', null, head, h('p.empty', null, 'After a few workouts, this shows which exercises go up, hold or go down.'));

  const c = compare(lifts, range.days, Date.now());
  const ready = readyFor(lifts, data);
  const stuck = stuckLifts(lifts, Date.now());
  const bests = allBests(data.sessions);
  const report = monthReport(data.sessions, span[1]);
  const year = String(new Date().getFullYear());
  const link = (title: string, sub: string, page: string) => h('button.list-row', { type: 'button', onclick: () => open(page) },
    h('span.list-main', null, h('span.list-title', null, title), h('span.list-sub', null, sub)), icon('chevron', 20));

  return h('main.screen', null, head,
    h('div.seg.pg-seg', { role: 'radiogroup', 'aria-label': 'Compare with' }, RANGES.map((r) =>
      h(r === range ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'radio', 'aria-checked': String(r === range), onclick: () => { range = r; ctx.rerender(); },
      }, r.label))),
    c.list.length ? thenAndNow(ctx, c) : h('section.panel', null, h('h2', null, 'Nothing to compare yet'),
      h('p.muted.small', null, c.fromStart ? 'An exercise shows up here after its 4th workout.' : `Needs 2 workouts of an exercise from before ${range.ago}, and 2 since.`)),
    c.list.length ? body(ctx, c) : null,
    ready.length ? h('section.panel.pg-hot', null, h('h2', null, 'Ready for more weight'), readyRows(ctx, ready.slice(0, SHORT)), more(ready.length, 'ready')) : null,
    stuck.length ? h('section.panel', null, h('h2', null, 'Same weight for a long time'), stuckRows(ctx, stuck.slice(0, SHORT)), more(stuck.length, 'stuck')) : null,
    h('div.list', null,
      link(monthName(span[1]), `${n(report.workouts, 'workout')}${report.list.length ? `, ${exerciseCount(count(report.list, 'up'))} up` : ''}`, span[1]),
      link('New bests', `${bests.filter((b) => monthKey(b.at) === monthKey(Date.now())).length} this month, ${bests.filter((b) => monthKey(b.at).startsWith(year)).length} this year`, 'bests')));
}

const more = (total: number, page: string) => (total > SHORT
  ? h('button.pg-more', { type: 'button', onclick: () => open(page) }, `${total - SHORT} more`, icon('chevron', 18)) : null);

/** What "then" is called: a log shorter than the chosen time is compared with its first workouts. */
const thenLabel = (c: Comparison) => (c.fromStart ? 'First workouts' : range.ago[0].toUpperCase() + range.ago.slice(1));
const against = (c: Comparison) => (c.fromStart ? 'Now against your first workouts' : `Now against ${range.ago}`);

function thenAndNow(ctx: Ctx, c: Comparison): HTMLElement {
  const ups = c.list.filter((x) => x.way === 'up');
  const same = count(c.list, 'same');
  const down = count(c.list, 'down');
  return h('div', null,
    h('div.pg-big', null, h('b', null, String(ups.length)),
      h('span', null, ups.length === 1 ? 'exercise is stronger' : 'exercises are stronger', h('br'), c.fromStart ? 'than when you started' : `than ${range.ago}`)),
    ups.slice(0, SHORT).map((x) => h('section.pg-then', null,
      h('div.pg-row', null, h('b', null, nameOf(ctx, x.lift.id)), h('em', null, percent(x.by))),
      h('div.pg-sets', null,
        h('span', null, h('small', null, thenLabel(c)), setText(x.from)),
        h('u', null, h('i', { style: `width:${(x.by / ups[0].by) * 100}%` })),
        h('span', null, h('small', null, 'Now'), setText(x.to))))),
    h('button.pg-rest', { type: 'button', onclick: () => open('all') },
      h('span', null, arrow('same'), `${same} about the same`), h('span', null, arrow('down'), `${down} weaker`), icon('chevron', 18)),
    c.few ? h('p.muted.small.center.pg-few', null, `${c.few} not done often enough to compare`) : null);
}

/** Muscles are small on a phone: a tap next to one counts for it. */
function muscleAt(x: number, y: number): Muscle | null {
  for (let r = 0; r <= 18; r += 6)
    for (let a = 0; a < (r ? 8 : 1); a++) {
      const el = document.elementFromPoint(x + r * Math.cos((a * Math.PI) / 4), y + r * Math.sin((a * Math.PI) / 4));
      const m = el instanceof SVGElement ? el.dataset.muscle : undefined;
      if (m) return m as Muscle;
    }
  return null;
}

/** Stays open while the time changes. */
let picked: Muscle | null = null;

/** The body in the colours of what went up, held or went down, every muscle beside it, and the exercises of the one you tap. */
function body(ctx: Ctx, c: Comparison): HTMLElement {
  const ways = muscleWays(c.list, ctx.store.data.exercises);
  if (picked && !ways[picked]) picked = null;
  const detail = h('div.pg-detail', { 'aria-live': 'polite' });
  const pick = (m: Muscle | null, fromList = false) => {
    if (m && !ways[m]) return ctx.toast(`${MUSCLE_LABEL[m]}: nothing to compare`);
    picked = m === picked ? null : m;
    draw();
    stage.repaint();
    if (!picked) return;
    if (fromList) stage.face(picked);
    detail.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const rows = MUSCLES.filter((m) => ways[m]).sort((a, b) => ways[b]!.by - ways[a]!.by).map((m) => ({
    m,
    el: h('button', { type: 'button', 'data-muscle': m, onclick: () => pick(m, true) },
      arrow(ways[m]!.way, 15), h('span', null, MUSCLE_LABEL[m], h('span.sr', null, `, ${WAY_TEXT[ways[m]!.way]}`)), h('b', null, percent(ways[m]!.by))),
  }));
  const list = h('ul.pg-muscles', null, rows.map((r) => h('li', null, r.el)));
  const draw = () => {
    for (const r of rows) {
      r.el.classList.toggle('on', r.m === picked);
      r.el.setAttribute('aria-expanded', String(r.m === picked));
    }
    detail.hidden = !picked;
    detail.replaceChildren(...(picked ? [
      h('div.pg-detail-head', null, arrow(ways[picked]!.way, 22), h('h3', null, MUSCLE_LABEL[picked]), h('span', null, `${ways[picked]!.up} of ${ways[picked]!.of} stronger`)),
      bars(ctx, forMuscle(c.list, picked, ctx.store.data.exercises)),
    ] : []));
  };
  const flat = () => {
    const svg = bodyPainted((m) => ({ fill: ways[m] ? BODY_FILL[ways[m].way] : '#26262b' }), 'Your body, front and back');
    svg.addEventListener('click', (e) => {
      const m = muscleAt((e as MouseEvent).clientX, (e as MouseEvent).clientY);
      if (m) pick(m);
    });
    return h('div.pg-flat', null, svg as unknown as HTMLElement, list);
  };
  const stage = bodyStage({
    beside: list,
    label: `${against(c)}. Drag to turn the body, tap a muscle for its exercises.`,
    coat: (m) => {
      const w = ways[m]?.way;
      const p = w ? { rgb: BODY_RGB[w], glow: w === 'same' ? 0 : 0.3 } : null;
      if (m !== picked) return p;
      return p && w === 'down' ? { ...p, glow: 0.9 } : lit(p); // a lighter red would look pink
    },
    onTap: (m) => pick(m),
    flat,
  });
  draw();
  return h('section.panel.pg-body', null,
    h('h2', null, 'Your body'),
    stage.el,
    h('div.pg-legend', null, (['up', 'same', 'down'] as const).map((w) => h('span', null, arrow(w, 16), { up: 'Stronger', same: 'Same', down: 'Weaker' }[w]))),
    detail);
}

const row = (title: string, sub: string, end: HTMLElement) => h('li', null, h('div', null, h('b', null, title), h('span', null, sub)), end);
const kgEl = (sel: string, kg: number) => h(sel, null, String(kg), h('small', null, ' kg'));

const readyRows = (ctx: Ctx, list: Ready[]) =>
  h('ul.pg-list', null, list.map((r) => row(nameOf(ctx, r.id), formatLastTime(r.last) ?? '', kgEl('strong.pg-go', r.next))));

const stuckRows = (ctx: Ctx, list: Stuck[]) =>
  h('ul.pg-list', null, list.map((s) => row(nameOf(ctx, s.id), `since ${monthName(monthKey(s.since))}, ${n(s.times, 'workout')}`, kgEl('strong.pg-kg', s.kg))));

/* ---------- Pages opened from it ---------- */

function subPage(title: string, ...children: (HTMLElement | null)[]): HTMLElement {
  return h('main.screen', null,
    h('button.back', { type: 'button', onclick: () => { location.hash = '#/progress'; } }, icon('back', 22), 'Progress'),
    h('header.page-head.pg-head', null, h('h1', null, title)), ...children);
}

const listPage = (title: string, rows: HTMLElement) =>
  subPage(title, rows.childElementCount ? h('section.panel', null, rows) : h('p.empty', null, 'Nothing here right now.'));

/** Bars to the right went up, to the left went down. */
function bars(ctx: Ctx, list: Compared[]): HTMLElement {
  const most = Math.max(10, ...list.map((x) => Math.abs(x.by)));
  const bar = (x: Compared) => h('li', null,
    h('div.pg-row', null, h('span.pg-name', null, arrow(x.way, 16), h('b', null, nameOf(ctx, x.lift.id))), h('em', null, percent(x.by))),
    h('div.pg-bar', null, h(`i.${x.way}`, { style: `${x.by < 0 ? 'right' : 'left'}:50%;width:${(Math.abs(x.by) / most) * 50}%` })),
    h('p', null, `${setText(x.from)} → ${setText(x.to)}`));
  return h('ul.pg-bars', null, list.map(bar));
}

function changesPage(ctx: Ctx): HTMLElement {
  const c = compare(liftsOf(ctx.store.data.sessions), range.days, Date.now());
  const { list } = c;
  const count3 = (['up', 'same', 'down'] as const).map((w) => `${count(list, w)} ${WAY_TEXT[w]}`).join(', ');
  return subPage('All exercises',
    list.length ? h('p.muted.pg-sub', null, `${against(c)}: ${count3}.`) : null,
    list.length ? h('section.panel', null, bars(ctx, list)) : h('p.empty', null, 'Nothing to compare for this time.'),
    list.length ? h('p.muted.small.pg-sub', null, 'Under 5% counts as about the same, and so does a change your last workout did not confirm.') : null);
}

function monthPage(ctx: Ctx, key: string): HTMLElement {
  const { sessions } = ctx.store.data;
  const span = monthSpan(sessions);
  const r = monthReport(sessions, key);
  const [name, old] = [monthName(key), monthName(monthBefore(key))];
  const ups = r.list.filter((x) => x.way === 'up');
  const downs = r.list.filter((x) => x.way === 'down').reverse();
  const top = [...r.bests].sort((a, b) => b.by - a.by)[0];
  // Months follow each other in place, so Back leaves the report.
  const step = (to: string, label: string, ic: string, on: boolean) =>
    h('button', { type: 'button', 'aria-label': label, disabled: !on, onclick: () => { location.replace(`#/progress/${to}`); } }, icon(ic, 22));
  const tile = (now: number, before: number, one: string) =>
    h('div', null, h('b', null, String(now)), h('span', null, now === 1 ? one : `${one}s`), h('small', null, `${before} in ${old.slice(0, 3)}`));
  const moved = (title: string, list: Compared[]) => (list.length
    ? [h('p.overline', null, title), h('ul.pg-list.tight', null, list.slice(0, SHORT).map((x) => h('li', null, h('b', null, nameOf(ctx, x.lift.id)), h('em', null, arrow(x.way), percent(x.by)))))]
    : []);
  return subPage('Month report',
    h('div.pg-month', null, step(monthBefore(key), 'Month before', 'back', !!span && key > span[0]), h('h2', null, name), step(monthAfter(key), 'Month after', 'chevron', !!span && key < span[1])),
    h('section.panel', null,
      h('h2', null, !r.list.length ? 'Not enough to compare' : ups.length > downs.length ? 'A good month' : 'A steady month'),
      h('p.muted', null, r.list.length
        ? `${exerciseCount(ups.length)} went up, ${count(r.list, 'same')} held and ${downs.length} went down against ${old}.`
        : `An exercise needs 2 workouts in ${name} and 2 in ${old}.`)),
    h('div.pg-tiles', null, tile(r.workouts, r.before.workouts, 'workout'), tile(r.sets, r.before.sets, 'set'), tile(r.bests.length, r.before.bests.length, 'new best')),
    top ? h('section.panel.pg-hot', null, h('p.overline', null, 'Best of the month'), h('h2', null, nameOf(ctx, top.id)),
      h('p.pg-top', null, setText(top.set)), h('p.muted.small', null, `was ${setText(top.was)}, on ${dayText(top.at)}`)) : null,
    ups.length || downs.length ? h('section.panel', null, ...moved('Went up most', ups), ...moved('Went down', downs)) : null);
}

function bestsPage(ctx: Ctx): HTMLElement {
  const all = allBests(ctx.store.data.sessions);
  if (!all.length) return subPage('New bests', h('p.empty', null, 'Beat an earlier set and it shows up here.'));
  const now = monthKey(Date.now());
  const months = [now];
  while (months.length < 12) months.unshift(monthBefore(months[0]));
  const per = months.map((m) => all.filter((b) => monthKey(b.at) === m).length);
  const most = Math.max(1, ...per);
  const groups = new Map<string, Best[]>();
  for (const b of all) groups.set(monthKey(b.at), [...(groups.get(monthKey(b.at)) ?? []), b]);
  return subPage('New bests',
    h('section.panel', null, h('h2', null, `${per.reduce((a, b) => a + b, 0)} in the last 12 months`),
      h('div.pg-cols', null, months.map((m, i) => h('div', { 'aria-label': `${monthName(m)}: ${per[i]}` }, h('small', null, String(per[i])),
        h('i', { style: `height:${(per[i] / most) * 64}px` }), h('span', null, MONTHS[Number(m.slice(5)) - 1][0]))))),
    ...[...groups].flatMap(([m, list]) => [h('p.section-label', null, monthName(m)),
      h('ul.pg-line', null, list.map((b) => h('li', null, h('time', null, formatDayMonth(new Date(b.at))),
        h('div', null, h('b', null, nameOf(ctx, b.id)), h('span', null, setText(b.set), h('small', null, `was ${setText(b.was)}`))))))]));
}
