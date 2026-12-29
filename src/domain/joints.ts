import type { Area, Settings } from './types';

export const AREAS: readonly Area[] = ['shoulder', 'elbow', 'wrist', 'back', 'hip', 'knee'];
export const AREA_LABEL: Record<Area, string> = { shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', back: 'Lower back', hip: 'Hip', knee: 'Knee' };

/**
 * How much an exercise loads each spot: 2 a lot, 1 some, 0 little.
 * Own judgement, guided by docs/research/joints.md. Not checked by a professional, so the app never calls anything safe.
 * Order: shoulder, elbow, wrist, lower back, hip, knee.
 */
const LOAD: Record<string, string> = {
  'bench-press': '212000', 'incline-db-press': '211000', 'machine-chest-press': '211000',
  'pec-deck': '200000', 'db-fly': '211000',
  'machine-shoulder-press': '211000', 'seated-db-shoulder-press': '211100',
  'lat-pulldown': '110000', 'one-arm-pulldown': '110000',
  'seated-row-machine': '010000', 'seated-cable-row': '010100', 'wide-grip-cable-row': '010100',
  'cable-lateral-raise': '200000', 'cable-y-raise': '200000', 'leaning-lateral-raise': '200000', 'lateral-raise': '200000',
  'cable-rear-delt-fly': '100000', 'db-reverse-fly': '100200',
  'overhead-cable-extension': '222000', 'triceps-pushdown': '011000', 'db-overhead-extension': '222000',
  'face-away-cable-curl': '111000', 'preacher-curl': '022000', 'db-preacher-curl': '021000', 'incline-db-curl': '121000',
  'hammer-curl': '010000', 'cable-curl': '022000', 'biceps-curl': '021000',
  squat: '101222', 'smith-squat': '100222', 'hack-squat': '000122', 'leg-press': '000121', 'leg-extension': '000001',
  'walking-lunge': '000122',
  'db-romanian-deadlift': '011220', 'romanian-deadlift': '011220', 'back-extension': '000210',
  'leg-curl': '000001', 'hip-abduction': '000020',
  'calf-raise': '000100', 'leg-press-calf-raise': '000000', 'one-leg-calf-raise': '000000',
  'side-bend': '011200', 'cable-woodchop': '111210', 'hanging-knee-raise': '221120', 'lying-leg-raise': '000220',
  'reverse-crunch': '000110', 'heel-taps': '000000',
  'cable-fly': '211000', 'db-bench-press': '211000', 'push-up': '212000', 'pull-up': '221000',
  'chest-supported-db-row': '010000', 'one-arm-db-row': '011100', 't-bar-row': '011200', 'reverse-pec-deck': '100000', 'face-pull': '110000',
  'skull-crusher': '122000', 'goblet-squat': '011122', 'split-squat': '000122', 'step-up': '000122',
  deadlift: '011222',
  'sumo-deadlift': '011221',
  'front-squat': '112112',
  'hip-thrust': '000120',
  'lying-leg-curl': '000101',
  'seated-calf-raise': '000000',
  'overhead-press': '212200',
  'incline-bench-press': '212000',
  'close-grip-bench-press': '122000',
  'smith-machine-bench-press': '212000',
  dips: '221000',
  'chin-up': '121000',
  'barbell-row': '011210',
  'barbell-curl': '022100',
  'ez-bar-curl': '021100',
  'arnold-press': '211100',
  'front-raise': '200100',
  'barbell-shrug': '101100',
  'db-shrug': '101100',
  'incline-chest-press-machine': '211000',
  'wide-chest-press-machine': '211000',
  'incline-smith-press': '212000',
  'decline-bench-press': '212000',
  'low-to-high-cable-fly': '211000',
  'close-grip-pulldown': '110000',
  'straight-arm-pulldown': '110100',
  'one-arm-cable-row': '010100',
  'inverted-row': '111100',
  'smith-machine-shoulder-press': '212100',
  'machine-lateral-raise': '200000',
  'upright-row': '212100',
  'one-arm-cable-curl': '011000',
  'one-arm-cable-triceps': '011000',
  'machine-curl': '021000',
  'concentration-curl': '021000',
  'reverse-curl': '022000',
  'wrist-curl': '012000',
  'seated-dip-machine': '221000',
  'hip-adduction-machine': '000020',
  'reverse-lunge': '000122',
  'pendulum-squat': '000122',
  'standing-leg-curl': '000101',
  'cable-glute-kickback': '000110',
  'good-morning': '101220',
  'machine-crunch': '000210',
  'hanging-leg-raise': '221220',
  'cable-crunch': '000210', 'decline-situp': '000220', 'ab-wheel': '211210', 'pallof-press': '111100', 'dead-bug': '100010', 'russian-twist': '000210',
};

/** What the owner said about one exercise and one spot; beats the table. */
export type JointNotes = Settings['joints'];

/** 3: the owner said it hurts. 0–2: the table. -1: the owner said it is fine. null: not known. */
export function loadOn(id: string, area: Area, notes: JointNotes): number | null {
  const own = notes[area]?.[id];
  if (own) return own === 'hurts' ? 3 : -1;
  return LOAD[id] ? Number(LOAD[id][AREAS.indexOf(area)]) : null;
}

/** The highest load on any of the sore spots, and where. null: not in the table. */
export function worst(id: string, sore: Area[], notes: JointNotes): { area: Area; load: number } | null {
  let out: { area: Area; load: number } | null = null;
  for (const area of sore) {
    const load = loadOn(id, area, notes);
    if (load !== null && (!out || load > out.load)) out = { area, load };
  }
  return out;
}

/** Loads a sore spot a lot: swapped, and never offered. */
export const tooMuch = (id: string, sore: Area[], notes: JointNotes) => (worst(id, sore, notes)?.load ?? 0) >= 2;

export function noteJoint(notes: JointNotes, area: Area, id: string, say: 'hurts' | 'fine'): JointNotes {
  return { ...notes, [area]: { ...notes[area], [id]: say } };
}

/** Forget what was said about one exercise and one spot: the table decides again. */
export function forgetJoint(notes: JointNotes, area: Area, id: string): JointNotes {
  const { [id]: _gone, ...rest } = notes[area] ?? {};
  const { [area]: _old, ...others } = notes;
  return Object.keys(rest).length ? { ...others, [area]: rest } : others;
}

/** Joint notes from saved settings or a backup; anything malformed is dropped. */
export function normalizeJoints(raw: unknown): JointNotes {
  const out: JointNotes = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const area of AREAS) {
    const list = (raw as Record<string, unknown>)[area];
    if (typeof list !== 'object' || list === null) continue;
    const good = Object.entries(list).filter((e): e is [string, 'hurts' | 'fine'] => e[1] === 'hurts' || e[1] === 'fine');
    if (good.length) out[area] = Object.fromEntries(good);
  }
  return out;
}
