/** Common picks per ready day name, most common first. Our own choice from the catalog, not from a study. */
export const POPULAR: Record<string, string[]> = {
  chest: ['bench-press', 'incline-db-press', 'machine-chest-press', 'pec-deck', 'dips', 'cable-fly', 'push-up'],
  back: ['lat-pulldown', 'seated-cable-row', 'pull-up', 'one-arm-db-row', 'barbell-row', 'deadlift', 'back-extension'],
  shoulders: ['overhead-press', 'seated-db-shoulder-press', 'lateral-raise', 'machine-shoulder-press', 'reverse-pec-deck', 'face-pull', 'front-raise'],
  arms: ['biceps-curl', 'triceps-pushdown', 'hammer-curl', 'db-overhead-extension', 'preacher-curl', 'skull-crusher', 'barbell-curl'],
  legs: ['squat', 'leg-press', 'romanian-deadlift', 'leg-extension', 'leg-curl', 'calf-raise', 'walking-lunge'],
  abs: ['cable-crunch', 'hanging-knee-raise', 'lying-leg-raise', 'decline-situp', 'russian-twist', 'ab-wheel', 'cable-woodchop'],
  push: ['bench-press', 'overhead-press', 'incline-db-press', 'lateral-raise', 'triceps-pushdown', 'dips', 'pec-deck'],
  pull: ['lat-pulldown', 'seated-cable-row', 'pull-up', 'face-pull', 'biceps-curl', 'hammer-curl', 'barbell-row'],
  upper: ['bench-press', 'seated-cable-row', 'overhead-press', 'lat-pulldown', 'lateral-raise', 'triceps-pushdown', 'biceps-curl'],
  'full body': ['squat', 'bench-press', 'seated-cable-row', 'romanian-deadlift', 'overhead-press', 'lat-pulldown', 'biceps-curl'],
};
POPULAR.lower = POPULAR.legs;
