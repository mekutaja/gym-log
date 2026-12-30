import { EXERCISE_MUSCLES, MUSCLE_LABEL, workOf, type Muscle } from './muscles';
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
  const all = hits.sort((a, b) => a.at - b.at).flatMap((x) => x.groups);
  // "Push & Shoulders": the whole shoulder once, not also its pushing part.
  const found = [...new Set(all.map((x) => (x === PRESS_SHOULDERS && all.includes(SHOULDERS) ? SHOULDERS : x)))];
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

/** An exercise list under headings, each exercise once: under the group of its first muscle, if there is one. */
export function bySection(groups: Group[], exercises: Exercise[]): { group: Group; list: Exercise[] }[] {
  const seen = new Set<string>();
  const first = (e: Exercise) => workOf(e.id, [e])?.primary[0];
  return groups.map((group) => {
    const list = inGroup(group, exercises).filter((e) => {
      const m = first(e);
      return !seen.has(e.id) && (!m || group.muscles.includes(m) || !groups.some((x) => x.muscles.includes(m)));
    });
    list.forEach((e) => seen.add(e.id));
    return { group, list };
  });
}

export type Kind = 'barbell' | 'dumbbell' | 'machine' | 'body';
export const KINDS: { id: Exclude<Kind, 'body'>; label: string }[] = [
  { id: 'barbell', label: 'Barbell' }, { id: 'dumbbell', label: 'Dumbbell' }, { id: 'machine', label: 'Machine, cable' },
];
/** What an exercise is done with. Bodyweight ones show under Any only. null: someone's own exercise that doesn't say. */
export function kindOf(e: Exercise): Kind | null {
  if (e.bodyweight) return 'body';
  if (e.equipment === 'dumbbell') return 'dumbbell';
  if (e.equipment === 'barbell' || /\bEZ bar\b/i.test(e.name)) return 'barbell';
  return EXERCISE_MUSCLES[e.id] || NOT_ON_MAP[e.id] ? 'machine' : null;
}

/** Other names people search for. */
const ALSO: Record<string, string> = {
  'seated-row-machine': 'machine row', 'lat-pulldown': 'cable lateral pulldown', 'one-arm-pulldown': 'machine', 'seated-cable-row': 'low row',
  'hip-abduction': 'machine abductor outer thigh', 'hip-adduction-machine': 'machine adductor inner thigh', 'leg-curl': 'machine hamstring', 'lying-leg-curl': 'machine hamstring',
  'leg-extension': 'machine', 'calf-raise': 'machine', 'seated-calf-raise': 'machine', 'cable-crunch': 'abs', 'decline-situp': 'weighted bench abs situp',
  'db-reverse-fly': 'rear delt', 'reverse-pec-deck': 'rear delt fly machine peck', 'smith-machine-bench-press': 'chest press', 'cable-curl': 'bar biceps', 'hammer-curl': 'dumbbell',
  'lateral-raise': 'dumbbell side raise', 'triceps-pushdown': 'cable rope pulldown', 'one-arm-cable-triceps': 'pushdown extension kickback', 'one-arm-cable-curl': 'biceps',
  'overhead-cable-extension': 'triceps', 'db-overhead-extension': 'triceps french press', 'split-squat': 'lunge single one leg', 'pec-deck': 'machine fly butterfly peck', 'machine-curl': 'biceps',
  'romanian-deadlift': 'rdl', 'db-romanian-deadlift': 'rdl', 'overhead-press': 'ohp military shoulder press', 'pull-up': 'pullup', 'chin-up': 'chinup', 'push-up': 'pushup',
  'cable-fly': 'crossover', 'low-to-high-cable-fly': 'crossover', 'hip-thrust': 'glute bridge', 'barbell-row': 'bent over', 'barbell-shrug': 'traps', 'db-shrug': 'traps',
  'one-leg-calf-raise': 'single', 'step-up': 'single one leg', 'walking-lunge': 'single one leg', 'reverse-lunge': 'single one leg',
};

