import { dateKey, daysBetweenKeys } from '../lib/dates';
import { doneSets, e1rm, bestE1rm } from './metrics';
import { nextWeight, prevWeight, roundDown } from './overload';
import { lastEntry, lastLog } from './sessionBuilder';
import type { Exercise, ExerciseLog, Session, SetEntry, Target } from './types';

/** This long since an exercise was last done counts as a break. */
const BREAK_DAYS = 21;
/** How much of the old weight to offer after a break. A rule of thumb. */
const BREAK_SHARE = 0.9;

/** After a break: the weeks off and a lighter weight to offer, else null. It is only offered, never filled in. */
export function breakOffer(ex: Exercise, sessions: Session[], now: number): { weeks: number; kg: number } | null {
  const entry = lastEntry(sessions, ex.id);
  if (!entry) return null;
  const days = daysBetweenKeys(dateKey(new Date(entry.at)), dateKey(new Date(now)));
  const top = Math.max(0, ...doneSets(entry.log).map((s) => s.kg ?? 0));
  if (days < BREAK_DAYS || top <= 0) return null;
  const kg = roundDown(top * BREAK_SHARE, ex);
  return kg < top ? { weeks: Math.floor(days / 7), kg } : null;
}

/** What to use today for one exercise, and why. */
export interface Suggestion {
  /** up: heavier. same: stay. level: one weight for all sets. down: lighter. start: guess for a new exercise. find: no data. */
  kind: 'up' | 'same' | 'level' | 'down' | 'start' | 'find';
  /** 0 is bodyweight, null means there is no number to give. */
  kg: number | null;
  why: string;
  /** Reps to aim for on every set, when the weight stays. */
  reps?: number;
}

/**
 * First weight for an exercise never logged, from the best estimated 1RM of a similar one:
 * [similar exercise, share of its strength]. Rough, cautious guesses, not measured values.
 */
const SIMILAR: Record<string, [string, number][]> = {
  'machine-chest-press': [['bench-press', 0.7]],
  'incline-db-press': [['bench-press', 0.3]],
  'machine-shoulder-press': [['bench-press', 0.5]],
  'seated-db-shoulder-press': [['incline-db-press', 0.75], ['bench-press', 0.22]],
  'seated-cable-row': [['lat-pulldown', 0.8], ['bench-press', 0.6]],
  'wide-grip-cable-row': [['seated-cable-row', 0.85], ['lat-pulldown', 0.7]],
  'seated-row-machine': [['seated-cable-row', 0.85], ['lat-pulldown', 0.7]],
  'lat-pulldown': [['seated-cable-row', 1], ['bench-press', 0.7]],
  'leaning-lateral-raise': [['lateral-raise', 1], ['bench-press', 0.09]],
  'cable-lateral-raise': [['leaning-lateral-raise', 0.5], ['lateral-raise', 0.5], ['bench-press', 0.05]],
  'cable-rear-delt-fly': [['cable-lateral-raise', 0.9], ['lateral-raise', 0.45]],
  'db-reverse-fly': [['leaning-lateral-raise', 0.9], ['lateral-raise', 0.9]],
  'overhead-cable-extension': [['triceps-pushdown', 0.75], ['bench-press', 0.3]],
  'triceps-pushdown': [['overhead-cable-extension', 1.2], ['bench-press', 0.4]],
  'db-fly': [['pec-deck', 0.3], ['incline-db-press', 0.5], ['bench-press', 0.15]],
  'pec-deck': [['db-fly', 2.5], ['bench-press', 0.5]],
  'incline-db-curl': [['hammer-curl', 0.8], ['preacher-curl', 0.5], ['lat-pulldown', 0.15]],
  'hammer-curl': [['incline-db-curl', 1.2], ['preacher-curl', 0.55], ['lat-pulldown', 0.17]],
  'preacher-curl': [['incline-db-curl', 1.8], ['lat-pulldown', 0.28]],
  'face-away-cable-curl': [['preacher-curl', 0.4], ['incline-db-curl', 0.7]],
  'walking-lunge': [['split-squat', 1], ['squat', 0.18]],
  'hack-squat': [['leg-press', 0.6], ['squat', 0.8]],
  'leg-press': [['hack-squat', 1.4], ['squat', 1.3]],
  'bench-press': [['machine-chest-press', 1.2], ['incline-db-press', 2.8]],
  'leg-extension': [['leg-press', 0.35], ['squat', 0.45]],
  'leg-curl': [['leg-extension', 0.7], ['squat', 0.35]],
  squat: [['smith-squat', 1.1], ['hack-squat', 0.8], ['leg-press', 0.5]],
  'db-romanian-deadlift': [['romanian-deadlift', 0.5], ['squat', 0.3]],
  'calf-raise': [['leg-press-calf-raise', 0.6], ['squat', 0.6], ['leg-press', 0.35]],
  'leg-press-calf-raise': [['calf-raise', 1.2], ['leg-press', 0.6], ['squat', 0.8]],
  'one-leg-calf-raise': [['calf-raise', 0.25], ['squat', 0.15]],
  'hip-abduction': [['leg-extension', 0.7], ['squat', 0.35]],
  'side-bend': [['db-romanian-deadlift', 0.6], ['squat', 0.18]],
  'cable-woodchop': [['seated-cable-row', 0.3], ['lat-pulldown', 0.3]],
  'smith-squat': [['squat', 0.8]],
  'romanian-deadlift': [['db-romanian-deadlift', 1.7], ['squat', 0.7]], // both dumbbells together, a bit less
  'one-arm-pulldown': [['lat-pulldown', 0.4]],
  'cable-y-raise': [['cable-lateral-raise', 0.7]],
  'lateral-raise': [['leaning-lateral-raise', 0.9]],
  'db-overhead-extension': [['overhead-cable-extension', 0.5]],
  'db-preacher-curl': [['incline-db-curl', 0.9]],
  'biceps-curl': [['incline-db-curl', 1]],
  'cable-curl': [['preacher-curl', 0.8]],
  'db-bench-press': [['incline-db-press', 1.1], ['bench-press', 0.33]],
  'cable-fly': [['pec-deck', 0.3]],
  'chest-supported-db-row': [['one-arm-db-row', 0.8], ['seated-cable-row', 0.3], ['db-bench-press', 0.75]],
  'one-arm-db-row': [['chest-supported-db-row', 1.2], ['seated-cable-row', 0.4], ['db-bench-press', 0.9]],
  'reverse-pec-deck': [['pec-deck', 0.5]],
  'skull-crusher': [['bench-press', 0.3]],
  'goblet-squat': [['squat', 0.3]],
  'split-squat': [['walking-lunge', 1], ['squat', 0.18]],
  'step-up': [['walking-lunge', 1], ['squat', 0.18]],
};

