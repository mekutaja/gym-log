import { lastLog } from '../domain/sessionBuilder';
import { findOption, isProgramDay } from '../domain/program';
import { canReplace, replaceInProgram, replacements, settleInSession, shouldAsk, swapKey } from '../domain/replace';
import { backToPlanned, standInLog, standInsFor, useStandIn } from '../domain/standIn';
import type { DayType, Exercise, ExerciseLog, Session } from '../domain/types';
import { dayName, sessionName } from './format';
import { ignoreSecondTap } from '../lib/doubleTap';
import { h } from './h';
import { icon } from './icons';
import { openPick } from './pick';
import type { Ctx } from './today';

export const canSwap = (session: Session, log: ExerciseLog) =>
  session.day !== 'fun' && log.sets.some((s) => !s.done) && log.sets.every((s) => s.secs == null);

/** The choices: a search in the whole list, back to the planned exercise (if this is a stand-in), then up to three stand-ins. */
function standInRows(ctx: Ctx, session: Session, index: number, forGood: boolean, leave: () => void, done: (at: number) => void): HTMLElement[] {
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
    if (forGood && canReplace(data.program, session.day, from, ex.id)) makePermanent(ctx, session, from, ex.id);
    else if (forGood) ctx.toast(`${name(ex.id)} is already in ${sessionName(session)}, so this is for today only`);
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
  /** The whole list, for anything that isn't similar enough to be offered. */
  const search = () => {
    // Also what was swapped away or cut for time: it can come back. What this one stands in for is the way back.
    const inWorkout = [...session.exercises, ...(session.cut ?? []).map((c) => c.log)].flatMap((l) => [l.exerciseId, l.insteadOf ?? '']).filter((id) => id && id !== log.insteadOf);
    const ex = ctx.store.exercise(log.exerciseId);
    openPick(ctx, {
      title: `Instead of ${name(log.exerciseId)}`,
      note: forGood ? `Changes ${sessionName(session)} for good.` : 'Today only.',
      day: sessionName(session),
      about: ex && { ex, similar: standInsFor(log.exerciseId, session, data).map((e) => ({ ex: e })) },
      icon: 'swap',
      inDay: () => inWorkout,
      prior: () => data.sessions.filter((s) => s.id !== session.id),
      many: false,
      add: (e) => (back && e.id === log.insteadOf ? go(back) : pick(e)),
    });
  };
  const rows = standInsFor(log.exerciseId, session, data).map((ex) => {
    const o = standInLog(index, ex, session, data);
    const kg = o.sets[0]?.kg ?? null;
    const t = o.target;
    const known = lastLog(data.sessions, ex.id, session.id);
    return h('button.stand', { type: 'button', onclick: (e: MouseEvent) => { ignoreSecondTap(e); pick(ex); } },
      h('span', null, h('b', null, name(ex.id)), h('small', null, known ? 'Done before' : kg ? 'New, weight is a guess' : 'New')),
      h('span.stand-kg', null, kg === null ? 'Find weight' : kg === 0 ? 'Bodyweight' : `${kg} kg`,
        h('small', null, `${o.sets.length}${t ? ` × ${t.repMin === t.repMax ? t.repMax : `${t.repMin}–${t.repMax}`}` : ' sets'}`)));
  });
  return [
    h('button.search-all', { type: 'button', onclick: () => { leave(); search(); } }, icon('search', 20), 'Search all exercises'),
    ...(back ? [h('button.stand.stand-planned', { type: 'button', onclick: (e: MouseEvent) => { ignoreSecondTap(e); go(back); } }, h('span', null, h('b', null, `Back to ${name(log.insteadOf!)}`)), icon('back', 20))] : []),
    ...rows,
    ...(rows.length ? [] : [h('p.muted', null, 'Nothing similar. Search for any exercise.')]),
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
      h('button.primary.wide', { type: 'button', onclick: (e: MouseEvent) => { ignoreSecondTap(e); wrap.remove(); onYes(); } }, 'From now on'),
      h('button.secondary.wide', { type: 'button', 'data-back': true, onclick: (e: MouseEvent) => { ignoreSecondTap(e); wrap.remove(); } }, 'Today only'))));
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
    ...standInRows(ctx, session, index, forGood, close, (at) => { close(); done(at); }),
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
  const { program, exercises, sessions } = store.data;
  const name = (id: string) => store.exercise(id)?.name ?? id;
  const option = findOption(program, day, from)!;
  const similar = replacements(store.data, day, from);
  openPick(ctx, {
    title: `Replace ${name(from)}`,
    note: 'From the next workout. Its history stays.',
    day: dayName(program, day),
    about: { ex: exercises.find((e) => e.id === from)!, similar: similar.map((r) => ({ ex: r.ex, ...(option.was?.exerciseId === r.ex.id ? { note: 'What you had before' } : {}) })) },
    icon: 'swap',
    inDay: () => (store.data.program.days[day] ?? []).flatMap((s) => s.options.map((o) => o.exerciseId)),
    prior: () => sessions,
    many: false,
    add: (ex) => {
      if (!canReplace(store.data.program, day, from, ex.id)) return;
      void store.setProgram(replaceInProgram(store.data.program, day, from, ex.id, similar.find((r) => r.ex.id === ex.id) ?? option));
      ctx.toast(`${ex.name} is now in ${dayName(store.data.program, day)}`);
      done();
    },
  });
}
