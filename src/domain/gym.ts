import type { Settings } from './types';

/** What a gym can have, in the order people think of it. */
export const GEAR = [
  ['dumbbell', 'Dumbbells'], ['bench', 'Bench'], ['barbell', 'Barbell and rack'], ['cable', 'Cable machine'],
  ['pulldown', 'Lat pulldown'], ['smith', 'Smith machine'], ['pullup', 'Pull-up bar'],
  ['chestpress', 'Chest press machine'], ['pecdeck', 'Pec deck'], ['shoulderpress', 'Shoulder press machine'], ['rowmachine', 'Row machine'],
  ['legpress', 'Leg press'], ['hacksquat', 'Hack squat'], ['legext', 'Leg extension'], ['legcurl', 'Leg curl'],
  ['calf', 'Calf raise machine'], ['abductor', 'Hip abduction machine'], ['backext', 'Back extension bench'], ['preacher', 'Preacher bench'],
  ['decline', 'Decline bench'], ['abwheel', 'Ab wheel'],
] as const;
export type Gear = (typeof GEAR)[number][0];
export const isGear = (v: unknown): v is Gear => GEAR.some(([id]) => id === v);

/** Every way to do an exercise: one of these sets of equipment is enough. Not listed: only the floor is needed, or it isn't known. */
const NEEDS: Record<string, Gear[][]> = {
  'bench-press': [['barbell', 'bench']], 'incline-db-press': [['dumbbell', 'bench']], 'db-bench-press': [['dumbbell', 'bench']],
  'machine-chest-press': [['chestpress']], 'machine-shoulder-press': [['shoulderpress']], 'seated-db-shoulder-press': [['dumbbell', 'bench']],
  'lateral-raise': [['dumbbell']], 'leaning-lateral-raise': [['dumbbell']], 'cable-lateral-raise': [['cable']], 'cable-y-raise': [['cable']],
  'cable-fly': [['cable']], 'pec-deck': [['pecdeck']], 'db-fly': [['dumbbell', 'bench']],
  'triceps-pushdown': [['cable']], 'overhead-cable-extension': [['cable']], 'db-overhead-extension': [['dumbbell']], 'skull-crusher': [['barbell', 'bench']],
  'lat-pulldown': [['pulldown']], 'one-arm-pulldown': [['cable']], 'pull-up': [['pullup']],
  'seated-cable-row': [['cable']], 'wide-grip-cable-row': [['cable']], 'seated-row-machine': [['rowmachine']],
  'chest-supported-db-row': [['dumbbell', 'bench']], 'one-arm-db-row': [['dumbbell', 'bench']], 't-bar-row': [['rowmachine', 'barbell']],
  'face-pull': [['cable']], 'cable-rear-delt-fly': [['cable']], 'reverse-pec-deck': [['pecdeck']], 'db-reverse-fly': [['dumbbell']],
  'biceps-curl': [['dumbbell']], 'incline-db-curl': [['dumbbell', 'bench']], 'hammer-curl': [['dumbbell']],
  'preacher-curl': [['preacher']], 'db-preacher-curl': [['preacher', 'dumbbell']], 'cable-curl': [['cable']], 'face-away-cable-curl': [['cable']],
  squat: [['barbell']], 'smith-squat': [['smith']], 'hack-squat': [['hacksquat']], 'leg-press': [['legpress']], 'leg-extension': [['legext']],
  'goblet-squat': [['dumbbell']], 'walking-lunge': [['dumbbell']], 'split-squat': [['dumbbell', 'bench']], 'step-up': [['dumbbell', 'bench']],
  'romanian-deadlift': [['barbell']], 'db-romanian-deadlift': [['dumbbell']], 'back-extension': [['backext']],
  'leg-curl': [['legcurl']], 'hip-abduction': [['abductor']],
  'calf-raise': [['calf'], ['smith']], 'leg-press-calf-raise': [['legpress']], 'one-leg-calf-raise': [['dumbbell']],
  'side-bend': [['dumbbell'], ['cable']], 'cable-woodchop': [['cable']], 'cable-crunch': [['cable']], 'pallof-press': [['cable']],
  'hanging-knee-raise': [['pullup']], 'decline-situp': [['decline']], 'ab-wheel': [['abwheel']],
};

/** The gym has what this needs. gear null: it has everything. */
export const gymHas = (id: string, gear: Gear[] | null) => !gear || !NEEDS[id] || NEEDS[id].some((way) => way.every((g) => gear.includes(g)));

/** May be suggested to this person: their gym has it, and they didn't say no to it. */
export const canOffer = (id: string, s: Pick<Settings, 'gear' | 'never'>) => !s.never.includes(id) && gymHas(id, s.gear);
