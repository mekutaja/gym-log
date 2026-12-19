import { cycleWeek, deloadAnchor } from '../domain/deload';
import { doneSets } from '../domain/metrics';
import { overloadSuggestion } from '../domain/overload';
import { nextDay } from '../domain/rotation';
import { addSet, fillForward, formatLastTime, lastLog, logSet, newExerciseLog, removeSet, startSession } from '../domain/sessionBuilder';
import { activeSession, weekCount } from '../domain/today';
import type { DayType, ExerciseLog, Region, Session } from '../domain/types';
import { formatDayMonth, formatTime, localDate } from '../lib/dates';
import { newId, type Store } from '../store';
import { DAY_LABEL, formatTarget, parseKg, parseReps } from './format';
import { h } from './h';
import { icon } from './icons';
import type { RestTimerBar } from './restTimer';

export interface Ctx {
  store: Store;
  timer: RestTimerBar;
  rerender: () => void;
  toast: (msg: string) => void;
}

/** Back was tapped: show the day picker while the workout stays in progress. */
let showPicker = false;

export function renderToday(ctx: Ctx): HTMLElement {
  const active = activeSession(ctx.store.data.sessions, Date.now());
  if (!active) showPicker = false;
  return active && !showPicker ? renderSession(ctx, active) : renderPicker(ctx, active);
}

const loggedSets = (s: Session) => s.exercises.reduce((n, e) => n + doneSets(e).length, 0);
const totalSets = (s: Session) => s.exercises.reduce((n, e) => n + e.sets.length, 0);

/** Delete a workout. Asks first only if something was logged. Returns false if cancelled. */
function discard(ctx: Ctx, session: Session, question?: string): boolean {
  const n = loggedSets(session);
  const q = question ?? `Discard this ${DAY_LABEL[session.day]} workout and its ${n} logged set${n === 1 ? '' : 's'}?`;
  if (n > 0 && !confirm(q)) return false;
  ctx.timer.stop();
  void ctx.store.removeSession(session.id);
  if (n > 0) ctx.toast('Workout discarded');
  return true;
}

/* ---------- Day picker ---------- */

function renderPicker(ctx: Ctx, active: Session | null): HTMLElement {
  const { data } = ctx.store;
  const now = new Date();
  const suggested = nextDay(data.sessions, data.program.order);
  const week = cycleWeek(now, deloadAnchor(data.settings, data.sessions));
  const count = weekCount(data.sessions, now);

  const start = (day: DayType) => {
    if (active) {
      const n = loggedSets(active);
      const q = `Discard the ${DAY_LABEL[active.day]} workout in progress (${n} logged set${n === 1 ? '' : 's'}) and start ${DAY_LABEL[day]}?`;
      if (!discard(ctx, active, q)) return;
    }
    showPicker = false;
    const s = startSession(data, day, Date.now(), newId());
    void ctx.store.putSession(s, false);
    ctx.rerender();
    window.scrollTo(0, 0);
  };

  const heroDay = active ? active.day : suggested;
  const others = data.program.order.filter((d) => d !== heroDay);
  const resume = () => {
    showPicker = false;
    ctx.rerender();
    window.scrollTo(0, 0);
  };
  const names = (d: DayType) => data.program.days[d].map((x) => ctx.store.exercise(x.exerciseId)?.name ?? x.exerciseId);
  const preview = (d: DayType) => {
    const n = names(d);
    return n.slice(0, 2).join(' · ') + (n.length > 2 ? ` · +${n.length - 2} more` : '');
  };
  const deload = week === 4;

  return h(
    'main.screen',
    null,
    h('header.page-head', null,
      h('p.overline', null, dateLine(now)),
      h('h1', null, 'Today')),
    h('div.stats', null,
      h('div.stat', null, h('span.stat-label', null, 'This week'), h('span.stat-value', null, String(count), h('small', null, ' / 3'))),
      h(deload ? 'div.stat.stat-accent' : 'div.stat', null,
        h('span.stat-label', null, 'Cycle'),
        // No workouts yet: the cycle starts with the first one, so it is week 1.
        h('span.stat-value', null, deload ? 'Deload' : `Week ${week ?? 1}`, deload ? null : h('small', null, ' / 4')))),
    deload ? h('p.callout', null, 'Deload week: one set fewer per exercise. Same weights or a little lighter.') : null,
    active
      ? [
          h('button.hero', { type: 'button', onclick: resume },
            h('span.hero-top', null, h('span.overline', null, 'In progress'), h('span.hero-count', null, `Started ${formatTime(new Date(active.startedAt))}`)),
            h('span.hero-title', null, DAY_LABEL[active.day]),
            h('span.hero-sub', null, `${loggedSets(active)} of ${totalSets(active)} sets logged`),
            h('span.hero-cta', null, 'Resume workout', icon('arrow', 22))),
          h('button.text-danger', {
            type: 'button',
            onclick: () => {
              if (discard(ctx, active)) ctx.rerender();
            },
          }, 'Discard workout'),
        ]
      : h('button.hero', { type: 'button', onclick: () => start(suggested) },
          h('span.hero-top', null, h('span.overline', null, 'Up next'), h('span.hero-count', null, `${data.program.days[suggested].length} exercises`)),
          h('span.hero-title', null, DAY_LABEL[suggested]),
          h('span.hero-sub', null, preview(suggested)),
          h('span.hero-cta', null, 'Start workout', icon('arrow', 22))),
    h('p.section-label', null, active ? 'Or switch to another day' : 'Or pick another day'),
    h('div.list', null,
      others.map((d) =>
        h('button.list-row', { type: 'button', onclick: () => start(d) },
          h('span.list-main', null, h('span.list-title', null, DAY_LABEL[d]), h('span.list-sub', null, preview(d))),
          icon('chevron', 20)))),
  );
}

