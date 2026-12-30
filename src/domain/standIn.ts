import { workOf } from './muscles';
import { isOwn } from './defaults';
import { isBigMove, ownMoves, type Move } from './ownMoves';
import { findOption } from './program';
import { lastLog, newExerciseLog } from './sessionBuilder';
import { withSuggestion } from './suggest';
import { dayTarget, isMain, trainTarget } from './training';
import type { AppData, Exercise, ExerciseLog, Session, Target } from './types';

type Station = 'cable' | 'pulldown' | 'barbell' | 'smith' | 'dumbbell' | 'floor' | 'machine' | 'legpress' | 'preacher' | 'backext';

/**
 * How each exercise moves, what it needs, and its tier: 4 S+, 3 S, 2 A, 1 B, 0 not found or unclear
 * (docs/research/nippard-tiers.md, from search summaries). -1: a popular lift added for others; offered after the rest
 * until it has been done once. Tiers rank muscle growth.
 */
const INFO: Record<string, [move: Move, station: Station, tier: number]> = {
  'machine-chest-press': ['press', 'machine', 4],
  'bench-press': ['press', 'barbell', 2],
  'incline-db-press': ['press', 'dumbbell', 2],
  'pec-deck': ['fly', 'machine', 2],
  'db-fly': ['fly', 'dumbbell', 2],
  'machine-shoulder-press': ['overhead', 'machine', 2],
  'seated-db-shoulder-press': ['overhead', 'dumbbell', 2],
  'lat-pulldown': ['pull', 'pulldown', 3],
  'one-arm-pulldown': ['pull', 'cable', 3],
  'seated-row-machine': ['row', 'machine', 3],
  'seated-cable-row': ['row', 'cable', 3],
  'wide-grip-cable-row': ['row', 'cable', 3],
  'cable-lateral-raise': ['side', 'cable', 3],
  'cable-y-raise': ['side', 'cable', 3],
  'leaning-lateral-raise': ['side', 'dumbbell', 2],
  'lateral-raise': ['side', 'dumbbell', 1],
  'cable-rear-delt-fly': ['rear', 'cable', 3],
  'db-reverse-fly': ['rear', 'dumbbell', 1],
  'overhead-cable-extension': ['triceps', 'cable', 3],
  'triceps-pushdown': ['triceps', 'cable', 0],
  'db-overhead-extension': ['triceps', 'dumbbell', 0],
  'face-away-cable-curl': ['curl', 'cable', 4],
  'preacher-curl': ['curl', 'preacher', 3],
  'db-preacher-curl': ['curl', 'preacher', 3],
  'incline-db-curl': ['curl', 'dumbbell', 2],
  'hammer-curl': ['curl', 'dumbbell', 2],
  'cable-curl': ['curl', 'cable', 2],
  'biceps-curl': ['curl', 'dumbbell', 0],
  'hack-squat': ['squat', 'machine', 4],
  squat: ['squat', 'barbell', 3],
  'smith-squat': ['squat', 'smith', 3],
  'leg-press': ['squat', 'legpress', 2],
  'leg-extension': ['kneeext', 'machine', 2],
  'walking-lunge': ['lunge', 'dumbbell', 4],
  'db-romanian-deadlift': ['hinge', 'dumbbell', 2],
  'romanian-deadlift': ['hinge', 'barbell', 2],
  'back-extension': ['hinge', 'backext', 3],
  'leg-curl': ['hamcurl', 'machine', 0],
  'hip-abduction': ['glute', 'machine', 3],
  'calf-raise': ['calf', 'machine', 0],
  'leg-press-calf-raise': ['calf', 'legpress', 0],
  'one-leg-calf-raise': ['calf', 'dumbbell', 0],
  'side-bend': ['core', 'dumbbell', 0],
  'cable-woodchop': ['core', 'cable', 0],
  'hanging-knee-raise': ['core', 'floor', 0],
  'lying-leg-raise': ['core', 'floor', 0],
  'reverse-crunch': ['core', 'floor', 0],
  'heel-taps': ['core', 'floor', 0],
  'cable-fly': ['fly', 'cable', 3],
  'db-bench-press': ['press', 'dumbbell', 0],
  'push-up': ['press', 'floor', 0],
  'pull-up': ['pull', 'floor', 0],
  'chest-supported-db-row': ['row', 'dumbbell', 3],
  'one-arm-db-row': ['row', 'dumbbell', 0],
  't-bar-row': ['row', 'barbell', 0],
  'reverse-pec-deck': ['rear', 'machine', 3],
  'face-pull': ['rear', 'cable', 0],
  'skull-crusher': ['triceps', 'barbell', 0],
  'goblet-squat': ['squat', 'dumbbell', 0],
  'split-squat': ['lunge', 'dumbbell', 3],
  'step-up': ['lunge', 'dumbbell', 1],
  deadlift: ['hinge', 'barbell', -1],
  'sumo-deadlift': ['hinge', 'barbell', -1],
  'front-squat': ['squat', 'barbell', -1],
  'hip-thrust': ['glute', 'barbell', -1],
  'lying-leg-curl': ['hamcurl', 'machine', -1],
  'seated-calf-raise': ['calf', 'machine', -1],
  'overhead-press': ['overhead', 'barbell', -1],
  'incline-bench-press': ['press', 'barbell', -1],
  'close-grip-bench-press': ['press', 'barbell', -1],
  'smith-machine-bench-press': ['press', 'smith', -1],
  dips: ['press', 'floor', -1],
  'chin-up': ['pull', 'floor', -1],
  'barbell-row': ['row', 'barbell', -1],
  'barbell-curl': ['curl', 'barbell', -1],
  'ez-bar-curl': ['curl', 'barbell', -1],
  'arnold-press': ['overhead', 'dumbbell', -1],
  'incline-chest-press-machine': ['press', 'machine', -1],
  'wide-chest-press-machine': ['press', 'machine', -1],
  'incline-smith-press': ['press', 'smith', -1],
  'decline-bench-press': ['press', 'barbell', -1],
  'low-to-high-cable-fly': ['fly', 'cable', -1],
  'close-grip-pulldown': ['pull', 'pulldown', -1],
  'straight-arm-pulldown': ['pull', 'cable', -1],
  'one-arm-cable-row': ['row', 'cable', -1],
  'inverted-row': ['row', 'floor', -1],
  'smith-machine-shoulder-press': ['overhead', 'smith', -1],
  'machine-lateral-raise': ['side', 'machine', -1],
  'upright-row': ['side', 'barbell', -1],
  'one-arm-cable-curl': ['curl', 'cable', -1],
  'one-arm-cable-triceps': ['triceps', 'cable', -1],
  'machine-curl': ['curl', 'machine', -1],
  'concentration-curl': ['curl', 'dumbbell', -1],
  'seated-dip-machine': ['triceps', 'machine', -1],
  'reverse-lunge': ['lunge', 'dumbbell', -1],
  'pendulum-squat': ['squat', 'machine', -1],
  'standing-leg-curl': ['hamcurl', 'machine', -1],
  'cable-glute-kickback': ['glute', 'cable', -1],
  'good-morning': ['hinge', 'barbell', -1],
  'low-row-machine': ['row', 'machine', -1],
  'upper-back-machine': ['row', 'machine', -1],
  'pulldown-machine': ['pull', 'machine', -1],
  'rope-biceps-curl': ['curl', 'cable', -1],
  'belt-squat': ['squat', 'machine', -1],
  'one-leg-extension': ['kneeext', 'machine', -1],
  'calf-raise-on-hack-squat': ['calf', 'machine', -1],
  'machine-crunch': ['core', 'machine', -1],
  'hanging-leg-raise': ['core', 'floor', -1],
  'cable-crunch': ['core', 'cable', 0],
  'decline-situp': ['core', 'floor', 0],
  'ab-wheel': ['core', 'floor', 0],
  'pallof-press': ['core', 'cable', 0],
  'dead-bug': ['core', 'floor', 0],
  'russian-twist': ['core', 'floor', 0],
};

