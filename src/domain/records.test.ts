import { describe, expect, it } from 'vitest';
import { newBests, summarize } from './records';
import { log, session, sets } from './testkit';

const at = (d: number, ...l: ReturnType<typeof log>[]) => session('a', `2026-01-0${d}T10:00:00Z`, l);

describe('newBests', () => {
  const past = [at(1, log('x', sets('60x8', '60x8'))), at(3, log('x', sets('55x13')))];
  const run = (...s: string[]) => { const t = at(5, log('x', sets(...s))); return newBests(t.exercises[0], t, [...past, t]); };
  it('lights up only what beats everything before, today included', () => {
    expect(run('60x9', '60x9', '60x10')).toEqual([false, false, true]); // 55x13 was worth more than 60x9
    expect(run('62.5x8', '62.5x8')).toEqual([true, false]);
    expect(run('60x8', '60')).toEqual([false, false]);
  });
  it('a heavier weight counts only with enough reps, or when it is worth more', () => {
    expect(run('65x3')).toEqual([false]);
    expect(run('62.5x8')).toEqual([true]);
  });
  it('is quiet the first time, and counts reps for bodyweight', () => {
    const t = at(5, log('new', sets('60x8')));
    expect(newBests(t.exercises[0], t, [t])).toEqual([false]);
    const b = at(5, log('b', sets('0x12', '0x15')));
    expect(newBests(b.exercises[0], b, [at(1, log('b', sets('0x12'))), b])).toEqual([false, true]);
  });
  it('ignores later workouts when looking at an old one', () => {
    const old = at(2, log('x', sets('61x8')));
    expect(newBests(old.exercises[0], old, [...past, old, at(9, log('x', sets('100x8')))])).toEqual([true]);
  });
});

describe('summarize', () => {
  const past = [at(1, log('bench-press', sets('60x8', '60x8', '60x8')), log('squat', sets('80x8', '80x7', '80x6')), log('leg-curl', sets('40x10')))];
  it('shows heavier weights and more reps, not extra sets', () => {
    const t = at(5, log('bench-press', sets('62.5x7', '62.5')), log('squat', sets('80x8', '80x8', '80x8')), log('leg-curl', sets('40x10', '40x10')), log('pec-deck', sets('30x12')));
    const r = summarize(t, [...past, t]);
    expect(r.gains.map(({ best: _b, ...g }) => g)).toEqual([{ exerciseId: 'bench-press', from: 60, to: 62.5 }, { exerciseId: 'squat', reps: 3 }]);
    expect([r.done, r.planned, r.compared]).toEqual([7, 8, 3]);
    expect(r.muscles.chest).toBe(2);
    expect(r.muscles.triceps).toBe(0.5);
  });
  it('claims nothing when nothing went up', () => {
    const t = at(5, log('bench-press', sets('55x8')));
    expect(summarize(t, [...past, t]).gains).toEqual([]);
  });
});
