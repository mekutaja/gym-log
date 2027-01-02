import { dateKey } from '../lib/dates';
import { MUSCLES, workOf, type Muscle } from './muscles';
import { doneSets, e1rm, loggedSets } from './metrics';
import { isLogged } from './rotation';
import { lastLog } from './sessionBuilder';
import { suggest } from './suggest';
import type { AppData, Exercise, ExerciseLog, Program, Session, SetEntry, Target } from './types';

const DAY = 86_400_000;
/** The typical result of up to this many workouts stands for "then" and "now". */
const TAKE = 4;
/** Each side needs at least this many. */
const NEED = 2;
/** Changes under this many percent are about the same. Workouts differ by this much by themselves. A rule of thumb. */
const CLEAR = 5;
/** Workouts from up to this long before a date still say how strong someone was then. */
const NEAR_DAYS = 84;
/** A log that began less than this long before the date has too little from then. */
const SETTLE_DAYS = 14;
/** Not done for this long before the last workout: not part of the training now. */
const ACTIVE_DAYS = 42;
/** The same weight for this long is worth pointing out. */
const STUCK_DAYS = 84;
const STUCK_TIMES = 8;

export const RANGES = [
  { id: '4w', label: '4 weeks', days: 28, ago: '4 weeks ago' },
  { id: '3m', label: '3 months', days: 91, ago: '3 months ago' },
  { id: '6m', label: '6 months', days: 182, ago: '6 months ago' },
  { id: '1y', label: 'Year', days: 365, ago: 'a year ago' },
] as const;
export type Range = (typeof RANGES)[number];

/** One workout of an exercise. */
export interface Entry {
  at: number;
  sets: SetEntry[];
  /** The best set: highest estimated one-rep max, or most reps with bodyweight. */
  top: SetEntry;
  /** That one-rep max, or those reps. */
  value: number;
  /** Heaviest weight. */
  kg: number;
}

export interface Lift {
  id: string;
  /** Done with bodyweight: counted in reps. */
  body: boolean;
  /** Oldest first. */
  entries: Entry[];
}

export type Way = 'up' | 'same' | 'down';

export interface Change {
  way: Way;
  /** Percent. */
  by: number;
  from: SetEntry;
  to: SetEntry;
}

export interface Compared extends Change {
  lift: Lift;
}

/** Finished workouts with something logged, oldest first. */
const finished = (sessions: Session[]) =>
  sessions.filter((s) => s.finishedAt !== undefined && isLogged(s)).sort((a, b) => a.startedAt - b.startedAt);

