import type { AppData, Exercise, Program, Role, Settings, Slot, SlotOption } from './types';

const UPPER_INC = 2.5;
const LOWER_INC = 5;

type Def = [id: string, name: string, region: 'upper' | 'lower', extra?: Partial<Exercise>];
const C = { compound: true };
const BB = { equipment: 'barbell' as const, incrementKg: UPPER_INC };
const DB = { equipment: 'dumbbell' as const };
const BW = { bodyweight: true };
const SMALL = { incrementKg: UPPER_INC }; // lower-body exercise where +5 kg is too big a jump

/** The full catalog. Older exercises stay so their history keeps a name. */
const CATALOG: Def[] = [
  ['bench-press', 'Bench press', 'upper', { ...C, ...BB }],
  ['incline-db-press', 'Incline DB press', 'upper', { ...C, ...DB }],
  ['machine-chest-press', 'Machine chest press', 'upper', C],
  ['machine-shoulder-press', 'Machine shoulder press', 'upper', C],
  ['seated-db-shoulder-press', 'Seated DB shoulder press', 'upper', { ...C, ...DB }],
  ['lateral-raise', 'Lateral raises', 'upper', DB],
  ['leaning-lateral-raise', 'Leaning DB lateral raise', 'upper', { ...DB, perSide: true }],
  ['cable-lateral-raise', 'One-arm cable lateral raise', 'upper', { perSide: true }],
  ['cable-fly', 'Cable fly', 'upper'],
  ['pec-deck', 'Pec deck', 'upper'],
  ['db-fly', 'DB fly', 'upper', DB],
  ['triceps-pushdown', 'Triceps pushdown', 'upper'],
  ['overhead-cable-extension', 'Overhead cable extension (bar)', 'upper'],
  ['lat-pulldown', 'Lat pulldown', 'upper', C],
  ['seated-cable-row', 'Seated cable row', 'upper', C],
  ['chest-supported-db-row', 'Chest-supported DB row', 'upper', { ...C, ...DB }],
  ['one-arm-db-row', 'One-arm DB row', 'upper', { ...C, ...DB }],
  ['t-bar-row', 'T-bar row', 'upper', C],
  ['seated-row-machine', 'Seated chest-supported row', 'upper', C],
  ['wide-grip-cable-row', 'Wide-grip cable row', 'upper', C],
  ['face-pull', 'Face pulls', 'upper'],
  ['reverse-pec-deck', 'Reverse pec deck', 'upper'],
  ['cable-rear-delt-fly', 'One-arm cable rear delt fly', 'upper', { perSide: true }],
  ['db-reverse-fly', 'Bent-over DB reverse fly', 'upper', DB],
  ['biceps-curl', 'Biceps curl', 'upper', DB],
  ['incline-db-curl', 'Incline DB curl', 'upper', DB],
  ['preacher-curl', 'Preacher curl', 'upper'],
  ['cable-curl', 'Cable curl', 'upper'],
  ['face-away-cable-curl', 'Face-away cable curl', 'upper', { perSide: true }],
  ['hammer-curl', 'Hammer curl', 'upper', DB],
  ['squat', 'Squat', 'lower', { ...C, ...BB }],
  ['romanian-deadlift', 'Romanian deadlift', 'lower', { ...C, ...BB }],
  ['db-romanian-deadlift', 'DB Romanian deadlift', 'lower', { ...C, ...DB }],
  ['leg-press', 'Leg press', 'lower', C],
  ['hack-squat', 'Hack squat', 'lower', C],
  ['leg-extension', 'Leg extension', 'lower', SMALL],
  ['walking-lunge', 'Walking lunges', 'lower', { ...C, ...DB, perSide: true }],
  ['split-squat', 'Bulgarian split squat', 'lower', { ...C, ...DB, perSide: true }],
  ['step-up', 'Step-ups', 'lower', { ...C, ...DB, perSide: true }],
  ['leg-curl', 'Seated leg curl', 'lower', SMALL],
  ['back-extension', 'Back extension (45°)', 'lower', { ...BW, ...SMALL }],
  ['calf-raise', 'Standing calf raise', 'lower', SMALL],
  // Stand-ins, not in the program (docs/plan.md 3h)
  ['one-arm-pulldown', 'One-arm lat pulldown', 'upper', { ...C, perSide: true }],
  ['cable-y-raise', 'Cable Y-raise', 'upper'],
  ['db-overhead-extension', 'Overhead DB extension', 'upper', DB],
  ['skull-crusher', 'Skull crusher (EZ bar)', 'upper'],
  ['db-preacher-curl', 'DB preacher curl', 'upper', { ...DB, perSide: true }],
  ['smith-squat', 'Smith machine squat', 'lower', { ...C, ...SMALL }],
  ['hip-abduction', 'Hip abduction (knees out)', 'lower', SMALL],
  ['leg-press-calf-raise', 'Calf raise on leg press', 'lower'],
  ['one-leg-calf-raise', 'One-leg DB calf raise', 'lower', { ...DB, perSide: true }],
  // For gyms with less equipment (docs/plan.md 3j)
  ['db-bench-press', 'DB bench press', 'upper', { ...C, ...DB }],
  ['push-up', 'Push-ups', 'upper', { ...C, ...BW }],
  ['pull-up', 'Pull-ups', 'upper', { ...C, ...BW }],
  ['goblet-squat', 'Goblet squat', 'lower', { ...C, ...DB }],
  // Popular elsewhere, not in the ready-made plans: here so anyone finds them by name
  ['deadlift', 'Deadlift', 'lower', { ...C, ...BB }],
  ['sumo-deadlift', 'Sumo deadlift', 'lower', { ...C, ...BB }],
  ['front-squat', 'Front squat', 'lower', { ...C, ...BB }],
  ['hip-thrust', 'Hip thrust', 'lower', { ...C, ...BB }],
  ['lying-leg-curl', 'Lying leg curl', 'lower', SMALL],
  ['seated-calf-raise', 'Seated calf raise', 'lower', SMALL],
  ['overhead-press', 'Overhead press', 'upper', { ...C, ...BB }],
  ['incline-bench-press', 'Incline bench press', 'upper', { ...C, ...BB }],
  ['close-grip-bench-press', 'Close-grip bench press', 'upper', { ...C, ...BB }],
  ['smith-machine-bench-press', 'Smith machine bench press', 'upper', C],
  ['dips', 'Dips', 'upper', { ...C, ...BW }],
  ['chin-up', 'Chin-up', 'upper', { ...C, ...BW }],
  ['barbell-row', 'Barbell row', 'upper', { ...C, ...BB }],
  ['barbell-curl', 'Barbell curl', 'upper', { equipment: 'barbell' }],
  ['ez-bar-curl', 'EZ bar curl', 'upper'],
  ['arnold-press', 'Arnold press', 'upper', { ...C, ...DB }],
  ['front-raise', 'Front raise', 'upper', DB],
  ['barbell-shrug', 'Barbell shrug', 'upper', { equipment: 'barbell' }],
  ['db-shrug', 'DB shrug', 'upper', DB],
  // From a friend's log and to fill the list (docs/plan.md 3r). An id is the name in lower case with dashes, so one that
  // a CSV import or someone's own typing already made is the same exercise.
  ['incline-chest-press-machine', 'Incline chest press machine', 'upper', C],
  ['wide-chest-press-machine', 'Wide chest press machine', 'upper', C],
  ['incline-smith-press', 'Incline Smith press', 'upper', C],
  ['decline-bench-press', 'Decline bench press', 'upper', { ...C, ...BB }],
  ['low-to-high-cable-fly', 'Low-to-high cable fly', 'upper'],
  ['close-grip-pulldown', 'Close-grip pulldown', 'upper', C],
  ['straight-arm-pulldown', 'Straight-arm pulldown', 'upper'],
  ['one-arm-cable-row', 'One-arm cable row', 'upper', { ...C, perSide: true }],
  ['inverted-row', 'Inverted row', 'upper', { ...C, ...BW }],
  ['smith-machine-shoulder-press', 'Smith machine shoulder press', 'upper', C],
  ['machine-lateral-raise', 'Machine lateral raise', 'upper'],
  ['upright-row', 'Upright row', 'upper'],
  ['one-arm-cable-curl', 'One-arm cable curl', 'upper', { perSide: true }],
  ['one-arm-cable-triceps', 'One-arm cable triceps', 'upper', { perSide: true }],
  ['machine-curl', 'Machine curl', 'upper'],
  ['concentration-curl', 'Concentration curl', 'upper', { ...DB, perSide: true }],
  ['reverse-curl', 'Reverse curl', 'upper'],
  ['wrist-curl', 'Wrist curl', 'upper', DB],
  ['seated-dip-machine', 'Seated dip machine', 'upper', C],
  ['hip-adduction-machine', 'Hip adduction (knees in)', 'lower', SMALL],
  ['reverse-lunge', 'Reverse lunge', 'lower', { ...C, ...DB, perSide: true }],
  ['pendulum-squat', 'Pendulum squat', 'lower', C],
  ['standing-leg-curl', 'Standing leg curl', 'lower', { ...SMALL, perSide: true }],
  ['cable-glute-kickback', 'Cable glute kickback', 'lower', { ...SMALL, perSide: true }],
  ['good-morning', 'Good morning', 'lower', { ...C, ...BB }],
  ['machine-crunch', 'Machine crunch', 'upper'],
  ['hanging-leg-raise', 'Hanging leg raise', 'upper', BW],
  // Machines with their own weights, and more that was missing (docs/plan.md 3w)
  ['low-row-machine', 'Low row machine', 'upper', C],
  ['upper-back-machine', 'Upper back machine', 'upper', C],
  ['pulldown-machine', 'Pulldown machine', 'upper', C],
  ['rope-biceps-curl', 'Rope biceps curl', 'upper'],
  ['belt-squat', 'Belt squat', 'lower', C],
  ['one-leg-extension', 'One-leg extension', 'lower', { ...SMALL, perSide: true }],
  ['calf-raise-on-hack-squat', 'Calf raise on hack squat', 'lower'],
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
  ['russian-twist', 'Russian twist', 'upper', { perSide: true }],
  ['side-bend', 'Side bend', 'upper', { perSide: true }],
  ['heel-taps', 'Heel taps', 'upper', { ...BW, perSide: true }],
];

