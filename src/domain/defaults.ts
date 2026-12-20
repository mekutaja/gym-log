import type { AppData, Exercise, Program, Role, Settings, Slot, SlotOption } from './types';

const UPPER_INC = 2.5;
const LOWER_INC = 5;

type Def = [id: string, name: string, region: 'upper' | 'lower', extra?: Partial<Exercise>];
const C = { compound: true };
const BB = { equipment: 'barbell' as const, incrementKg: UPPER_INC };
const DB = { equipment: 'dumbbell' as const };
const BW = { bodyweight: true };
const KB = { equipment: 'other' as const };
const SMALL = { incrementKg: UPPER_INC }; // lower-body exercise where +5 kg is too big a jump

/** The full catalog. Older exercises stay so their history keeps a name. */
const CATALOG: Def[] = [
  ['bench-press', 'Bench press', 'upper', { ...C, ...BB }],
  ['incline-db-press', 'Incline DB press', 'upper', { ...C, ...DB }],
  ['machine-shoulder-press', 'Machine shoulder press', 'upper', C],
  ['seated-db-shoulder-press', 'Seated DB shoulder press', 'upper', { ...C, ...DB }],
  ['lateral-raise', 'Lateral raises', 'upper', DB],
  ['cable-fly', 'Cable fly', 'upper'],
  ['pec-deck', 'Pec deck', 'upper'],
  ['db-fly', 'DB fly', 'upper', DB],
  ['triceps-pushdown', 'Triceps pushdown', 'upper'],
  ['overhead-cable-extension', 'Overhead cable extension', 'upper'],
  ['lat-pulldown', 'Lat pulldown (neutral grip)', 'upper', C],
  ['seated-cable-row', 'Seated cable row', 'upper', C],
  ['chest-supported-db-row', 'Chest-supported DB row', 'upper', { ...C, ...DB }],
  ['one-arm-db-row', 'One-arm DB row', 'upper', { ...C, ...DB }],
  ['t-bar-row', 'T-bar row', 'upper', C],
  ['face-pull', 'Face pulls', 'upper'],
  ['reverse-pec-deck', 'Reverse pec deck', 'upper'],
  ['biceps-curl', 'Biceps curl', 'upper', DB],
  ['incline-db-curl', 'Incline DB curl', 'upper', DB],
  ['preacher-curl', 'Preacher curl', 'upper'],
  ['cable-curl', 'Cable curl', 'upper'],
  ['hammer-curl', 'Hammer curl', 'upper', DB],
  ['squat', 'Squat', 'lower', { ...C, ...BB }],
  ['romanian-deadlift', 'Romanian deadlift', 'lower', { ...C, ...BB }],
  ['leg-press', 'Leg press', 'lower', C],
  ['hack-squat', 'Hack squat', 'lower', C],
  ['leg-extension', 'Leg extension', 'lower', SMALL],
  ['walking-lunge', 'Walking lunges', 'lower', { ...C, ...DB, perSide: true }],
  ['split-squat', 'Bulgarian split squat', 'lower', { ...C, ...DB, perSide: true }],
  ['step-up', 'Step-ups', 'lower', { ...C, ...DB, perSide: true }],
  ['leg-curl', 'Seated leg curl', 'lower', SMALL],
  ['calf-raise', 'Standing calf raise', 'lower', SMALL],
  // Core
  ['cable-crunch', 'Cable crunch', 'upper'],
  ['ab-wheel', 'Ab wheel rollout', 'upper', BW],
  ['decline-situp', 'Decline sit-up', 'upper', BW],
  ['pallof-press', 'Pallof press', 'upper', { perSide: true }],
  ['cable-woodchop', 'Cable woodchop', 'upper', { perSide: true }],
  ['dead-bug', 'Dead bug', 'upper', { ...BW, perSide: true }],
  ['hanging-knee-raise', 'Hanging knee raise', 'upper', BW],
  ['lying-leg-raise', 'Lying leg raise', 'upper', BW],
  ['reverse-crunch', 'Reverse crunch', 'upper', BW],
  // Fun circuits
  ['kb-swing', 'Kettlebell swings', 'lower', KB],
  ['bosu-squat-jump', 'BOSU squat jumps', 'lower', BW],
  ['goblet-squat', 'Goblet squat', 'lower', KB],
  ['plank-shoulder-tap', 'Plank shoulder taps', 'upper', BW],
  ['kb-clean-press', 'KB clean & press', 'upper', KB],
  ['kb-reverse-lunge', 'KB reverse lunge', 'lower', KB],
  ['kb-gorilla-row', 'KB gorilla row', 'upper', KB],
  ['bosu-mountain-climber', 'BOSU mountain climbers', 'upper', BW],
  ['russian-twist', 'Russian twist', 'upper', BW],
  ['hollow-hold', 'Hollow hold', 'upper', BW],
];

