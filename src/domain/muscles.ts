import { weekStartKey } from '../lib/dates';
import { loggedSets } from './metrics';
import type { Session } from './types';

export const MUSCLES = [
  'chest', 'frontDelt', 'sideDelt', 'rearDelt', 'biceps', 'triceps', 'forearms', 'abs',
  'lats', 'upperBack', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest', frontDelt: 'Front delts', sideDelt: 'Side delts', rearDelt: 'Rear delts',
  biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs',
  lats: 'Lats', upperBack: 'Upper back', lowerBack: 'Lower back', glutes: 'Glutes',
  quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves',
};

/** Muscles worked: a set counts 1 for each primary muscle and ½ for each secondary one. */
interface Work { primary: Muscle[]; secondary?: Muscle[] }

const ABS: Work = { primary: ['abs'] };
const ROW: Work = { primary: ['upperBack', 'lats'], secondary: ['biceps', 'rearDelt'] };
const CURL: Work = { primary: ['biceps'], secondary: ['forearms'] };
const FLY: Work = { primary: ['chest'], secondary: ['frontDelt'] };
const SHOULDER_PRESS: Work = { primary: ['frontDelt'], secondary: ['sideDelt', 'triceps'] };
const SINGLE_LEG: Work = { primary: ['quads', 'glutes'], secondary: ['hamstrings'] };

export const EXERCISE_MUSCLES: Record<string, Work> = {
  'bench-press': { primary: ['chest'], secondary: ['frontDelt', 'triceps'] },
  'incline-db-press': { primary: ['chest', 'frontDelt'], secondary: ['triceps'] },
  'machine-chest-press': { primary: ['chest'], secondary: ['frontDelt', 'triceps'] },
  'machine-shoulder-press': SHOULDER_PRESS,
  'seated-db-shoulder-press': SHOULDER_PRESS,
  'lateral-raise': { primary: ['sideDelt'] },
  'leaning-lateral-raise': { primary: ['sideDelt'] },
  'cable-lateral-raise': { primary: ['sideDelt'] },
  'cable-fly': FLY,
  'pec-deck': FLY,
  'db-fly': FLY,
  'triceps-pushdown': { primary: ['triceps'] },
  'overhead-cable-extension': { primary: ['triceps'] },
  'lat-pulldown': { primary: ['lats'], secondary: ['biceps', 'upperBack'] },
  'seated-cable-row': ROW,
  'chest-supported-db-row': ROW,
  'one-arm-db-row': ROW,
  't-bar-row': ROW,
  'seated-row-machine': ROW,
  'wide-grip-cable-row': { primary: ['upperBack', 'lats'], secondary: ['rearDelt', 'biceps'] },
  'cable-rear-delt-fly': { primary: ['rearDelt'], secondary: ['upperBack'] },
  'db-reverse-fly': { primary: ['rearDelt'], secondary: ['upperBack'] },
  'face-pull': { primary: ['rearDelt'], secondary: ['upperBack'] },
  'reverse-pec-deck': { primary: ['rearDelt'], secondary: ['upperBack'] },
  'biceps-curl': CURL,
  'incline-db-curl': CURL,
  'preacher-curl': CURL,
  'cable-curl': CURL,
  'face-away-cable-curl': CURL,
  'hammer-curl': { primary: ['biceps', 'forearms'] },
  squat: { primary: ['quads', 'glutes'], secondary: ['lowerBack'] },
  'romanian-deadlift': { primary: ['hamstrings', 'glutes'], secondary: ['lowerBack'] },
  'db-romanian-deadlift': { primary: ['hamstrings', 'glutes'], secondary: ['lowerBack'] },
  'leg-press': { primary: ['quads'], secondary: ['glutes'] },
  'hack-squat': { primary: ['quads'], secondary: ['glutes'] },
  'leg-extension': { primary: ['quads'] },
  'walking-lunge': SINGLE_LEG,
  'split-squat': SINGLE_LEG,
  'step-up': SINGLE_LEG,
  'leg-curl': { primary: ['hamstrings'] },
  'back-extension': { primary: ['lowerBack', 'glutes'], secondary: ['hamstrings'] },
  'calf-raise': { primary: ['calves'] },
  'one-arm-pulldown': { primary: ['lats'], secondary: ['biceps', 'upperBack'] },
  'cable-y-raise': { primary: ['sideDelt'] },
  'db-overhead-extension': { primary: ['triceps'] },
  'skull-crusher': { primary: ['triceps'] },
  'db-bench-press': { primary: ['chest'], secondary: ['frontDelt', 'triceps'] },
  'push-up': { primary: ['chest'], secondary: ['frontDelt', 'triceps'] },
  'pull-up': { primary: ['lats'], secondary: ['biceps', 'upperBack'] },
  'goblet-squat': { primary: ['quads', 'glutes'] },
  'db-preacher-curl': CURL,
  'smith-squat': { primary: ['quads', 'glutes'] },
  'hip-abduction': { primary: ['glutes'] },
  'leg-press-calf-raise': { primary: ['calves'] },
  'one-leg-calf-raise': { primary: ['calves'] },
  deadlift: { primary: ['glutes', 'hamstrings', 'lowerBack'], secondary: ['quads', 'upperBack', 'forearms'] },
  'sumo-deadlift': { primary: ['glutes', 'quads'], secondary: ['hamstrings', 'lowerBack', 'forearms'] },
  'front-squat': { primary: ['quads'], secondary: ['glutes', 'abs'] },
  'hip-thrust': { primary: ['glutes'], secondary: ['hamstrings'] },
  'lying-leg-curl': { primary: ['hamstrings'] },
  'seated-calf-raise': { primary: ['calves'] },
  'overhead-press': SHOULDER_PRESS,
  'incline-bench-press': { primary: ['chest', 'frontDelt'], secondary: ['triceps'] },
  'close-grip-bench-press': { primary: ['triceps', 'chest'], secondary: ['frontDelt'] },
  'smith-machine-bench-press': { primary: ['chest'], secondary: ['frontDelt', 'triceps'] },
  dips: { primary: ['chest', 'triceps'], secondary: ['frontDelt'] },
  'chin-up': { primary: ['lats', 'biceps'], secondary: ['upperBack'] },
  'barbell-row': ROW,
  'barbell-curl': CURL,
  'ez-bar-curl': CURL,
  'arnold-press': SHOULDER_PRESS,
  'front-raise': { primary: ['frontDelt'] },
  'barbell-shrug': { primary: ['upperBack'], secondary: ['forearms'] },
  'db-shrug': { primary: ['upperBack'], secondary: ['forearms'] },
  'cable-crunch': ABS, 'ab-wheel': { primary: ['abs'], secondary: ['lats'] }, 'decline-situp': ABS,
  'pallof-press': ABS, 'cable-woodchop': ABS, 'dead-bug': ABS,
  'hanging-knee-raise': { primary: ['abs'], secondary: ['forearms'] }, 'lying-leg-raise': ABS, 'reverse-crunch': ABS,
  'russian-twist': ABS, 'side-bend': ABS, 'heel-taps': ABS,
};

