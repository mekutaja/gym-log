import type { Muscle } from './muscles';

/** Days of the full body plan. */
export const DAY_TYPES = ['a', 'b', 'c'] as const;
const PLAN_DAYS = [...DAY_TYPES, 'upper', 'lower', 'push', 'pull', 'legs'] as const;
/** Every day a plan can have (plans.ts). d1, d2…: someone's own days, named in Program.names. */
export type DayType = (typeof PLAN_DAYS)[number] | `d${number}`;
export const isPlanDay = (v: unknown): v is DayType => (PLAN_DAYS as readonly unknown[]).includes(v) || (typeof v === 'string' && /^d\d{1,4}$/.test(v));
/** 'fun': a timed circuit outside the rotation. */
export type SessionDay = DayType | 'fun';
export const isSessionDay = (v: unknown): v is SessionDay => v === 'fun' || isPlanDay(v);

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
  /** Decides the weight steps. Dumbbells: 1 kg up to 10 kg plus 2.5 and 7.5, then 2 kg. Weight is per dumbbell. */
  equipment?: Equipment;
  /** Someone's own exercise: the muscle they said it works most. */
  muscle?: Muscle;
  /** Someone's own exercise: how it moves, an id from ownMoves.ts for that muscle. */
  move?: string;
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
  /** One list per day in `order`. */
  days: Record<string, Slot[]>;
  /** Names of someone's own days. */
  names?: Record<string, string>;
  /** The plan it was made from, when its days don't show that anymore. */
  plan?: 'full' | 'ul' | 'ppl' | 'own';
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
  /** For an own day: what it was called, so History keeps it when the plan changes. */
  name?: string;
  /** Epoch ms. */
  startedAt: number;
  updatedAt: number;
  /** Started during a deload week. */
  deload: boolean;
  /** Set when the workout is finished; unset while in progress. */
  finishedAt?: number;
  exercises: ExerciseLog[];
  /** From when the app had "Something hurts": spots that hurt that day. Those swaps don't count as a habit. */
  sore?: string[];
  /** Taken out for lack of time, so it can come back: where it was, and the sets. */
  cut?: { at: number; log: ExerciseLog }[];
}

export type WeightGoal = 'lose' | 'keep' | 'gain';

export type Training = 'muscle' | 'strength';

export interface Settings {
  /** Rest timer length, seconds: compound lifts vs isolation exercises. */
  restSec: { compound: number; isolation: number };
  /** Mondays (YYYY-MM-DD) of weeks chosen as deload weeks. */
  deloadWeeks: string[];
  /** Monday of the week the deload suggestion was dismissed, so it stays quiet that week. */
  deloadDismissedWeek: string | null;
  /** What workouts are made for (training.ts). */
  training: Training;
  /** Logging a set opens the rest timer on the whole screen. */
  fullRest: boolean;
  /** Show the optional "reps left" chip on logged sets. */
  trackRir: boolean;
  /** What bodyweight should do. null = not asked yet, 'none' = skipped the question. */
  weightGoal: WeightGoal | 'none' | null;
  /** From when the app had "Something hurts". Not used, but kept with the data. */
  joints: Record<string, unknown>;
  /** Swaps the app already asked to make permanent. */
  askedSwaps: string[];
  /** Exercises this person never wants offered. */
  never: string[];
  /** Workouts in a usual week, from the plan. */
  perWeek: number;
  /** Plans used before, with their changes, by plan id (plans.ts), so switching back brings them back. */
  kept: Record<string, Program>;
  /** A plan is picked. */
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
