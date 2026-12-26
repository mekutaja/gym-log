import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import { EXERCISE_MUSCLES, muscleLevel, muscleWeek } from './muscles';
import { log, session, sets } from './testkit';

describe('muscleWeek', () => {
  it('counts primary 1 and secondary ½ per logged set, this week only', () => {
    const week = muscleWeek([
      session('a', '2026-12-15T17:00Z', [log('bench-press', sets('60x10', '60x10', '60'))]), // Tue
      session('b', '2026-12-20T17:00Z', [log('squat', sets('80x8'))]), // Sun, same week
      session('c', '2026-12-13T17:00Z', [log('bench-press', sets('60x10'))]), // previous week
      session('a', '2026-12-16T17:00Z', [log('sled-push', sets('0x10'))]),
    ], new Date('2026-12-18T12:00Z'));
    expect(week.sets.chest).toBe(2);
    expect(week.sets.triceps).toBe(1);
    expect(week.sets.quads).toBe(1);
    expect(week.sets.lowerBack).toBe(0.5);
    expect(week.sets.biceps).toBe(0);
    expect(week.unmapped).toEqual(['sled-push']);
  });

  it('every program exercise has muscles', () => {
    const d = defaultData();
    for (const day of d.program.order) for (const s of d.program.days[day]) for (const o of s.options)
      expect(EXERCISE_MUSCLES[o.exerciseId], o.exerciseId).toBeDefined();
  });

  it('levels', () => {
    expect([0, 0.5, 3.5, 4, 7.5, 8, 11.5, 12, 20].map(muscleLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});
