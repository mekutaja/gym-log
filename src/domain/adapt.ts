import { EXERCISE_MUSCLES, muscleWeek, type Muscle } from './muscles';
import { findOption } from './program';
import { isLogged } from './rotation';
import { newExerciseLog, lastLog } from './sessionBuilder';
import { suggest } from './suggest';
import type { AppData, Exercise, ExerciseLog, Session, Target } from './types';

/** What is different today. Changes one workout, never the program. */
export interface Today {
  /** Minutes available from now. null: no limit. */
  mins: number | null;
  sore: Area[];
  gear: Gear;
  /** Exercises whose equipment is taken or missing. */
  taken?: string[];
  /** Lighter after time away. */
  ease: Ease | null;
}
export type Area = 'shoulder' | 'elbow' | 'wrist' | 'back' | 'hip' | 'knee';
export type Gear = 'gym' | 'dumbbells' | 'none';
export interface Ease { days: number; share: number; dropSet: boolean }

export const AREA_LABEL: Record<Area, string> = { shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', back: 'Lower back', hip: 'Hip', knee: 'Knee' };

/** Movement, areas it loads most, equipment it needs. Own judgement from how each exercise is done, not a medical source. */
type Info = [move: string, areas: Area[], gear?: Gear];
const INFO: Record<string, Info> = {
  'bench-press': ['press', ['shoulder', 'elbow', 'wrist']],
  'incline-db-press': ['press', ['shoulder', 'elbow', 'wrist'], 'dumbbells'],
  'machine-chest-press': ['press', ['shoulder', 'elbow']],
  'push-up': ['press', ['shoulder', 'elbow', 'wrist'], 'none'],
  'machine-shoulder-press': ['overhead', ['shoulder', 'elbow']],
  'seated-db-shoulder-press': ['overhead', ['shoulder', 'elbow', 'wrist'], 'dumbbells'],
  'pike-push-up': ['overhead', ['shoulder', 'elbow', 'wrist'], 'none'],
  'pec-deck': ['fly', ['shoulder']],
  'db-fly': ['fly', ['shoulder', 'elbow'], 'dumbbells'],
  'lat-pulldown': ['pull', ['shoulder', 'elbow']],
  'seated-cable-row': ['row', ['elbow', 'back']],
  'wide-grip-cable-row': ['row', ['elbow', 'back']],
  'seated-row-machine': ['row', ['elbow']],
  'chest-supported-db-row': ['row', ['elbow'], 'dumbbells'],
  'one-arm-db-row': ['row', ['elbow', 'back'], 'dumbbells'],
  'backpack-row': ['row', ['elbow', 'back'], 'none'],
  'cable-rear-delt-fly': ['rear', ['shoulder']],
  'db-reverse-fly': ['rear', ['shoulder', 'back'], 'dumbbells'],
  'reverse-pec-deck': ['rear', ['shoulder']],
  'cable-lateral-raise': ['side', ['shoulder']],
  'leaning-lateral-raise': ['side', ['shoulder'], 'dumbbells'],
  'lateral-raise': ['side', ['shoulder'], 'dumbbells'],
  'overhead-cable-extension': ['triceps', ['elbow', 'shoulder']],
  'triceps-pushdown': ['triceps', ['elbow']],
  'incline-db-curl': ['curl', ['elbow', 'shoulder'], 'dumbbells'],
  'hammer-curl': ['curl', ['elbow'], 'dumbbells'],
  'preacher-curl': ['curl', ['elbow', 'wrist']],
  'face-away-cable-curl': ['curl', ['elbow', 'shoulder']],
  squat: ['squat', ['knee', 'hip', 'back']],
  'leg-press': ['squat', ['knee', 'hip']],
  'hack-squat': ['squat', ['knee', 'hip']],
  'leg-extension': ['squat', ['knee']],
  'walking-lunge': ['squat', ['knee', 'hip'], 'dumbbells'],
  'reverse-lunge': ['squat', ['knee', 'hip'], 'none'],
  'db-romanian-deadlift': ['hinge', ['back', 'hip'], 'dumbbells'],
  'romanian-deadlift': ['hinge', ['back', 'hip']],
  'back-extension': ['hinge', ['back', 'hip']],
  'glute-bridge': ['hinge', ['hip'], 'none'],
  'leg-curl': ['hamcurl', ['knee']],
  'calf-raise': ['calf', []],
  'one-leg-calf-raise': ['calf', [], 'none'],
  'side-bend': ['core', ['back'], 'dumbbells'],
  'cable-woodchop': ['core', ['back', 'shoulder']],
  'hanging-knee-raise': ['core', ['shoulder', 'hip']],
  'lying-leg-raise': ['core', ['hip', 'back'], 'none'],
  'reverse-crunch': ['core', [], 'none'],
  'heel-taps': ['core', [], 'none'],
};
/** Where to look when the same movement has nothing left. */
const NEXT_BEST: Record<string, string[]> = {
  press: ['fly', 'overhead', 'triceps'], overhead: ['side', 'press'], fly: ['press'], pull: ['row'], row: ['pull', 'rear'], rear: ['row'], side: ['rear'],
  triceps: [], curl: [], squat: ['hinge', 'hamcurl'], hinge: ['hamcurl', 'squat', 'core'], hamcurl: ['hinge'], calf: [], core: [],
};
const RANK: Record<Gear, number> = { none: 0, dumbbells: 1, gym: 2 };

export interface Item {
  log: ExerciseLog;
  /** Exercise it replaces. */
  from?: string;
  /** Sets the plan had. */
  planned: number;
  state: 'same' | 'fewer' | 'swapped' | 'out';
  why: string;
}
export interface Adapted { items: Item[]; mins: number; before: number; muscles: { kept: number; of: number } }

const doneCount = (l: ExerciseLog) => l.sets.filter((s) => s.done).length;

/** Seconds per set for this person: their pace over the last ten finished workouts, else rest plus 45 s. */
export function ownPace(data: AppData): number {
  const paces = data.sessions
    .filter((s) => isLogged(s) && s.day !== 'fun')
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 10)
    .map((s) => {
      const at = s.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => x.doneAt ?? 0));
      return (Math.max(...at) - s.startedAt) / 1000 / at.length;
    })
    .filter((p) => p > 45 && p < 420)
    .sort((a, b) => a - b);
  return paces.length ? paces[paces.length >> 1] : 165;
}

