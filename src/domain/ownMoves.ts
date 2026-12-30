import type { Muscle } from './muscles';
import type { Exercise } from './types';

export type Move =
  | 'press' | 'fly' | 'overhead' | 'pull' | 'row' | 'side' | 'rear' | 'triceps' | 'curl'
  | 'squat' | 'kneeext' | 'lunge' | 'hinge' | 'hamcurl' | 'glute' | 'calf' | 'core';

/** A kind of movement someone can say their own exercise is. */
export interface OwnMove {
  /** Saved with the exercise. Unique within its muscle. */
  id: string;
  label: string;
  /** A known exercise that moves like it. */
  like: string;
  /** What swaps go by. null: none of them, so only exercises for the same muscle are similar. */
  move: Move | null;
  /** Helper muscles, as in the built-in exercises (muscles.ts). */
  helps?: Muscle[];
}

const m = (id: string, label: string, like: string, move: Move | null, ...helps: Muscle[]): OwnMove => ({ id, label, like, move, helps });

/**
 * The movements that work a muscle most. With only one, there is nothing to ask.
 * The ids are saved with people's exercises (Exercise.move): never rename or move one. They are not the swap
 * movement: a front delt "press" is 'overhead'.
 */
export const OWN_MOVES: Record<Muscle, OwnMove[]> = {
  chest: [m('press', 'Press', 'Like bench press', 'press', 'frontDelt', 'triceps'), m('fly', 'Fly', 'Like cable fly or pec deck', 'fly', 'frontDelt')],
  frontDelt: [m('press', 'Press', 'Like shoulder press', 'overhead', 'sideDelt', 'triceps'), m('raise', 'Raise', 'Like front raise', null)],
  sideDelt: [m('raise', 'Raise', 'Like lateral raise', 'side')],
  rearDelt: [m('fly', 'Fly', 'Like reverse pec deck', 'rear', 'upperBack')],
  biceps: [m('curl', 'Curl', 'Like biceps curl', 'curl', 'forearms')],
  triceps: [m('extension', 'Extension', 'Like triceps pushdown', 'triceps'), m('press', 'Press or dip', 'Like close-grip bench press', 'press', 'chest', 'frontDelt')],
  forearms: [m('grip', 'Wrist or grip', 'Like wrist curl', null)],
  abs: [m('core', 'Core', 'Like cable crunch', 'core')],
  lats: [m('pull', 'Pulldown', 'Like lat pulldown or pull-up', 'pull', 'biceps', 'upperBack'), m('row', 'Row', 'Like seated cable row', 'row', 'upperBack', 'biceps', 'rearDelt')],
  upperBack: [m('row', 'Row', 'Like seated cable row', 'row', 'lats', 'biceps', 'rearDelt'), m('shrug', 'Shrug', 'Like dumbbell shrug', null, 'forearms')],
  lowerBack: [m('hinge', 'Hip hinge', 'Like back extension', 'hinge', 'glutes', 'hamstrings')],
  glutes: [m('thrust', 'Thrust', 'Like hip thrust', 'glute', 'hamstrings'), m('hinge', 'Hip hinge', 'Like Romanian deadlift', 'hinge', 'hamstrings', 'lowerBack'), m('lunge', 'Lunge', 'Like split squat', 'lunge', 'quads', 'hamstrings')],
  quads: [m('squat', 'Squat', 'Like squat or leg press', 'squat', 'glutes'), m('lunge', 'Lunge', 'Like split squat', 'lunge', 'glutes', 'hamstrings'), m('extension', 'Extension', 'Like leg extension', 'kneeext')],
  hamstrings: [m('curl', 'Leg curl', 'Like lying leg curl', 'hamcurl'), m('hinge', 'Hip hinge', 'Like Romanian deadlift', 'hinge', 'glutes', 'lowerBack')],
  calves: [m('raise', 'Calf raise', 'Like standing calf raise', 'calf')],
};

/** What someone's own exercise may be: the one movement they said, or without an answer every one its muscle has. */
export function ownMoves(ex: Pick<Exercise, 'muscle' | 'move'>): OwnMove[] {
  // A backup can hold anything.
  const all = ex.muscle && Object.hasOwn(OWN_MOVES, ex.muscle) ? OWN_MOVES[ex.muscle] : [];
  const said = all.find((x) => x.id === ex.move);
  return said ? [said] : all;
}

const BIG: Move[] = ['press', 'overhead', 'pull', 'row', 'squat', 'lunge', 'hinge', 'glute'];
/** Said to move like a big lift, so heavy reps suit it. */
export const isBigMove = (ex: Pick<Exercise, 'muscle' | 'move'>): boolean => BIG.includes(saidMove(ex)?.move as Move);

/** The movement they said, if it fits the muscle. */
export const saidMove = (ex: Pick<Exercise, 'muscle' | 'move'>): OwnMove | undefined => ownMoves(ex).find((x) => x.id === ex.move);
