import { doneSets } from '../domain/metrics';
import { suggest, withSuggestion, type Suggestion } from '../domain/suggest';
import { nextUnfinished } from '../domain/today';
import { addSet, fillForward, formatLastTime, lastEntry, lastLog, lastTimeGroups, logSet, newExerciseLog, removeSet, swapExercise } from '../domain/sessionBuilder';
import type { ExerciseLog, Region, Session, Target } from '../domain/types';
import { dateLine, daysAgo, formatTarget, parseKg, parseReps } from './format';
import { h } from './h';
import { icon } from './icons';
import { spinBox, spinHint } from './spin';
import type { Ctx } from './today';

/** "Last time | Today" with the reason below. */
function nextBox(tip: Suggestion, target: Target, last: { at: number; log: ExerciseLog } | null, now: number): HTMLElement {
  const reps = target.repMin === target.repMax ? `${target.repMax}` : `${target.repMin}–${target.repMax}`;
  return h('div.next', null,
    h('div.next-cols', null,
      h('div', null,
        h('span.last-label', null, 'Last time'),
        last ? lastTimeGroups(last.log).map((g) => h('p', null, g)) : h('p', null, 'Not done yet'),
        last ? h('p.next-date', null, `${dateLine(new Date(last.at))} · ${daysAgo(last.at, now)}`) : null),
      h('div', null,
        h('span.last-label', null, 'Today'),
        h('p.next-kg', null,
          tip.kg === null ? 'Find your weight' : tip.kg === 0 ? 'Bodyweight' : `${tip.kg} kg`,
          tip.kg === null ? null : h('small', null, ` × ${reps}`)))),
    h('p.next-why', null, tip.why));
}

/**
 * Exercise cards for a workout. live: the workout happening now (rest timer,
 * suggested weight). Not live: editing a past workout. Every change is saved at once.
 */
