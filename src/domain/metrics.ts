import type { ExerciseLog, SetEntry } from './types';

/** Logged sets with reps. */
export function doneSets(log: ExerciseLog): SetEntry[] {
  return log.sets.filter((s) => s.done && s.reps != null);
}

/** Every logged set, timed circuit stations included. For counting, not for strength numbers. */
export function loggedSets(log: ExerciseLog): SetEntry[] {
  return log.sets.filter((s) => s.done && (s.reps != null || s.secs != null));
}

/** Estimated one-rep max (Epley). */
export function e1rm(kg: number, reps: number): number {
  if (reps <= 0) return 0;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}

/** Heaviest logged set; more reps wins a tie. */
export function topSet(log: ExerciseLog): SetEntry | null {
  let best: SetEntry | null = null;
  for (const s of doneSets(log)) {
    const kg = s.kg ?? 0;
    const bk = best?.kg ?? 0;
    if (!best || kg > bk || (kg === bk && s.reps! > best.reps!)) best = s;
  }
  return best;
}

export function bestE1rm(log: ExerciseLog): number {
  return Math.max(0, ...doneSets(log).map((s) => e1rm(s.kg ?? 0, s.reps!)));
}
