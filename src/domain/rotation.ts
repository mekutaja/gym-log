import type { DayType, Session } from './types';

/** A session counts once at least one set was logged; an opened-and-abandoned one does not. */
export function isLogged(s: Session): boolean {
  return s.exercises.some((e) => e.sets.some((x) => x.done));
}

/**
 * The next day in the rotation: whatever follows the most recent logged session.
 * Time gaps do not matter, so nothing is ever "missed".
 */
export function nextDay(sessions: Session[], order: DayType[]): DayType {
  let last: Session | undefined;
  // Only program days move the rotation: fun sessions don't, and after a change of plan it starts at the first day.
  for (const s of sessions)
    if (isLogged(s) && order.includes(s.day as DayType) && (!last || s.startedAt > last.startedAt)) last = s;
  const i = last ? order.indexOf(last.day as DayType) : -1;
  return i < 0 ? order[0] : order[(i + 1) % order.length];
}