const SETUP = 60;
/** Cost of sets of one exercise in seconds, scaled so a normal workout takes this person's usual time. */
function costs(data: AppData) {
  const { restSec } = data.settings;
  const avg = (restSec.compound + restSec.isolation * 2) / 3 + 45 + SETUP / 3;
  const k = ownPace(data) / avg;
  return {
    set: (ex?: Exercise) => ((ex?.compound ? restSec.compound : restSec.isolation) + 45) * k,
    setup: SETUP * k,
  };
}

/** Minutes for the sets still to do. */
export function minutes(logs: ExerciseLog[], data: AppData): number {
  const c = costs(data);
  const by = new Map(data.exercises.map((e) => [e.id, e]));
  let s = 0;
  for (const l of logs) {
    const left = l.sets.length - doneCount(l);
    if (left) s += left * c.set(by.get(l.exerciseId)) + (doneCount(l) ? 0 : c.setup);
  }
  return Math.round(s / 60);
}

export const ok = (id: string, t: Today) => {
  if (t.taken?.includes(id)) return false;
  const i = INFO[id];
  if (!i) return t.gear === 'gym';
  return RANK[i[2] ?? 'gym'] <= RANK[t.gear] && !i[1].some((a) => t.sore.includes(a));
};

/** Lighter first workout after a break. Percentages are a rule of thumb, not measured. */
export function easeFor(days: number | null): Ease | null {
  if (days === null || days < 14) return null;
  return { days, share: days < 28 ? 0.9 : days < 56 ? 0.8 : 0.7, dropSet: days >= 28 };
}

