import { describe, expect, it } from 'vitest';
import { formatTarget, parseKg, parseReps } from './format';

describe('input parsing', () => {
  it('accepts kg with a comma (Estonian iPhone keypad) or a dot', () => {
    expect(parseKg('62,5')).toBe(62.5);
    expect(parseKg(' 60.25 ')).toBe(60.25);
    expect(parseKg('0')).toBe(0);
  });

  it('treats empty or nonsense kg as not filled in', () => {
    expect(parseKg('')).toBeNull();
    expect(parseKg('abc')).toBeNull();
    expect(parseKg('-5')).toBeNull();
    expect(parseKg('1,2,3')).toBeNull();
  });

  it('accepts whole reps only', () => {
    expect(parseReps('10')).toBe(10);
    expect(parseReps('')).toBeNull();
    expect(parseReps('8.5')).toBeNull();
    expect(parseReps('-1')).toBeNull();
  });
});

describe('formatTarget', () => {
  const t = { sets: 3, repMin: 10, repMax: 15 };
  it('says / leg for legs and / side for the rest', () => {
    expect(formatTarget(t)).toBe('3 × 10–15');
    expect(formatTarget({ ...t, repMin: 15 }, { perSide: false, region: 'upper' })).toBe('3 × 15');
    expect(formatTarget(t, { perSide: true, region: 'lower' })).toBe('3 × 10–15 / leg');
    expect(formatTarget(t, { perSide: true, region: 'upper' })).toBe('3 × 10–15 / side');
  });
});
