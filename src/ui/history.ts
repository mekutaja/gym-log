import { historyWeeks, pastSession, sessionHeadline, shiftSession } from '../domain/history';
import { loggedSets } from '../domain/metrics';
import { isLogged } from '../domain/rotation';
import type { DayType, Session } from '../domain/types';
import { dateKey, formatDayMonth, formatTime, localToEpoch } from '../lib/dates';
import { newId } from '../store';
import { dateLine, dayTab, sessionName } from './format';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';
import { workoutCards } from './workoutCards';

const go = (hash: string) => {
  location.hash = hash;
  window.scrollTo(0, 0);
};

export function renderHistory(ctx: Ctx, id?: string): HTMLElement {
  if (id) {
    const s = ctx.store.data.sessions.find((x) => x.id === id);
    if (s) return renderDetail(ctx, s);
  }
  return renderList(ctx);
}

/* ---------- List ---------- */

let logPastOpen = false;

function renderList(ctx: Ctx): HTMLElement {
  const { store } = ctx;
  // A finished workout with nothing logged is nothing: tidy it away (e.g. a past log left empty).
  for (const s of store.data.sessions) if (s.finishedAt !== undefined && !isLogged(s)) void store.removeSession(s.id);

  const weeks = historyWeeks(store.data.sessions);
  const total = weeks.reduce((n, w) => n + w.sessions.length, 0);

  return h('main.screen', null,
    h('header.page-head', null,
      h('p.overline', null, `${total} workout${total === 1 ? '' : 's'}`),
      h('h1', null, 'History')),
    logPast(ctx),
    weeks.length === 0
      ? h('p.empty', null, 'Finished workouts show up here after you tap Finish.')
      : weeks.map((w) => {
          const monday = new Date(`${w.weekKey}T12:00:00Z`);
          return h('section', null,
            h('p.section-label', null,
              `Week of ${formatDayMonth(monday)} · ${w.sessions.length} workout${w.sessions.length === 1 ? '' : 's'}`,
              w.deload ? h('span.badge', null, 'Lighter week') : null),
            h('div.list', null, w.sessions.map((s) => row(ctx, s))));
        }),
  );
}

function row(ctx: Ctx, s: Session): HTMLElement {
  const sets = s.exercises.reduce((n, e) => n + loggedSets(e).length, 0);
  const top = sessionHeadline(s);
  const topText = top ? ` · ${ctx.store.exercise(top.exerciseId)?.name ?? top.exerciseId} ${top.kg === 0 ? 'BW' : top.kg} × ${top.reps}` : '';
  return h('button.list-row', { type: 'button', onclick: () => go(`#/history/${s.id}`) },
    h('span.list-main', null,
      h('span.list-title', null, `${sessionName(s)} · ${dateLine(new Date(s.startedAt))}`),
      h('span.list-sub', null, s.day === 'fun'
        ? `${sets} station${sets === 1 ? '' : 's'} · ${Math.max(1, Math.round(((s.finishedAt ?? s.updatedAt) - s.startedAt) / 60_000))} min`
        : `${sets} set${sets === 1 ? '' : 's'}${topText}`)),
    icon('chevron', 20));
}

