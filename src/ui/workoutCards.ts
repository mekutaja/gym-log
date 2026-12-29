import { restFor, trainTarget } from '../domain/training';
import { doneSets } from '../domain/metrics';
import { newBests } from '../domain/records';
import { breakOffer, firstSetFix, suggest, withSuggestion, type Suggestion } from '../domain/suggest';
import { isFinished, nextUnfinished, upNext } from '../domain/today';
import { addSet, fillForward, formatLastTime, lastEntry, lastLog, lastTimeGroups, logSet, newExerciseLog, removeSet, swapExercise } from '../domain/sessionBuilder';
import type { Exercise, ExerciseLog, Region, Session, SetEntry, Target } from '../domain/types';
import { dateLine, daysAgo, formatTarget, parseKg, parseReps } from './format';
import { h } from './h';
import { icon } from './icons';
import { swipeWeight } from '../domain/overload';
import { stepValue } from '../domain/spin';
import { spinBox, spinHint } from './spin';
import { canSwap, openStandIns } from './standIn';
import type { Ctx } from './today';

/** "Last time | Today" with the reason below. */
function nextBox(tip: Suggestion, target: Target, last: { at: number; log: ExerciseLog } | null, now: number, onTap: () => void, away: boolean): HTMLElement {
  const goal = away ? undefined : tip.reps;
  const reps = target.repMin === target.repMax ? `${target.repMax}` : `${target.repMin}–${target.repMax}`;
  return h('div.next', { onclick: onTap },
    h('div.next-cols', null,
      h('div', null,
        h('span.last-label', null, 'Last time'),
        last ? lastTimeGroups(last.log).map((g) => h('p', null, g)) : h('p', null, 'Not done yet'),
        last ? h('p.next-date', null, `${dateLine(new Date(last.at))} · ${daysAgo(last.at, now)}`) : null),
      h('div', null,
        h('span.last-label', null, 'Today'),
        h('p.next-kg', null,
          tip.kg === null ? 'Find your weight' : tip.kg === 0 ? 'Bodyweight' : `${tip.kg} kg`,
          tip.kg === null ? null : goal ? h('span.next-goal', null, ` × ${goal}`) : h('small', null, ` × ${reps}`)))),
    // After a break, last time's goal is out of date.
    h('p.next-why', null, away && tip.reps ? `Get every set to ${target.repMax} reps, then go up` : tip.why));
}

/**
 * Exercise cards for a workout. live: the workout happening now (rest timer,
 * suggested weight, finished exercises folded at the top, an exercise opened big). Not live: editing a past workout. Every change is saved at once.
 */
