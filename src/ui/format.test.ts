import { describe, expect, it } from 'vitest';
import { parseKg, parseReps } from './format';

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
