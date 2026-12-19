import { weekStartKey } from '../lib/dates';
import { deloadAnchor, isDeloadWeek } from './deload';
import { doneSets, topSet } from './metrics';
import { isLogged } from './rotation';
import { startSession } from './sessionBuilder';
import type { AppData, DayType, Session } from './types';

export interface WeekGroup {
  /** Monday, YYYY-MM-DD. */
  weekKey: string;
  sessions: Session[];
  deload: boolean;
}

/** Finished workouts with at least one logged set, by week, newest first. */
export function historyWeeks(sessions: Session[]): WeekGroup[] {
  const done = sessions.filter((s) => s.finishedAt !== undefined && isLogged(s)).sort((a, b) => b.startedAt - a.startedAt);
  const groups: WeekGroup[] = [];
  for (const s of done) {
    const key = weekStartKey(new Date(s.startedAt));
    let g = groups.at(-1);
    if (!g || g.weekKey !== key) groups.push((g = { weekKey: key, sessions: [], deload: false }));
    g.sessions.push(s);
    g.deload ||= s.deload;
  }
  return groups;
}

/** Move a workout to a new start time; finish and set times move with it. */
export function shiftSession(s: Session, newStart: number): Session {
  const d = newStart - s.startedAt;
  return {
    ...s,
    startedAt: newStart,
    finishedAt: s.finishedAt === undefined ? undefined : s.finishedAt + d,
    exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => (x.doneAt === undefined ? x : { ...x, doneAt: x.doneAt + d })) })),
  };
}

/** A workout logged after the fact: pre-filled from what came before that date, already finished. */
export function pastSession(data: AppData, day: DayType, startedAt: number, id: string): Session {
  const prior = data.sessions.filter((s) => s.startedAt < startedAt);
  const s = startSession({ ...data, sessions: prior }, day, startedAt, id);
  const deload = isDeloadWeek(new Date(startedAt), deloadAnchor(data.settings, data.sessions));
  return { ...s, deload, finishedAt: startedAt };
}

/** The set to show in a history row: top set of the first exercise with logged sets. */
export function sessionHeadline(s: Session): { exerciseId: string; kg: number; reps: number } | null {
  const ex = s.exercises.find((e) => doneSets(e).length > 0);
  const top = ex ? topSet(ex) : null;
  return ex && top ? { exerciseId: ex.exerciseId, kg: top.kg ?? 0, reps: top.reps! } : null;
}
