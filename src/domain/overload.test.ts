import { describe, expect, it } from 'vitest';
import { nextWeight } from './overload';
import type { Exercise } from './types';


describe('nextWeight for dumbbells', () => {
  const db: Exercise = { id: 'curl', name: 'Curl', region: 'upper', incrementKg: 2.5, equipment: 'dumbbell' };
  it('+1 kg up to 10 kg, then +2 kg', () => {
    expect([6, 9, 9.5, 10, 12, 11].map((kg) => nextWeight(kg, db))).toEqual([7, 10, 10, 12, 14, 12]);
  });
});

describe('nextWeight for the rest', () => {
  it("adds the exercise's own step", () => {
    expect(nextWeight(60, { id: 'bench', name: 'Bench', region: 'upper', incrementKg: 2.5 })).toBe(62.5);
    expect(nextWeight(100, { id: 'press', name: 'Leg press', region: 'lower', incrementKg: 5 })).toBe(105);
  });
});