/** Multi-joint lifts get the longer rest. */
export const COMPOUND_IDS = new Set(CATALOG.filter(([, , , x]) => x?.compound).map(([id]) => id));

/** Names the first version used; renamed for the new program unless the owner changed them. */
export const OLD_NAMES: Record<string, string> = {
  'cable-fly': 'Cable fly / pec deck',
  'leg-curl': 'Leg curl',
  'calf-raise': 'Calf raises',
};

export function defaultExercises(): Exercise[] {
  return CATALOG.map(([id, name, region, extra]) => ({
    id,
    name,
    region,
    incrementKg: region === 'upper' ? UPPER_INC : LOWER_INC,
    equipment: 'other' as const,
    ...extra,
  }));
}

const opt = (exerciseId: string, sets: number, repMin: number, repMax: number): SlotOption => ({ exerciseId, sets, repMin, repMax });
const slot = (role: Role, ids: string[], sets: number, repMin: number, repMax: number): Slot => ({
  role,
  options: ids.map((id) => opt(id, sets, repMin, repMax)),
});
const main = (id: string, s: number, a: number, b: number) => slot('main', [id], s, a, b);
const keep = (id: string, s: number, a: number, b: number) => slot('keep', [id], s, a, b);
const rotate = (ids: string[], s: number, a: number, b: number) => slot('rotate', ids, s, a, b);

export const PROGRAM_VERSION = 2;

/** One rotating core position per day: flexion (A), anti-rotation (B), hanging/leg raises (C). */
export const coreSlots = () => ({
  a: rotate(['cable-crunch', 'ab-wheel', 'decline-situp'], 3, 10, 15),
  b: rotate(['pallof-press', 'cable-woodchop', 'dead-bug'], 3, 10, 12),
  c: rotate(['hanging-knee-raise', 'lying-leg-raise', 'reverse-crunch'], 3, 10, 15),
});

/** Full body A/B/C: every big muscle about twice a week at three workouts a week. */
export function defaultProgram(): Program {
  const CORE = coreSlots();
  return {
    version: PROGRAM_VERSION,
    order: ['a', 'b', 'c'],
    days: {
      a: [
        main('bench-press', 3, 6, 10),
        keep('seated-cable-row', 3, 10, 12),
        keep('romanian-deadlift', 3, 8, 10),
        rotate(['leg-press', 'hack-squat', 'leg-extension'], 3, 10, 12),
        keep('lateral-raise', 3, 12, 15),
        keep('overhead-cable-extension', 3, 10, 12),
        keep('incline-db-curl', 3, 10, 12),
        CORE.a,
      ],
      b: [
        main('squat', 3, 6, 8),
        keep('incline-db-press', 3, 8, 10),
        keep('leg-curl', 3, 10, 12),
        rotate(['chest-supported-db-row', 'one-arm-db-row', 't-bar-row'], 3, 10, 10),
        rotate(['face-pull', 'reverse-pec-deck'], 3, 15, 15),
        keep('lateral-raise', 3, 12, 15),
        keep('calf-raise', 3, 10, 15),
        CORE.b,
      ],
      c: [
        main('lat-pulldown', 3, 8, 12),
        rotate(['split-squat', 'walking-lunge', 'step-up'], 3, 10, 10),
        rotate(['machine-shoulder-press', 'seated-db-shoulder-press'], 3, 10, 10),
        rotate(['cable-fly', 'pec-deck', 'db-fly'], 3, 12, 12),
        rotate(['preacher-curl', 'cable-curl', 'hammer-curl'], 3, 12, 12),
        keep('calf-raise', 3, 10, 15),
        CORE.c,
      ],
    },
  };
}

export function defaultData(): AppData {
  return {
    exercises: defaultExercises(),
    program: defaultProgram(),
    sessions: [],
    settings: defaultSettings(),
    bodyweight: [],
  };
}

export function defaultSettings(): Settings {
  return {
    restSec: { compound: 150, isolation: 90 },
    deloadWeeks: [],
    deloadDismissedWeek: null,
    trackRir: false,
    lastBackupAt: null,
  };
}
