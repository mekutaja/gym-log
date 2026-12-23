import { finishEstimate } from './eta';
import { EXERCISE_MUSCLES, muscleWeek, type Muscle } from './muscles';
import { isLogged } from './rotation';
import type { AppData, ExerciseLog, Session } from './types';

const doneCount = (l: ExerciseLog) => l.sets.filter((s) => s.done).length;
const openCount = (l: ExerciseLog) => l.sets.length - doneCount(l);

/** Seconds per set without any history: about two minutes of rest and 45 seconds of work. */
const DEFAULT_PACE = 165;
const SETUP = 60;

/** Seconds per logged set for this person: the middle one of their last ten finished workouts. */
export function ownPace(sessions: Session[]): number {
  const paces = sessions
    .filter((s) => s.finishedAt !== undefined && s.day !== 'fun' && isLogged(s))
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 10)
    .map((s) => {
      const at = s.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => x.doneAt ?? 0));
      return (Math.max(...at) - s.startedAt) / 1000 / at.length;
    })
    // Workouts logged afterwards or left open for hours say nothing about pace.
    .filter((p) => p > 45 && p < 420)
    .sort((a, b) => a - b);
  return paces.length ? paces[paces.length >> 1] : DEFAULT_PACE;
}

/** Time for the open sets of a workout, at this person's pace. */
function timer(session: Session, data: AppData, now: number) {
  const by = new Map(data.exercises.map((e) => [e.id, e]));
  const { restSec } = data.settings;
  const setCost = (l: ExerciseLog, last: boolean) =>
    (by.get(l.exerciseId)?.compound ? restSec.compound : restSec.isolation) + 45 + (last && !doneCount(l) ? SETUP : 0);
  const open = (logs: ExerciseLog[]) => logs.reduce((n, l) => n + openCount(l), 0);
  // During a workout: today's own pace per set, exactly what "min left" shows.
  const live = finishEstimate(session, now);
  if (live) {
    const per = live.minsLeft / open(session.exercises);
    return { setCost, mins: (logs: ExerciseLog[]) => Math.round(open(logs) * per) };
  }
  // Before: big lifts and new machines take longer. Scaled so the program as a whole takes this person's usual time,
  // which keeps the estimate the same before and after cutting.
  const cost = (l: ExerciseLog) => (openCount(l) ? (openCount(l) - 1) * setCost(l, false) + setCost(l, true) : 0);
  const plan = data.program.order.flatMap((d) => data.program.days[d]).map((sl) => ({
    exerciseId: sl.options[0].exerciseId, target: null, note: '', sets: Array.from({ length: sl.options[0].sets }, () => ({ kg: null, reps: null, done: false })),
  }));
  const usual = plan.reduce((n, l) => n + cost(l), 0);
  const k = usual ? (open(plan) * ownPace(data.sessions)) / usual : 1;
  return { setCost, mins: (logs: ExerciseLog[]) => Math.round((logs.reduce((n, l) => n + cost(l), 0) * k) / 60) };
}

/** Minutes for the sets still to do. */
export const minutesLeft = (session: Session, data: AppData, now: number) => timer(session, data, now).mins(session.exercises);

/** What the first, second, third… set of an exercise is worth next to its first. Own rule of thumb: each extra set adds less. */
const WORTH = [1, 0.5, 0.3, 0.2];

/**
 * Take open sets away until the rest fits: sets first, whole exercises only after that. The one worth least per minute goes
 * first: later sets, and muscles that already had work this week or get it elsewhere today. The day's first exercise keeps two sets, logged sets are never touched.
 */
export function fitTo(session: Session, data: AppData, mins: number, now: number): Session {
  const whole = restoreCut(session);
  const t = timer(whole, data, now);
  const logs = whole.exercises.map((l) => ({ ...l }));
  const week = muscleWeek(data.sessions.filter((s) => s.id !== session.id), new Date(now)).sets;
  const value = (i: number) => {
    const l = logs[i];
    const n = l.sets.length;
    const today = (m: Muscle) => logs.reduce((k, o, j) => k + (j !== i && EXERCISE_MUSCLES[o.exerciseId]?.primary.includes(m) ? o.sets.length : 0), 0);
    const need = (m: Muscle) => 1 / (1 + (week[m] + today(m)) / 6);
    const work = EXERCISE_MUSCLES[l.exerciseId];
    const v = (work?.primary ?? []).reduce((s, m) => s + need(m), 0) + (work?.secondary ?? []).reduce((s, m) => s + need(m) / 2, 0);
    return ((v || 0.5) * (i === 0 ? 2 : 1) * (WORTH[n - 1] ?? 0.15)) / t.setCost(l, n === 1);
  };
  while (t.mins(logs) > mins) {
    const can = logs.map((_, i) => i).filter((i) => openCount(logs[i]) > 0 && !(i === 0 && logs[i].sets.length <= 2));
    if (!can.length || logs.reduce((n, l) => n + openCount(l), 0) <= 1) break;
    // An exercise goes only when every other one is down to its last set (owner: most exercises stay).
    const spare = can.filter((i) => logs[i].sets.length > 1);
    const i = (spare.length ? spare : can).reduce((a, b) => (value(b) < value(a) ? b : a));
    const drop = logs[i].sets.findLastIndex((s) => !s.done);
    logs[i] = { ...logs[i], sets: logs[i].sets.filter((_, j) => j !== drop) };
  }
  const cut = whole.exercises.flatMap((l, at) => {
    const n = l.sets.length - logs[at].sets.length;
    // A note stays with the exercise if it stays.
    return n ? [{ at, log: { ...l, note: logs[at].sets.length ? '' : l.note, sets: l.sets.filter((s) => !s.done).slice(-n) } }] : [];
  });
  const { cut: _old, ...rest } = whole;
  return { ...rest, exercises: logs.filter((l) => l.sets.length), ...(cut.length ? { cut } : {}) };
}

/** The workout with everything that was cut for time back in it. */
export function restoreCut(session: Session): Session {
  if (!session.cut?.length) return session;
  const { cut, ...rest } = session;
  const exercises = [...session.exercises];
  for (const { at, log } of [...cut].sort((a, b) => a.at - b.at)) {
    const same = exercises.findIndex((l) => l.exerciseId === log.exerciseId);
    // Swapped since: its sets go to the stand-in.
    const i = same >= 0 ? same : exercises.findIndex((l) => l.insteadOf === (log.insteadOf ?? log.exerciseId));
    if (i < 0) exercises.splice(Math.min(at, exercises.length), 0, log);
    else {
      const kg = same >= 0 ? null : exercises[i].sets.at(-1)?.kg ?? null;
      exercises[i] = { ...exercises[i], sets: [...exercises[i].sets, ...log.sets.map((s) => (same >= 0 ? s : { ...s, kg }))] };
    }
  }
  return { ...rest, exercises };
}
