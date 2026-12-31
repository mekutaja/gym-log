import { isCompound, restFor } from './training';
import { finishEstimate } from './eta';
import { muscleWeek, workOf, type Muscle, type Work } from './muscles';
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
  const setCost = (l: ExerciseLog, last: boolean) =>
    restFor(data.settings, by.get(l.exerciseId)) + 45 + (last && !doneCount(l) ? SETUP : 0);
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

/** A big lift keeps this many sets (owner). */
const BIG_SETS = 3;

const PUSH: Muscle[] = ['chest', 'frontDelt', 'sideDelt', 'triceps'];
const PULL: Muscle[] = ['lats', 'upperBack', 'rearDelt', 'biceps'];
const LEG: Muscle[] = ['quads', 'glutes', 'hamstrings', 'calves', 'lowerBack'];
const kindOfWork = (w: Work | undefined) => {
  const m = w?.primary[0];
  return !m ? null : PUSH.includes(m) ? 'push' : PULL.includes(m) ? 'pull' : LEG.includes(m) ? 'legs' : null;
};

/** Hamstrings got under three sets in the last 7 days, although there was a workout in them. */
function shortOfHamstrings(session: Session, data: AppData, now: number): boolean {
  const before = data.sessions.filter((s) => s.id !== session.id && s.startedAt > now - 7 * 86_400_000 && isLogged(s));
  if (!before.length) return false;
  let sets = 0;
  for (const l of [...before, session].flatMap((s) => s.exercises)) {
    const w = workOf(l.exerciseId, data.exercises);
    sets += doneCount(l) * (w?.primary.includes('hamstrings') ? 1 : w?.secondary?.includes('hamstrings') ? 0.5 : 0);
  }
  return sets < 3;
}

/**
 * Take open sets away until the rest fits. Logged sets are never touched and the day's first exercise always stays.
 * Big lifts keep three sets: small lifts lose sets first, then go. Only then whole big lifts go: a push, a pull and a leg lift
 * before a second of the same kind, and a squat or leg press before a deadlift kind (owner), unless hamstrings are short.
 * What goes first among equals: later sets, and muscles that already had work this week or get it elsewhere today.
 * A day with no big lift loses sets first and whole exercises after that, and its first exercise keeps two.
 */
