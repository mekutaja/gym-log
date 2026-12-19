import { daysBetweenKeys, weekStartKey } from '../lib/dates';
import { bestE1rm, doneSets } from './metrics';
import { isLogged } from './rotation';
import type { AppData, Session, Settings } from './types';

/** Deload when lifts stall, but not more often than this… */
export const DELOAD_MIN_WEEKS = 6;
/** …and at the latest after this. */
export const DELOAD_MAX_WEEKS = 8;
const STALL_WINDOW = 4;
const STALLED_LIFTS_NEEDED = 2;

export function isDeloadWeek(now: Date, settings: Settings): boolean {
  return settings.deloadWeeks.includes(weekStartKey(now));
}

/** Whole weeks since the last deload week (or the first logged workout). null with no workouts. */
export function weeksSinceDeload(now: Date, settings: Settings, sessions: Session[]): number | null {
  const thisWeek = weekStartKey(now);
  const past = settings.deloadWeeks.filter((w) => w <= thisWeek).sort();
  let from = past.at(-1) ?? null;
  if (!from) {
    let first: number | null = null;
    for (const s of sessions) if (isLogged(s) && (first === null || s.startedAt < first)) first = s.startedAt;
    if (first === null) return null;
    from = weekStartKey(new Date(first));
  }
  return Math.floor(daysBetweenKeys(from, thisWeek) / 7);
}

/** No e1RM gain over the last 4 times: the latest 3 never beat the one before them. Deload weeks don't count. */
export function isStalled(sessions: Session[], exerciseId: string): boolean {
  const scores = sessions
    .filter((s) => !s.deload)
    .sort((a, b) => a.startedAt - b.startedAt)
    .flatMap((s) => s.exercises.filter((e) => e.exerciseId === exerciseId && doneSets(e).length > 0).map(bestE1rm));
  if (scores.length < STALL_WINDOW) return false;
  const [before, ...recent] = scores.slice(-STALL_WINDOW);
  return Math.max(...recent) <= before;
}

/** The lift each day starts with. (Becomes the day's Main lift once Main/Keep/Rotate lands.) */
export function keyLifts(data: AppData): string[] {
  return data.program.order.map((d) => data.program.days[d][0]?.exerciseId).filter((x): x is string => !!x);
}

export interface DeloadAdvice {
  reason: 'stalled' | 'due';
  weeks: number;
  stalled: string[];
}

export function deloadAdvice(now: Date, data: AppData): DeloadAdvice | null {
  const { settings, sessions } = data;
  const thisWeek = weekStartKey(now);
  if (isDeloadWeek(now, settings) || settings.deloadDismissedWeek === thisWeek) return null;
  const weeks = weeksSinceDeload(now, settings, sessions);
  if (weeks === null || weeks < DELOAD_MIN_WEEKS) return null;
  const stalled = keyLifts(data).filter((id) => isStalled(sessions, id));
  if (weeks >= DELOAD_MAX_WEEKS) return { reason: 'due', weeks, stalled };
  return stalled.length >= STALLED_LIFTS_NEEDED ? { reason: 'stalled', weeks, stalled } : null;
}

/** About 30% less volume: one set fewer, never below one. */
export function deloadSets(sets: number): number {
  return Math.max(1, sets - 1);
}
