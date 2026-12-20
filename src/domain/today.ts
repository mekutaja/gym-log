import { weekStartKey } from '../lib/dates';
import { isLogged } from './rotation';
import type { ExerciseLog, Session } from './types';

/** After this long an unfinished workout is treated as over (you forgot to tap Finish). */
export const ACTIVE_WINDOW_MS = 12 * 3_600_000;

export function activeSession(sessions: Session[], now: number): Session | null {
  let best: Session | null = null;
  for (const s of sessions)
    if (s.finishedAt === undefined && now - s.startedAt < ACTIVE_WINDOW_MS && (!best || s.startedAt > best.startedAt)) best = s;
  return best;
}

export function staleSessions(sessions: Session[], now: number): Session[] {
  return sessions.filter((s) => s.finishedAt === undefined && now - s.startedAt >= ACTIVE_WINDOW_MS);
}

/** Logged gym workouts this week (fun sessions not counted). Just a count against the target of 3. */
export function weekCount(sessions: Session[], now: Date): number {
  const wk = weekStartKey(now);
  return sessions.filter((s) => s.day !== 'fun' && isLogged(s) && weekStartKey(new Date(s.startedAt)) === wk).length;
}

/**
 * Index of the exercise to go to after `from` is finished: the next one with a set
 * still to do, wrapping round to earlier ones. Null when `from` still has sets to do
 * or everything is done.
 */
export function nextUnfinished(exercises: ExerciseLog[], from: number): number | null {
  const open = (e: ExerciseLog) => e.sets.some((s) => !s.done);
  if (!exercises[from] || open(exercises[from])) return null;
  for (let k = 1; k < exercises.length; k++) {
    const j = (from + k) % exercises.length;
    if (open(exercises[j])) return j;
  }
  return null;
}
