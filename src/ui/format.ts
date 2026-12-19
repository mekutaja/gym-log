import { formatDayMonth, localDate } from '../lib/dates';
import type { DayType, Target } from '../domain/types';

export function parseKg(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t) * 100) / 100;
}

export function parseReps(s: string): number | null {
  const t = s.trim();
  return /^\d+$/.test(t) ? Number(t) : null;
}

export const DAY_LABEL: Record<DayType, string> = { push: 'Push', pull: 'Pull', legs: 'Legs' };

export function formatTarget(t: Target, perSide?: boolean): string {
  const reps = t.repMin === t.repMax ? `${t.repMax}` : `${t.repMin}–${t.repMax}`;
  return `${t.sets} × ${reps}${perSide ? ' / leg' : ''}`;
}

const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Fri 18.12", Tallinn time. */
export function dateLine(d: Date): string {
  return `${WEEKDAY[localDate(d).weekday]} ${formatDayMonth(d)}`;
}
