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
  a: 'Full body A', b: 'Full body B', c: 'Full body C', upper: 'Upper', lower: 'Lower', push: 'Push', pull: 'Pull', legs: 'Legs',
  d1: 'Day A', d2: 'Day B', d3: 'Day C', fun: 'Fun session',
};
/** For tabs and buttons: "Day A", "Upper". */
export const dayTab = (d: DayType) => (d === 'a' || d === 'b' || d === 'c' ? `Day ${d.toUpperCase()}` : DAY_LABEL[d]);

/** "3 × 10–12"; per-side exercises add "/ leg" (legs) or "/ side" (everything else). */
export function formatTarget(t: Target, ex?: Pick<Exercise, 'perSide' | 'region'>): string {
  const reps = t.repMin === t.repMax ? `${t.repMax}` : `${t.repMin}–${t.repMax}`;
  const side = ex?.perSide ? (ex.region === 'lower' ? ' / leg' : ' / side') : '';
  return `${t.sets} × ${reps}${side}`;
}

const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Fri 18.12", local time. */
export function dateLine(d: Date): string {
  return `${WEEKDAY[localDate(d).weekday]} ${formatDayMonth(d)}`;
}

/** "today", "yesterday" or "3 days ago", by calendar days. */
export function daysAgo(at: number, now: number): string {
  const n = daysBetweenKeys(dateKey(new Date(at)), dateKey(new Date(now)));
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
}
