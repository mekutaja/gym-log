import { dateKey, daysBetweenKeys, formatDayMonth, localDate } from '../lib/dates';
import type { DayType, Exercise, SessionDay, Target } from '../domain/types';

export function parseKg(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t) * 100) / 100;
}

export function parseReps(s: string): number | null {
  const t = s.trim();
  return /^\d+$/.test(t) ? Number(t) : null;
}

export const DAY_LABEL: Record<SessionDay, string> = {
  a: 'Full body A', b: 'Full body B', c: 'Full body C', push: 'Push', pull: 'Pull', legs: 'Legs', fun: 'Fun session',
};
export const DAY_SHORT: Record<DayType, string> = { a: 'A', b: 'B', c: 'C' };

/** "3 × 10–12"; per-side exercises add "/ leg" (legs) or "/ side" (everything else). */
export function formatTarget(t: Target, ex?: Pick<Exercise, 'perSide' | 'region'>): string {
  const reps = t.repMin === t.repMax ? `${t.repMax}` : `${t.repMin}–${t.repMax}`;
  const side = ex?.perSide ? (ex.region === 'lower' ? ' / leg' : ' / side') : '';
  return `${t.sets} × ${reps}${side}`;
}

const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Fri 18.12", Tallinn time. */
export function dateLine(d: Date): string {
  return `${WEEKDAY[localDate(d).weekday]} ${formatDayMonth(d)}`;
}

/** "today", "yesterday" or "3 days ago", by calendar days in Tallinn. */
export function daysAgo(at: number, now: number): string {
  const n = daysBetweenKeys(dateKey(new Date(at)), dateKey(new Date(now)));
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
}