export interface MuscleWeek {
  sets: Record<Muscle, number>;
  /** Exercises logged that week with no muscle mapping (custom ones). */
  unmapped: string[];
}

/** Logged sets per muscle in the week (Monday–Sunday) of `weekOf`, in-progress workouts included. */
export function muscleWeek(sessions: Session[], weekOf: Date): MuscleWeek {
  const key = weekStartKey(weekOf);
  const sets = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const unmapped = new Set<string>();
  for (const s of sessions) {
    if (weekStartKey(new Date(s.startedAt)) !== key) continue;
    for (const e of s.exercises) {
      const n = loggedSets(e).length;
      if (!n) continue;
      const w = EXERCISE_MUSCLES[e.exerciseId];
      if (!w) {
        unmapped.add(e.exerciseId);
        continue;
      }
      for (const m of w.primary) sets[m] += n;
      for (const m of w.secondary ?? []) sets[m] += n / 2;
    }
  }
  return { sets, unmapped: [...unmapped] };
}

/** Colour level 0–4 from weekly sets: 0 · under 4 · 4–7 · 8–11 · 12+. */
export const LEVEL_FLOORS = [0, 4, 8, 12];
export function muscleLevel(sets: number): 0 | 1 | 2 | 3 | 4 {
  if (sets <= 0) return 0;
  if (sets < 4) return 1;
  if (sets < 8) return 2;
  if (sets < 12) return 3;
  return 4;
}