const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function dateLine(d: Date): string {
  return `${WEEKDAY[localDate(d).weekday]} ${formatDayMonth(d)}`;
}

/* ---------- Workout ---------- */

function renderSession(ctx: Ctx, session: Session): HTMLElement {
  const { store } = ctx;
  const save = () => store.putSession(session);
  const cards = h('div.cards');
  const progressFill = h('div.progress-fill');
  const progressText = h('span.progress-text');
  const updateProgress = () => {
    const total = session.exercises.reduce((n, e) => n + e.sets.length, 0);
    const done = session.exercises.reduce((n, e) => n + doneSets(e).length, 0);
    progressText.textContent = `${done} of ${total} sets`;
    progressFill.style.width = total ? `${(done / total) * 100}%` : '0';
  };

  const finish = () => {
    ctx.timer.stop();
    const sets = session.exercises.reduce((n, e) => n + doneSets(e).length, 0);
    if (sets === 0) {
      void store.removeSession(session.id);
      ctx.toast('Workout discarded (nothing logged)');
    } else {
      session.finishedAt = Date.now();
      void save();
      ctx.toast(`Workout saved · ${sets} sets`);
    }
    ctx.rerender();
    window.scrollTo(0, 0);
  };

  // Back only leaves the screen: the workout stays in progress (and saved).
  const back = () => {
    showPicker = true;
    ctx.rerender();
    window.scrollTo(0, 0);
  };

  const renderCards = () => {
    cards.replaceChildren(...session.exercises.map((_, i) => card(i)));
    updateProgress();
  };

  const card = (index: number): HTMLElement => {
    let log = session.exercises[index];
    const ex = store.exercise(log.exerciseId);
    const name = ex?.name ?? log.exerciseId;
    const last = lastLog(store.data.sessions, log.exerciseId, session.id);
    const lastText = last ? formatLastTime(last) : null;
    const suggested = ex && !session.deload ? overloadSuggestion(last, ex) : null;
    // Hide the hint once every set still to do is at (or above) the suggested weight.
    const up = suggested !== null && log.sets.some((s) => !s.done && (s.kg ?? 0) < suggested) ? suggested : null;
    const lastDone = last ? doneSets(last) : [];
    let noteOpen = log.note !== '';

    const update = (next: ExerciseLog, redraw = false) => {
      log = next;
      session.exercises[index] = next;
      void save();
      if (redraw) {
        el.replaceWith(card(index));
        updateProgress();
      }
    };

    const kgInputs: HTMLInputElement[] = [];
    const rows = log.sets.map((s, i) => {
      const placeholder = String(lastDone[i]?.reps ?? lastDone.at(-1)?.reps ?? log.target?.repMin ?? '');
      const kg = h<HTMLInputElement>('input.num.kg', {
        type: 'text',
        inputMode: 'decimal',
        enterKeyHint: 'next',
        autocomplete: 'off',
        value: s.kg ?? '',
        'aria-label': `Set ${i + 1} kg`,
        oninput: () => {
          const v = parseKg(kg.value);
          const sets = fillForward(log.sets, i, v);
          sets.forEach((x, j) => {
            if (j > i && x.kg !== log.sets[j].kg) kgInputs[j].value = x.kg === null ? '' : String(x.kg);
          });
          update({ ...log, sets });
        },
      });
      kgInputs.push(kg);
      const reps = h<HTMLInputElement>('input.num.reps', {
        type: 'text',
        inputMode: 'numeric',
        pattern: '[0-9]*',
        enterKeyHint: 'done',
        autocomplete: 'off',
        value: s.reps ?? '',
        placeholder,
        'aria-label': `Set ${i + 1} reps`,
        oninput: () => {
          const sets = log.sets.map((x, j) => (j === i ? { ...x, reps: parseReps(reps.value) } : x));
          update({ ...log, sets });
        },
      });
      const check = h('button.check', {
        type: 'button',
        'aria-label': s.done ? `Undo set ${i + 1}` : `Log set ${i + 1}`,
        'aria-pressed': String(s.done),
        onclick: () => {
          const cur = log.sets[i];
          if (cur.done) {
            const sets = log.sets.map((x, j) => (j === i ? { kg: x.kg, reps: x.reps, done: false } : x));
            update({ ...log, sets }, true);
            return;
          }
          if (cur.kg === null) {
            kg.focus();
            kg.classList.add('shake');
            setTimeout(() => kg.classList.remove('shake'), 400);
            return;
          }
          // An empty reps box logs what its placeholder shows.
          const withReps = cur.reps === null && placeholder !== ''
            ? { ...log, sets: log.sets.map((x, j) => (j === i ? { ...x, reps: Number(placeholder) } : x)) }
            : log;
          const next = logSet(withReps, i, Date.now());
          if (!next) {
            reps.focus();
            return;
          }
          (document.activeElement as HTMLElement | null)?.blur();
          ctx.timer.start(store.data.settings.restSec[session.day]);
          update(next, true);
        },
      }, icon('check', 24));
      return h(s.done ? 'div.set-row.done' : 'div.set-row', null, h('span.idx', null, i + 1), kg, reps, check);
    });

    const note = h<HTMLTextAreaElement>('textarea.note', {
      rows: 2,
      placeholder: 'Note, e.g. wrist felt off',
      value: log.note,
      hidden: !noteOpen,
      oninput: () => update({ ...log, note: note.value }),
    });

    const el = h(
      'section.card',
      null,
      h(
        'div.card-head',
        null,
        h('h2', null, name),
        h(log.target ? 'span.pill' : 'span.pill.pill-muted', null, log.target ? formatTarget(log.target, ex?.perSide) : 'Extra'),
      ),
      h('p.last', null, lastText ? [h('span.last-label', null, 'Last'), lastText] : 'First time'),
      up
        ? h('button.up', {
            type: 'button',
            onclick: () => {
              const first = log.sets.findIndex((s) => !s.done && s.reps === null);
              if (first >= 0) update({ ...log, sets: fillForward(log.sets, first, up) }, true);
            },
          }, icon('up', 18), `Add weight · ${up} kg`)
        : null,
      h('div.set-head', null, h('span', null, 'Set'), h('span', null, 'kg'), h('span', null, 'Reps'), h('span')),
      rows,
      note,
      h(
        'div.card-foot',
        null,
        h('button.foot-btn', { type: 'button', 'aria-label': 'Add set', onclick: () => update(addSet(log), true) }, icon('plus', 18), 'Set'),
        h('button.foot-btn', {
          type: 'button',
          'aria-label': 'Remove last set',
          disabled: log.sets.length === 0,
          onclick: () => update(removeSet(log, log.sets.length - 1), true),
        }, icon('minus', 18), 'Set'),
        h(noteOpen ? 'button.foot-btn.on' : 'button.foot-btn', {
          type: 'button',
          onclick: (e: Event) => {
            (e.currentTarget as HTMLElement).classList.toggle('on');
            noteOpen = !noteOpen;
            note.hidden = !noteOpen;
            if (noteOpen) note.focus();
          },
        }, icon('note', 18), 'Note'),
        h('button.foot-btn.danger', {
          type: 'button',
          onclick: () => {
            if (doneSets(log).length && !confirm(`Remove ${name} and its logged sets from this workout?`)) return;
            session.exercises.splice(index, 1);
            void save();
            renderCards();
          },
        }, icon('trash', 18), 'Remove'),
      ),
    );
    return el;
  };

  renderCards();

  return h(
    'main.screen.session',
    null,
    h('button.back', { type: 'button', onclick: back, 'aria-label': 'Back to Today' }, icon('back', 22), 'Back'),
    h('header.session-head', null,
      h('div', null,
        h('p.overline', null, dateLine(new Date(session.startedAt)), session.deload ? h('span.badge', null, 'Deload') : null),
        h('h1', null, DAY_LABEL[session.day])),
      h('button.btn-outline', { type: 'button', onclick: finish }, 'Finish')),
    h('div.progress', null, h('div.progress-track', null, progressFill), progressText),
    cards,
    addExercise(ctx, session, renderCards),
    h('button.primary.wide.finish', { type: 'button', onclick: finish }, 'Finish workout'),
    h('button.text-danger.wide', {
      type: 'button',
      onclick: () => {
        if (!discard(ctx, session)) return;
        ctx.rerender();
        window.scrollTo(0, 0);
      },
    }, 'Discard workout'),
  );
}

