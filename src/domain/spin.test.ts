import { describe, expect, it } from 'vitest';
import { stepValue } from './spin';

describe('stepValue', () => {
  it('moves by whole steps', () => {
    expect(stepValue(60, 1, 2.5)).toBe(62.5);
    expect(stepValue(60, -2, 2.5)).toBe(55);
    expect(stepValue(100, 1, 5)).toBe(105);
    expect(stepValue(8, -1, 1)).toBe(7);
    expect(stepValue(60, 0, 2.5)).toBe(60);
  });
  it('snaps an off-grid value to the next grid line first', () => {
    expect(stepValue(61, 1, 2.5)).toBe(62.5);
    expect(stepValue(61, -1, 2.5)).toBe(60);
    expect(stepValue(61, 2, 2.5)).toBe(65);
  });
  it('stops at the minimum', () => {
    expect(stepValue(2.5, -3, 2.5)).toBe(0);
    expect(stepValue(1, -1, 1, 1)).toBe(1);
  });
});
