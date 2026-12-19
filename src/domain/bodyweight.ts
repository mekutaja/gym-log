import { daysBetweenKeys } from '../lib/dates';
import type { BodyweightEntry } from './types';

/** Losing faster than this risks muscle; slower than this is barely a deficit (docs/research/program-review.md). */
export const LOSS_MAX = 0.6;
export const LOSS_MIN = 0.25;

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

export type RateVerdict = 'on-target' | 'fast' | 'slow' | 'gaining';

export function rateVerdict(perWeek: number): RateVerdict {
  if (perWeek > 0.05) return 'gaining';
  if (-perWeek > LOSS_MAX) return 'fast';
  if (-perWeek < LOSS_MIN) return 'slow';
  return 'on-target';
}