/** Where to look once the same movement has nothing left: other movements for (some of) the same muscles. */
const NEXT: Record<Move, Move[]> = {
  press: ['fly', 'overhead'], fly: ['press'], overhead: ['side'], pull: ['row'], row: ['pull'], side: ['overhead'], rear: ['row'],
  triceps: [], curl: [], squat: ['lunge', 'kneeext'], kneeext: ['squat'], lunge: ['squat', 'glute'], hinge: ['hamcurl', 'glute'], hamcurl: ['hinge'],
  glute: ['hinge', 'lunge'], calf: [], core: [],
};

export const MAX_STAND_INS = 3;

interface Info {
  /** The movement, or for someone's own exercise without an answer every one its muscle has. Empty: none that swaps go by. */
  moves: Move[];
  station?: Station;
  tier: number;
}
/** Someone added it because they do it, so it goes with the good ones. */
const OWN_TIER = 3;

function infoOf(e: Exercise): Info | null {
  const known = INFO[e.id];
  if (known) return { moves: [known[0]], station: known[1], tier: known[2] };
  // Built-in ones the table has no movement for (front raise, shrugs, wrist work): similar by their muscle.
  if (!isOwn(e)) return workOf(e.id, [e]) ? { moves: [], tier: 0 } : null;
  const own = ownMoves(e);
  if (!own.length || workOf(e.id, [e])?.primary[0] !== e.muscle) return null;
  const station = e.equipment === 'barbell' || e.equipment === 'dumbbell' ? e.equipment : undefined;
  return { moves: [...new Set(own.flatMap((x) => x.move ?? []))], station, tier: OWN_TIER };
}