export function workoutCards(ctx: Ctx, session: Session, opts: { live: boolean; onChange: () => void }) {
  const { store } = ctx;
  const save = () => store.putSession(session);
  const cards = h('div.cards');
  const updateProgress = opts.onChange;
  // "Last time" means the last time before this workout.
  const prior = () => store.data.sessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);

  const renderCards = () => {
    cards.replaceChildren(...session.exercises.map((_, i) => card(i)));
    updateProgress();
  };

  const card = (index: number): HTMLElement => {
    let log = session.exercises[index];
    const ex = store.exercise(log.exerciseId);
    const name = ex?.name ?? log.exerciseId;
    const lastAt = lastEntry(prior(), log.exerciseId);
    const last = lastAt?.log ?? null;
    const lastText = last ? formatLastTime(last) : null;
    // Live workouts: last time next to today's suggested weight. Otherwise just the "Last" line.
    const tip = ex && log.target && opts.live && !session.deload
      ? suggest(ex, log.target, prior(), (id) => store.exercise(id)?.name ?? id)
      : null;
    const lastDone = last ? doneSets(last) : [];
    let noteOpen = log.note !== '';
    const others = (log.alts ?? []).filter((o) => o.exerciseId !== log.exerciseId);
    // Rotate position: pick one of its other exercises instead.
    const swapRow = others.length
      ? h('div.swap-row', { hidden: true },
          h('span.swap-label', null, 'Swap to'),
          others.map((o) => {
            const oname = store.exercise(o.exerciseId)?.name ?? o.exerciseId;
            return h('button.swap-chip', {
              type: 'button',
              onclick: () => {
                if (doneSets(log).length && !confirm(`Swap ${name} for ${oname}? Its logged sets are dropped.`)) return;
                const next = swapExercise(log, o, lastLog(prior(), o.exerciseId), session.deload);
                update(opts.live && !session.deload ? withSuggestion(next, store.exercise(o.exerciseId), prior()) : next, true);
              },
            }, oname);
          }))
      : null;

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
    // The next set to do gets swipe boxes (live workouts only).
    const spinAt = opts.live ? log.sets.findIndex((s) => !s.done && s.secs == null) : -1;
    const rows = log.sets.map((s, i) => {
      if (s.secs != null) return h('div.set-row.done.timed', null, h('span.idx', null, i + 1), h('span.timed-val', null, `${s.secs} s worked`));
      const placeholder = String(lastDone[i]?.reps ?? lastDone.at(-1)?.reps ?? log.target?.repMin ?? '');
      const kg = h<HTMLInputElement>('input.num.kg', {
        type: 'text',
        inputMode: 'decimal',
        enterKeyHint: 'next',
        autocomplete: 'off',
        value: s.kg ?? '',
        'aria-label': `Set ${i + 1} kg${ex?.equipment === 'dumbbell' ? ' per dumbbell' : ''}`,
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
          const next = logSet(withReps, i, opts.live ? Date.now() : session.startedAt);
          if (!next) {
            reps.focus();
            return;
          }
          (document.activeElement as HTMLElement | null)?.blur();
          const rest = store.data.settings.restSec;
          if (opts.live) ctx.timer.start(ex?.compound ? rest.compound : rest.isolation);
          update(next, true);
          if (opts.live) jumpFrom(index);
        },
      }, icon('check', 24));
      const spin = i === spinAt;
      const kgFrom = () => {
        for (let j = i - 1; j >= 0; j--) if (log.sets[j].kg !== null) return log.sets[j].kg;
        return lastDone[i]?.kg ?? lastDone.at(-1)?.kg ?? null;
      };
      const row = h(s.done ? 'div.set-row.done' : spin ? 'div.set-row.spin-row' : 'div.set-row', null,
        h('span.idx', null, i + 1),
        spin ? spinBox(kg, { step: ex?.incrementKg ?? 2.5, min: 0, parse: parseKg, from: kgFrom }) : kg,
        spin ? spinBox(reps, { step: 1, min: 1, parse: parseReps, from: () => (placeholder === '' ? null : Number(placeholder)) }) : reps,
        check);
      if (spin) {
        const hint = spinHint();
        if (hint) return h('div.set-wrap', null, row, hint);
      }
      if (!s.done || !store.data.settings.trackRir) return row;
      // Optional: reps left in the tank. Tap again to clear.
      const chips = [0, 1, 2, 3].map((v) =>
        h(s.rir === v ? 'button.rir-chip.on' : 'button.rir-chip', {
          type: 'button',
          'aria-pressed': String(s.rir === v),
          onclick: () => {
            const sets = log.sets.map((x, j) => {
              if (j !== i) return x;
              const { rir: _old, ...rest } = x;
              return x.rir === v ? rest : { ...rest, rir: v };
            });
            update({ ...log, sets }, true);
          },
        }, v === 3 ? '3+' : String(v)));
      return h('div.set-wrap', null, row, h('div.rir-row', null, h('span.rir-label', null, 'Reps left'), chips));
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
        h(log.target ? 'span.pill' : 'span.pill.pill-muted', null, log.target ? formatTarget(log.target, ex) : 'Extra'),
      ),
      tip && log.target ? nextBox(tip, log.target, lastAt, session.startedAt) : h('p.last', null, lastText ? [h('span.last-label', null, 'Last'), lastText] : 'First time'),
      swapRow,
      log.sets.length && log.sets.every((x) => x.secs != null) ? null : h('div.set-head', null, h('span', null, 'Set'), h('span', null, ex?.equipment === 'dumbbell' ? 'kg each' : 'kg'), h('span', null, 'Reps'), h('span')),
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
        swapRow
          ? h('button.foot-btn', {
              type: 'button',
              'aria-label': `Swap ${name}`,
              onclick: (e: Event) => {
                (e.currentTarget as HTMLElement).classList.toggle('on');
                swapRow.hidden = !swapRow.hidden;
              },
            }, icon('swap', 18), 'Swap')
          : null,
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


  // Last set of an exercise logged: bring the next unfinished one into view.
  const jumpFrom = (index: number) => {
    const j = nextUnfinished(session.exercises, index);
    if (j === null) return;
    setTimeout(() => {
      const target = cards.children[j] as HTMLElement | undefined;
      if (!target) return;
      const inset = parseFloat(getComputedStyle(document.body).paddingTop) || 0;
      const top = target.getBoundingClientRect().top + window.scrollY - inset - 12;
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    }, 350);
  };

  renderCards();
  return { cards, add: addExercise(ctx, session, prior, renderCards) };
}

function addExercise(ctx: Ctx, session: Session, prior: () => Session[], onAdded: () => void): HTMLElement {
  const { store } = ctx;
  const listId = 'exercise-names';
  const input = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Exercise name', list: listId, autocomplete: 'off', enterKeyHint: 'done' });
  input.setAttribute('list', listId);
  const region = h<HTMLSelectElement>('select', { 'aria-label': 'Body part' },
    h('option', { value: 'upper' }, 'Upper body (+2.5 kg)'),
    h('option', { value: 'lower' }, 'Lower body (+5 kg)'));
  const form = h('form.add-ex', {
    hidden: true,
    onsubmit: async (e: Event) => {
      e.preventDefault();
      if (!input.value.trim()) return input.focus();
      const ex = await store.ensureExercise(input.value, region.value as Region);
      const last = lastLog(prior(), ex.id);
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
