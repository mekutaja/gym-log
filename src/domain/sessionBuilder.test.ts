import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import {
  addSet,
  fillForward,
  formatLastTime,
  lastLog,
  logSet,
  newExerciseLog,
  removeSet,
  startSession,
} from './sessionBuilder';
import { log, session, sets } from './testkit';

describe('lastLog', () => {
  it('returns the newest log of that exercise with at least one logged set', () => {
    const old = session('push', '2026-12-01T10:00Z', [log('bench', sets('55x10'))]);
    const recent = session('push', '2026-12-08T10:00Z', [log('bench', sets('60x10'))]);
    const abandoned = session('push', '2026-12-10T10:00Z', [log('bench', sets('60'))]);
    expect(lastLog([recent, old, abandoned], 'bench')?.sets[0].kg).toBe(60);
  });

  it('can exclude the session in progress', () => {
    const prev = session('push', '2026-12-01T10:00Z', [log('bench', sets('55x10'))]);
    const now = session('push', '2026-12-08T10:00Z', [log('bench', sets('60x10'))]);
    expect(lastLog([prev, now], 'bench', now.id)?.sets[0].kg).toBe(55);
  });

  it('returns null when never done', () => {
    expect(lastLog([], 'bench')).toBeNull();
  });
});

describe('formatLastTime', () => {
  it('shows one weight when all sets share it', () => {
    expect(formatLastTime(log('b', sets('60x10', '60x9', '60x8')))).toBe('60 kg × 10 · 9 · 8');
  });

  it('groups consecutive sets by weight when it changed', () => {
    expect(formatLastTime(log('b', sets('60x10', '60x9', '62.5x8')))).toBe('60 kg × 10 · 9, 62.5 kg × 8');
  });

  it('shows BW for bodyweight and skips unlogged sets', () => {
    expect(formatLastTime(log('b', sets('0x12', '0x10', '0')))).toBe('BW × 12 · 10');
  });

  it('returns null with nothing logged', () => {
    expect(formatLastTime(log('b', sets('60')))).toBeNull();
  });
});

describe('newExerciseLog', () => {
  const slot = { exerciseId: 'bench', sets: 3, repMin: 6, repMax: 10 };

  it('pre-fills kg per set from last time, reps left empty', () => {
    const l = newExerciseLog('bench', slot, log('bench', sets('60x10', '62.5x8', '62.5x7')), false);
    expect(l.sets.map((s) => s.kg)).toEqual([60, 62.5, 62.5]);
    expect(l.sets.every((s) => s.reps === null && !s.done)).toBe(true);
    expect(l.target).toEqual({ sets: 3, repMin: 6, repMax: 10 });
  });

  it('repeats the last logged weight when last time had fewer sets', () => {
    const l = newExerciseLog('bench', slot, log('bench', sets('60x10')), false);
    expect(l.sets.map((s) => s.kg)).toEqual([60, 60, 60]);
  });

  it('leaves kg empty for a first-ever exercise', () => {
    const l = newExerciseLog('bench', slot, null, false);
    expect(l.sets.map((s) => s.kg)).toEqual([null, null, null]);
  });

  it('drops one set in a deload week, never below one', () => {
    expect(newExerciseLog('bench', slot, null, true).sets).toHaveLength(2);
    expect(newExerciseLog('x', { ...slot, sets: 1 }, null, true).sets).toHaveLength(1);
  });

  it('one-off exercises copy last time\'s set count, or default to 3', () => {
    expect(newExerciseLog('dips', null, log('dips', sets('0x12', '0x10'), null), false).sets).toHaveLength(2);
    expect(newExerciseLog('dips', null, null, false).sets).toHaveLength(3);
    expect(newExerciseLog('dips', null, null, false).target).toBeNull();
  });
});

describe('startSession', () => {
  it('builds one log per program slot in order, pre-filled from history', () => {
    const data = defaultData();
    data.sessions = [session('push', '2026-12-01T10:00Z', [log('bench-press', sets('60x10', '60x9', '60x8'))])];
    const s = startSession(data, 'push', Date.parse('2026-12-08T10:00Z'), 'new');
    expect(s.id).toBe('new');
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(data.program.days.push.map((x) => x.exerciseId));
    expect(s.exercises[0].sets.map((x) => x.kg)).toEqual([60, 60, 60]);
    expect(s.deload).toBe(false);
  });

  it('marks and thins out a deload-week session', () => {
    const data = defaultData();
    data.settings.deloadAnchor = '2026-11-23'; // weeks: 23.11, 30.11, 7.12, 14.12 (deload)
    const s = startSession(data, 'legs', Date.parse('2026-12-16T10:00Z'), 'd');
    expect(s.deload).toBe(true);
    expect(s.exercises[0].sets).toHaveLength(2); // squat 3 → 2
  });
});

describe('set editing', () => {
  it('typing kg fills it into following sets that are not yet logged or started', () => {
    const before = sets('60x10', '60', '60', '');
    before[2].reps = 8; // reps typed but not logged: user is mid-edit, leave it
    const after = fillForward(before, 1, 65);
    expect(after.map((s) => s.kg)).toEqual([60, 65, 60, 65]);
  });

  it('does not touch earlier or logged sets', () => {
    const after = fillForward(sets('60', '60x10', '60'), 0, 70);
    expect(after.map((s) => s.kg)).toEqual([70, 60, 70]);
  });

  it('adds a set copying the last kg, and removes a set', () => {
    const l = log('b', sets('60x10', '62.5'));
    expect(addSet(l).sets.map((s) => s.kg)).toEqual([60, 62.5, 62.5]);
    expect(removeSet(l, 0).sets.map((s) => s.kg)).toEqual([62.5]);
    expect(addSet(log('b', [])).sets).toEqual([{ kg: null, reps: null, done: false }]);
  });

  it('logs a set only when reps are filled in', () => {
    const l = log('b', sets('60', '60'));
    expect(logSet(l, 0, 1000)).toBeNull();
    l.sets[0].reps = 10;
    const out = logSet(l, 0, 1000)!;
    expect(out.sets[0]).toEqual({ kg: 60, reps: 10, done: true, doneAt: 1000 });
    expect(l.sets[0].done).toBe(false); // input not mutated
  });
});
