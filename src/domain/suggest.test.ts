import { defaultData } from './defaults';
import { describe, expect, it } from 'vitest';
import { firstSetFix, suggest, withSuggestion } from './suggest';
import { log, session, sets } from './testkit';
import type { Exercise } from './types';

const ex = (id: string, x: Partial<Exercise> = {}): Exercise => ({ id, name: id, region: 'upper', incrementKg: 2.5, ...x });
const t = { sets: 3, repMin: 8, repMax: 12 };
const at = (d: number, id: string, ...s: string[]) => session('a', `2026-01-0${d}T10:00:00Z`, [log(id, sets(...s), t)]);
const run = (e: Exercise, ss: ReturnType<typeof at>[], target = t) => {
  const { kind, kg } = suggest(e, target, ss, (id) => id);
  return [kind, kg];
};

describe('suggest', () => {
  it('goes up when every set hit the top, from the weight held for two sets', () => {
    expect(run(ex('x'), [at(1, 'x', '30x12', '30x12', '30x12')])).toEqual(['up', 32.5]);
    expect(run(ex('x'), [at(1, 'x', '60x18', '80x16', '80x16')])).toEqual(['up', 82.5]);
    expect(run(ex('x'), [at(1, 'x', '62.5x12', '60x12', '60x12')])).toEqual(['up', 62.5]);
    expect(run(ex('x', { equipment: 'dumbbell' }), [at(1, 'x', '12x12', '12x12', '12x12')])).toEqual(['up', 14]);
  });

  it('stays when some sets fell short of the top, at the weight held for two sets', () => {
    expect(run(ex('x'), [at(1, 'x', '50x12', '60x10', '60x8')])).toEqual(['same', 60]);
    expect(run(ex('x'), [at(1, 'x', '60x12', '60x12')])).toEqual(['same', 60]); // one set missing
  });

  it('levels the weight when only one set was heavier', () => {
    expect(run(ex('x'), [at(1, 'x', '50x8', '60x6', '50x8')], { sets: 3, repMin: 6, repMax: 10 })).toEqual(['level', 55]);
  });

  it('repeats after one miss and drops about 5% after two at the same weight', () => {
    const one = at(1, 'x', '60x8', '60x7', '60x6');
    const two = at(2, 'x', '60x8', '60x7', '60x7');
    expect(run(ex('x'), [one])).toEqual(['same', 60]);
    expect(run(ex('x'), [one, two])).toEqual(['down', 55]);
    expect(run(ex('x'), [at(1, 'x', '57.5x8', '57.5x7', '57.5x6'), two])).toEqual(['same', 60]);
  });

  it('guesses a first weight from a similar exercise, else gives no number', () => {
    const bench = [at(1, 'bench-press', '50x8', '60x6', '50x8')];
    expect(run(ex('machine-chest-press'), bench, { sets: 3, repMin: 8, repMax: 10 })).toEqual(['start', 35]);
    expect(run(ex('machine-chest-press'), [])).toEqual(['find', null]);
    expect(run(ex('leaning-lateral-raise', { equipment: 'dumbbell' }), [at(1, 'lateral-raise', '7x15')], { sets: 3, repMin: 12, repMax: 15 })).toEqual(['start', 6]);
    expect(run(ex('leg-raise', { bodyweight: true }), [])).toEqual(['start', 0]);
  });

  it('fills a fresh log, and leaves it alone when there is no number', () => {
    const past = [at(1, 'x', '30x12', '30x12', '30x12')];
    expect(withSuggestion(log('x', sets('30', '30', '30'), t), ex('x'), past).sets.map((s) => s.kg)).toEqual([32.5, 32.5, 32.5]);
    const fresh = log('y', sets('', ''), t);
    expect(withSuggestion(fresh, ex('y'), past)).toBe(fresh);
  });

  it('handles bodyweight exercises', () => {
    expect(run(ex('x', { bodyweight: true }), [at(1, 'x', '0x12', '0x12', '0x12')])).toEqual(['up', 0]);
    expect(run(ex('x', { bodyweight: true }), [at(1, 'x', '0x12', '0x9', '0x8')])).toEqual(['same', 0]);
  });
});

describe('firstSetFix', () => {
  const t10 = { sets: 3, repMin: 6, repMax: 10 };
  const fix = (e: Exercise, ...s: string[]) => firstSetFix(log(e.id, sets(...s), t10), e);
  const db = ex('d', { equipment: 'dumbbell' });

  it('offers more after a set far over the range', () => {
    expect(fix(ex('x'), '55x13', '55', '55')).toEqual({ kg: 57.5, light: true });
    expect(fix(ex('x'), '40x22', '40', '40')).toEqual({ kg: 47.5, light: true }); // more than one step, max 20%
    expect(fix(db, '8x12', '8', '8')).toEqual({ kg: 9, light: true });
  });

  it('offers less after a set far under the range', () => {
    expect(fix(ex('x'), '60x4', '60', '60')).toEqual({ kg: 52.5, light: false });
    expect(fix(db, '14x4', '14', '14')).toEqual({ kg: 12, light: false });
    expect(fix(ex('x'), '2.5x2', '2.5', '2.5')).toBeNull(); // nothing lighter
  });

  it('stays quiet in or near the range, later on, for bodyweight, and once the weight was changed', () => {
    expect(fix(ex('x'), '55x11', '55', '55')).toBeNull();
    expect(fix(ex('x'), '55x5', '55', '55')).toBeNull();
    expect(fix(ex('x'), '55x13', '55x13', '55')).toBeNull();
    expect(fix(ex('x'), '0x20', '0', '0')).toBeNull();
    expect(fix(ex('x'), '55x13', '60', '60')).toBeNull();
    expect(fix(ex('x'), '55x13')).toBeNull();
  });
});

describe('reps left', () => {
  const bench = defaultData().exercises.find((e) => e.id === 'bench-press')!;
  const target = { sets: 3, repMin: 6, repMax: 10 };
  const did = (day: string, specs: string[], rir: (number | undefined)[]) =>
    session('a', `2026-12-${day}T10:00:00Z`, [log('bench-press', sets(...specs).map((x, i) => ({ ...x, rir: rir[i] })), target)]);
  const next = (...past: ReturnType<typeof did>[]) => suggest(bench, target, past);
  const top = ['60x10', '60x10', '60x10'];
  const mid = ['60x8', '60x8', '60x8'];

  it('keeps the weight once when a top set had nothing left', () => {
    expect(next(did('10', top, [2, 1, 0]))).toMatchObject({ kind: 'same', kg: 60 });
    expect(next(did('10', top, [2, 1, 0]), did('17', top, [1, 1, 0]))).toMatchObject({ kind: 'up', kg: 62.5 });
  });

  it('goes up early only when every set had 3 or more left', () => {
    expect(next(did('10', mid, [3, 3, 3]))).toMatchObject({ kind: 'up', kg: 62.5 });
    expect(next(did('10', mid, [3, 3, 2]))).toMatchObject({ kind: 'same', kg: 60 });
    expect(next(did('10', mid, [3, 3, undefined]))).toMatchObject({ kind: 'same', kg: 60 });
  });

  it('changes nothing when not tapped', () => {
    expect(next(did('10', top, []))).toMatchObject({ kind: 'up', kg: 62.5 });
  });
});
