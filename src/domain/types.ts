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
  /** Multi-joint lift: gets the longer rest. */
  compound?: boolean;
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
  /** Reps left in the tank (0–3, 3 means 3 or more). Optional. */
  rir?: number;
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
  /** Rest timer length, seconds: compound lifts vs isolation exercises. */
  restSec: { compound: number; isolation: number };
  /** Mondays (YYYY-MM-DD) of weeks chosen as deload weeks. */
  deloadWeeks: string[];
  /** Monday of the week the deload suggestion was dismissed, so it stays quiet that week. */
  deloadDismissedWeek: string | null;
  /** Show the optional "reps left" chip on logged sets. */
  trackRir: boolean;
  lastBackupAt: number | null;
}

export interface BodyweightEntry {
  /** YYYY-MM-DD, Tallinn. One entry per day. */
  date: string;
  kg: number;
}

export interface AppData {
  exercises: Exercise[];
  program: Program;
  sessions: Session[];
  settings: Settings;
  bodyweight: BodyweightEntry[];
}
