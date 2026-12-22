import { describe, expect, it } from 'vitest';
import { suggest, withSuggestion } from './suggest';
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
