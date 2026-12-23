import { adapt, AREA_LABEL, daysAway, easeFor, minutes, standIn, type Adapted, type Area, type Ease, type Gear, type Item, type Today } from '../domain/adapt';
import { findOption } from '../domain/program';
import { lastLog, newExerciseLog } from '../domain/sessionBuilder';
import { suggest } from '../domain/suggest';
import type { ExerciseLog, Session } from '../domain/types';
import { formatTime } from '../lib/dates';
import { FRONT, OUTLINE } from './anatomy';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';
import { scene } from '../lab';

const kgText = (l: ExerciseLog) => {
  const kg = l.sets.find((s) => !s.done)?.kg ?? l.sets.at(-1)?.kg;
  return kg == null ? 'Find weight' : kg === 0 ? 'Bodyweight' : `${kg} kg`;
};
const repsText = (l: ExerciseLog) => (l.target ? (l.target.repMin === l.target.repMax ? `${l.target.repMax}` : `${l.target.repMin}–${l.target.repMax}`) : '');

/** Quiet way in, on Today and in the workout. */
export const fitRow = (title: string, sub: string, onclick: () => void) =>
  h('button.fit-row', { type: 'button', onclick }, h('span', null, h('b', null, title), h('small', null, sub)), icon('chevron', 20));

/** The adapted exercises, each with a reason for its "Today" box. */
export function withTips(ctx: Ctx, r: Adapted, ease: Ease | null): ExerciseLog[] {
  return r.items.filter((i) => i.log.sets.length).map((i) => {
    const from = i.from ? ctx.store.exercise(i.from)?.name : null;
    const why = [from ? `Instead of ${from}` : '', ease && !i.log.sets.every((s) => s.done) ? `Lighter after ${ease.days} days off` : ''].filter(Boolean).join('. ');
    return why ? { ...i.log, tip: { kg: i.log.sets.find((s) => !s.done)?.kg ?? null, why } } : i.log;
  });
}

/** Front of the body with a dot on each joint. */
const SPOTS: Record<Area, [number, number][]> = { shoulder: [[60, 88]], elbow: [[52, 157]], wrist: [[39, 212]], back: [[100, 178]], hip: [[77, 212]], knee: [[80, 337]] };
function body(sore: Area[], toggle: (a: Area) => void): SVGSVGElement {
  const el = (t: string, a: Record<string, string | number>) => {
    const x = document.createElementNS('http://www.w3.org/2000/svg', t);
    for (const [k, v] of Object.entries(a)) x.setAttribute(k, String(v));
    return x;
  };
  const svg = el('svg', { viewBox: '14 6 172 440', class: 'fit-body', 'aria-hidden': 'true' }) as SVGSVGElement;
  svg.append(el('ellipse', { cx: 100, cy: 32, rx: 16, ry: 20, class: 'fb-line' }));
  for (const mirror of ['', 'translate(200 0) scale(-1 1)']) {
    const g = el('g', mirror ? { transform: mirror } : {});
    g.append(el('path', { d: OUTLINE, class: 'fb-line' }), ...FRONT.map(([, d]) => el('path', { d, class: 'fb-part' })));
    svg.append(g);
  }
  for (const [a, pts] of Object.entries(SPOTS) as [Area, [number, number][]][])
    for (const [x, y] of pts)
      for (const cx of x === 100 ? [100] : [x, 200 - x]) {
        const g = el('g', { class: sore.includes(a) ? 'fb-dot on' : 'fb-dot' });
        g.append(el('circle', { cx, cy: y, r: 19, fill: 'transparent' }), el('circle', { cx, cy: y, r: sore.includes(a) ? 13 : 6 }));
        g.addEventListener('click', () => toggle(a));
        svg.append(g);
      }
  return svg;
}

type Panel = 'time' | 'gear' | 'sore';

