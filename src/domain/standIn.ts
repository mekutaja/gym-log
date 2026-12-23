import { findOption } from './program';
import { lastLog, newExerciseLog } from './sessionBuilder';
import { withSuggestion } from './suggest';
import type { AppData, Exercise, ExerciseLog, Session, Target } from './types';

type Move =
  | 'press' | 'fly' | 'overhead' | 'pull' | 'row' | 'side' | 'rear' | 'triceps' | 'curl'
  | 'squat' | 'lunge' | 'hinge' | 'hamcurl' | 'glute' | 'calf' | 'core';
type Station = 'cable' | 'pulldown' | 'barbell' | 'smith' | 'dumbbell' | 'floor' | 'machine' | 'legpress' | 'preacher' | 'backext';

/**
 * How each exercise moves, what it needs, and its tier: 4 S+, 3 S, 2 A, 1 B, 0 not found or unclear
 * (docs/research/nippard-tiers.md, from search summaries). Tiers rank muscle growth, not what is kind to a joint.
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
  'leg-extension': ['squat', 'machine', 2],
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
};

/** Where to look once the same movement has nothing left: other movements for (some of) the same muscles. */
const NEXT: Record<Move, Move[]> = {
  press: ['fly', 'overhead'], fly: ['press'], overhead: ['side'], pull: ['row'], row: ['pull'], side: ['overhead'], rear: ['row'],
  triceps: [], curl: [], squat: ['lunge'], lunge: ['squat', 'glute'], hinge: ['hamcurl', 'glute'], hamcurl: ['hinge'],
  glute: ['hinge', 'lunge'], calf: [], core: [],
};
// Never offered, because they are not in the table: what the owner rejected (split squat, step-ups, DB and T-bar rows,
// cable fly, cable crunch, ab wheel, decline sit-up, skull crusher), or what the gym lacks (reverse pec deck).

export const MAX_STAND_INS = 3;

/**
 * Exercises to do instead, best first: same movement before a related one, then equipment other than the one
 * that is taken, then the higher tier, then one done before. Nothing that is already in the workout.
 */
export function standInsFor(id: string, session: Session, data: AppData): Exercise[] {
  const info = INFO[id];
  if (!info) return [];
  const [move, station] = info;
  const used = new Set([id, ...session.exercises.flatMap((l) => [l.exerciseId, l.insteadOf ?? ''])]);
  const moves = [move, ...NEXT[move]];
  const score = (e: Exercise) => {
    const [m, st, tier] = INFO[e.id];
    return [-moves.indexOf(m), st === station ? 0 : 1, tier, lastLog(data.sessions, e.id, session.id) ? 1 : 0];
  };
  return data.exercises
    .filter((e) => !used.has(e.id) && INFO[e.id] && moves.includes(INFO[e.id][0]))
    .map((e) => ({ e, s: score(e) }))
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
  const own = data.program.order.map((d) => findOption(data.program, d, ex.id)).find(Boolean);
  const reps = own ?? (ex.bodyweight ? { repMin: 10, repMax: 15 } : log.target);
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
  const own = findOption(data.program, session.day, ex.id);
  const target = own ? { sets: own.sets, repMin: own.repMin, repMax: own.repMax } : log.target;
  const back = { ...freshLog(ex, target, count, session, data), ...(plain.alts ? { alts: plain.alts } : {}), note: kept.length ? '' : log.note };
  exercises.splice(index, 1, ...mine, back);
  return { exercises, at: index + mine.length };
}
