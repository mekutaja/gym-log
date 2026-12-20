import type { Session } from './types';

/**
 * Estimated finish time of a live workout, from this workout's own pace
 * (time since start per logged set). Null until 2 sets are logged or when all are done.
 */
export function finishEstimate(s: Session, now: number): { minsLeft: number; at: number } | null {
  const sets = s.exercises.flatMap((e) => e.sets);
  const done = sets.filter((x) => x.done && x.doneAt);
  const left = sets.filter((x) => !x.done).length;
  if (done.length < 2 || left === 0) return null;
  const lastAt = Math.max(...done.map((x) => x.doneAt!));
  const pace = (lastAt - s.startedAt) / done.length;
  // Counts down between sets; if the next set is overdue, the rest still take their usual time.
  const at = Math.max(lastAt + pace * left, now + pace * (left - 1));
  return { minsLeft: Math.max(1, Math.round((at - now) / 60_000)), at };
}
