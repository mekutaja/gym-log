import { isMain, trainTarget } from '../domain/training';
import { AREA_LABEL, loadOn, noteJoint } from '../domain/joints';
import { lastLog } from '../domain/sessionBuilder';
import { findOption, isProgramDay } from '../domain/program';
import { canReplace, replaceInProgram, replacements, settleInSession, shouldAsk, swapKey } from '../domain/replace';
import { applyRefit, backToPlanned, refit, standInLog, standInsFor, useStandIn } from '../domain/standIn';
import type { Area, DayType, Exercise, ExerciseLog, Session } from '../domain/types';
import { dayName, sessionName, formatTarget } from './format';
import { h } from './h';
import { openHurts } from './hurts';
import { icon } from './icons';
import type { Ctx } from './today';

export const canSwap = (session: Session, log: ExerciseLog) =>
  session.day !== 'fun' && log.sets.some((s) => !s.done) && log.sets.every((s) => s.secs == null);

/** The choices: back to the planned exercise (if this is a stand-in), then up to three stand-ins. */
function standInRows(ctx: Ctx, session: Session, index: number, forGood: boolean, done: (at: number) => void): HTMLElement[] {
  const { data } = ctx.store;
  const log = session.exercises[index];
  const name = (id: string) => ctx.store.exercise(id)?.name ?? id;
  const go = (r: { exercises: ExerciseLog[]; at: number }) => {
    session.exercises = r.exercises;
    void ctx.store.putSession(session);
    done(r.at);
  };
  const from = log.insteadOf ?? log.exerciseId;
  const pick = (ex: Exercise) => {
    const ask = shouldAsk(data, session, from, ex.id);
    session.exercises = useStandIn(index, ex, session, data).exercises;
    void ctx.store.putSession(session);
    if (forGood) makePermanent(ctx, session, from, ex.id);
    else if (ask) {
      void ctx.store.setSettings({ ...data.settings, askedSwaps: [...data.settings.askedSwaps, swapKey(session.day as DayType, from, ex.id)] });
      askSheet(`Third time instead of ${name(from)}`, `Put ${name(ex.id)} in ${sessionName(session)} for good? The app asks this only once.`, () => {
        makePermanent(ctx, session, from, ex.id);
        done(session.exercises.findIndex((l) => l.exerciseId === ex.id));
      });
    }
    done(session.exercises.findIndex((l) => l.exerciseId === ex.id));
  };
  const back = log.insteadOf ? backToPlanned(index, session, data) : null;
  const rows = standInsFor(log.exerciseId, session, data).map((ex) => {
    const o = standInLog(index, ex, session, data);
    const kg = o.sets[0]?.kg ?? null;
    const t = o.target;
    const known = lastLog(data.sessions, ex.id, session.id);
    return h('button.stand', { type: 'button', onclick: () => pick(ex) },
      h('span', null, h('b', null, name(ex.id)), h('small', null, known ? 'Done before' : kg ? 'New, weight is a guess' : 'New')),
      h('span.stand-kg', null, kg === null ? 'Find weight' : kg === 0 ? 'Bodyweight' : `${kg} kg`,
        h('small', null, `${o.sets.length}${t ? ` × ${t.repMin === t.repMax ? t.repMax : `${t.repMin}–${t.repMax}`}` : ' sets'}`)));
  });
  return [
    ...(back ? [h('button.stand.stand-planned', { type: 'button', onclick: () => go(back) }, h('span', null, h('b', null, `Back to ${name(log.insteadOf!)}`)), icon('back', 20))] : []),
    ...rows,
    ...(rows.length ? [] : [h('p.muted', null, 'Nothing similar in your exercise list.')]),
  ];
}

