import type { Exercise } from './types';

/** One step up. Dumbbells (kg per dumbbell): +1 kg up to 10 kg, then the next even number (+2 kg). */
export function nextWeight(kg: number, exercise: Exercise): number {
  if (exercise.equipment === 'dumbbell') return kg < 10 ? Math.floor(kg) + 1 : Math.floor(kg / 2) * 2 + 2;
  return Math.round((kg + exercise.incrementKg) * 4) / 4;
}

/** One step down, never below one step (1 kg for dumbbells). */
export function prevWeight(kg: number, exercise: Exercise): number {
  if (exercise.equipment === 'dumbbell') return Math.max(1, kg <= 10 ? Math.ceil(kg) - 1 : Math.ceil(kg / 2) * 2 - 2);
  return Math.max(exercise.incrementKg, Math.round((kg - exercise.incrementKg) * 4) / 4);
}
