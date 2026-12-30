import { workOf, type Muscle } from './muscles';
import { POPULAR } from './popular';
import type { Exercise } from './types';

export interface Group { id: string; label: string; muscles: Muscle[] }

const g = (id: string, label: string, ...muscles: Muscle[]): Group => ({ id, label, muscles });
const CHEST = g('chest', 'Chest', 'chest');
const BACK = g('back', 'Back', 'lats', 'upperBack', 'lowerBack');
const SHOULDERS = g('shoulders', 'Shoulders', 'frontDelt', 'sideDelt', 'rearDelt');
const ARMS = g('arms', 'Arms', 'biceps', 'triceps', 'forearms');
const LEGS = g('legs', 'Legs', 'quads', 'hamstrings', 'glutes', 'calves');
const ABS = g('abs', 'Abs', 'abs');
const TRICEPS = g('triceps', 'Triceps', 'triceps');
const BICEPS = g('biceps', 'Biceps', 'biceps');
const FOREARMS = g('forearms', 'Forearms', 'forearms');
const REAR = g('rear', 'Rear delts', 'rearDelt');
const QUADS = g('quads', 'Quads', 'quads');
const HAMSTRINGS = g('hamstrings', 'Hamstrings', 'hamstrings');
const GLUTES = g('glutes', 'Glutes', 'glutes');
const CALVES = g('calves', 'Calves', 'calves');
/** Pushing works the front and side of the shoulder; the rear is pulling. */
const PRESS_SHOULDERS = g('press-shoulders', 'Shoulders', 'frontDelt', 'sideDelt');

/** The whole body, each exercise in one of them. */
export const BODY: Group[] = [CHEST, BACK, SHOULDERS, ARMS, LEGS, ABS];

const LOWER = [QUADS, HAMSTRINGS, GLUTES, CALVES, ABS];
/** Words in a day's name, English or Estonian, and the groups they stand for. */
const WORDS: [RegExp, Group[]][] = [
  [/\bpush\b/, [CHEST, PRESS_SHOULDERS, TRICEPS]],
  [/\bpull\b/, [BACK, BICEPS, REAR, FOREARMS]],
  [/\b(legs?|lower|jalad|jala\w*)(?!\p{L})/u, LOWER],
  [/\b(upper)\b/, [CHEST, BACK, SHOULDERS, ARMS]],
  [/\b(chest|rind|rinna\w*)\b/, [CHEST]],
  [/\b(back|selg|selja\w*)\b/, [BACK]],
  [/(?<!\p{L})(shoulders?|delts?|õlad|õla\w*)(?!\p{L})/u, [SHOULDERS]],
  [/(?<!\p{L})(arms?|käed|käte\w*)(?!\p{L})/u, [BICEPS, TRICEPS, FOREARMS]],
  [/\b(biceps?|biitseps)\b/, [BICEPS]],
  [/\b(triceps?|triitseps)\b/, [TRICEPS]],
  [/\b(quads?)\b/, [QUADS]],
  [/\b(hamstrings?|hams)\b/, [HAMSTRINGS]],
  [/\b(glutes?|tuharad)\b/, [GLUTES]],
  [/\b(calf|calves|sääred)(?!\p{L})/u, [CALVES]],
  [/(?<!\p{L})(abs|core|kõht|kõhu\w*)(?!\p{L})/u, [ABS]],
];

/** The groups that fit a day, by its name, in the order the name says them. A name that says nothing gets the whole body. */
export function groupsFor(dayName: string): Group[] {
  const name = dayName.toLowerCase();
  const hits = WORDS.flatMap(([re, groups]) => { const at = name.search(re); return at < 0 ? [] : [{ at, groups }]; });
  const found = [...new Set(hits.sort((a, b) => a.at - b.at).flatMap((x) => x.groups))];
  return found.length ? found : BODY;
}

/** Legs, but its muscle (inner thigh) is not on the muscle map, so it has no entry there. */
const NOT_ON_MAP: Record<string, string> = { 'hip-adduction-machine': 'legs' };

/** Which of the whole-body groups an exercise belongs to: the one with its first muscle. */
export function bodyGroup(ex: Exercise): Group | null {
  const first = workOf(ex.id, [ex])?.primary[0];
  return BODY.find((b) => (first ? b.muscles.includes(first) : NOT_ON_MAP[ex.id] === b.id)) ?? null;
}

const FAMILIAR = [...new Set(Object.values(POPULAR).flat())];

