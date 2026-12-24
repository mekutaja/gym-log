import type { Gear } from './gym';

/** Program days: full body A, B, C. */
export type DayType = 'a' | 'b' | 'c';
export const DAY_TYPES: readonly DayType[] = ['a', 'b', 'c'];
/** Days from the old Push/Pull/Legs program, kept on past workouts. */
export type LegacyDay = 'push' | 'pull' | 'legs';
/** 'fun': a timed circuit outside the A/B/C rotation. */
export type SessionDay = DayType | LegacyDay | 'fun';
export const SESSION_DAYS: readonly SessionDay[] = [...DAY_TYPES, 'push', 'pull', 'legs', 'fun'];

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
  /** Done with bodyweight: kg starts at 0 (BW). */
  bodyweight?: boolean;
  /** Decides the weight steps. Dumbbells: +1 kg up to 10 kg, then +2 kg. Weight is per dumbbell. */
  equipment?: Equipment;
}

export type Equipment = 'barbell' | 'dumbbell' | 'other';

/** An exercise with its own target. */
export interface SlotOption {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  /** The exercise this one replaced for good, with its reps, so going back is easy. */
  was?: { exerciseId: string; repMin: number; repMax: number };
}

/**
 * main: the day's main lift, always first. keep: always in.
 * rotate: a position whose options take turns (least recently done goes next).
 * main and keep have exactly one option.
 */
export type Role = 'main' | 'keep' | 'rotate';

/** One position in a program day. */
export interface Slot {
  role: Role;
  options: SlotOption[];
}

export interface Program {
  /** 2: core positions added. 3: exercises changed for the owner's gym. 4: core A/B trimmed. Missing means 1. */
  version?: number;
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
  /** A timed station in a circuit: seconds worked (kg and reps stay null). */
  secs?: number;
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
  /** For a Rotate position: its options, so the exercise can be swapped in the workout. */
  alts?: SlotOption[];
  /** A stand-in for today: the planned exercise it replaces. */
  insteadOf?: string;
}

export interface Session {
  id: string;
  day: SessionDay;
  /** Epoch ms. */
  startedAt: number;
  updatedAt: number;
  /** Started during a deload week. */
  deload: boolean;
  /** Set when the workout is finished; unset while in progress. */
  finishedAt?: number;
  exercises: ExerciseLog[];
  /** Spots that hurt that day, so swaps during the workout avoid them too. */
  sore?: Area[];
  /** Taken out for lack of time, so it can come back: where it was, and the sets. */
  cut?: { at: number; log: ExerciseLog }[];
}

/** A spot that can hurt. */
export type Area = 'shoulder' | 'elbow' | 'wrist' | 'back' | 'hip' | 'knee';

export type WeightGoal = 'lose' | 'keep' | 'gain';

export interface Settings {
  /** Rest timer length, seconds: compound lifts vs isolation exercises. */
  restSec: { compound: number; isolation: number };
  /** Mondays (YYYY-MM-DD) of weeks chosen as deload weeks. */
  deloadWeeks: string[];
  /** Monday of the week the deload suggestion was dismissed, so it stays quiet that week. */
  deloadDismissedWeek: string | null;
  /** Show the optional "reps left" chip on logged sets. */
  trackRir: boolean;
  /** What bodyweight should do. null = not asked yet, 'none' = skipped the question. */
  weightGoal: WeightGoal | 'none' | null;
  /** Per spot: exercises the owner said hurt it, or are fine for it. */
  joints: Partial<Record<Area, Record<string, 'hurts' | 'fine'>>>;
  /** Swaps the app already asked to make permanent. */
  askedSwaps: string[];
  /** Equipment the gym has. null: everything. */
  gear: Gear[] | null;
  /** Exercises this person never wants offered. */
  never: string[];
  /** Workouts a week they aim for. */
  perWeek: number;
  /** Lifts they knew at the start, by exercise id, for first weights until there is something logged. */
  known: Record<string, { kg: number; reps: number }>;
  /** The first-start questions are answered or skipped. */
  begun: boolean;
  lastBackupAt: number | null;
}

export interface BodyweightEntry {
  /** YYYY-MM-DD, local. One entry per day. */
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