/**
 * Exercises to do instead, best first: same movement before a related one, then equipment other than the one
 * that is taken, then the higher tier, then one done before. Nothing that is already in the workout, was cut from it for time, or that this person never wants.
 * A movement the table doesn't have (a front raise, a shrug) gets what works the same muscle most.
 * Where someone's own exercise is one of the two, working the main muscle counts before the movement.
 */
export function standInsFor(id: string, session: Session, data: AppData): Exercise[] {
  const ex = data.exercises.find((e) => e.id === id);
  const info = ex && infoOf(ex);
  if (!info) return [];
  const used = new Set([id, ...[...session.exercises, ...(session.cut ?? []).map((c) => c.log)].flatMap((l) => [l.exerciseId, l.insteadOf ?? ''])]);
  const moves = [...info.moves, ...info.moves.flatMap((m) => NEXT[m])];
  const muscle = workOf(ex.id, [ex])?.primary[0];
  /** How far from the same movement: 0 is the same, null something else. */
  const distance = (e: Exercise, i: Info | null): number | null => {
    if (!info.moves.length) return workOf(e.id, [e])?.primary[0] !== muscle ? null : i?.moves.length ? 1 : 0;
    const at = (i?.moves ?? []).map((m) => moves.indexOf(m)).filter((n) => n >= 0);
    return at.length ? Math.min(...at) : null;
  };
  return data.exercises
    .filter((e) => !used.has(e.id) && !data.settings.never.includes(e.id))
    .flatMap((e) => {
      const i = infoOf(e);
      const far = distance(e, i);
      if (far === null) return [];
      const tier = i?.tier ?? 0;
      const done = lastLog(data.sessions, e.id, session.id) ? 1 : 0;
      const offMuscle = (isOwn(ex) || isOwn(e)) && muscle && !workOf(e.id, [e])?.primary.includes(muscle);
      return [{ e, s: [offMuscle ? 0 : 1, tier < 0 && !done ? 0 : 1, -far, i?.station && i.station === info.station ? 0 : 1, tier, done] }];
    })
    .sort((a, b) => a.s.map((v, i) => b.s[i] - v).find((d) => d !== 0) ?? 0)
    .slice(0, MAX_STAND_INS)
    .map((x) => x.e);
}

const openSets = (log: ExerciseLog) => log.sets.filter((s) => !s.done).length;

