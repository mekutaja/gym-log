import { daysBetweenKeys } from '../lib/dates';
import type { BodyweightEntry, WeightGoal } from './types';

/** Losing faster than this risks muscle; slower than this is barely a deficit (docs/research/program-review.md). */
const LOSS_MAX = 0.6;
const LOSS_MIN = 0.25;
/** Gaining, share of bodyweight per week (Iraki 2019 review, beginners and intermediates; abstract only). */
const GAIN_MIN = 0.0025;
const GAIN_MAX = 0.005;
/** Keeping: changes up to this count as the same. A rule of thumb. */
const KEEP_BAND = 0.25;
/** Days without a weigh-in before the Weight box asks for one. */
const WEIGH_IN_DAYS = 7;

export function upsertBodyweight(list: BodyweightEntry[], date: string, kg: number): BodyweightEntry[] {
  return [...list.filter((e) => e.date !== date), { date, kg }].sort((a, b) => a.date.localeCompare(b.date));
}

export function bodyweightTrend(list: BodyweightEntry[]): { latest: BodyweightEntry; ratePerWeek: number | null } | null {
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted.at(-1);
  if (!latest) return null;
  // The newest entry at least 6 days older than the latest one.
  const ref = sorted.filter((e) => daysBetweenKeys(e.date, latest.date) >= 6).at(-1);
  if (!ref) return { latest, ratePerWeek: null };
  const weeks = daysBetweenKeys(ref.date, latest.date) / 7;
  return { latest, ratePerWeek: (latest.kg - ref.kg) / weeks };
}

/** A week or more since the last weigh-in. Never asks before the first one. */
export function weighInDue(list: BodyweightEntry[], today: string): boolean {
  const last = bodyweightTrend(list)?.latest;
  return !!last && daysBetweenKeys(last.date, today) >= WEIGH_IN_DAYS;
}

/** One calm line on how the weekly change fits the goal. */
export function rateText(rate: number, kg: number, goal: WeightGoal | 'none' | null): string {
  const v = Math.abs(rate).toFixed(1);
  const plain = v === '0.0' ? 'About the same as last week.' : `${rate > 0 ? 'Up' : 'Down'} ${v} kg a week.`;
  if (goal === 'lose' && rate <= 0.05) {
    if (-rate > LOSS_MAX) return `Losing ${v} kg a week: faster than ${LOSS_MAX} kg. A little more food protects your muscle.`;
    if (-rate < LOSS_MIN) return `Losing ${v} kg a week: slower than the ${LOSS_MIN}–${LOSS_MAX} kg target.`;
    return `Losing ${v} kg a week: inside the ${LOSS_MIN}–${LOSS_MAX} kg target that protects muscle.`;
  }
  if (goal === 'keep' && Math.abs(rate) <= KEEP_BAND) return 'Holding steady.';
  if (goal === 'gain' && rate > 0.05) {
    // Compared as shown (one decimal), so the text never contradicts its own numbers.
    const [min, max] = [GAIN_MIN, GAIN_MAX].map((p) => (kg * p).toFixed(1));
    if (Number(v) > Number(max)) return `Up ${v} kg a week: faster than ${max} kg. More of it may be fat.`;
    if (Number(v) < Number(min)) return `Up ${v} kg a week: slower than the ${min}–${max} kg target.`;
    return `Up ${v} kg a week: inside the ${min}–${max} kg target.`;
  }
  return plain;
}
