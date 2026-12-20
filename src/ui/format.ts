import { formatDayMonth, localDate } from '../lib/dates';
import type { DayType, SessionDay, Target } from '../domain/types';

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

export function formatTarget(t: Target, perSide?: boolean): string {
  const reps = t.repMin === t.repMax ? `${t.repMax}` : `${t.repMin}–${t.repMax}`;
  return `${t.sets} × ${reps}${perSide ? ' / leg' : ''}`;
}

const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Fri 18.12", Tallinn time. */
export function dateLine(d: Date): string {
  return `${WEEKDAY[localDate(d).weekday]} ${formatDayMonth(d)}`;
}
