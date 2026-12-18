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

const keyToUtc = (key: string) => Date.parse(`${key}T00:00:00Z`);

/** Monday of the week that contains a date key. */
export function mondayOfKey(key: string): string {
  const t = keyToUtc(key);
  const weekday = (new Date(t).getUTCDay() + 6) % 7; // 0 = Monday
  return new Date(t - weekday * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from date key a to date key b. */
export function daysBetweenKeys(a: string, b: string): number {
  return Math.round((keyToUtc(b) - keyToUtc(a)) / 86_400_000);
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** "07:05", Tallinn time. */
export function formatTime(d: Date): string {
  return timeFmt.format(d);
}

/** Epoch ms of a Tallinn wall-clock time ("2026-12-18", "19:00"). */
export function tallinnToEpoch(key: string, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  const wall = keyToUtc(key) + (h * 60 + m) * 60_000;
  // Guess with offset 0, then correct by the real offset at that instant (twice covers DST edges).
  let t = wall;
  for (let i = 0; i < 2; i++) {
    const { year, month, day } = localDate(new Date(t));
    const [lh, lm] = formatTime(new Date(t)).split(':').map(Number);
    const shown = Date.UTC(year, month - 1, day) + (lh * 60 + lm) * 60_000;
    t += wall - shown;
  }
  return t;
}
