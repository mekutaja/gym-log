import type { AppData, Exercise, Program, Region, Settings, Slot } from './types';

type Row = [id: string, name: string, sets: number, repMin: number, repMax: number, extra?: Partial<Exercise>];

const UPPER_INC = 2.5;
const LOWER_INC = 5;

const push: Row[] = [
  ['bench-press', 'Bench press', 3, 6, 10],
  ['incline-db-press', 'Incline DB press', 3, 8, 10],
  ['machine-shoulder-press', 'Machine shoulder press', 3, 10, 10],
  ['lateral-raise', 'Lateral raises', 3, 12, 15],
  ['cable-fly', 'Cable fly / pec deck', 2, 12, 12],
  ['triceps-pushdown', 'Triceps pushdown', 3, 12, 12],
];
const pull: Row[] = [
  ['lat-pulldown', 'Lat pulldown (neutral grip)', 3, 8, 12],
  ['seated-cable-row', 'Seated cable row', 3, 10, 12],
  ['chest-supported-db-row', 'Chest-supported DB row', 3, 10, 10],
  ['face-pull', 'Face pulls', 2, 15, 15],
  ['biceps-curl', 'Biceps curl', 3, 12, 12],
  ['hammer-curl', 'Hammer curl', 2, 12, 12],
];
const legs: Row[] = [
  ['squat', 'Squat', 3, 6, 8],
  ['romanian-deadlift', 'Romanian deadlift', 3, 8, 10],
  ['leg-press', 'Leg press', 3, 10, 12],
  ['walking-lunge', 'Walking lunges', 2, 10, 10, { perSide: true }],
  // Small muscles: +5 kg is too big a jump, so these default to +2.5.
  ['leg-curl', 'Leg curl', 2, 12, 12, { incrementKg: UPPER_INC }],
  ['calf-raise', 'Calf raises', 3, 12, 15, { incrementKg: UPPER_INC }],
];

/** Multi-joint lifts get the longer rest. */
export const COMPOUND_IDS = new Set([
  'bench-press', 'incline-db-press', 'machine-shoulder-press',
  'lat-pulldown', 'seated-cable-row', 'chest-supported-db-row',
  'squat', 'romanian-deadlift', 'leg-press', 'walking-lunge',
]);

function build(rows: Row[], region: Region): { exercises: Exercise[]; slots: Slot[] } {
  return {
    exercises: rows.map(([id, name, , , , extra]) => ({
      id,
      name,
      region,
      incrementKg: region === 'upper' ? UPPER_INC : LOWER_INC,
      ...(COMPOUND_IDS.has(id) ? { compound: true } : {}),
      ...extra,
    })),
    slots: rows.map(([exerciseId, , sets, repMin, repMax]) => ({ exerciseId, sets, repMin, repMax })),
  };
}

export function defaultData(): AppData {
  const p = build(push, 'upper');
  const u = build(pull, 'upper');
  const l = build(legs, 'lower');
  const program: Program = {
    order: ['push', 'pull', 'legs'],
    days: { push: p.slots, pull: u.slots, legs: l.slots },
  };
  return {
    exercises: [...p.exercises, ...u.exercises, ...l.exercises],
    program,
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
