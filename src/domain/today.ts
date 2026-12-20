import { weekStartKey } from '../lib/dates';
import { isLogged } from './rotation';
import type { Session } from './types';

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