const median = (l: number[]) => {
  const s = [...l].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Every exercise with its workouts. Lighter weeks are left out: they are meant to be easier. */
export function liftsOf(sessions: Session[]): Lift[] {
  const all = new Map<string, { at: number; sets: SetEntry[] }[]>();
  for (const s of finished(sessions)) {
    if (s.deload) continue;
    for (const log of s.exercises) {
      const sets = doneSets(log);
      if (!sets.length) continue;
      const list = all.get(log.exerciseId) ?? [];
      const last = list.at(-1);
      // Twice in one workout is one result.
      if (last?.at === s.startedAt) last.sets.push(...sets);
      else list.push({ at: s.startedAt, sets: [...sets] });
      all.set(log.exerciseId, list);
    }
  }
  return [...all].map(([id, list]) => {
    const body = list.filter((e) => e.sets.every((x) => !x.kg)).length > list.length / 2;
    const value = (x: SetEntry) => (body ? x.reps! : e1rm(x.kg ?? 0, x.reps!));
    const entries = list.flatMap(({ at, sets }) => {
      const use = sets.filter((x) => body === !x.kg);
      if (!use.length) return [];
      const top = use.reduce((a, b) => (value(b) > value(a) ? b : a));
      return [{ at, sets: use, top, value: value(top), kg: Math.max(...use.map((x) => x.kg ?? 0)) }];
    });
    return { id, body, entries };
  });
}

/** Exercises that are part of the training now. */
export function activeLifts(lifts: Lift[]): Lift[] {
  const last = Math.max(...lifts.map((l) => l.entries.at(-1)!.at));
  return lifts.filter((l) => last - l.entries.at(-1)!.at < ACTIVE_DAYS * DAY);
}

/** The typical result of each side. One odd day can't decide it, and the latest workout has to agree. */
export function change(then: Entry[], now: Entry[]): Change | null {
  if (then.length < NEED || now.length < NEED) return null;
  const was = median(then.map((e) => e.value));
  if (was <= 0) return null;
  const is = median(now.map((e) => e.value));
  const by = (is / was - 1) * 100;
  const last = now.at(-1)!.value;
  const way = by >= CLEAR - 1e-9 && last > was ? 'up' : by <= -CLEAR + 1e-9 && last < was ? 'down' : 'same';
  // With an even number the middle is between two workouts: show the one that fits the direction.
  const middle = (l: Entry[], high: boolean) => {
    const s = [...l].sort((a, b) => a.value - b.value);
    return s[high ? s.length >> 1 : (s.length - 1) >> 1].top;
  };
  return { way, by, from: middle(then, way === 'down'), to: middle(now, way !== 'down') };
}

export interface Comparison {
  list: Compared[];
  /** Done now, but not often enough then or now. */
  few: number;
  /** The log doesn't reach back that far, so now is compared with the first workouts. */
  fromStart: boolean;
}

/** Now against some time ago. A workout never counts on both sides. */
export function compare(lifts: Lift[], days: number, now: number): Comparison {
  const cut = now - days * DAY;
  const fromStart = !lifts.some((l) => l.entries[0].at <= cut - SETTLE_DAYS * DAY);
  const list: Compared[] = [];
  let few = 0;
  for (const lift of activeLifts(lifts)) {
    const e = lift.entries;
    const half = Math.min(TAKE, e.length >> 1);
    const c = fromStart
      ? change(e.slice(0, half), e.slice(e.length - half))
      : change(e.filter((x) => x.at <= cut && x.at > cut - NEAR_DAYS * DAY).slice(-TAKE), e.filter((x) => x.at > cut).slice(-TAKE));
    if (c) list.push({ lift, ...c });
    else few++;
  }
  return { list: list.sort((a, b) => b.by - a.by), few, fromStart };
}

export const count = (list: Change[], way: Way) => list.filter((c) => c.way === way).length;

/** The exercises that mainly work a muscle. */
export const forMuscle = (list: Compared[], m: Muscle, exercises: Exercise[]) =>
  list.filter((c) => workOf(c.lift.id, exercises)?.primary.includes(m));

export interface MuscleWay {
  way: Way;
  /** Percent, typical of its exercises that went that way. */
  by: number;
  /** How many of its exercises went up. */
  up: number;
  of: number;
}

/** A muscle went up or down when at least half of its exercises did, after taking off those that went the other way. */
export function muscleWays(list: Compared[], exercises: Exercise[]): Partial<Record<Muscle, MuscleWay>> {
  const out: Partial<Record<Muscle, MuscleWay>> = {};
  for (const m of MUSCLES) {
    const l = forMuscle(list, m, exercises);
    if (!l.length) continue;
    const net = (count(l, 'up') - count(l, 'down')) / l.length;
    const way = net >= 0.5 ? 'up' : net <= -0.5 ? 'down' : 'same';
    const those = l.filter((c) => c.way === way);
    out[m] = { way, by: median((those.length ? those : l).map((c) => c.by)), up: count(l, 'up'), of: l.length };
  }
  return out;
}

export interface Ready {
  id: string;
  last: ExerciseLog;
  /** The next weight, the same one the workout will suggest. */
  next: number;
}

/** The target the next workout will use: the program's, else the last one. */
const targetNow = (id: string, program: Program, last: ExerciseLog): Target | null =>
  program.order.flatMap((d) => program.days[d] ?? []).flatMap((s) => s.options).find((o) => o.exerciseId === id) ?? last.target;

/** Exercises the next workout will suggest more weight for. Those that waited longest first. */
export function readyFor(lifts: Lift[], { sessions, exercises, program }: Pick<AppData, 'sessions' | 'exercises' | 'program'>): Ready[] {
  const done = finished(sessions);
  return activeLifts(lifts).flatMap(({ id, body, entries }) => {
    const ex = exercises.find((e) => e.id === id);
    const last = lastLog(done, id);
    const target = last && targetNow(id, program, last);
    if (!ex || !last || !target || body) return [];
    const s = suggest(ex, target, done);
    const kg = Math.max(...doneSets(last).map((x) => x.kg ?? 0));
    if (s.kind !== 'up' || !s.kg || s.kg <= kg) return [];
    return [{ id, last, next: s.kg, times: entries.length - 1 - entries.findLastIndex((e) => e.kg !== kg) }];
  }).sort((a, b) => b.times - a.times).map(({ times: _, ...r }) => r);
}

export interface Stuck {
  id: string;
  kg: number;
  /** First workout at this weight. */
  since: number;
  /** Workouts since then. */
  times: number;
}

/** Exercises that have had the same weight for a long time, and no more reps lately either. */
export function stuckLifts(lifts: Lift[], now: number): Stuck[] {
  return activeLifts(lifts).flatMap(({ id, body, entries }) => {
    if (body) return [];
    const last = entries.slice(-TAKE);
    const kg = median(entries.slice(-3).map((e) => e.kg));
    if (last.some((e) => e.kg > kg) || last.filter((e) => e.kg === kg).length < 3) return [];
    let first = entries.findIndex((e) => e.kg >= kg);
    // Often heavier since then: it came down to this weight, so count from there.
    if (entries.slice(first).filter((e) => e.kg > kg).length * 4 > entries.length - first) first = entries.findLastIndex((e) => e.kg > kg) + 1;
    const times = entries.length - first;
    if (now - entries[first].at < STUCK_DAYS * DAY || times < STUCK_TIMES) return [];
    if (change(entries.slice(-2 * TAKE, -TAKE), last)?.way === 'up') return [];
    return [{ id, kg, since: entries[first].at, times }];
  }).sort((a, b) => b.times - a.times);
}

export interface Best {
  id: string;
  at: number;
  set: SetEntry;
  /** The best set before it. */
  was: SetEntry;
  by: number;
}

/** Every workout with a new best, newest first. The same rule as the lit set in a workout (newBests in records.ts). */
export function allBests(sessions: Session[]): Best[] {
  const seen = new Map<string, { kg: number; max: number; reps: number; set: SetEntry }>();
  const out: Best[] = [];
  for (const s of finished(sessions)) {
    for (const log of s.exercises) {
      const sets = doneSets(log);
      if (!sets.length) continue;
      const enough = log.target?.repMin ?? 1;
      let old = seen.get(log.exerciseId);
      const before = old?.set;
      let found: SetEntry | null = null;
      for (const x of sets) {
        const kg = x.kg ?? 0;
        const max = e1rm(kg, x.reps!);
        if (!old) old = { kg, max, reps: kg ? 0 : x.reps!, set: x };
        else {
          const best = kg === 0 ? old.kg === 0 && x.reps! > old.reps : max > old.max + 1e-9 || (kg > old.kg && x.reps! >= enough);
          if (best) found = x;
          old = { kg: Math.max(old.kg, kg), max: Math.max(old.max, max), reps: kg ? old.reps : Math.max(old.reps, x.reps!), set: best ? x : old.set };
        }
      }
      seen.set(log.exerciseId, old!);
      if (!before || !found) continue;
      const v = (x: SetEntry) => (x.kg ? e1rm(x.kg, x.reps!) : x.reps!);
      out.push({ id: log.exerciseId, at: s.startedAt, set: found, was: before, by: before.kg || !found.kg ? (v(found) / v(before) - 1) * 100 : 0 });
    }
  }
  return out.reverse();
}

/** "2026-12" */
export const monthKey = (at: number) => dateKey(new Date(at)).slice(0, 7);
const step = (key: string, by: number) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
export const monthBefore = (key: string) => step(key, -1);
export const monthAfter = (key: string) => step(key, 1);

export interface Month {
  workouts: number;
  sets: number;
  bests: Best[];
}

export interface MonthReport extends Month {
  before: Month;
  /** Exercises done at least twice in both months. */
  list: Compared[];
}

export function monthReport(sessions: Session[], key: string): MonthReport {
  const bests = allBests(sessions);
  const sum = (k: string): Month => {
    const l = finished(sessions).filter((s) => monthKey(s.startedAt) === k);
    return {
      workouts: l.length,
      sets: l.reduce((n, s) => n + s.exercises.reduce((c, e) => c + loggedSets(e).length, 0), 0),
      bests: bests.filter((b) => monthKey(b.at) === k),
    };
  };
  const old = monthBefore(key);
  const list = liftsOf(sessions).flatMap((lift) => {
    const inMonth = (k: string) => lift.entries.filter((e) => monthKey(e.at) === k);
    const c = change(inMonth(old), inMonth(key));
    return c ? [{ lift, ...c }] : [];
  });
  return { ...sum(key), before: sum(old), list: list.sort((a, b) => b.by - a.by) };
}

/** The first and last month with a finished workout. */
export function monthSpan(sessions: Session[]): [string, string] | null {
  const l = finished(sessions);
  return l.length ? [monthKey(l[0].startedAt), monthKey(l.at(-1)!.startedAt)] : null;
}