/** A log for `ex` with `count` open sets: weight suggested from its own history, like any planned exercise. */
function freshLog(ex: Exercise, target: Target | null, count: number, session: Session, data: AppData): ExerciseLog {
  const prior = data.sessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);
  const made = newExerciseLog(ex.id, target, lastLog(prior, ex.id), session.deload, undefined, !!ex.bodyweight);
  const log = session.deload ? made : withSuggestion(made, ex, prior);
  const kg = log.sets.at(-1)?.kg ?? null;
  return { ...log, sets: Array.from({ length: count }, (_, i) => log.sets[i] ?? { kg, reps: null, done: false }) };
}

/** The stand-in as it would be added. target.sets stays the planned number, so fewer sets never earn a heavier weight. */
export function standInLog(index: number, ex: Exercise, session: Session, data: AppData): ExerciseLog {
  const log = session.exercises[index];
  const found = data.program.order.map((d) => findOption(data.program, d, ex.id)).find(Boolean);
  const main = isMain(data.program, session.day, log.insteadOf ?? log.exerciseId);
  const own = found && trainTarget(found, ex, main, data.settings.training);
  // Low reps are for big lifts, not for a small exercise standing in for one.
  const small = ex.bodyweight || (!ex.compound && !(isOwn(ex) && isBigMove(ex)) && (log.target?.repMin ?? 10) < 8);
  const reps = own ?? (small ? { repMin: 10, repMax: 15 } : log.target);
  const target = log.target && reps ? { sets: log.target.sets, repMin: reps.repMin, repMax: reps.repMax } : null;
  return { ...freshLog(ex, target, openSets(log), session, data), insteadOf: log.insteadOf ?? log.exerciseId, ...(log.alts ? { alts: log.alts } : {}) };
}

/** Do another exercise for the sets left, today only. Logged sets stay. Returns the new list and where to go on. */
export function useStandIn(index: number, ex: Exercise, session: Session, data: AppData): { exercises: ExerciseLog[]; at: number } {
  const log = session.exercises[index];
  const next = standInLog(index, ex, session, data);
  const kept = log.sets.filter((s) => s.done);
  // A note without logged sets would be lost with the exercise, so it moves along.
  const put = kept.length ? [{ ...log, sets: kept }, next] : [{ ...next, note: log.note }];
  const exercises = [...session.exercises];
  exercises.splice(index, 1, ...put);
  return { exercises, at: index + put.length - 1 };
}

/** Back to the planned exercise for the sets left. Sets done on the stand-in stay, and earlier sets are joined up again. */
export function backToPlanned(index: number, session: Session, data: AppData): { exercises: ExerciseLog[]; at: number } | null {
  const log = session.exercises[index];
  const ex = data.exercises.find((e) => e.id === log.insteadOf);
  const count = openSets(log);
  if (!ex || !count) return null;
  const { insteadOf: _gone, ...plain } = log;
  const kept = log.sets.filter((s) => s.done);
  const mine: ExerciseLog[] = kept.length ? [{ ...log, sets: kept }] : [];
  const exercises = [...session.exercises];
  const before = exercises.findIndex((l) => l.exerciseId === ex.id);
  if (before >= 0) {
    const old = exercises[before];
    const kg = old.sets.at(-1)?.kg ?? null;
    exercises[before] = { ...old, sets: [...old.sets, ...Array.from({ length: count }, () => ({ kg, reps: null, done: false }))] };
    exercises.splice(index, 1, ...mine);
    return { exercises, at: exercises.findIndex((l) => l.exerciseId === ex.id) };
  }
  const own = dayTarget(data.program, session.day, ex, data.settings.training);
  const target = own ? { sets: own.sets, repMin: own.repMin, repMax: own.repMax } : log.target;
  const back = { ...freshLog(ex, target, count, session, data), ...(plain.alts ? { alts: plain.alts } : {}), note: kept.length ? '' : log.note };
  exercises.splice(index, 1, ...mine, back);
  return { exercises, at: index + mine.length };
}
