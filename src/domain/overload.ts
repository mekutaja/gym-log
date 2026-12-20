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
  return nextWeight(base, exercise);
}

/** One step up. Dumbbells (kg per dumbbell): +1 kg up to 10 kg, then the next even number (+2 kg). */
export function nextWeight(kg: number, exercise: Exercise): number {
  if (exercise.equipment === 'dumbbell') return kg < 10 ? Math.floor(kg) + 1 : Math.floor(kg / 2) * 2 + 2;
  return Math.round((kg + exercise.incrementKg) * 4) / 4;
}