function addExercise(ctx: Ctx, session: Session, onAdded: () => void): HTMLElement {
  const { store } = ctx;
  const listId = 'exercise-names';
  const input = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Exercise name', list: listId, autocomplete: 'off', enterKeyHint: 'done' });
  input.setAttribute('list', listId);
  const region = h<HTMLSelectElement>('select', { 'aria-label': 'Body part' },
    h('option', { value: 'upper' }, 'Upper body (+2.5 kg)'),
    h('option', { value: 'lower', selected: session.day === 'legs' }, 'Lower body (+5 kg)'));
  const form = h('form.add-ex', {
    hidden: true,
    onsubmit: async (e: Event) => {
      e.preventDefault();
      if (!input.value.trim()) return input.focus();
      const ex = await store.ensureExercise(input.value, region.value as Region);
      const last = lastLog(store.data.sessions, ex.id, session.id);
      session.exercises.push(newExerciseLog(ex.id, null, last, session.deload));
      void store.putSession(session);
      input.value = '';
      form.hidden = true;
      toggle.hidden = false;
      onAdded();
    },
  },
  h('datalist', { id: listId }, store.data.exercises.map((e) => h('option', { value: e.name }))),
  input, region,
  h('div.row', null,
    h('button.ghost', { type: 'button', onclick: () => { form.hidden = true; toggle.hidden = false; } }, 'Cancel'),
    h('button.primary', { type: 'submit' }, 'Add')));
  const toggle = h('button.dashed.wide', {
    type: 'button',
    onclick: () => {
      form.hidden = false;
      toggle.hidden = true;
      input.focus();
    },
  }, icon('plus', 20), 'Add exercise');
  return h('div', null, toggle, form);
}
