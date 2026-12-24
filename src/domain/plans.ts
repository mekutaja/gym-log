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
  { id: 'own', name: 'My own days', how: 'Add your own exercises', perWeek: 3, program: null },
];

/** Which plan a program is, by its first day. */
export function planOf(p: Program): PlanId {
  const first = p.order[0];
  return first === 'a' ? 'full' : first === 'upper' || first === 'lower' ? 'ul' : first === 'push' || first === 'pull' || first === 'legs' ? 'ppl' : 'own';
}
export const planName = (p: Program) => PLANS.find((x) => x.id === planOf(p))!.name;

/** What picking a plan gives: the one used before, with its changes, else the ready-made one. null: own days still to be named. */
export function programFor(id: PlanId, data: AppData): Program | null {
  const kept = validProgram(data.settings.kept[id], new Set(data.exercises.map((e) => e.id)));
  if (kept && planOf(kept) === id) return normalizeProgram(kept, data.exercises);
  return PLANS.find((p) => p.id === id)!.program?.() ?? null;
}

/** Nothing logged and no plan picked yet. */
export const isNew = (data: AppData) => !data.settings.begun && data.sessions.length === 0;

/** Switch to a program. The one in use is kept for later, unless this is still the first pick. */
export function switchPlan(data: AppData, program: Program): { program: Program; settings: Settings } {
  const { settings } = data;
  const id = planOf(program);
  const from = planOf(data.program);
  const kept = !isNew(data) && from !== id ? { ...settings.kept, [from]: data.program } : settings.kept;
  const perWeek = id === 'own' ? Math.min(program.order.length, 7) : PLANS.find((p) => p.id === id)!.perWeek;
  return { program, settings: { ...settings, kept, perWeek, begun: true } };
}

export interface OwnDay { id?: DayType; name: string }
export const ownDays = (p: Program): OwnDay[] => p.order.map((id) => ({ id, name: p.names?.[id] ?? '' }));

/** Own days in this order. A day with an id keeps its exercises; a new one gets an id never used before, so old workouts don't count as it. */
export function programFromDays(list: OwnDay[], from: Program | null, sessions: Session[]): Program {
  const used = [...(from?.order ?? []), ...sessions.map((s) => s.day)].map((d) => (/^d\d+$/.test(d) ? Number(d.slice(1)) : 0));
  let last = Math.max(0, ...used);
  const days: Program['days'] = {};
  const names: Record<string, string> = {};
  const order = list.map(({ id, name }): DayType => {
    const day: DayType = id ?? `d${++last}`;
    days[day] = (id && from?.days[id]) || [];
    names[day] = name;
    return day;
  });
  return { version: PROGRAM_VERSION, order, days, names };
}