/** Words without case, accents, hyphens or a plural s, and the same thing said one way. */
const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\b(one|single)[\s-]+(arm|hand)(ed)?\b|\b1[\s-]?(arm|hand)\b/g, 'onearm').replace(/\bups\b/g, 'up').replace(/\b(flies|flyes?|flys)\b/g, 'fly').replace(/\bcore\b/g, 'abs').replace(/\bhams\b/g, 'hamstring')
  .split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));

const SHORT: [string, string][] = [['db', 'dumbbell'], ['bb', 'barbell']];
/** The words of a name, with DB and dumbbell both when it has one of them. */
const nameWords = (s: string) => {
  const list = words(s);
  return [...list, ...SHORT.flatMap((pair) => (pair.some((x) => list.includes(x)) ? pair.filter((x) => !list.includes(x)) : []))];
};

/** Words written together or apart ("pushdown", "push down"), or the end of one ("lift"). Not the middle: "chin" is not a machine. */
const inside = (list: string[], w: string) => list.some((x, i) => x.endsWith(w) || (w.length > 4 && x.includes(w)) || list.slice(i).join('').startsWith(w));

/** Letters missing, extra, wrong or swapped between two words. A missing or swapped letter is the likeliest slip. */
function slips(typed: string, word: string): number {
  const d = Array.from({ length: typed.length + 1 }, (_, i) => Array.from({ length: word.length + 1 }, (_, j) => (i ? i * 1.1 : j)));
  for (let i = 1; i <= typed.length; i++)
    for (let j = 1; j <= word.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + (typed[i - 1] === typed[i - 2] ? 1 : 1.1), d[i][j - 1] + 1, d[i - 1][j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1.2));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[typed.length][word.length];
}
/** How far off a typed word is, or null for another word. Short words may only miss or swap a letter: "bike" is not biceps. The word may be unfinished. */
function off(typed: string, word: string): number | null {
  if (typed.length < 3 || typed[0] !== word[0] || word.length < typed.length - 1) return null;
  if (typed.length === 3) return word.length === 3 && slips(typed, word) === 1 && [...typed].sort().join() === [...word].sort().join() ? 1 : null;
  // With a letter too many only the whole word counts, or "swing" would be the start of "single".
  const by = Math.min(...(word.length < typed.length ? [-1] : [0, 1]).map((k) => slips(typed, word.slice(0, typed.length + k))));
  return by <= (typed.length >= 8 ? 2.4 : typed.length > 4 ? 1.2 : 1) ? by : null;
}

/** Every word typed has to be somewhere in the name, its other names or its muscles. Hits in the name itself come first,
 * then by likely: 0 the most, null for one that can't be picked, which goes last. Only when nothing fits are typing slips forgiven, the closest first. */
export function searchExercises(text: string, exercises: Exercise[], likely: (e: Exercise) => number | null = () => 0): Exercise[] {
  const typed = words(text);
  if (!typed.length) return [];
  const look = (loose: boolean) => exercises.flatMap((e) => {
    const name = nameWords(e.name);
    const muscles = (workOf(e.id, [e])?.primary ?? []).map((m) => MUSCLE_LABEL[m]).join(' ');
    const all = [...name, ...nameWords(`${ALSO[e.id] ?? ''} ${e.equipment === 'barbell' || e.equipment === 'dumbbell' ? e.equipment : ''}`), ...words(`${bodyGroup(e)?.label ?? ''} ${muscles}`)];
    /** 0 as typed, more with slips, null not there. */
    const fit = (list: string[], w: string): number | null => {
      if (list.some((x) => x.startsWith(w)) || (w.length > 3 && inside(list, w))) return 0;
      const near = loose ? list.flatMap((x) => off(w, x) ?? []) : [];
      return near.length ? Math.min(...near) : null;
    };
    const fits = typed.map((w) => fit(all, w));
    if (fits.includes(null)) return [];
    const by = fits.reduce<number>((n, x) => n + x!, 0);
    const l = likely(e);
    return [{ e, r: (l === null ? 1e6 : 0) + Math.round(by * 10) * 1000 + typed.filter((w) => fit(name, w) === null).length * 100 + (l ?? 0) * 2 + (fit([name[0]], typed[0]) === null ? 1 : 0) }];
  }).sort((a, b) => a.r - b.r).map((x) => x.e);
  const exact = look(false);
  return exact.length ? exact : look(true);
}