/** Refit one workout to today. fresh: not started yet. */
export function openFit(ctx: Ctx, session: Session, fresh: boolean, done: () => void): void {
  if (scene().endsWith('-b')) return openQuick(ctx, session, done);
  const { data } = ctx.store;
  const now = Date.now();
  const prior = data.sessions.filter((s) => s.id !== session.id);
  const ease = fresh && !session.deload ? easeFor(daysAway(prior, now)) : null;
  const full = Math.max(10, minutes(session.exercises, data));
  const t: Today = { mins: null, sore: [...(session.fit?.sore ?? [])] as Area[], gear: (session.fit?.gear ?? 'gym') as Gear, ease };
  let panel: Panel = 'time';
  const max = Math.ceil(full / 5) * 5;
  const min = Math.min(10, max - 5);
  let at = max;

  const root = h('div.focus.fit', { role: 'dialog', 'aria-label': 'Fit to today' });
  const tiles = h('div.fit-tiles');
  const box = h('div.fit-panel');
  const sum = h('div.fit-sum', { 'aria-live': 'polite' });
  const list = h('ol.fit-list');
  const cta = h('button.primary.fx-cta', { type: 'button', onclick: () => apply() });
  const close = () => { root.remove(); };

  let res = adapt(session, data, t);
  const nameOf = (id: string) => ctx.store.exercise(id)?.name ?? id;

  const rows = new Map<string, HTMLElement>();
  const row = (i: Item): HTMLElement => {
    const out = !i.log.sets.length;
    const n = Math.max(i.planned, i.log.sets.length);
    const el = h(`li.${i.state}`, null,
      h('span.fit-name', null,
        h('b', null, nameOf(i.log.exerciseId)),
        i.why ? h('small', null, i.from ? `${nameOf(i.from)} ${i.why}` : i.why[0].toUpperCase() + i.why.slice(1)) : null),
      h('span.fit-right', null,
        h('span.fit-kg', null, out ? 'Out' : kgText(i.log), out || !repsText(i.log) ? null : h('small', null, ` × ${repsText(i.log)}`)),
        h('span.fit-pips', { role: 'img', 'aria-label': `${i.log.sets.length} of ${n} sets` },
          Array.from({ length: n }, (_, k) => h(k < i.log.sets.length ? (i.log.sets[k].done ? 'i.done' : 'i.on') : 'i')))));
    return el;
  };

  const drawTiles = () => {
    const tile = (id: Panel, label: string, value: string, on: boolean) =>
      h(`button.stat.stat-btn${on ? '.changed' : ''}${panel === id ? '.open' : ''}`, { type: 'button', 'aria-expanded': String(panel === id), onclick: () => { panel = id; draw(true); } },
        h('span.stat-label', null, label), h('span.stat-value', null, value));
    tiles.replaceChildren(
      tile('time', 'Time', t.mins === null ? 'Normal' : `${t.mins} min`, t.mins !== null),
      tile('sore', 'Hurts', t.sore.length === 0 ? 'Nothing' : t.sore.length === 1 ? AREA_LABEL[t.sore[0]] : `${t.sore.length} spots`, t.sore.length > 0),
      tile('gear', 'Equipment', { gym: 'My gym', dumbbells: 'Dumbbells', none: 'Nothing' }[t.gear], t.gear !== 'gym'));
  };

  const drawPanel = () => {
    if (panel === 'time') {
      const big = h('b');
      const when = h('span');
      const label = () => {
        big.textContent = t.mins === null ? 'All of it' : `${t.mins} min`;
        when.textContent = `Done around ${formatTime(new Date(Date.now() + res.mins * 60_000))}`;
        range.style.setProperty('--p', `${((at - min) / (max - min)) * 100}%`);
      };
      const range = h<HTMLInputElement>('input.fit-range', {
        type: 'range', min: String(min), max: String(max), step: '5', 'aria-label': 'Minutes you have',
        oninput: () => { at = Number(range.value); t.mins = at >= max ? null : at; draw(false); label(); },
      });
      range.value = String(at);
      box.replaceChildren(h('div.fit-time', null, big, when), range, h('div.fit-ends', null, h('span', null, `${min} min`), h('span', null, 'Whole workout')));
      label();
    } else if (panel === 'gear') {
      box.replaceChildren(h('div.seg', null, ([['gym', 'My gym'], ['dumbbells', 'Dumbbells'], ['none', 'Nothing']] as const).map(([g, n]) =>
        h(g === t.gear ? 'button.seg-btn.on' : 'button.seg-btn', { type: 'button', 'aria-pressed': String(g === t.gear), onclick: () => { t.gear = g; draw(true); } }, n))));
    } else {
      const toggle = (a: Area) => { t.sore = t.sore.includes(a) ? t.sore.filter((x) => x !== a) : [...t.sore, a]; draw(true); };
      box.replaceChildren(h('div.fit-hurt', null, body(t.sore, toggle), h('div', null,
        (Object.keys(AREA_LABEL) as Area[]).map((a) => h(t.sore.includes(a) ? 'button.fit-chip.on' : 'button.fit-chip', { type: 'button', 'aria-pressed': String(t.sore.includes(a)), onclick: () => toggle(a) }, AREA_LABEL[a])))),
        h('p.fit-med', null, 'Leaves out what loads that spot most. It can’t tell what is wrong. Sharp, sudden or lasting pain: stop and see a professional.'));
    }
  };

  const drawResult = () => {
    res = adapt(session, data, t);
    // Rows glide to their new place
    const before = new Map([...rows].map(([k, e]) => [k, e.getBoundingClientRect().top]));
    rows.clear();
    const order = [...res.items.filter((i) => i.log.sets.length), ...res.items.filter((i) => !i.log.sets.length)];
    list.replaceChildren(...order.map((i) => { const e = row(i); rows.set(i.from ?? i.log.exerciseId, e); return e; }));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      for (const [k, e] of rows) {
        const y = before.get(k);
        const d = y === undefined ? 0 : y - e.getBoundingClientRect().top;
        if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    const left = res.items.reduce((n, i) => n + i.log.sets.filter((s) => !s.done).length, 0);
    sum.replaceChildren(
      h('div', null, h('b', null, `${res.mins} min`), h('span', null, res.mins === res.before ? 'as planned' : `was ${res.before}`)),
      h('div', null, h('b', null, `${left} sets`), h('span', null, fresh ? 'today' : 'left')),
      h('div', null, h('b', null, `${res.muscles.kept} of ${res.muscles.of}`), h('span', null, 'muscles kept')));
    const changed = t.mins !== null || t.sore.length > 0 || t.gear !== 'gym';
    cta.replaceChildren(fresh ? `Start, ${res.mins} min` : changed ? 'Use this' : 'Nothing changed');
    (cta as HTMLButtonElement).disabled = left === 0 || (!fresh && !changed);
  };
  const draw = (panelToo: boolean) => { drawResult(); drawTiles(); if (panelToo) drawPanel(); };

  const apply = () => {
    const old = session.exercises;
    const oldFit = session.fit;
    session.exercises = withTips(ctx, res, ease);
    session.fit = { sore: t.sore, gear: t.gear };
    if (fresh) session.startedAt = session.updatedAt = Date.now();
    void ctx.store.putSession(session, !fresh);
    close();
    done();
    if (!fresh) undoToast('Workout refitted', () => { session.exercises = old; session.fit = oldFit; void ctx.store.putSession(session); done(); });
  };

  root.append(
    h('div.fx-bar', null, h('button.round', { type: 'button', 'aria-label': 'Close', onclick: close }, icon('x', 22)), h('span', null, 'Today only. Your program stays the same.')),
    h('h1', null, fresh ? "What's different today?" : 'Fit the rest'),
    ...(ease ? [h('p.fx-last.fx-tip', null, `${ease.days} days off, so weights start about ${Math.round((1 - ease.share) * 100)}% lighter`)] : []),
    tiles, box, sum, list, h('div.fit-cta', null, cta));
  document.body.append(root);
  draw(true);
}

function undoToast(text: string, undo: () => void) {
  const el = h('div.toast.fit-toast', { role: 'status' }, h('span', null, text), h('button', { type: 'button', onclick: () => { el.remove(); undo(); } }, 'Undo'));
  document.body.append(el);
  setTimeout(() => el.remove(), 6000);
}

/** Taken, broken or not here: up to three stand-ins, each with a weight. Logged sets stay. */
export function openStandIn(ctx: Ctx, session: Session, index: number, done: (at: number | null) => void): void {
  const { data } = ctx.store;
  const log = session.exercises[index];
  const prior = data.sessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);
  const open = log.sets.filter((s) => !s.done).length;
  const used = new Set(session.exercises.map((e) => e.exerciseId));
  const options: ExerciseLog[] = [];
  for (let k = 0; k < 3; k++) {
    const id = standIn(log.exerciseId, { mins: null, sore: (session.fit?.sore ?? []) as Area[], gear: (session.fit?.gear ?? 'gym') as Gear, ease: null, taken: [log.exerciseId] }, { ...data, sessions: prior }, used);
    if (!id) break;
    used.add(id);
    const ex = ctx.store.exercise(id)!;
    const own = data.program.order.map((d) => findOption(data.program, d, id)).find(Boolean) ?? (ex.bodyweight ? { repMin: 8, repMax: 20 } : log.target);
    const target = own ? { sets: open, repMin: own.repMin, repMax: own.repMax } : null;
    const next = newExerciseLog(id, target, lastLog(prior, id), session.deload, undefined, !!ex.bodyweight);
    const tip = target ? suggest(ex, target, prior, (x) => ctx.store.exercise(x)?.name ?? x) : null;
    options.push({ ...next, sets: Array.from({ length: open }, () => ({ kg: tip?.kg ?? next.sets[0]?.kg ?? null, reps: null, done: false })), tip: { kg: tip?.kg ?? null, why: `Instead of ${ctx.store.exercise(log.exerciseId)?.name}` } });
  }
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) wrap.remove(); } });
  wrap.append(h('div.sheet', { role: 'dialog', 'aria-label': 'Stand-ins' },
    h('h2', null, `Instead of ${ctx.store.exercise(log.exerciseId)?.name}`),
    h('p.muted.small', null, log.sets.length > open ? `Your ${log.sets.length - open} logged ${log.sets.length - open === 1 ? 'set stays' : 'sets stay'}. ${open} to go.` : 'Today only. Similar muscles, weight filled in.'),
    options.map((o, i) => {
      const last = lastLog(prior, o.exerciseId);
      return h(i ? 'button.stand' : 'button.stand.best', {
        type: 'button',
        onclick: () => {
          const kept = log.sets.filter((s) => s.done);
          session.exercises.splice(index, 1, ...(kept.length ? [{ ...log, sets: kept }] : []), o);
          void ctx.store.putSession(session);
          wrap.remove();
          done(index + (kept.length ? 1 : 0));
        },
      },
        h('span', null, h('b', null, ctx.store.exercise(o.exerciseId)?.name), h('small', null, last ? 'You have done this one' : o.sets[0]?.kg ? 'New to you, so the weight is a guess' : 'New to you')),
        h('span.stand-kg', null, kgText(o), h('small', null, `${open} × ${repsText(o)}`)));
    }),
    options.length ? null : h('p', null, 'Nothing similar in your exercise list.'),
    h('button.ghost.wide', { type: 'button', onclick: () => wrap.remove() }, 'Cancel')));
  document.body.append(wrap);
}

