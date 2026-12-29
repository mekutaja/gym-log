import { fitTo, minutesLeft, restoreCut } from '../domain/fit';
import type { DayType, Session } from '../domain/types';
import { formatTime } from '../lib/dates';
import { dayTab, sessionName } from './format';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

const STEP = 5;
const LEAST = 10;

/** Pick the minutes you have and see what stays. days: before a workout, which one to start. */
export function openShort(ctx: Ctx, session: Session, done: (next: Session) => void, days?: { all: DayType[]; plan: (d: DayType) => Session }): void {
  const { store } = ctx;
  let whole = restoreCut(session);
  let full = 0;
  let max = 0;
  let mins = 0;
  let next = session;
  const setUp = () => {
    full = minutesLeft(whole, store.data, Date.now());
    max = Math.max(LEAST + STEP, Math.ceil(full / STEP) * STEP);
    const now = session.cut?.length ? minutesLeft(session, store.data, Date.now()) : full;
    mins = Math.min(max, Math.max(LEAST, session.cut?.length ? Math.ceil(now / STEP) * STEP : max));
  };
  const root = h('div.focus.hurts', { role: 'dialog', 'aria-label': 'Short on time' });
  const close = () => { root.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const dayRow = h('div');
  const big = h('b');
  const when = h('span');
  const least = h('div.short-ends', null, h('span', null, `${LEAST} min`), h('span', null, 'Whole workout'));
  const range = h<HTMLInputElement>('input.short-range', { type: 'range', step: String(STEP), 'aria-label': 'Minutes you have', oninput: () => { mins = Number(range.value); draw(); } });
  const sum = h('p.hurt-sum', { 'aria-live': 'polite' });
  const list = h('ul.hurt-list');
  const cta = h<HTMLButtonElement>('button.primary.fx-cta', { type: 'button', onclick: () => { close(); done(next); } });
  const open = (s: Session) => s.exercises.reduce((n, l) => n + l.sets.filter((x) => !x.done).length, 0);

  const draw = () => {
    const all = mins >= max;
    next = all ? whole : fitTo(whole, store.data, mins, Date.now());
    const left = minutesLeft(next, store.data, Date.now());
    big.textContent = all ? 'All of it' : `${mins} min`;
    when.textContent = `Done around ${formatTime(new Date(Date.now() + left * 60_000))}`;
    range.style.setProperty('--p', `${((mins - LEAST) / (max - LEAST)) * 100}%`);
    range.setAttribute('aria-valuetext', all ? 'Whole workout' : `${mins} minutes`);
    const before = open(whole);
    const now = open(next);
    sum.textContent = now === before ? `${now} sets, about ${left} min.` : `${now} of ${before} sets, about ${left} min. Weights stay the same.`;
    list.replaceChildren(...whole.exercises.filter((l) => l.sets.some((s) => !s.done)).map((l) => {
      const kept = next.exercises.find((x) => x.exerciseId === l.exerciseId)?.sets.length ?? 0;
      return h(kept ? 'li' : 'li.out', null,
        h('span.hurt-name', null, h('b', null, store.exercise(l.exerciseId)?.name ?? l.exerciseId)),
        h('span.short-pips', { role: 'img', 'aria-label': kept ? `${kept} of ${l.sets.length} sets` : 'Left out' },
          l.sets.map((_, i) => h(i < kept ? 'i.on' : 'i'))));
    }));
    cta.textContent = days ? `Start ${sessionName(session)}` : 'Use this';
  };
  const load = () => {
    setUp();
    range.min = String(LEAST);
    range.max = String(max);
    range.value = String(mins);
    if (days) dayRow.replaceChildren(h('div.seg.seg-days.hurt-days', { role: 'tablist', 'aria-label': 'Workout' }, days.all.map((d) => h(d === session.day ? 'button.seg-btn.on' : 'button.seg-btn', {
      type: 'button', role: 'tab', 'aria-selected': String(d === session.day),
      onclick: () => {
        const keep = mins < max ? mins : null;
        session = days.plan(d);
        whole = session;
        load();
        if (keep !== null) { mins = Math.min(keep, max); range.value = String(mins); draw(); }
      },
    }, dayTab(store.data.program, d)))));
    draw();
  };
  root.append(
    h('div.fx-bar', null, h('button.round', { type: 'button', 'aria-label': 'Close', 'data-back': true, onclick: close }, icon('x', 22))),
    h('h1', null, 'How long do you have?'), dayRow,
    h('div.panel.hurt-pick', null, h('div.short-time', null, big, when), range, least),
    sum, list,
    h('p.muted.small', null, 'Later sets go first, and muscles that already had work this week. The first exercise keeps two sets. Change your mind any time: everything can come back.'),
    h('div.hurt-cta', null, cta));
  document.addEventListener('keydown', esc);
  document.body.append(root);
  load();
}
