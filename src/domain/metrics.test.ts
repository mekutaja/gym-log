import { describe, expect, it } from 'vitest';
import { bestE1rm, e1rm, topSet } from './metrics';
import { log, sets } from './testkit';

describe('metrics', () => {
  it('estimates 1RM with Epley; a single is the 1RM', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(60, 10)).toBeCloseTo(80);
    expect(e1rm(60, 0)).toBe(0);
  });

  it('top set is the heaviest logged set, more reps breaking ties', () => {
    expect(topSet(log('b', sets('60x10', '65x6', '65x7', '80')))).toEqual({ kg: 65, reps: 7, done: true, doneAt: 1 });
    expect(topSet(log('b', sets('60')))).toBeNull();
  });

  it('best e1RM looks at every logged set, not just the heaviest', () => {
    expect(bestE1rm(log('b', sets('60x12', '65x5')))).toBeCloseTo(84);
  });
});
