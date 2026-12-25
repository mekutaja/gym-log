import { deloadSets, isDeloadWeek } from './deload';
import { doneSets } from './metrics';
import { planDay } from './program';
import { trainTarget } from './training';
import type { AppData, DayType, ExerciseLog, Session, SetEntry, SlotOption, Target } from './types';

const DEFAULT_ONE_OFF_SETS = 3;

/** The newest log of an exercise with at least one logged set. */
export function lastLog(sessions: Session[], exerciseId: string, excludeSessionId?: string): ExerciseLog | null {
  return lastEntry(sessions, exerciseId, excludeSessionId)?.log ?? null;
}

/** Same, with when that workout started. */
export function lastEntry(sessions: Session[], exerciseId: string, excludeSessionId?: string): { at: number; log: ExerciseLog } | null {
  let best: { at: number; log: ExerciseLog } | null = null;
  for (const s of sessions) {
    if (s.id === excludeSessionId || (best && s.startedAt <= best.at)) continue;
    const log = s.exercises.find((e) => e.exerciseId === exerciseId && doneSets(e).length > 0);
    if (log) best = { at: s.startedAt, log };
  }
  return best;
}

const fmtKg = (kg: number) => (kg === 0 ? 'BW' : `${kg} kg`);

/** "60 kg × 10 · 9 · 8", or grouped by weight: "60 kg × 10 · 9, 62.5 kg × 8". */
export function formatLastTime(log: ExerciseLog): string | null {
  return lastTimeGroups(log).join(', ') || null;
}

/** The same, one text per weight: ["60 kg × 10 · 9", "62.5 kg × 8"]. */
export function lastTimeGroups(log: ExerciseLog): string[] {
  const groups: { kg: number; reps: number[] }[] = [];
  for (const s of doneSets(log)) {
    const kg = s.kg ?? 0;
    const g = groups.at(-1);
    if (g && g.kg === kg) g.reps.push(s.reps!);
    else groups.push({ kg, reps: [s.reps!] });
  }
  return groups.map((g) => `${fmtKg(g.kg)} × ${g.reps.join(' · ')}`);
}

/** A fresh log: target set count (one fewer in deload), kg pre-filled from last time. */
export function newExerciseLog(
  exerciseId: string,
  target: Target | null,
  last: ExerciseLog | null,
  deload: boolean,
  alts?: SlotOption[],
  bodyweight = false,
): ExerciseLog {
  const prev = last ? doneSets(last) : [];
  const firstKg = bodyweight ? 0 : null;
  const base = target ? target.sets : prev.length || DEFAULT_ONE_OFF_SETS;
  const count = deload ? deloadSets(base) : base;
  const sets: SetEntry[] = Array.from({ length: count }, (_, i) => ({
    kg: prev[i]?.kg ?? prev.at(-1)?.kg ?? firstKg,
    reps: null,
    done: false,
  }));
  return {
    exerciseId,
    target: target ? { sets: target.sets, repMin: target.repMin, repMax: target.repMax } : null,
    sets,
    note: '',
    ...(alts && alts.length > 1 ? { alts } : {}),
  };
}

export function startSession(data: AppData, day: DayType, now: number, id: string): Session {
  const deload = isDeloadWeek(new Date(now), data.settings);
  const name = data.program.names?.[day];
  return {
    id,
    day,
    ...(name ? { name } : {}),
    startedAt: now,
    updatedAt: now,
    deload,
    exercises: planDay(data.program, day, data.sessions).map(({ slot, option }) => {
      const ex = data.exercises.find((e) => e.id === option.exerciseId);
      const target = trainTarget(option, ex, slot.role === 'main', data.settings.training);
      return newExerciseLog(option.exerciseId, target, lastLog(data.sessions, option.exerciseId), deload, slot.role === 'rotate' ? slot.options : undefined, !!ex?.bodyweight);
    }),
  };
}

/**
 * Set kg on one set and carry it into the following sets that are still untouched
 * (not logged, no reps typed). Returns a new array.
 */
export function fillForward(sets: SetEntry[], index: number, kg: number | null): SetEntry[] {
  return sets.map((s, i) => {
    if (i === index || (i > index && !s.done && s.reps === null)) return { ...s, kg };
    return s;
  });
}

export function addSet(log: ExerciseLog): ExerciseLog {
  const kg = log.sets.at(-1)?.kg ?? null;
  return { ...log, sets: [...log.sets, { kg, reps: null, done: false }] };
}

export function removeSet(log: ExerciseLog, index: number): ExerciseLog {
  return { ...log, sets: log.sets.filter((_, i) => i !== index) };
}

/** Mark a set as logged. null if reps are missing (nothing to log). */
export function logSet(log: ExerciseLog, index: number, now: number): ExerciseLog | null {
  const s = log.sets[index];
  if (!s || s.reps === null) return null;
  const sets = log.sets.map((x, i) => (i === index ? { ...x, done: true, doneAt: now } : x));
  return { ...log, sets };
}

/** Replace a Rotate exercise with another of its options; sets start fresh. */
export function swapExercise(log: ExerciseLog, to: SlotOption, last: ExerciseLog | null, deload: boolean): ExerciseLog {
  return { ...newExerciseLog(to.exerciseId, to, last, deload, log.alts), note: '' };
}
