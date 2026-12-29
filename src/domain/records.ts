import { MUSCLES, workOf, type Muscle } from './muscles';
import { doneSets, e1rm, loggedSets } from './metrics';
import { lastLog } from './sessionBuilder';
import type { Exercise, ExerciseLog, Session } from './types';

const before = (sessions: Session[], s: Session) => sessions.filter((x) => x.id !== s.id && x.startedAt < s.startedAt);

/**
 * Which sets of this exercise are a new best: they beat every set ever logged before, earlier ones today included.
 * With weight: a higher estimated one-rep max, or a heavier weight for at least the planned reps. Bodyweight: more reps.
 * Never on the first workout with an exercise, because everything would be a best.
 */
export function newBests(log: ExerciseLog, session: Session, sessions: Session[]): boolean[] {
  const none = log.sets.map(() => false);
  const old = before(sessions, session).flatMap((s) => s.exercises.filter((e) => e.exerciseId === log.exerciseId).flatMap(doneSets));
  if (!old.length) return none;
  let kg = Math.max(...old.map((s) => s.kg ?? 0));
  let max = Math.max(...old.map((s) => e1rm(s.kg ?? 0, s.reps!)));
  let reps = Math.max(...old.filter((s) => !s.kg).map((s) => s.reps!), 0);
  const enough = log.target?.repMin ?? 1;
  return log.sets.map((s) => {
    if (!s.done || s.reps === null) return false;
    const k = s.kg ?? 0;
    const m = e1rm(k, s.reps);
    const best = k === 0 ? kg === 0 && s.reps > reps : m > max + 1e-9 || (k > kg && s.reps >= enough);
    kg = Math.max(kg, k);
    max = Math.max(max, m);
    if (k === 0) reps = Math.max(reps, s.reps);
    return best;
  });
}

export interface Gain {
  exerciseId: string;
  /** Heaviest weight last time and now, or more reps with the same weight. */
  from?: number;
  to?: number;
  reps?: number;
  best: boolean;
}

export interface Summary {
  done: number;
  planned: number;
  mins: number;
  /** Sets per muscle in this workout; helper muscles count half. */
  muscles: Record<Muscle, number>;
  gains: Gain[];
  /** Exercises that were also done before, so there was something to compare with. */
  compared: number;
}

/** What a finished workout amounted to, next to the last time each exercise was done. */
export function summarize(session: Session, sessions: Session[], exercises: Exercise[] = []): Summary {
  const prior = before(sessions, session);
  const muscles = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const gains: Gain[] = [];
  let compared = 0;
  for (const log of session.exercises) {
    const n = loggedSets(log).length;
    const work = workOf(log.exerciseId, exercises);
    for (const m of work?.primary ?? []) muscles[m] += n;
    for (const m of work?.secondary ?? []) muscles[m] += n / 2;
    const now = doneSets(log);
    const last = lastLog(prior, log.exerciseId);
    if (!now.length || !last) continue;
    compared++;
    const was = doneSets(last);
    const top = (l: typeof now) => Math.max(...l.map((s) => s.kg ?? 0));
    const best = newBests(log, session, sessions).some(Boolean);
    if (top(now) > top(was)) gains.push({ exerciseId: log.exerciseId, from: top(was), to: top(now), best });
    else if (top(now) === top(was)) {
      // Only sets with that weight, and equally many of them, so an extra set isn't progress by itself.
      const at = (l: typeof now) => l.filter((s) => (s.kg ?? 0) === top(l)).map((s) => s.reps!);
      const k = Math.min(at(now).length, at(was).length);
      const sum = (l: number[]) => l.slice(0, k).reduce((a, b) => a + b, 0);
      const reps = sum(at(now)) - sum(at(was));
      if (reps > 0) gains.push({ exerciseId: log.exerciseId, reps, best });
    }
  }
  const sets = session.exercises.flatMap((l) => l.sets);
  const last = Math.max(session.startedAt, ...sets.map((s) => s.doneAt ?? 0));
  return {
    done: session.exercises.reduce((n, l) => n + loggedSets(l).length, 0),
    planned: sets.length,
    // Until the last set, so a forgotten Finish doesn't count as training.
    mins: Math.max(1, Math.round((last - session.startedAt) / 60_000)),
    muscles,
    gains: gains.sort((a, b) => Number(b.best) - Number(a.best)),
    compared,
  };
}
