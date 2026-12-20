// Test helpers: compact builders for sessions and logs.
import type { SessionDay, ExerciseLog, Session, SetEntry, Target } from './types';

let n = 0;

/** sets('60x10', '60x9', '62.5x8', '60') — no "x" means kg only, not done. */
export function sets(...specs: string[]): SetEntry[] {
  return specs.map((s) => {
    const [kg, reps] = s.split('x');
    const done = reps !== undefined;
    return { kg: kg === '' ? null : Number(kg), reps: done ? Number(reps) : null, done, ...(done ? { doneAt: 1 } : {}) };
  });
}

export function log(exerciseId: string, setList: SetEntry[], target: Target | null = { sets: 3, repMin: 8, repMax: 10 }): ExerciseLog {
  return { exerciseId, target, sets: setList, note: '' };
}

export function session(day: SessionDay, at: string, exercises: ExerciseLog[] = [], extra: Partial<Session> = {}): Session {
  const t = Date.parse(at);
  return { id: `s${++n}`, day, startedAt: t, updatedAt: t, deload: false, exercises, ...extra };
}
