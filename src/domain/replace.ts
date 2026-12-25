import { doneSets } from './metrics';
import { isProgramDay } from './program';
import { standInLog, standInsFor } from './standIn';
import type { AppData, DayType, Exercise, Program, Session } from './types';

/** Where an exercise sits in a day, or null. */
function place(program: Program, day: DayType, id: string): { slot: number; opt: number } | null {
  const slot = program.days[day].findIndex((s) => s.options.some((o) => o.exerciseId === id));
  return slot < 0 ? null : { slot, opt: program.days[day][slot].options.findIndex((o) => o.exerciseId === id) };
}

const inDay = (program: Program, day: DayType, id: string) => place(program, day, id) !== null;

/** `from` can become `to` in that day: `from` is there, and `to` isn't yet. */
export const canReplace = (program: Program, day: Session['day'], from: string, to: string): day is DayType =>
  isProgramDay(program, day) && inDay(program, day, from) && !inDay(program, day, to);

/**
 * The program with one exercise replaced for good, in that day only. Place, role and number of sets stay.
 * Reps are the new exercise's own. `was` remembers the old one, so going back is one tap. History is not touched.
 */
export function replaceInProgram(program: Program, day: DayType, from: string, to: string, reps: { repMin: number; repMax: number }): Program {
  const at = place(program, day, from);
  if (!at || inDay(program, day, to)) return program;
  const slots = program.days[day].map((s, i) => (i !== at.slot ? s : {
    ...s,
    options: s.options.map((o, j) => (j !== at.opt ? o : { exerciseId: to, sets: o.sets, repMin: reps.repMin, repMax: reps.repMax, was: { exerciseId: from, repMin: o.repMin, repMax: o.repMax } })),
  }));
  return { ...program, days: { ...program.days, [day]: slots } };
}

/** What could replace an exercise in the program: the one it replaced before, then its stand-ins. With the reps each would get. */
export function replacements(data: AppData, day: DayType, from: string): { ex: Exercise; repMin: number; repMax: number }[] {
  const at = place(data.program, day, from);
  if (!at) return [];
  const option = data.program.days[day][at.slot].options[at.opt];
  // These reps go into the program, so they are the program's own, not today's Strength ones.
  const plain: AppData = { ...data, settings: { ...data.settings, training: 'muscle' } };
  // A made-up workout with everything that can come up on that day, so nothing already in it is offered.
  const s: Session = {
    id: '', day, startedAt: Number.MAX_SAFE_INTEGER, updatedAt: 0, deload: false,
    exercises: data.program.days[day].flatMap((x) => x.options).map((o) => ({ exerciseId: o.exerciseId, target: o, sets: [], note: '' })),
  };
  const index = s.exercises.findIndex((l) => l.exerciseId === from);
  const was = option.was && !inDay(data.program, day, option.was.exerciseId) ? option.was : undefined;
  const old = was && data.exercises.find((e) => e.id === was.exerciseId);
  return [
    ...(was && old ? [{ ex: old, repMin: was.repMin, repMax: was.repMax }] : []),
    ...standInsFor(from, s, data).filter((e) => e.id !== old?.id).map((ex) => {
      const t = standInLog(index, ex, s, plain).target;
      return { ex, repMin: t?.repMin ?? option.repMin, repMax: t?.repMax ?? option.repMax };
    }),
  ];
}

/** Times the same swap is made before the app asks, once, whether to make it permanent. */
export const ASK_AFTER = 3;
export const swapKey = (day: DayType, from: string, to: string) => `${day}:${from}>${to}`;

/**
 * True when this swap, about to be made, is at least the third on that day and the app hasn't asked yet.
 * Workouts where something hurt don't count: those swaps are for that day.
 */
export function shouldAsk(data: AppData, session: Session, from: string, to: string): boolean {
  if (session.sore?.length || !canReplace(data.program, session.day, from, to)) return false;
  if (data.settings.askedSwaps.includes(swapKey(session.day, from, to))) return false;
  const before = data.sessions.filter((s) => s.id !== session.id && s.day === session.day && !s.sore?.length
    && s.exercises.some((l) => l.exerciseId === to && l.insteadOf === from && doneSets(l).length > 0)).length;
  return before + 1 >= ASK_AFTER;
}

/** Marks the swap in the workout itself as planned from now on. */
export function settleInSession(session: Session, program: Program, from: string, to: string): Session['exercises'] {
  const slot = isProgramDay(program, session.day) ? program.days[session.day].find((s) => s.options.some((o) => o.exerciseId === to)) : undefined;
  return session.exercises.map((l) => {
    if (l.exerciseId !== to || l.insteadOf !== from) return l;
    const { insteadOf: _gone, alts: _old, ...rest } = l;
    return slot?.role === 'rotate' && slot.options.length > 1 ? { ...rest, alts: slot.options } : rest;
  });
}
