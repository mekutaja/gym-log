import { isOwn } from './defaults';
import { isBigMove } from './ownMoves';
import { findOption } from './program';
import type { Exercise, Program, SessionDay, Settings, Target, Training } from './types';

/**
 * Muscle is the program as written. Strength changes big lifts only, when a workout is made:
 * the program keeps its own numbers, so switching back loses nothing. Rep numbers are a rule of thumb.
 */
const MAIN: Target = { sets: 4, repMin: 3, repMax: 5 };
const BIG: Target = { sets: 3, repMin: 5, repMax: 8 };
export const STRENGTH_REST = 180;

export const TRAINING_HOW: Record<Training, string> = {
  muscle: 'Your own sets and reps.',
  strength: `Main lift ${MAIN.sets} × ${MAIN.repMin}–${MAIN.repMax} · other big lifts ${BIG.sets} × ${BIG.repMin}–${BIG.repMax} · rest ${STRENGTH_REST / 60} min`,
};

/** A big lift: several joints. Someone's own exercise counts by how it moves, unless they chose Big or Small themselves. */
export const isCompound = (ex: Exercise | undefined): boolean => !!ex && (ex.compound ?? (isOwn(ex) && isBigMove(ex)));

/** Heavy reps and long rest in Strength: not for bodyweight ones. */
const isBig = (ex: Exercise | undefined) => isCompound(ex) && !ex!.bodyweight;

/** The sets and reps to do today for one program entry. */
export function trainTarget<T extends Target>(own: T, ex: Exercise | undefined, main: boolean, training: Training): T {
  return training === 'strength' && isBig(ex) ? { ...own, ...(main ? MAIN : BIG) } : own;
}

export const isMain = (program: Program, day: SessionDay, exerciseId: string) =>
  program.order.includes(day as never) && program.days[day].some((s) => s.role === 'main' && s.options[0].exerciseId === exerciseId);

/** An exercise's target in one day, as it is trained now; undefined if the day doesn't have it. */
export function dayTarget(program: Program, day: SessionDay, ex: Exercise, training: Training, main = isMain(program, day, ex.id)) {
  const own = findOption(program, day, ex.id);
  return own && trainTarget(own, ex, main, training);
}

export const restFor = (settings: Settings, ex: Exercise | undefined): number =>
  !isCompound(ex) ? settings.restSec.isolation
  : settings.training === 'strength' && isBig(ex) ? Math.max(settings.restSec.compound, STRENGTH_REST)
  : settings.restSec.compound;