/** Put a stand-in in the program for good. The workout already has it. */
export function makePermanent(ctx: Ctx, session: Session, from: string, to: string): void {
  const { store } = ctx;
  if (!canReplace(store.data.program, session.day, from, to)) return;
  const old = { program: store.data.program, exercises: session.exercises };
  const t = replacements(store.data, session.day, from).find((r) => r.ex.id === to)
    ?? findOption(store.data.program, session.day, from)!;
  const program = replaceInProgram(old.program, session.day, from, to, t);
  void store.setProgram(program);
  session.exercises = settleInSession(session, program, from, to);
  void store.putSession(session);
  ctx.toast(`${store.exercise(to)?.name ?? to} is now in ${sessionName(session)}`);
}

/** The same swap for the third time: make it permanent? */
function askSheet(title: string, text: string, onYes: () => void): void {
  const wrap = h('div.sheet-back');
  wrap.append(h('div.sheet', { role: 'dialog', 'aria-label': title }, h('h2', null, title), h('p.muted.small', null, text),
    h('div.stack', null,
      h('button.primary.wide', { type: 'button', onclick: () => { wrap.remove(); onYes(); } }, 'From now on'),
      h('button.secondary.wide', { type: 'button', 'data-back': true, onclick: () => wrap.remove() }, 'Today only'))));
  document.body.append(wrap);
}

export function openStandIns(ctx: Ctx, session: Session, index: number, done: (at: number) => void): void {
  const log = session.exercises[index];
  const logged = log.sets.filter((s) => s.done).length;
  const left = log.sets.length - logged;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) close(); } });
  const { store } = ctx;
  /** Put a changed workout in place, with a way back. */
  const use = (next: Session, text: string, undoToo?: () => void) => {
    const old = { exercises: session.exercises, sore: session.sore };
    const at = Math.max(0, next.exercises.findIndex((l) => l.insteadOf === (log.insteadOf ?? log.exerciseId) && l.sets.some((s) => !s.done)));
    session.exercises = next.exercises;
    session.sore = next.sore;
    void store.putSession(session);
    done(next.exercises.some((l) => l.exerciseId === log.exerciseId && l.sets.some((s) => !s.done)) ? next.exercises.findIndex((l) => l.exerciseId === log.exerciseId) : at);
    const el = h('div.toast.undo', { role: 'status' }, h('span', null, text), h('button', { type: 'button', onclick: () => {
      el.remove();
      session.exercises = old.exercises;
      session.sore = old.sore;
      undoToo?.();
      void store.putSession(session);
      done(index);
    } }, 'Undo'));
    document.body.append(el);
    setTimeout(() => el.remove(), 6000);
    // Undo restores the list as it was, so it must go once something new is logged or changed.
    document.addEventListener('click', (e) => { if (!el.contains(e.target as Node)) el.remove(); }, { once: true, capture: true });
  };
  /** Remember that this exercise hurts a spot, and swap it now. */
  const hurtsToo = (area: Area) => {
    close();
    const before = store.data.settings.joints;
    void store.setSettings({ ...store.data.settings, joints: noteJoint(before, area, log.exerciseId, 'hurts') });
    const sore = session.sore ?? [];
    // Only this exercise: the rest was decided when the spot was picked.
    const items = refit(session, store.data, sore).map((i) => (i.index === index ? i : { ...i, state: 'same' as const }));
    use(applyRefit(session, store.data, items, sore), 'Remembered and swapped', () => void store.setSettings({ ...store.data.settings, joints: before }));
  };
  const spots = (session.sore ?? []).filter((a) => (loadOn(log.exerciseId, a, store.data.settings.joints) ?? 0) < 3);
  // An extra exercise, or a workout from the old program, has no place in the program to change.
  const planned = log.insteadOf ?? log.exerciseId;
  const inProgram = isProgramDay(store.data.program, session.day) && !!findOption(store.data.program, session.day, planned);
  let forGood = false;
  const sheet = h('div.sheet', { role: 'dialog', 'aria-label': 'Do another exercise' });
  const draw = () => sheet.replaceChildren(...[
    h('h2', null, `Instead of ${store.exercise(log.exerciseId)?.name ?? log.exerciseId}`),
    h('p.muted.small', null, [
      logged ? `Your ${logged} logged ${logged === 1 ? 'set stays' : 'sets stay'}. ${left} to go.` : '',
      forGood ? `Changes ${sessionName(session)} for good. You can change it back in Program.` : logged ? '' : 'Today only. Your program stays the same.',
    ].filter(Boolean).join(' ')),
    ...(inProgram ? [h('div.seg.seg-when', { role: 'radiogroup', 'aria-label': 'For how long' }, ['Today only', 'From now on'].map((t, i) =>
      h(!!i === forGood ? 'button.seg-btn.on' : 'button.seg-btn', { type: 'button', role: 'radio', 'aria-checked': String(!!i === forGood), onclick: () => { forGood = !!i; draw(); } }, t)))] : []),
    ...standInRows(ctx, session, index, forGood, (at) => { close(); done(at); }),
    // Pain is about today, so these go when changing the program.
    ...(forGood ? [] : [
      ...spots.map((a) => h('button.dashed.wide.sheet-hurt', { type: 'button', onclick: () => hurtsToo(a) }, `This hurts my ${a === 'back' ? 'lower back' : AREA_LABEL[a].toLowerCase()} too`)),
      h('button.dashed.wide.sheet-hurt', { type: 'button', onclick: () => { close(); openHurts(ctx, session, false, (next) => use(next, 'Workout changed')); } }, session.sore?.length ? 'Change what hurts' : 'Something hurts'),
    ]),
    h('button.ghost.wide', { type: 'button', 'data-back': true, onclick: close }, 'Cancel'),
  ]);
  draw();
  wrap.append(sheet);
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
}

