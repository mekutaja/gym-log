import { describe, expect, it } from 'vitest';
import { adjustTimer, formatClock, remainingSec, startTimer } from './timer';

describe('rest timer', () => {
  it('counts down from wall-clock time, so a locked screen does not drift it', () => {
    const t = startTimer(90, 1_000);
    expect(remainingSec(t, 1_000)).toBe(90);
    expect(remainingSec(t, 1_500)).toBe(90); // rounds up: never shows 0 early
    expect(remainingSec(t, 31_000)).toBe(60);
    expect(remainingSec(t, 200_000)).toBe(0);
  });

  it('can be extended or shortened, not below zero', () => {
    const t = startTimer(90, 0);
    expect(remainingSec(adjustTimer(t, 30), 0)).toBe(120);
    expect(remainingSec(adjustTimer(t, -120), 0)).toBe(0);
  });

  it('formats m:ss', () => {
    expect(formatClock(90)).toBe('1:30');
    expect(formatClock(5)).toBe('0:05');
    expect(formatClock(120)).toBe('2:00');
  });
});
