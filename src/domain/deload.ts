import { dateKey, daysBetweenKeys, mondayOfKey, weekStartKey } from '../lib/dates';
import { isLogged } from './rotation';
import type { Session, Settings } from './types';

export const CYCLE_WEEKS = 4;

/** Date key that starts the deload cycle: the setting, else the first logged session. */
export function deloadAnchor(settings: Settings, sessions: Session[]): string | null {
  if (settings.deloadAnchor) return settings.deloadAnchor;
  let first: number | null = null;
  for (const s of sessions) if (isLogged(s) && (first === null || s.startedAt < first)) first = s.startedAt;
  return first === null ? null : dateKey(new Date(first));
}

/** 1..4 within the cycle, or null before the anchor / without one. */
export function cycleWeek(now: Date, anchor: string | null): number | null {
  if (!anchor) return null;
  const weeks = Math.floor(daysBetweenKeys(mondayOfKey(anchor), weekStartKey(now)) / 7);
  return weeks < 0 ? null : (weeks % CYCLE_WEEKS) + 1;
}

export function isDeloadWeek(now: Date, anchor: string | null): boolean {
  return cycleWeek(now, anchor) === CYCLE_WEEKS;
}

/** About 30% less volume: one set fewer, never below one. */
export function deloadSets(sets: number): number {
  return Math.max(1, sets - 1);
}
