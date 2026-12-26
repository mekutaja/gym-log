import { describe, expect, it } from 'vitest';
import { nextWeight, prevWeight, roundDown, swipeWeight } from './overload';
import type { Exercise } from './types';


describe('nextWeight for dumbbells', () => {
  const db: Exercise = { id: 'curl', name: 'Curl', region: 'upper', incrementKg: 2.5, equipment: 'dumbbell' };
  it('1 kg up to 10 with 2.5 and 7.5, then 2 kg', () => {
    expect([1, 2, 2.5, 6, 7, 7.5, 9.5, 10, 12, 11].map((kg) => nextWeight(kg, db))).toEqual([2, 2.5, 3, 7, 7.5, 8, 10, 12, 14, 12]);
    expect([14, 12, 10, 8, 7.5, 3, 2.5, 1].map((kg) => prevWeight(kg, db))).toEqual([12, 10, 9, 7.5, 7, 2.5, 2, 1]);
    expect([2.7, 7.6, 11].map((kg) => roundDown(kg, db))).toEqual([2.5, 7.5, 10]);
  });
  it('swipes the same way, down to 0', () => {
    expect([swipeWeight(2, 1, db), swipeWeight(8, -2, db), swipeWeight(1, -1, db)]).toEqual([2.5, 7, 0]);
  });
});

describe('nextWeight for the rest', () => {
  it("adds the exercise's own step", () => {
    expect(nextWeight(60, { id: 'bench', name: 'Bench', region: 'upper', incrementKg: 2.5 })).toBe(62.5);
    expect(nextWeight(100, { id: 'press', name: 'Leg press', region: 'lower', incrementKg: 5 })).toBe(105);
  });
  it('lands on the weight stack from an in-between weight', () => {
    const cable: Exercise = { id: 'row', name: 'Row', region: 'upper', incrementKg: 5, stack: true };
    expect([nextWeight(12.5, cable), prevWeight(12.5, cable), roundDown(12.5, cable)]).toEqual([15, 10, 10]);
  });
});