function logPast(ctx: Ctx): HTMLElement {
  const toggle = h('button.dashed.wide', {
    type: 'button',
    onclick: () => { logPastOpen = true; ctx.rerender(); },
  }, icon('plus', 20), 'Log past workout');
  if (!logPastOpen) return h('div.log-past', null, toggle);

  let day: DayType = ctx.store.data.program.order[0];
  const yesterday = dateKey(new Date(Date.now() - 86_400_000));
  const date = h<HTMLInputElement>('input.text', { type: 'date', value: yesterday, max: dateKey(new Date()) });
  const time = h<HTMLInputElement>('input.text', { type: 'time', value: '18:00' });
  const seg = h('div.seg.seg-days', { role: 'radiogroup', 'aria-label': 'Day' });
  const drawSeg = () =>
    seg.replaceChildren(...ctx.store.data.program.order.map((d) =>
      h(d === day ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'radio', 'aria-checked': String(d === day),
        onclick: () => { day = d; drawSeg(); },
      }, dayTab(ctx.store.data.program, d))));
  drawSeg();

  return h('form.panel.log-past', {
    onsubmit: (e: Event) => {
      e.preventDefault();
      if (!date.value || !time.value) return ctx.toast('Pick a date and time');
      const at = localToEpoch(date.value, time.value);
      if (at > Date.now()) return ctx.toast('That time is in the future');
      const s = pastSession(ctx.store.data, day, at, newId());
      void ctx.store.putSession(s, false);
      logPastOpen = false;
      go(`#/history/${s.id}`);
    },
  },
  h('h2', null, 'Log past workout'),
  h('p.muted.small', null, 'For a workout you forgot to log. Weights are pre-filled from before that date.'),
  seg,
  h('div.grid2', null, h('label.field', null, 'Date', date), h('label.field', null, 'Start time', time)),
  h('div.row.end', null,
    h('button.ghost', { type: 'button', onclick: () => { logPastOpen = false; ctx.rerender(); } }, 'Cancel'),
    h('button.primary', { type: 'submit' }, 'Create')));
}

/* ---------- One past workout ---------- */

function renderDetail(ctx: Ctx, session: Session): HTMLElement {
  const { store } = ctx;
  const summary = h('p.muted.detail-sum');
  const updateSummary = () => {
    const sets = session.exercises.reduce((n, e) => n + loggedSets(e).length, 0);
    summary.textContent = `${sets} set${sets === 1 ? '' : 's'} logged · changes save automatically`;
  };
  updateSummary();
  const { cards, add } = workoutCards(ctx, session, { live: false, onChange: updateSummary });

  const start = new Date(session.startedAt);
  const date = h<HTMLInputElement>('input.text', { type: 'date', value: dateKey(start), max: dateKey(new Date()) });
  const time = h<HTMLInputElement>('input.text', { type: 'time', value: formatTime(start) });
  const editDate = h('form.panel', {
    hidden: true,
    onsubmit: (e: Event) => {
      e.preventDefault();
      const at = localToEpoch(date.value, time.value);
      if (!date.value || !time.value || Number.isNaN(at)) return ctx.toast('Pick a date and time');
      if (at > Date.now()) return ctx.toast('That time is in the future');
      void store.putSession(shiftSession(session, at));
      ctx.toast('Date changed');
      ctx.rerender();
    },
  },
  h('div.grid2', null, h('label.field', null, 'Date', date), h('label.field', null, 'Start time', time)),
  h('div.row.end', null,
    h('button.ghost', { type: 'button', onclick: () => { editDate.hidden = true; } }, 'Cancel'),
    h('button.primary', { type: 'submit' }, 'Save')));

  const del = () => {
    const n = session.exercises.reduce((k, e) => k + loggedSets(e).length, 0);
    if (n > 0 && !confirm(`Delete this ${sessionName(session)} workout from ${dateLine(start)}? This can't be undone.`)) return;
    void store.removeSession(session.id);
    ctx.toast('Workout deleted');
    go('#/history');
  };

  return h('main.screen.session', null,
    h('button.back', { type: 'button', onclick: () => go('#/history'), 'aria-label': 'Back to History' }, icon('back', 22), 'History'),
    h('header.session-head', null,
      h('div', null,
        h('p.overline', null, `${dateLine(start)} · ${formatTime(start)}`, session.deload ? h('span.badge', null, 'Lighter week') : null),
        h('h1', null, sessionName(session))),
      h('button.btn-outline', { type: 'button', onclick: () => { editDate.hidden = !editDate.hidden; } }, 'Edit date')),
    editDate,
    summary,
    cards,
    add,
    h('button.text-danger.wide', { type: 'button', onclick: del }, 'Delete workout'));
}