/** Weight that should allow `reps` with about two left. */
const forReps = (max: number, reps: number) => max / (1 + (reps + 2) / 30);

/** The weight held for at least two of the sets (one set: that set). */
const heldWeight = (kgs: number[]) => [...kgs].sort((a, b) => b - a)[Math.min(1, kgs.length - 1)];

const missed = (log: ExerciseLog, t: Target, kg: number) =>
  doneSets(log).slice(0, t.sets).some((s) => (s.kg ?? 0) <= kg && s.reps! < t.repMin);

/** The workout before the one at `at` also had every set at the top of the range with this weight. */
function toppedBefore(id: string, target: Target, sessions: Session[], at: number, kg: number): boolean {
  const log = lastLog(sessions.filter((s) => s.startedAt < at), id);
  const sets = log ? doneSets(log).slice(0, target.sets) : [];
  return sets.length >= target.sets && sets.every((s) => (s.kg ?? 0) >= kg && s.reps! >= target.repMax);
}

/** `sessions`: only workouts before this one. */
export function suggest(ex: Exercise, target: Target, sessions: Session[], names: (id: string) => string = (id) => id): Suggestion {
  const entry = lastEntry(sessions, ex.id);
  if (!entry) return firstTime(ex, target, sessions, names);

  const last = entry.log;
  const sets = doneSets(last).slice(0, target.sets);
  const kgs = sets.map((s) => s.kg ?? 0);
  const held = heldWeight(kgs);
  const top = Math.max(...kgs);
  const allTop = sets.length >= target.sets && sets.every((s) => s.reps! >= target.repMax);

  if (top === 0)
    return { kind: allTop ? 'up' : 'same', kg: 0, why: allTop ? 'All sets done. Go slower or make it harder' : `Get every set to ${target.repMax} reps` };
  // Another rep range than last time (Muscle or Strength switched): the old weight no longer fits.
  const was = last.target;
  const moved = was && (was.repMin !== target.repMin || was.repMax !== target.repMax) && (target.repMax <= was.repMin || target.repMin >= was.repMax);
  if (moved && top > 0) {
    const max = Math.max(...sets.map((s) => e1rm(s.kg ?? 0, s.reps!)));
    const kg = roundDown(forReps(max, Math.round((target.repMin + target.repMax) / 2)), ex);
    return { kind: kg > top ? 'up' : kg < top ? 'down' : 'same', kg, why: `New rep range: ${target.repMin}–${target.repMax}` };
  }
  if (allTop && held > 0) {
    // Nothing left on a set: the same weight once more. Only once, so it can't hold you there.
    if (sets.some((s) => s.rir === 0) && !toppedBefore(ex.id, target, sessions, entry.at, held))
      return { kind: 'same', kg: held, why: 'Nothing left last time. Same weight once more' };
    return { kind: 'up', kg: nextWeight(held, ex), why: `You got ${target.repMax}+ reps on every set` };
  }
  // Plenty left on every set, all at one weight: no need to reach the top of the range first.
  const easy = sets.length >= target.sets && held > 0 && sets.every((s) => s.rir === 3 && s.kg === top && s.reps! >= target.repMin);
  if (easy) return { kind: 'up', kg: nextWeight(held, ex), why: '3 or more reps left on every set' };

  // Only one set at the top weight: find one weight that fits all sets.
  if (sets.length > 1 && held < top) {
    const kg = Math.min(top, Math.max(held, roundDown(forReps(Math.max(...sets.map((s) => e1rm(s.kg ?? 0, s.reps!))), target.repMin), ex)));
    return { kind: 'level', kg, why: 'Same weight on every set this time' };
  }

  if (missed(last, target, top)) {
    const before = lastLog(sessions.filter((s) => s.startedAt < entry.at), ex.id);
    const twice = before && Math.max(...doneSets(before).map((s) => s.kg ?? 0)) === top && missed(before, target, top);
    if (twice) {
      const kg = roundDown(top * 0.95, ex);
      return { kind: 'down', kg, why: `Under ${target.repMin} reps two times in a row` };
    }
    return { kind: 'same', kg: top, why: `Get every set to at least ${target.repMin} reps` };
  }
  return { kind: 'same', kg: top, ...repGoal(sets, target) };
}