/** The exercises of a group: its main ones first, then those that train it along with something else; well-known ones before the rest. */
export function inGroup(group: Group, exercises: Exercise[]): Exercise[] {
  // A single muscle also gets what trains it equally (dips for triceps). A wide group doesn't: an incline press is for chest.
  const single = group.muscles.length === 1;
  const rank = (e: Exercise) => {
    const p = workOf(e.id, [e])?.primary ?? [];
    if (!p.length) return NOT_ON_MAP[e.id] === group.id ? 0 : -1;
    return group.muscles.includes(p[0]) ? 0 : single && p.includes(group.muscles[0]) ? 1 : -1;
  };
  const known = (e: Exercise) => { const i = FAMILIAR.indexOf(e.id); return i < 0 ? 1 : 0; };
  return exercises.map((e) => ({ e, r: rank(e), k: known(e) })).filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.k - b.k).map((x) => x.e);
}

/** Other names people search for. */
const ALSO: Record<string, string> = {
  'seated-row-machine': 'machine row', 'lat-pulldown': 'cable lateral pulldown', 'one-arm-pulldown': 'machine', 'seated-cable-row': 'low row',
  'hip-abduction': 'machine abductor outer thigh', 'hip-adduction-machine': 'machine adductor inner thigh', 'leg-curl': 'machine hamstring', 'lying-leg-curl': 'machine hamstring',
  'leg-extension': 'machine', 'calf-raise': 'machine', 'seated-calf-raise': 'machine', 'cable-crunch': 'abs', 'decline-situp': 'weighted bench abs situp',
  'db-reverse-fly': 'rear delt', 'reverse-pec-deck': 'rear delt fly machine', 'smith-machine-bench-press': 'chest press', 'cable-curl': 'bar biceps', 'hammer-curl': 'dumbbell',
  'lateral-raise': 'dumbbell side raise', 'triceps-pushdown': 'cable rope pulldown', 'one-arm-cable-triceps': 'pushdown extension kickback', 'one-arm-cable-curl': 'biceps',
  'overhead-cable-extension': 'triceps', 'db-overhead-extension': 'triceps french press', 'split-squat': 'lunge', 'pec-deck': 'machine fly butterfly', 'machine-curl': 'biceps',
  'romanian-deadlift': 'rdl', 'db-romanian-deadlift': 'rdl', 'overhead-press': 'ohp military shoulder press', 'pull-up': 'pullup', 'chin-up': 'chinup', 'push-up': 'pushup',
};

/** Words without case, accents, hyphens or a plural s, and the same thing said one way. */
const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\b(one|single)[\s-]+(arm|hand)(ed)?\b|\b1[\s-]?(arm|hand)\b/g, 'onearm').replace(/\bdumbbells?\b/g, 'db').replace(/\bbarbell\b/g, 'bb')
  .split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));

/** Letters missing, extra, wrong or swapped between two words. */
function slips(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
/** Typed with a slip: one in a word of four letters or more, two from eight. The word may be unfinished. */
const nearly = (typed: string, word: string) => typed.length >= 4 && typed[0] === word[0]
  && Math.min(...[-1, 0, 1].map((k) => slips(typed, word.slice(0, typed.length + k)))) <= (typed.length >= 8 ? 2 : 1);

/** Every word typed has to be somewhere in the name, its other names or its muscle group. Hits in the name itself come first,
 * then by likely: 0 the most, null for one that can't be picked, which goes last. Only when nothing fits are typing slips forgiven. */
export function searchExercises(text: string, exercises: Exercise[], likely: (e: Exercise) => number | null = () => 0): Exercise[] {
  const typed = words(text);
  if (!typed.length) return [];
  const look = (loose: boolean) => exercises.flatMap((e) => {
    const name = words(e.name);
    const all = [...name, ...words(ALSO[e.id] ?? ''), ...words(bodyGroup(e)?.label ?? '')];
    const has = (list: string[], w: string) => list.some((x) => x.startsWith(w)) || (w.length > 3 && list.join('').includes(w)) || (loose && list.some((x) => nearly(w, x)));
    if (!typed.every((w) => has(all, w))) return [];
    const l = likely(e);
    return [{ e, r: (l === null ? 1000 : 0) + typed.filter((w) => !has(name, w)).length * 100 + (l ?? 0) * 2 + (name[0].startsWith(typed[0]) ? 0 : 1) }];
  }).sort((a, b) => a.r - b.r).map((x) => x.e);
  const exact = look(false);
  return exact.length ? exact : look(true);
}
