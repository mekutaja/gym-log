import { PROGRAM_VERSION, defaultProgram } from './defaults';
import type { DayType, Program, Slot } from './types';

export type PlanId = 'full' | 'ul' | 'ppl' | 'own';

const day = (first: [string, number, number], ...rest: [string, number, number][]): Slot[] =>
  [first, ...rest].map(([exerciseId, repMin, repMax], i) => ({ role: i ? 'keep' : 'main', options: [{ exerciseId, sets: 3, repMin, repMax }] }));

const LEGS = () => day(['squat', 6, 8], ['db-romanian-deadlift', 8, 10], ['leg-press', 10, 12], ['leg-curl', 10, 12], ['calf-raise', 10, 15], ['hanging-knee-raise', 10, 15]);

const make = (days: Partial<Record<DayType, Slot[]>>): Program => ({ version: PROGRAM_VERSION, order: Object.keys(days) as DayType[], days });

/** A plan is named days that take turns (docs/research/splits.md). perWeek: the usual number of workouts. */
export const PLANS: { id: PlanId; name: string; how: string; perWeek: number; program: () => Program }[] = [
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
  { id: 'own', name: 'My own days', how: 'Add your own exercises', perWeek: 3, program: () => make({ d1: [], d2: [], d3: [] }) },
];
