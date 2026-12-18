/** All dates are shown and grouped in the gym's time zone, not the device's. */
export const TIME_ZONE = 'Europe/Tallinn';

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
});

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Calendar date of an instant in Tallinn. */
export function localDate(d: Date): { year: number; month: number; day: number; weekday: number } {
  const parts = Object.fromEntries(partsFmt.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAYS.indexOf(parts.weekday), // 0 = Monday
  };
}

/** "18.12" */
export function formatDayMonth(d: Date): string {
  const { day, month } = localDate(d);
  return `${day}.${month}`;
}

/** Tallinn date key "2026-12-18", for grouping sessions by day. */
export function dateKey(d: Date): string {
  const { year, month, day } = localDate(d);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Date key of the Monday that starts the Tallinn week containing d. */
export function weekStartKey(d: Date): string {
  const { year, month, day, weekday } = localDate(d);
  // Calendar arithmetic in UTC is safe: we only move whole days.
  const monday = new Date(Date.UTC(year, month - 1, day - weekday));
  return monday.toISOString().slice(0, 10);
}