/** Best stand-in: same movement first, one you have done before first, then list order. */
export function standIn(id: string, t: Today, data: AppData, used: Set<string>): string | null {
  const move = INFO[id]?.[0];
  if (!move) return null;
  const known = new Set(data.exercises.map((e) => e.id));
  for (const m of [move, ...NEXT_BEST[move]]) {
    // A different movement only helps if today doesn't already have it.
    if (m !== move && [...used].some((x) => x !== id && INFO[x]?.[0] === m && ok(x, t))) continue;
    const all = Object.keys(INFO).filter((x) => INFO[x][0] === m && x !== id && !used.has(x) && known.has(x) && ok(x, t));
    const best = all.sort((a, b) => Number(!!lastLog(data.sessions, b)) - Number(!!lastLog(data.sessions, a)) || RANK[INFO[b][2] ?? 'gym'] - RANK[INFO[a][2] ?? 'gym'])[0];
    if (best) return best;
  }
  return null;
}

/** Which of a sore exercise's areas made it go. */
const because = (id: string, t: Today) => {
  if (t.taken?.includes(id)) return 'is taken';
  const hit = INFO[id]?.[1].find((a) => t.sore.includes(a));
  return hit ? `loads your ${AREA_LABEL[hit].toLowerCase()}` : t.gear === 'none' ? 'needs equipment' : 'needs a machine or barbell';
};

const lighter = (kg: number, share: number, ex: Exercise) => {
  const step = ex.equipment === 'dumbbell' ? (kg * share <= 10 ? 1 : 2) : ex.incrementKg;
  return Math.max(step, Math.floor((kg * share) / step + 1e-9) * step);
};

const musclesOf = (logs: ExerciseLog[]) => {
  const out = new Set<Muscle>();
  for (const l of logs) if (l.sets.length) for (const m of EXERCISE_MUSCLES[l.exerciseId]?.primary ?? []) out.add(m);
  return out;
};

/** Refit the open part of a workout to today. Logged sets are never touched. */
export function adapt(session: Session, data: AppData, t: Today): Adapted {
  const by = new Map(data.exercises.map((e) => [e.id, e]));
  const prior = data.sessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);
  const used = new Set(session.exercises.map((l) => l.exerciseId));
  const items: Item[] = session.exercises.map((log) => {
    const planned = log.sets.length;
    if (doneCount(log)) {
      if (ok(log.exerciseId, t) || doneCount(log) === planned) return { log, planned, state: 'same', why: '' };
      return { log: { ...log, sets: log.sets.filter((s) => s.done) }, planned, state: 'fewer', why: `${because(log.exerciseId, t)}, so stop here` };
    }
    let cur = log;
    let from: string | undefined;
    let why = '';
    if (!ok(log.exerciseId, t)) {
      const id = standIn(log.exerciseId, t, { ...data, sessions: prior }, used);
      if (!id) return { log: { ...log, sets: [] }, planned, state: 'out', why: `${because(log.exerciseId, t)}, no good stand-in` };
      used.add(id);
      const ex = by.get(id)!;
      const own = data.program.order.map((d) => findOption(data.program, d, id)).find(Boolean);
      const base = own ?? log.target;
      const target: Target | null = !base ? null
        : ex.bodyweight && !own ? { sets: planned, repMin: 8, repMax: 20 } : { sets: planned, repMin: base.repMin, repMax: base.repMax };
      cur = newExerciseLog(id, target, lastLog(prior, id), false, log.alts, !!ex.bodyweight);
      const kg = target ? suggest(ex, target, prior).kg : null;
      if (kg !== null) cur = { ...cur, sets: cur.sets.map((s) => ({ ...s, kg })) };
      from = log.exerciseId;
      why = because(log.exerciseId, t);
    }
    if (t.ease) {
      const ex = by.get(cur.exerciseId)!;
      const { share, dropSet } = t.ease;
      const n = dropSet ? Math.max(1, cur.sets.length - 1) : cur.sets.length;
      cur = { ...cur, sets: cur.sets.slice(0, n).map((s) => ({ ...s, kg: s.kg ? lighter(s.kg, share, ex) : s.kg })) };
    }
    return { log: cur, from, planned, state: from ? 'swapped' : cur.sets.length < planned ? 'fewer' : 'same', why };
  });

  if (t.mins !== null) trim(items, t.mins, session, data);

  const kept = items.map((i) => i.log).filter((l) => l.sets.length);
  const was = musclesOf(session.exercises);
  const now = musclesOf(kept);
  return {
    items, mins: minutes(kept, data), before: minutes(session.exercises, data),
    muscles: { kept: [...was].filter((m) => now.has(m)).length, of: was.size },
  };
}

