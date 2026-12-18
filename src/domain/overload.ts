import { doneSets } from './metrics';
import type { Exercise, ExerciseLog } from './types';

/**
 * "Add weight ↑": if every target set last time reached the top of the rep range,
 * return the suggested kg, else null. When weights varied between sets, it builds
 * on the lightest target set, because that is the weight proven for every set.
 */
export function overloadSuggestion(last: ExerciseLog | null, exercise: Exercise): number | null {
  const target = last?.target;
  if (!last || !target) return null;
  const sets = doneSets(last).slice(0, target.sets);
  if (sets.length < target.sets) return null;
  if (sets.some((s) => s.reps! < target.repMax)) return null;
  const base = Math.min(...sets.map((s) => s.kg ?? 0));
  if (base <= 0) return null;
  return Math.round((base + exercise.incrementKg) * 4) / 4;
}