export function fitTo(session: Session, data: AppData, mins: number, now: number): Session {
  const whole = restoreCut(session);
  const t = timer(whole, data, now);
  const logs = whole.exercises.map((l) => ({ ...l }));
  const week = muscleWeek(data.sessions.filter((s) => s.id !== session.id), new Date(now), data.exercises).sets;
  const work = (l: ExerciseLog) => workOf(l.exerciseId, data.exercises);
  const needed = (l: ExerciseLog, others: ExerciseLog[]) => {
    const today = (m: Muscle) => others.reduce((k, o) => k + (work(o)?.primary.includes(m) ? o.sets.length : 0), 0);
    const need = (m: Muscle) => 1 / (1 + (week[m] + today(m)) / 6);
    const w = work(l);
    return ((w?.primary ?? []).reduce((s, m) => s + need(m), 0) + (w?.secondary ?? []).reduce((s, m) => s + need(m) / 2, 0)) || 0.5;
  };
  const value = (i: number) => {
    const l = logs[i];
    const n = l.sets.length;
    return (needed(l, logs.filter((_, j) => j !== i)) * (i === 0 ? 2 : 1) * (WORTH[n - 1] ?? 0.15)) / t.setCost(l, n === 1);
  };
  const least = (list: number[]) => list.reduce((a, b) => (value(b) < value(a) ? b : a));
  const over = () => t.mins(logs) > mins;
  /** Keep the logged sets and the first `open` of the others. */
  const keepOpen = (i: number, open: number) => {
    let left = open;
    logs[i] = { ...logs[i], sets: whole.exercises[i].sets.filter((s) => s.done || left-- > 0) };
  };
  const dropSet = (i: number) => keepOpen(i, openCount(logs[i]) - 1);
  const openSum = () => logs.reduce((n, l) => n + openCount(l), 0);

  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  // A stand-in for today takes the big lift's place, and the sets already logged on that lift count.
  const big = whole.exercises.map((l) => isCompound(byId.get(l.exerciseId)) || isCompound(byId.get(l.insteadOf ?? '')));

  if (!big.some(Boolean)) {
    while (over()) {
      const can = logs.map((_, i) => i).filter((i) => openCount(logs[i]) > 0 && !(i === 0 && logs[i].sets.length <= 2));
      if (!can.length || openSum() <= 1) break;
      const spare = can.filter((i) => logs[i].sets.length > 1);
      dropSet(least(spare.length ? spare : can));
    }
  } else {
    /** Open sets this exercise holds on to while there are small lifts left to take from. */
    const floor = (i: number) => {
      const l = whole.exercises[i];
      if (big[i]) {
        const lift = whole.exercises.filter((o) => (o.insteadOf ?? o.exerciseId) === (l.insteadOf ?? l.exerciseId));
        const total = lift.reduce((n, o) => n + o.sets.length, 0);
        const done = lift.reduce((n, o) => n + doneCount(o), 0);
        return Math.max(0, Math.min(openCount(l), Math.min(BIG_SETS, total) - done));
      }
      return Math.max(0, Math.min(openCount(l), (i === 0 ? 2 : 1) - doneCount(l)));
    };
    // 1. Sets above what each holds on to.
    while (over()) {
      const can = logs.map((_, i) => i).filter((i) => openCount(logs[i]) > floor(i));
      if (!can.length) break;
      dropSet(least(can));
    }
    // 2. Small lifts, one by one.
    while (over()) {
      const can = logs.map((_, i) => i).filter((i) => i > 0 && !big[i] && openCount(logs[i]) > 0);
      if (!can.length || openSum() <= 1) break;
      keepOpen(can.length === 1 ? can[0] : least(can), 0);
    }
    // 3. Whole big lifts. Put them back one at a time, most wanted first, while they fit.
    if (over()) {
      const hamstrings = shortOfHamstrings(whole, data, now);
      let rest = logs.map((_, i) => i).filter((i) => i > 0 && big[i]);
      const ranked = [0, ...rest.filter((i) => doneCount(logs[i]) > 0)];
      rest = rest.filter((i) => !ranked.includes(i));
      while (rest.length) {
        const kinds = new Set(ranked.map((i) => kindOfWork(work(whole.exercises[i]))));
        const legs = (i: number, m: Muscle) => kindOfWork(work(whole.exercises[i])) === 'legs' && !!work(whole.exercises[i])?.primary.includes(m);
        const first: Muscle = hamstrings ? 'hamstrings' : 'quads';
        const preferred = rest.some((i) => legs(i, first));
        const can = rest.filter((i) => !preferred || kindOfWork(work(whole.exercises[i])) !== 'legs' || legs(i, first));
        const score = (i: number) => [kinds.has(kindOfWork(work(whole.exercises[i]))) ? 0 : 1, needed(whole.exercises[i], ranked.map((j) => whole.exercises[j]))];
        const pick = can.reduce((a, b) => {
          const [x, y] = [score(a), score(b)];
          return y[0] > x[0] || (y[0] === x[0] && y[1] > x[1]) ? b : a;
        });
        ranked.push(pick);
        rest = rest.filter((i) => i !== pick);
      }
      const held = ranked.map((i) => floor(i));
      for (const i of ranked.slice(1)) keepOpen(i, 0);
      // The first exercise goes under three only when three don't fit, and keeps two.
      while (over() && openCount(logs[0]) > 0 && logs[0].sets.length > 2) dropSet(0);
      for (let k = 1; k < ranked.length; k++) {
        const i = ranked[k];
        let n = held[k];
        keepOpen(i, n);
        while (n > 0 && over()) keepOpen(i, --n);
        if (n < held[k]) break;
      }
      if (!openSum()) {
        const i = ranked.find((x) => openCount(whole.exercises[x]) > 0) ?? whole.exercises.findIndex((l) => openCount(l) > 0);
        if (i >= 0) keepOpen(i, 1);
      }
    }
  }
  const cut = whole.exercises.flatMap((l, at) => {
    const n = l.sets.length - logs[at].sets.length;
    // A note stays with the exercise if it stays.
    return n ? [{ at, log: { ...l, note: logs[at].sets.length ? '' : l.note, sets: l.sets.filter((s) => !s.done).slice(-n) } }] : [];
  });
  const { cut: _old, ...rest } = whole;
  return { ...rest, exercises: logs.filter((l) => l.sets.length), ...(cut.length ? { cut } : {}) };
}

/** An exercise that was cut for time and is added again by hand: what was cut comes back as it was, not as a second copy. */
export function bringBack(session: Session, exerciseId: string): ExerciseLog | null {
  const found = session.cut?.find((c) => c.log.exerciseId === exerciseId);
  if (!found) return null;
  forgetCut(session, exerciseId);
  return found.log;
}

/** Forget what was cut of an exercise, when it is removed or added back. */
export function forgetCut(session: Session, exerciseId: string): void {
  if (!session.cut) return;
  session.cut = session.cut.filter((c) => c.log.exerciseId !== exerciseId);
  if (!session.cut.length) delete session.cut;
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