/** Layout B: one sheet, one tap per answer, and the result as a sentence. */
function openQuick(ctx: Ctx, session: Session, done: () => void): void {
  const { data } = ctx.store;
  const full = minutes(session.exercises, data);
  const t: Today = { mins: null, sore: [], gear: 'gym', ease: easeFor(daysAway(data.sessions, Date.now())) };
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) wrap.remove(); } });
  const names = (l: Item[], f: (i: Item) => string) => l.map(f).join(', ');
  const name = (id: string) => (ctx.store.exercise(id)?.name ?? id).replace(/ \(.*\)$/, '');
  const draw = () => {
    const res = adapt(session, data, t);
    const chip = (text: string, on: boolean, tap: () => void) => h(on ? 'button.fit-chip.on' : 'button.fit-chip', { type: 'button', 'aria-pressed': String(on), onclick: () => { tap(); draw(); } }, text);
    const out = res.items.filter((i) => !i.log.sets.length);
    const swapped = res.items.filter((i) => i.from && i.log.sets.length);
    const sets = res.items.reduce((n, i) => n + i.log.sets.length, 0);
    wrap.replaceChildren(h('div.sheet.quick', { role: 'dialog', 'aria-label': 'Fit to today' },
      h('h2', null, 'Not a normal day?'),
      h('p.field-label', null, 'I have'),
      h('div.chips', null, [null, 45, 30, 20].map((m) => chip(m === null ? `${full} min` : `${m} min`, t.mins === m, () => { t.mins = m; }))),
      h('p.field-label', null, 'This hurts'),
      h('div.chips.three', null, (Object.keys(AREA_LABEL) as Area[]).map((a) => chip(AREA_LABEL[a], t.sore.includes(a), () => { t.sore = t.sore.includes(a) ? t.sore.filter((x) => x !== a) : [...t.sore, a]; }))),
      t.sore.length ? h('p.fit-med', null, 'Sharp, sudden or lasting pain: stop and see a professional.') : null,
      h('p.field-label', null, 'I can use'),
      h('div.chips.three', null, ([['gym', 'My gym'], ['dumbbells', 'Dumbbells'], ['none', 'Nothing']] as const).map(([g, n]) => chip(n, t.gear === g, () => { t.gear = g; }))),
      h('div.quick-out', { 'aria-live': 'polite' },
        h('p', null, h('b', null, `${res.items.length - out.length} exercises, ${sets} sets. `), `${res.muscles.kept} of ${res.muscles.of} muscles.`),
        swapped.length ? h('p', null, h('b', null, 'Swapped in: '), names(swapped, (i) => name(i.log.exerciseId))) : null,
        out.length ? h('p', null, h('b', null, 'Left out: '), names(out, (i) => name(i.log.exerciseId))) : null),
      h('button.primary.fx-cta', { type: 'button', disabled: sets === 0, onclick: () => {
        session.exercises = withTips(ctx, res, t.ease);
        session.fit = { sore: t.sore, gear: t.gear };
        session.startedAt = session.updatedAt = Date.now();
        void ctx.store.putSession(session, false);
        wrap.remove();
        done();
      } }, `Start, ${res.mins} min`)));
  };
  draw();
  document.body.append(wrap);
}
