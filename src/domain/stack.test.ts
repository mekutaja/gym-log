import { describe, expect, it } from 'vitest';
import { defaultExercises } from './defaults';
import { normalizeExercises } from './migrate';
import { suggest } from './suggest';
import { log, session, sets } from './testkit';

const raw = (incrementKg: number) => [{ id: 'seated-cable-row', name: 'Seated cable row', region: 'upper' as const, incrementKg, equipment: 'other' as const }];
const row = (list: ReturnType<typeof defaultExercises>) => list.find((e) => e.id === 'seated-cable-row')!;

describe('cable stacks', () => {
  it('moves an old 2.5 kg step to 5 once, and keeps a step the owner chose', () => {
    const moved = row(normalizeExercises(raw(2.5)));
    expect(moved.incrementKg).toBe(5);
    expect(row(normalizeExercises([{ ...moved, incrementKg: 2.5 }])).incrementKg).toBe(2.5);
    expect(row(normalizeExercises(raw(1.25))).incrementKg).toBe(1.25);
  });

  it('never suggests a weight the stack does not have', () => {
    const past = [session('a', '2026-12-01T10:00:00Z', [log('seated-cable-row', sets('12.5x10', '12.5x10', '12.5x10'))])];
    expect(suggest(row(defaultExercises()), { sets: 3, repMin: 10, repMax: 12 }, past).kg).toBe(10);
  });
});
