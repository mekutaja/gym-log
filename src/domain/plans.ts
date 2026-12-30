import { PROGRAM_VERSION, defaultProgram } from './defaults';
import { normalizeProgram, validProgram } from './migrate';
import type { AppData, DayType, Program, Session, Settings, Slot } from './types';

export type PlanId = 'full' | 'ul' | 'ppl' | 'own';

const day = (first: [string, number, number], ...rest: [string, number, number][]): Slot[] =>
  [first, ...rest].map(([exerciseId, repMin, repMax], i) => ({ role: i ? 'keep' : 'main', options: [{ exerciseId, sets: 3, repMin, repMax }] }));

const LEGS = () => day(['squat', 6, 8], ['db-romanian-deadlift', 8, 10], ['leg-press', 10, 12], ['leg-curl', 10, 12], ['calf-raise', 10, 15], ['hanging-knee-raise', 10, 15]);

const make = (days: Record<string, Slot[]>): Program => ({ version: PROGRAM_VERSION, order: Object.keys(days) as DayType[], days });

/** A plan is named days that take turns (docs/research/splits.md). perWeek: the usual number of workouts. */
export const PLANS: { id: PlanId; name: string; how: string; perWeek: number; program: (() => Program) | null }[] = [
  { id: 'full', name: 'Full body', how: 'Everything in every workout', perWeek: 3, program: defaultProgram },
  {
    id: 'ul', name: 'Upper / Lower', how: 'Upper body one day, legs the next', perWeek: 4,
    program: () => make({
      upper: day(['bench-press', 6, 10], ['seated-cable-row', 10, 12], ['machine-shoulder-press', 8, 10], ['lat-pulldown', 8, 12], ['lateral-raise', 12, 15], ['triceps-pushdown', 10, 12], ['biceps-curl', 10, 12]),
      lower: LEGS(),
    }),
  },
  {
    id: 'ppl', name: 'Push / Pull / Legs', how: 'Pushing, pulling and legs take turns', perWeek: 3,
    program: () => make({
      push: day(['bench-press', 6, 10], ['incline-db-press', 8, 10], ['machine-shoulder-press', 8, 10], ['lateral-raise', 12, 15], ['triceps-pushdown', 10, 12]),
      pull: day(['lat-pulldown', 8, 12], ['seated-cable-row', 10, 12], ['cable-rear-delt-fly', 12, 15], ['biceps-curl', 10, 12], ['hammer-curl', 10, 12]),
      legs: LEGS(),
    }),
  },
  { id: 'own', name: 'My own days', how: 'Name them yourself', perWeek: 3, program: null },
];

/** Which plan a program is: by its first day that came with a plan. Days someone added (d1, d2) don't change it. */
export function planOf(p: Program): PlanId {
  if (p.plan && PLANS.some((x) => x.id === p.plan)) return p.plan;
  const first = p.order.find((d) => !/^d\d+$/.test(d));
  return !first ? 'own' : first === 'upper' || first === 'lower' ? 'ul' : first === 'push' || first === 'pull' || first === 'legs' ? 'ppl' : 'full';
}
export const planName = (p: Program) => PLANS.find((x) => x.id === planOf(p))!.name;

/** What picking a plan gives: the one used before, with its changes. null: its days still have to be set up, and start empty. */
export function programFor(id: PlanId, data: AppData): Program | null {
  const kept = validProgram(data.settings.kept[id], new Set(data.exercises.map((e) => e.id)));
  return kept && planOf(kept) === id ? normalizeProgram(kept, data.exercises) : null;
}

/** Nothing logged and no plan picked yet. */
export const isNew = (data: AppData) => !data.settings.begun && data.sessions.length === 0;