/** What the first, second, third… set of an exercise is worth next to its first. A rule of thumb: each extra set adds less. */
const WORTH = [1, 0.5, 0.3, 0.2];

/** Take away the set worth least per minute until it fits. The first exercise (Main) keeps two sets, and one set always stays. */
function trim(items: Item[], mins: number, session: Session, data: AppData): void {
  const by = new Map(data.exercises.map((e) => [e.id, e]));
  const c = costs(data);
  const week = muscleWeek(data.sessions.filter((s) => s.id !== session.id), new Date(session.startedAt)).sets;
  const value = (i: number) => {
    const { log } = items[i];
    const ex = by.get(log.exerciseId);
    const work = EXERCISE_MUSCLES[log.exerciseId] ?? { primary: [] };
    // Muscles that had little work this week, and are not hit elsewhere today, matter more.
    const today = new Map<Muscle, number>();
    items.forEach((o, j) => { if (j !== i) for (const m of EXERCISE_MUSCLES[o.log.exerciseId]?.primary ?? []) today.set(m, (today.get(m) ?? 0) + o.log.sets.length); });
    const need = (m: Muscle) => 1 / (1 + (week[m] + (today.get(m) ?? 0)) / 6);
    const v = work.primary.reduce((s, m) => s + need(m), 0) + (work.secondary ?? []).reduce((s, m) => s + need(m) / 2, 0);
    const n = log.sets.length;
    return ((v || 0.5) * (i === 0 ? 2 : 1) * (WORTH[n - 1] ?? 0.15)) / (c.set(ex) + (n === 1 ? c.setup : 0));
  };
  for (let guard = 0; guard < 80; guard++) {
    if (minutes(items.map((i) => i.log), data) <= mins) break;
    const can = items.map((_, i) => i).filter((i) => {
      const l = items[i].log;
      const open = l.sets.length - doneCount(l);
      return open > 0 && !(i === 0 && l.sets.length <= 2);
    });
    const open = items.reduce((n, i) => n + i.log.sets.length - doneCount(i.log), 0);
    if (!can.length || open <= 1) break;
    const i = can.reduce((a, b) => (value(b) < value(a) ? b : a));
    const it = items[i];
    const drop = it.log.sets.findLastIndex((s) => !s.done);
    it.log = { ...it.log, sets: it.log.sets.filter((_, j) => j !== drop) };
    if (!it.log.sets.length) { it.state = 'out'; it.why = 'no time today'; }
    else if (it.state === 'same') it.state = 'fewer';
  }
}

/** Days since the last logged workout before `now`, or null. */
export function daysAway(sessions: Session[], now: number): number | null {
  const at = Math.max(...sessions.filter((s) => isLogged(s) && s.day !== 'fun' && s.startedAt < now).map((s) => s.startedAt));
  return Number.isFinite(at) ? Math.floor((now - at) / 86_400_000) : null;
}