/** One rep more than the weakest set; two if every set had 2 or more left; no more if one had nothing left. */
function repGoal(sets: SetEntry[], target: Target): { reps: number; why: string } {
  const base = Math.min(...sets.map((s) => s.reps!));
  const left = sets.flatMap((s) => (s.rir === undefined || s.rir === null ? [] : [s.rir]));
  const spare = left.length ? Math.min(...left) : null;
  const reps = Math.min(target.repMax, base + (spare === 0 ? 0 : spare !== null && spare >= 2 ? 2 : 1));
  const up = reps - base;
  const why = up === 0 ? 'Same again. Nothing was left last time'
    : up === 2 ? 'Two more than last time. You had some left'
    : 'One more rep than last time';
  return { reps, why };
}

/**
 * Estimated one-rep max from the log of a similar exercise, else of one a step further away
 * (Y-raise from cable raise from lateral raise). `id` is where the number comes from.
 */
function strength(id: string, sessions: Session[]): { id: string; max: number } | null {
  const near = SIMILAR[id] ?? [];
  const far = near.flatMap(([x, share]) => (SIMILAR[x] ?? []).filter(([y]) => y !== id).map(([y, s]): [string, number] => [y, share * s]));
  for (const [x, share] of [...near, ...far]) {
    const log = lastLog(sessions, x);
    const max = log ? bestE1rm(log) : 0;
    if (max > 0) return { id: x, max: max * share };
  }
  return null;
}

function firstTime(ex: Exercise, target: Target, sessions: Session[], names: (id: string) => string): Suggestion {
  if (ex.bodyweight) return { kind: 'start', kg: 0, why: 'First time. Start with bodyweight' };
  const from = strength(ex.id, sessions);
  if (from) {
    const why = `Guess, based on ${names(from.id).replace(/ \(.*\)$/, '')}`;
    return { kind: 'start', kg: roundDown(forReps(from.max, target.repMax), ex), why };
  }
  return { kind: 'find', kg: null, why: `Start light, add until ${target.repMax} reps feels hard` };
}

/** Fill the suggested weight into a fresh log (nothing logged yet). Without a number the log stays as it is. */
export function withSuggestion(log: ExerciseLog, ex: Exercise | undefined, sessions: Session[]): ExerciseLog {
  if (!ex || !log.target) return log;
  const { kg } = suggest(ex, log.target, sessions);
  return kg === null ? log : { ...log, sets: log.sets.map((s) => ({ ...s, kg })) };
}

/** Reps outside the target range before a first set counts as clearly too light or too heavy. A rule of thumb. */
const FAR_REPS = 2;

/**
 * After only the first set: a better weight for the rest if it was far too light or too heavy, else null.
 * At least one step, at most about 20% away. Quiet once the next set's weight was changed.
 */
export function firstSetFix(log: ExerciseLog, ex: Exercise): { kg: number; light: boolean } | null {
  const [first, ...rest] = log.sets;
  if (!log.target || !first?.done || first.reps === null || !first.kg || !rest.length) return null;
  if (rest.some((s) => s.done) || rest[0].kg !== first.kg) return null;
  const { repMin, repMax } = log.target;
  const max = e1rm(first.kg, first.reps);
  if (first.reps >= repMax + FAR_REPS) {
    const fit = roundDown(Math.min(forReps(max, repMax), first.kg * 1.2), ex);
    return { kg: Math.max(nextWeight(first.kg, ex), fit), light: true };
  }
  if (first.reps <= repMin - FAR_REPS) {
    const fit = roundDown(Math.max(forReps(max, repMin), first.kg * 0.8), ex);
    const kg = Math.min(prevWeight(first.kg, ex), fit);
    return kg < first.kg ? { kg, light: false } : null;
  }
  return null;
}