/** Switch to a program. The one in use is kept for later, unless this is still the first pick. */
export function switchPlan(data: AppData, program: Program): { program: Program; settings: Settings } {
  const { settings } = data;
  const id = planOf(program);
  const from = planOf(data.program);
  const kept = !isNew(data) && from !== id ? { ...settings.kept, [from]: data.program } : settings.kept;
  const days = Math.min(program.order.length, 7);
  // Changing the days of a plan keeps the number of workouts someone set, unless there are more days now.
  // A number that came from the days goes down with them again.
  const before = Math.min(data.program.order.length, 7);
  const followed = days < before && settings.perWeek === before;
  const usual = from === id && !isNew(data) && !followed ? settings.perWeek : PLANS.find((p) => p.id === id)!.perWeek;
  const perWeek = id === 'own' ? days : Math.max(usual, days);
  return { program, settings: { ...settings, kept, perWeek, begun: true } };
}

export interface OwnDay { id?: DayType; name: string }
export const daysOf = (p: Program, nameOf: (d: DayType) => string): OwnDay[] => p.order.map((id) => ({ id, name: nameOf(id) }));

/** "Push A" and "Push B" are both "Push". */
export const baseName = (name: string) => name.trim().replace(/\s+[A-Z]$/, '');
const letterOf = (name: string) => /\s([A-Z])$/.exec(name.trim())?.[1];
const alike = (a: string, b: string) => baseName(a).toLowerCase() === baseName(b).toLowerCase();
export const MAX_DAYS = 9;

/** One more day. A second Push makes them Push A and Push B. back: a day taken off just now comes back as itself. */
export function addDay(list: OwnDay[], name: string, before: OwnDay[] = []): OwnDay[] {
  const same = list.filter((d) => alike(d.name, name));
  let next = list;
  let title = name.trim();
  if (same.length) {
    const base = baseName(same[0].name).slice(0, 18);
    const used = new Set(same.map((d) => letterOf(d.name)));
    const free = () => {
      const l = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((x) => !used.has(x))!;
      used.add(l);
      return l;
    };
    next = list.map((d) => (same.includes(d) && !letterOf(d.name) ? { ...d, name: `${base} ${free()}` } : d));
    const own = letterOf(title);
    title = `${base} ${own && !used.has(own) ? own : free()}`;
  }
  const back = before.find((d) => d.id && d.name === title && !list.some((x) => x.id === d.id));
  return [...next, back ?? { name: title }];
}

/** One day less. A Push A left alone is just Push again, unless it had that name before. */
export function dropDay(list: OwnDay[], index: number, before: OwnDay[] = []): OwnDay[] {
  const gone = list[index];
  const next = list.filter((_, i) => i !== index);
  const same = next.filter((d) => alike(d.name, gone.name));
  if (same.length !== 1 || !letterOf(gone.name) || before.some((d) => d.id === same[0].id && d.name === same[0].name)) return next;
  return next.map((d) => (d === same[0] ? { ...d, name: baseName(d.name) } : d));
}

/**
 * Days in this order. A day with an id keeps its exercises; a new one starts empty, with an id never used before, so old
 * workouts don't count as it. nameOf: what a ready day is called without a name of its own. others: more programs whose ids are taken.
 * plan: the plan these days belong to.
 */
export function programFromDays(list: OwnDay[], from: Program | null, sessions: Session[], nameOf?: (d: DayType) => string, others: Program[] = [], plan?: PlanId): Program {
  const taken = [from, ...others].flatMap((p) => (Array.isArray(p?.order) ? p.order : []));
  const used = [...taken, ...sessions.map((s) => s.day)].map((d) => (/^d\d+$/.test(d) ? Number(d.slice(1)) : 0));
  let last = Math.max(0, ...used);
  const days: Program['days'] = {};
  const names: Record<string, string> = {};
  const order = list.map(({ id, name }): DayType => {
    const day: DayType = id ?? `d${++last}`;
    days[day] = (id && from?.days[id]) || [];
    if (!id || nameOf?.(id) !== name) names[day] = name;
    return day;
  });
  const program: Program = { version: PROGRAM_VERSION, order, days, ...(Object.keys(names).length ? { names } : {}) };
  // Push / Pull / Legs with all three taken off is still that plan, or it would be kept in place of someone's own days.
  return !plan || planOf(program) === plan ? program : { ...program, plan };
}
