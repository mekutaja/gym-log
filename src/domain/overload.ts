import { stepValue } from './spin';
import type { Exercise } from './types';

/** Dumbbells under 10 kg (kg per dumbbell); from 10 kg up it is every even number. */
const SMALL_DB = [1, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 9, 10];
const dbUp = (kg: number) => SMALL_DB.find((w) => w > kg) ?? Math.floor(kg / 2) * 2 + 2;
const dbDown = (kg: number) => (kg <= 10 ? (SMALL_DB.findLast((w) => w < kg) ?? 1) : Math.ceil(kg / 2) * 2 - 2);

/** One step up. A bar gets the step added; machines and cables go to the next multiple of it. */
export function nextWeight(kg: number, exercise: Exercise): number {
  if (exercise.equipment === 'dumbbell') return dbUp(kg);
  if (exercise.equipment === 'barbell') return Math.round((kg + exercise.incrementKg) * 4) / 4;
  return stepValue(kg, 1, exercise.incrementKg);
}

/** One step down, never below one step (1 kg for dumbbells). */
export function prevWeight(kg: number, exercise: Exercise): number {
  if (exercise.equipment === 'dumbbell') return dbDown(kg);
  if (exercise.equipment === 'barbell') return Math.max(exercise.incrementKg, Math.round((kg - exercise.incrementKg) * 4) / 4);
  return stepValue(kg, -1, exercise.incrementKg, exercise.incrementKg);
}

/** Down to a weight that exists, never below the lightest one. */
export function roundDown(kg: number, ex: Exercise): number {
  if (ex.equipment === 'dumbbell') return dbDown(dbUp(kg));
  return Math.max(ex.incrementKg, Math.floor(kg / ex.incrementKg + 1e-9) * ex.incrementKg);
}

/** A swipe on the weight box: the same steps, but all the way down to 0. */
export function swipeWeight(kg: number, steps: number, ex: Exercise | undefined): number {
  if (ex?.equipment !== 'dumbbell') return stepValue(kg, steps, ex?.incrementKg ?? 2.5);
  let w = kg;
  for (let i = 0; i < Math.abs(steps); i++) w = steps > 0 ? dbUp(w) : w <= 1 ? 0 : dbDown(w);
  return w;
}
