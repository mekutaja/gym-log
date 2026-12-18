export type DayType = 'push' | 'pull' | 'legs';
export const DAY_TYPES: readonly DayType[] = ['push', 'pull', 'legs'];

export type Region = 'upper' | 'lower';

/** An exercise in the catalog. Never deleted, so history keeps its name. */
export interface Exercise {
  id: string;
  name: string;
  region: Region;
  /** Weight to add when the "Add weight" hint fires. */
  incrementKg: number;
  /** Reps are counted per leg/arm (e.g. walking lunges). */
  perSide?: boolean;
}

/** One exercise in a program day, with its target. */
export interface Slot {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
}

export interface Program {
  /** Rotation order. */
  order: DayType[];
  days: Record<DayType, Slot[]>;
}

export interface SetEntry {
  /** 0 means bodyweight. null means not filled in. */
  kg: number | null;
  reps: number | null;
  /** Logged (✓ tapped). */
  done: boolean;
  doneAt?: number;
}

export interface Target {
  sets: number;
  repMin: number;
  repMax: number;
}

export interface ExerciseLog {
  exerciseId: string;
  /** The program target at the time; null for a one-off exercise. */
  target: Target | null;
  sets: SetEntry[];
  note: string;
}

export interface Session {
  id: string;
  day: DayType;
  /** Epoch ms. */
  startedAt: number;
  updatedAt: number;
  /** Started during a deload week. */
  deload: boolean;
  /** Set when the workout is finished; unset while in progress. */
  finishedAt?: number;
  exercises: ExerciseLog[];
}

export interface Settings {
  /** Rest timer length per day type, seconds. */
  restSec: Record<DayType, number>;
  /** Date key (YYYY-MM-DD) in week 1 of the deload cycle; null = week of the first logged session. */
  deloadAnchor: string | null;
  lastBackupAt: number | null;
}

export interface AppData {
  exercises: Exercise[];
  program: Program;
  sessions: Session[];
  settings: Settings;
}