/** In Program: replace one exercise for good, with a stand-in, the one it replaced before, or any other. */
export function openReplace(ctx: Ctx, day: DayType, from: string, done: () => void): void {
  const { store } = ctx;
  const name = (id: string) => store.exercise(id)?.name ?? id;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) close(); } });
  const option = findOption(store.data.program, day, from)!;
  const put = (to: string, reps: { repMin: number; repMax: number }) => {
    if (!canReplace(store.data.program, day, from, to)) return ctx.toast(`${name(to)} is already in ${dayName(store.data.program, day)}`);
    void store.setProgram(replaceInProgram(store.data.program, day, from, to, reps));
    close();
    ctx.toast(`${name(to)} is now in ${dayName(store.data.program, day)}`);
    done();
  };
  const input = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Another exercise', autocomplete: 'off', 'aria-label': 'Another exercise' });
  input.setAttribute('list', 'program-names');
  wrap.append(h('div.sheet', { role: 'dialog', 'aria-label': 'Replace' },
    h('h2', null, `Replace ${name(from)}`),
    h('p.muted.small', null, `From the next workout, in ${dayName(store.data.program, day)}. Its history stays.`),
    replacements(store.data, day, from).map((r) => ({ ...r, shown: trainTarget({ sets: option.sets, repMin: r.repMin, repMax: r.repMax }, r.ex, isMain(store.data.program, day, from), store.data.settings.training) })).map((r) => h('button.stand', { type: 'button', onclick: () => put(r.ex.id, r) },
      h('span', null, h('b', null, r.ex.name), option.was?.exerciseId === r.ex.id ? h('small', null, 'What you had before') : null),
      h('span.stand-kg', null, h('small', null, formatTarget(r.shown))))),
    h('form.sheet-hurt', { onsubmit: async (e: Event) => {
      e.preventDefault();
      if (!input.value.trim()) return input.focus();
      const ex = await store.ensureExercise(input.value, store.exercise(from)?.region ?? 'upper');
      put(ex.id, option);
    } }, h('div.row', null, input, h('button.primary', { type: 'submit' }, 'Use'))),
    h('button.ghost.wide', { type: 'button', 'data-back': true, onclick: close }, 'Cancel')));
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
}