export function workoutCards(ctx: Ctx, session: Session, opts: { live: boolean; onChange: () => void }) {
  const { store } = ctx;
  const save = () => store.putSession(session);
  const cards = h('div.cards');
  const focusHost = h('div');
  /** Card of each exercise still to do, or opened from the finished list. */
  let cardEls = new Map<number, HTMLElement>();
  /** Finished exercises opened again from the list, by exercise id. */
  const opened = new Set<string>();
  /** Just finished but waiting for its "reps left" tap, so it isn't folded yet. */
  let held: string | null = null;
  /** Cards whose buttons (set, note, swap, remove) are shown, by exercise id. */
  const moreOpen = new Set<string>();
  /** The set logged just now, so a new best lights up once. */
  let justLogged: { id: string; set: number } | null = null;
  /** "Keep" was tapped on the weight offer. */
  const keptWeight = new Set<string>();
  const keptBreak = new Set<string>();
  /** The exercise shown big, and the set picked there (null: the next open one). */
  let focus: number | null = null;
  let focusSet: number | null = null;
  const updateProgress = opts.onChange;
  // "Last time" means the last time before this workout.
  const prior = () => store.data.sessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);

  const renderCards = () => {
    cardEls = new Map();
    const make = (i: number) => {
      const el = card(i);
      cardEls.set(i, el);
      return el;
    };
    const all = session.exercises.map((_, i) => i);
    const folded = (i: number) => opts.live && isFinished(session.exercises[i]) && session.exercises[i].exerciseId !== held;
    const done = all.filter(folded);
    cards.replaceChildren(
      ...(done.length ? [doneList(done, all.length, make)] : []),
      ...all.filter((i) => !folded(i)).map(make));
    focusHost.replaceChildren(...(focus !== null && session.exercises[focus] ? [focusView(focus)] : []));
    updateProgress();
  };

  /** Finished exercises, one line each. Tap one to open it right there, tap again to close it. */
  const doneList = (done: number[], total: number, make: (i: number) => HTMLElement) =>
    h('section.done-list', null,
      h('p.done-title', null, `${done.length} of ${total} done`),
      done.map((i) => {
        const log = session.exercises[i];
        const isOpen = opened.has(log.exerciseId);
        return [
          h('button.done-row', {
            type: 'button',
            'aria-expanded': String(isOpen),
            onclick: () => {
              if (isOpen) opened.delete(log.exerciseId);
              else opened.add(log.exerciseId);
              renderCards();
            },
          }, icon('check', 18), h('span.done-name', null, nameOf(log)), h('span.done-sets', null, formatLastTime(log)?.replaceAll(' kg', '') ?? `${log.sets.length} sets`)),
          isOpen ? make(i) : null,
        ];
      }).flat());

  const nameOf = (log: ExerciseLog) => store.exercise(log.exerciseId)?.name ?? log.exerciseId;

  /** Save a change. redraw: rebuild the screen (not while typing). */
  const change = (index: number, next: ExerciseLog, redraw = false) => {
    const before = isFinished(session.exercises[index]);
    session.exercises[index] = next;
    void save();
    if (!redraw) return;
    renderCards();
    // Not finished any more: it left the list at the top, so follow it.
    if (opts.live && before && !isFinished(next) && focus === null) scrollToCard(index);
  };

  /** Last time's reps, shown faintly in an empty box and logged if left empty. Nothing the first time: then it asks. */
  const repsHint = (index: number, i: number): string => {
    const log = session.exercises[index];
    const last = lastLog(prior(), log.exerciseId);
    const lastDone = last ? doneSets(last) : [];
    return String(lastDone[i]?.reps ?? lastDone.at(-1)?.reps ?? '');
  };

  /** Say what is missing, at the box that needs it, until something is entered. */
  const ask = (input: HTMLInputElement, text: string) => {
    document.querySelectorAll('.ask-msg').forEach((x) => x.remove());
    document.querySelectorAll('.ask').forEach((x) => x.classList.remove('ask'));
    const box = input.closest('.spin') ?? input;
    const msg = h('p.ask-msg', { role: 'alert' }, text);
    box.classList.add('ask', 'shake');
    setTimeout(() => box.classList.remove('shake'), 400);
    const cta = input.closest('.focus')?.querySelector('.fx-cta');
    if (cta) cta.before(msg);
    else input.closest('.set-row')?.after(msg);
    input.addEventListener('input', () => { msg.remove(); box.classList.remove('ask'); }, { once: true });
  };

  /** Log one set, or point at the box that is still empty. */
  const logAt = (index: number, i: number, kg: HTMLInputElement, reps: HTMLInputElement) => {
    const log = session.exercises[index];
    const cur = log.sets[i];
    if (cur.kg === null) return ask(kg, 'Enter the weight first');
    const hint = repsHint(index, i);
    // An empty reps box logs what its placeholder shows.
    const withReps = cur.reps === null && hint !== ''
      ? { ...log, sets: log.sets.map((x, j) => (j === i ? { ...x, reps: Number(hint) } : x)) }
      : log;
    const next = logSet(withReps, i, opts.live ? Date.now() : session.startedAt);
    if (!next) return ask(reps, 'How many reps did you do?');
    (document.activeElement as HTMLElement | null)?.blur();
    justLogged = opts.live ? { id: log.exerciseId, set: i } : null;
    if (opts.live) {
      const { trackRir } = store.data.settings;
      ctx.timer.start(restFor(store.data.settings, store.exercise(log.exerciseId)));
      opened.delete(log.exerciseId);
      held = trackRir && isFinished(next) ? log.exerciseId : null;
      focusSet = null;
      // Shown big: the next exercise opens by itself, unless "reps left" is still to tap.
      if (focus !== null && isFinished(next) && !held) {
        session.exercises[index] = next;
        focus = nextUnfinished(session.exercises, index);
      }
    }
    change(index, next, true);
    // After the redraw, so "next" is right. A weight offer needs a tap first, so the timer stays small then.
    if (opts.live && store.data.settings.fullRest && !(i === 0 && firstSetFix(next, store.exercise(next.exerciseId)!))) ctx.timer.openBig();
    // The big view may have moved on, or the card was used: say it in words then.
    if (justLogged && newBests(next, session, store.data.sessions)[i] && !focusHost.querySelector('.fx-set.pop')) {
      const { kg: k, reps: r } = next.sets[i];
      ctx.toast(`New best: ${nameOf(next)} ${k ? `${k} kg × ${r}` : `${r} reps`}`);
    }
    justLogged = null;
    // Keep the weight offer clear of the rest bar.
    if (focus === null) cardEls.get(index)?.querySelector('.fix')?.scrollIntoView({ block: 'center' });
    if (opts.live) jumpFrom(index);
  };

  const undoAt = (index: number, i: number) => {
    const log = session.exercises[index];
    change(index, { ...log, sets: log.sets.map((x, j) => (j === i ? { kg: x.kg, reps: x.reps, done: false } : x)) }, true);
  };

  /** Save "reps left" for a logged set; the same number again clears it. */
  const pickRir = (index: number, i: number, v: number) => {
    const log = session.exercises[index];
    const sets = log.sets.map((x, j) => {
      if (j !== i) return x;
      const { rir: _old, ...rest } = x;
      return x.rir === v ? rest : { ...rest, rir: v };
    });
    const wasHeld = held === log.exerciseId;
    if (wasHeld) {
      held = null;
      if (focus === index) focus = nextUnfinished(session.exercises, index);
    }
    change(index, { ...log, sets }, true);
    if (wasHeld) jumpFrom(index);
  };

  /** "Reps left" chips of a logged set. Tap again to clear. */
  const rirRow = (index: number, i: number, label = 'Reps left') => {
    const s = session.exercises[index].sets[i];
    const chips = [0, 1, 2, 3].map((v) =>
      h(s.rir === v ? 'button.rir-chip.on' : 'button.rir-chip', {
        type: 'button',
        'aria-pressed': String(s.rir === v),
        onclick: () => pickRir(index, i, v),
      }, v === 3 ? '3+' : String(v)));
    return h('div.rir-row', null, h('span.rir-label', null, label), chips);
  };

  /** After a first set far outside the range: offer a better weight for the rest. */
  const fixOffer = (index: number): HTMLElement | null => {
    const log = session.exercises[index];
    const ex = store.exercise(log.exerciseId);
    if (!ex || !opts.live || session.deload || keptWeight.has(log.exerciseId)) return null;
    const fix = firstSetFix(log, ex);
    if (!fix) return null;
    const kg = log.sets[0].kg!;
    return weightStrip(ex, `That was ${fix.light ? 'light' : 'heavy'}`, kg, fix.kg,
      () => { keptWeight.add(log.exerciseId); renderCards(); },
      (to) => change(index, { ...log, sets: fillForward(log.sets, 1, to) }, true));
  };

  /** Before the first set after weeks off: a lighter weight, only if tapped. Gone once the weight is changed. */
  const breakStrip = (index: number): HTMLElement | null => {
    const log = session.exercises[index];
    const ex = store.exercise(log.exerciseId);
    if (!ex || !log.target || !opts.live || session.deload || keptBreak.has(log.exerciseId) || doneSets(log).length) return null;
    const off = breakOffer(ex, prior(), session.startedAt);
    const kg = log.sets[0]?.kg;
    if (!off || !kg || off.kg >= kg || kg !== suggest(ex, log.target, prior()).kg) return null;
    const keep = () => { keptBreak.add(log.exerciseId); renderCards(); };
    return weightStrip(ex, `${off.weeks} weeks off`, kg, off.kg, keep, (to) => change(index, { ...log, sets: fillForward(log.sets, 0, to) }, true));
  };

  /** A slim strip: what happened, a weight to swipe, and Use. Keep leaves things as they are. */
  const weightStrip = (ex: Exercise, title: string, kg: number, offer: number, keep: () => void, apply: (kg: number) => void): HTMLElement => {
    const pick = h<HTMLInputElement>('input.num', { type: 'text', inputMode: 'decimal', enterKeyHint: 'done', autocomplete: 'off', value: offer, 'aria-label': 'Weight for the next sets, kg' });
    const use = () => {
      const to = parseKg(pick.value) || offer;
      if (to === kg) return keep();
      apply(to);
    };
    return h('div.fix', null,
      h('p', null, h('b', null, title), h('button.fix-keep', { type: 'button', onclick: keep }, `Keep ${kg}`)),
      spinBox(pick, { move: (v, n) => swipeWeight(v, n, ex), min: 0, parse: parseKg, from: () => offer }),
      h('button.primary.fix-use', { type: 'button', onclick: use }, 'Use'));
  };

  const openFocus = (index: number) => {
    focus = index;
    focusSet = null;
    renderCards();
  };

  /** One exercise on the whole screen, one set at a time. */
  const focusView = (index: number): HTMLElement => {
    const log = session.exercises[index];
    const ex = store.exercise(log.exerciseId);
    const last = lastEntry(prior(), log.exerciseId);
    const tip = ex && log.target && !session.deload ? suggest(ex, log.target, prior()) : null;
    const openAt = log.sets.findIndex((s) => !s.done);
    const at = focusSet !== null && log.sets[focusSet] ? focusSet : openAt >= 0 ? openAt : log.sets.length - 1;
    const s = log.sets[at];
    const bests = newBests(log, session, store.data.sessions);
    const tiles = log.sets.map((x, i) =>
      h(`button.fx-set${x.done ? '.done' : ''}${i === at ? '.on' : ''}${bests[i] ? '.best' : ''}${bests[i] && justLogged?.id === log.exerciseId && justLogged.set === i ? '.pop' : ''}`, {
        type: 'button',
        'aria-label': `Set ${i + 1}${bests[i] ? ', new best' : ''}`,
        'aria-pressed': String(i === at),
        onclick: () => { focusSet = i; renderCards(); },
      }, h('small', null, bests[i] ? 'Best' : `Set ${i + 1}`), h('span', null, x.done ? `${x.kg === 0 ? 'BW' : x.kg} × ${x.reps}` : i === openAt ? 'Now' : '–')));
    const hint = s ? repsHint(index, at) : '';
    const typed = (next: ExerciseLog) => {
      change(index, next);
      const x = next.sets[at];
      if (x.done) tiles[at].querySelector('span')!.textContent = `${x.kg === 0 ? 'BW' : x.kg ?? '–'} × ${x.reps ?? '–'}`;
      else ctaText.textContent = logText(x);
    };
    /** Weight and reps entered: the button says what it will save. */
    const logText = (x: SetEntry) => (x.kg === null || !x.reps ? `Log set ${at + 1}` : x.kg === 0 ? `Log ${x.reps} rep${x.reps === 1 ? '' : 's'}` : `Log ${x.kg} kg × ${x.reps}`);
    const ctaText = h('span', null, s ? logText(s) : '');
    const kg = h<HTMLInputElement>('input.num.kg', {
      type: 'text', inputMode: 'decimal', enterKeyHint: 'next', autocomplete: 'off', value: s?.kg ?? '', placeholder: '–',
      'aria-label': `Set ${at + 1} kg${ex?.equipment === 'dumbbell' ? ' per dumbbell' : ''}`,
      oninput: () => {
        const cur = session.exercises[index];
        typed({ ...cur, sets: fillForward(cur.sets, at, parseKg(kg.value)) });
      },
    });
    const reps = h<HTMLInputElement>('input.num.reps', {
      type: 'text', inputMode: 'numeric', pattern: '[0-9]*', enterKeyHint: 'done', autocomplete: 'off', value: s?.reps ?? '', placeholder: hint || '–',
      'aria-label': `Set ${at + 1} reps`,
      oninput: () => {
        const cur = session.exercises[index];
        typed({ ...cur, sets: cur.sets.map((x, j) => (j === at ? { ...x, reps: parseReps(reps.value) } : x)) });
      },
    });
    const kgFrom = () => log.sets.slice(0, at).findLast((x) => x.kg !== null)?.kg ?? null;
    const note = h<HTMLTextAreaElement>('textarea.note', {
      rows: 2, placeholder: 'Note, e.g. wrist felt off', value: log.note, hidden: log.note === '',
      oninput: () => change(index, { ...session.exercises[index], note: note.value }),
    });
    const t = log.target;
    const lastDoneSet = log.sets.findLastIndex((x) => x.done);
    const waiting = held === log.exerciseId;
    const nextUp = waiting ? nextUnfinished(session.exercises, index) : null;
    const swap = opts.live && canSwap(session, log);
    const openSwap = () => openStandIns(ctx, session, index, (at) => { focus = at; focusSet = null; held = null; renderCards(); });
    return h('div.focus', { role: 'dialog', 'aria-label': nameOf(log) },
      h('div.fx-bar', null,
        h('button.round', { type: 'button', 'aria-label': 'Close', 'data-back': true, onclick: () => { focus = null; renderCards(); scrollToCard(index, false); } }, icon('x', 22)),
        h('span', null, `${index + 1} of ${session.exercises.length}`),
        h('button.round', { type: 'button', 'aria-label': 'Note', onclick: () => { note.hidden = !note.hidden; if (!note.hidden) note.focus(); } }, icon('note', 20))),
      h('h1', null, nameOf(log)),
      log.insteadOf ? h('p.instead', null, `Instead of ${store.exercise(log.insteadOf)?.name ?? log.insteadOf}`) : null,
      h('p.fx-last', null, last ? `Last ${formatLastTime(last.log)} · ${daysAgo(last.at, session.startedAt)}` : 'First time'),
      tip && tip.kg === null ? h('p.fx-last', null, tip.why) : null,
      note,
      h('div.fx-sets', null, tiles),
      breakStrip(index),
      fixOffer(index),
      s
        ? h('div.fx-boxes', null,
            h('div', null, h('span.fx-label', null, ex?.equipment === 'dumbbell' ? 'kg each' : 'kg'),
              spinBox(kg, { move: (v, n) => swipeWeight(v, n, ex), min: 0, parse: parseKg, from: kgFrom })),
            h('div', null, h('span.fx-label', null, t ? `Reps · ${t.repMin === t.repMax ? t.repMax : `${t.repMin}–${t.repMax}`}` : 'Reps'),
              spinBox(reps, { move: (v, n) => stepValue(v, n, 1, 1), min: 1, parse: parseReps, from: () => (hint === '' ? null : Number(hint)), start: t?.repMin })))
        : null,
      !s ? null
        : waiting
          ? h('button.primary.fx-cta', {
              type: 'button',
              onclick: () => { held = null; focus = nextUp; focusSet = null; renderCards(); jumpFrom(index); },
            }, nextUp === null ? 'Done' : `Next: ${nameOf(session.exercises[nextUp])}`)
          : s.done
            ? h('button.fx-cta', { type: 'button', onclick: () => undoAt(index, at) }, `Undo set ${at + 1}`)
            : h('button.primary.fx-cta', { type: 'button', onclick: () => logAt(index, at, kg, reps) }, icon('check', 24), ctaText),
      swap ? h('button.ghost.wide.cant', { type: 'button', onclick: openSwap }, icon('swap', 18), "Can't do this one") : null,
      store.data.settings.trackRir && lastDoneSet >= 0 ? rirRow(index, lastDoneSet, `Set ${lastDoneSet + 1}: reps left`) : null);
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
                const next = swapExercise(log, trainTarget(o, store.exercise(o.exerciseId), false, store.data.settings.training), lastLog(prior(), o.exerciseId), session.deload);
                update(opts.live && !session.deload ? withSuggestion(next, store.exercise(o.exerciseId), prior()) : next, true);
              },
            }, oname);
          }))
      : null;

    const update = (next: ExerciseLog, redraw = false) => {
      log = next;
      change(index, next, redraw);
    };

    const bests = newBests(log, session, store.data.sessions);
    const kgInputs: HTMLInputElement[] = [];
    // The next set to do gets swipe boxes (live workouts only).
    const spinAt = opts.live ? log.sets.findIndex((s) => !s.done && s.secs == null) : -1;
    const rows = log.sets.map((s, i) => {
      if (s.secs != null) return h('div.set-row.done.timed', null, h('span.idx', null, i + 1), h('span.timed-val', null, `${s.secs} s worked`));
      const placeholder = repsHint(index, i);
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
          if (log.sets[i].done) undoAt(index, i);
          else logAt(index, i, kg, reps);
        },
      }, icon('check', 24));
      const spin = i === spinAt;
      const kgFrom = () => {
        for (let j = i - 1; j >= 0; j--) if (log.sets[j].kg !== null) return log.sets[j].kg;
        return lastDone[i]?.kg ?? lastDone.at(-1)?.kg ?? null;
      };
      const row = h(s.done ? `div.set-row.done${bests[i] ? '.best' : ''}` : spin ? 'div.set-row.spin-row' : 'div.set-row', null,
        h('span.idx', bests[i] ? { title: 'New best' } : null, i + 1),
        spin ? spinBox(kg, { move: (v, n) => swipeWeight(v, n, ex), min: 0, parse: parseKg, from: kgFrom }) : kg,
        spin ? spinBox(reps, { move: (v, n) => stepValue(v, n, 1, 1), min: 1, parse: parseReps, from: () => (placeholder === '' ? null : Number(placeholder)), start: log.target?.repMin }) : reps,
        check);
      if (spin) {
        const hint = spinHint();
        if (hint) return h('div.set-wrap', null, row, hint);
      }
      const offer = i === 0 ? fixOffer(index) : null;
      const rir = s.done && store.data.settings.trackRir ? rirRow(index, i) : null;
      return offer || rir ? h('div.set-wrap', null, row, rir, offer) : row;
    });

    const note = h<HTMLTextAreaElement>('textarea.note', {
      rows: 2,
      placeholder: 'Note, e.g. wrist felt off',
      value: log.note,
      hidden: !noteOpen,
      oninput: () => update({ ...log, note: note.value }),
    });

    const foot = h(
      'div.card-foot',
      { hidden: opts.live && !moreOpen.has(log.exerciseId) },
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
    );

    const el = h(
      'section.card',
      null,
      h(
        opts.live ? 'div.card-head.tap' : 'div.card-head',
        opts.live ? { onclick: () => openFocus(index) } : null,
        h('h2', null, opts.live ? h('button.name-btn', { type: 'button', 'aria-label': `Open ${name} big` }, name) : name),
        h(log.target ? 'span.pill' : 'span.pill.pill-muted', null, log.target ? formatTarget(log.target, ex) : 'Extra'),
        opts.live ? h('button.more', {
          type: 'button', 'aria-label': `More for ${name}`, 'aria-expanded': String(moreOpen.has(log.exerciseId)),
          onclick: (e: Event) => {
            e.stopPropagation();
            const show = !moreOpen.has(log.exerciseId);
            if (show) moreOpen.add(log.exerciseId);
            else moreOpen.delete(log.exerciseId);
            foot.hidden = !show;
            (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(show));
          },
        }, icon('more', 22)) : null,
      ),
      tip && log.target ? nextBox(tip, log.target, lastAt, session.startedAt, () => openFocus(index), !!ex && !!breakOffer(ex, prior(), session.startedAt)) : h('p.last', null, lastText ? [h('span.last-label', null, 'Last'), lastText] : 'First time'),
      swapRow,
      breakStrip(index),
      log.sets.length && log.sets.every((x) => x.secs != null) ? null : h('div.set-head', null, h('span', null, 'Set'), h('span', null, ex?.equipment === 'dumbbell' ? 'kg each' : 'kg'), h('span', null, 'Reps'), h('span')),
      rows,
      note,
      foot,
    );
    return el;
  };


  // Last set of an exercise logged: bring the next unfinished one into view.
  const jumpFrom = (index: number) => {
    const j = nextUnfinished(session.exercises, index);
    if (j === null) return;
    if (focus === null) setTimeout(() => scrollToCard(j), 350);
  };

  const scrollToCard = (index: number, glide = true) => {
    const target = cardEls.get(index);
    if (!target) return;
    const inset = parseFloat(getComputedStyle(document.body).paddingTop) || 0;
    const top = target.getBoundingClientRect().top + window.scrollY - inset - 12;
    const smooth = glide && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  };

  if (opts.live)
    ctx.timer.nextInfo = () => {
      const n = upNext(session.exercises);
      if (!n) return { title: 'That was the last set', value: '' };
      const log = session.exercises[n.exercise];
      const kg = log.sets[n.set].kg;
      const reps = log.target ? ` × ${log.target.repMin === log.target.repMax ? log.target.repMax : `${log.target.repMin}–${log.target.repMax}`}` : '';
      return {
        title: `Next: ${nameOf(log)}, set ${n.set + 1} of ${log.sets.length}`,
        value: kg === null ? 'Find your weight' : `${kg === 0 ? 'Bodyweight' : `${kg} kg`}${reps}`,
      };
    };

  if (opts.live)
    ctx.timer.rirInfo = () => {
      if (!store.data.settings.trackRir) return null;
      // The set logged last, so it is still right after the app was closed.
      let last: { index: number; i: number; at: number } | null = null;
      session.exercises.forEach((log, index) => log.sets.forEach((s, i) => {
        if (s.done && s.doneAt && (!last || s.doneAt > last.at)) last = { index, i, at: s.doneAt };
      }));
      if (!last) return null;
      const { index, i } = last as { index: number; i: number };
      return { label: `Reps left, set ${i + 1}`, value: session.exercises[index].sets[i].rir, pick: (v) => pickRir(index, i, v) };
    };

  renderCards();
  return { cards: h('div', null, cards, focusHost), add: addExercise(ctx, session, prior, renderCards) };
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