/** Multi-joint lifts get the longer rest. */
export const COMPOUND_IDS = new Set(CATALOG.filter(([, , , x]) => x?.compound).map(([id]) => id));

/** Names earlier versions used; moved to the current name unless the owner changed them. */
export const OLD_NAMES: Record<string, string> = {
  'cable-fly': 'Cable fly / pec deck',
  'overhead-cable-extension': 'Overhead cable extension',
  'leg-curl': 'Leg curl',
  'calf-raise': 'Calf raises',
  'lat-pulldown': 'Lat pulldown (neutral grip)',
  'one-arm-pulldown': 'One-arm pulldown',
  'hip-abduction': 'Hip abduction machine',
  'hip-adduction-machine': 'Hip adduction machine',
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

export const PROGRAM_VERSION = 7;

/**
 * One core position per day: side bend / back extension (A), woodchop (B), lower abs + heel taps (C).
 * A and B are the loadable choices from docs/research/core.md (version 4).
 */
export const coreSlots = () => ({
  a: rotate(['side-bend', 'back-extension'], 3, 10, 15),
  b: keep('cable-woodchop', 3, 10, 12),
  c: rotate(['hanging-knee-raise', 'lying-leg-raise', 'reverse-crunch', 'heel-taps'], 3, 10, 15),
});

/** Version 3 positions (owner's gym, 21.12.2026): no T-bar or DB rows, no face pulls, no cable fly, no reverse pec deck. */
export const v3Slots = () => ({
  row2: rotate(['seated-row-machine', 'wide-grip-cable-row'], 3, 10, 10),
  rearDelt: rotate(['cable-rear-delt-fly', 'db-reverse-fly'], 3, 12, 15),
});

/** Version 5 position (docs/research/nippard-tiers.md): extra triceps work on day C. */
export const v5Triceps = () => keep('triceps-pushdown', 3, 10, 12);

/** Full body A/B/C: every big muscle about twice a week at three workouts a week. */
export function defaultProgram(): Program {
  const CORE = coreSlots();
  const V3 = v3Slots();
  return {
    version: PROGRAM_VERSION,
    order: ['a', 'b', 'c'],
    days: {
      a: [
        main('bench-press', 3, 6, 10),
        keep('seated-cable-row', 3, 10, 12),
        keep('db-romanian-deadlift', 3, 8, 10),
        rotate(['leg-press', 'hack-squat', 'leg-extension'], 3, 10, 12),
        keep('cable-lateral-raise', 3, 12, 15),
        keep('overhead-cable-extension', 3, 10, 12),
        keep('incline-db-curl', 3, 10, 12),
        CORE.a,
      ],
      b: [
        main('squat', 3, 6, 8),
        rotate(['incline-db-press', 'machine-chest-press'], 3, 8, 10),
        keep('leg-curl', 3, 10, 12),
        V3.row2,
        V3.rearDelt,
        keep('leaning-lateral-raise', 3, 12, 15),
        keep('calf-raise', 3, 10, 15),
        CORE.b,
      ],
      c: [
        main('lat-pulldown', 3, 8, 12),
        keep('walking-lunge', 3, 10, 10),
        rotate(['machine-shoulder-press', 'seated-db-shoulder-press'], 3, 10, 10),
        rotate(['pec-deck', 'db-fly'], 3, 12, 12),
        rotate(['preacher-curl', 'face-away-cable-curl', 'hammer-curl'], 3, 12, 12),
        v5Triceps(),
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

const BUILT_IN = new Set(CATALOG.map(([id]) => id));
/** Added by someone themselves, or by a CSV import. */
export const isOwn = (e: Exercise): boolean => !BUILT_IN.has(e.id);

export function defaultSettings(): Settings {
  return {
    restSec: { compound: 150, isolation: 90 },
    deloadWeeks: [],
    deloadDismissedWeek: null,
    training: 'muscle',
    fullRest: false,
    trackRir: false,
    weightGoal: null,
    joints: {},
    askedSwaps: [],
    never: [],
    perWeek: 3,
    kept: {},
    begun: false,
    lastBackupAt: null,
  };
}
