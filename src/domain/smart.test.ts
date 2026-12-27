import { describe, expect, it } from 'vitest';
import { defaultExercises } from './defaults';
import { breakOffer, suggest } from './suggest';
import { log, session, sets } from './testkit';

const bench = defaultExercises().find((e) => e.id === 'bench-press')!;
const t = { sets: 3, repMin: 6, repMax: 10 };
const did = (reps: number[], rir?: number, kg = 60) =>
  [session('a', '2026-12-01T10:00:00Z', [log('bench-press', sets(...reps.map((r) => `${kg}x${r}`)).map((s) => (rir === undefined ? s : { ...s, rir })), t)])];

describe('rep goal', () => {
  it('asks for one more, two with reps to spare, the same with none, never above the range', () => {
    const goal = (reps: number[], rir?: number) => suggest(bench, t, did(reps, rir)).reps;
    expect([goal([8, 8, 8]), goal([8, 8, 8], 1), goal([8, 8, 8], 2), goal([8, 8, 8], 0)]).toEqual([9, 9, 10, 8]);
    expect([goal([10, 9, 8]), goal([9, 9, 9], 2)]).toEqual([9, 10]);
  });
  it('has no goal when the weight changes or sets fell short', () => {
    expect(suggest(bench, t, did([10, 10, 10])).reps).toBeUndefined();
    expect(suggest(bench, t, did([8, 7, 5])).reps).toBeUndefined();
  });
});

describe('after a break', () => {
  const past = did([8, 8, 8], undefined, 62.5);
  it('offers about 10% less from three weeks on', () => {
    expect(breakOffer(bench, past, Date.parse('2026-12-21T10:00:00Z'))).toBeNull();
    expect(breakOffer(bench, past, Date.parse('2026-12-29T10:00:00Z'))).toEqual({ weeks: 4, kg: 55 });
  });
});
