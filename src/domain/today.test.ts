import { describe, expect, it } from 'vitest';
import { activeSession, nextUnfinished, isFinished, upNext, staleSessions, weekCount } from './today';
import { log, session, sets } from './testkit';

const H = 3_600_000;
const done = () => [log('x', sets('50x10'))];

describe('activeSession', () => {
  it('is the newest unfinished session started within 12 hours', () => {
    const now = Date.parse('2026-12-18T18:00Z');
    const a = session('a', '2026-12-18T17:00Z', done());
    const finished = session('b', '2026-12-18T17:30Z', done(), { finishedAt: now });
    expect(activeSession([a, finished], now)?.id).toBe(a.id);
    expect(activeSession([a], now + 13 * H)).toBeNull();
    expect(activeSession([], now)).toBeNull();
  });

  it('lists unfinished sessions older than 12 hours so they can be closed quietly', () => {
    const now = Date.parse('2026-12-18T18:00Z');
    const old = session('a', '2026-12-17T17:00Z', done());
    const fresh = session('b', '2026-12-18T17:00Z', done());
    expect(staleSessions([old, fresh], now).map((s) => s.id)).toEqual([old.id]);
  });
});

describe('weekCount', () => {
  it('counts logged sessions in the current Tallinn week (Mon–Sun)', () => {
    const now = new Date('2026-12-18T12:00Z'); // Friday
    const s = [
      session('a', '2026-12-14T08:00Z', done()), // Mon, counts
      session('b', '2026-12-16T17:00Z', done()), // Wed, counts
      session('c', '2026-12-17T17:00Z', [log('x', sets('50'))]), // nothing logged
      session('c', '2026-12-13T21:30Z', done()), // Sun 23:30 Tallinn, previous week
    ];
    expect(weekCount(s, now)).toBe(2);
  });
});

describe('nextUnfinished', () => {
  const done = () => log('d', sets('50x10', '50x10'));
  const open = () => log('o', sets('50x10', '50'));
  it('goes to the next exercise with a set still to do', () => {
    expect(nextUnfinished([done(), done(), open()], 0)).toBe(2);
  });
  it('wraps round to an earlier one that was skipped', () => {
    expect(nextUnfinished([open(), done(), done()], 2)).toBe(0);
  });
  it('stays put while the current exercise has sets left, or when all are done', () => {
    expect(nextUnfinished([open(), open()], 0)).toBeNull();
    expect(nextUnfinished([done(), done()], 0)).toBeNull();
  });
  it('skips exercises with no sets', () => {
    expect(nextUnfinished([done(), log('e', []), open()], 0)).toBe(2);
  });
});

describe('upNext', () => {
  const ex = (...done: (number | null)[]) => ({ exerciseId: 'x', target: null, note: '', sets: done.map((d) => ({ kg: 1, reps: d === null ? null : 5, done: d !== null, ...(d === null ? {} : { doneAt: d }) })) });
  it('stays on the exercise logged last, then moves to the next unfinished one', () => {
    expect(upNext([ex(null, null), ex(null)])).toEqual({ exercise: 0, set: 0 });
    expect(upNext([ex(1, null), ex(2, null), ex(null)])).toEqual({ exercise: 1, set: 1 });
    expect(upNext([ex(1, null), ex(2, 3), ex(null)])).toEqual({ exercise: 2, set: 0 });
    expect(upNext([ex(1), ex(2)])).toBeNull();
    expect(upNext([])).toBeNull();
  });
  it('isFinished needs at least one set', () => {
    expect([isFinished(ex(1, 2)), isFinished(ex(1, null)), isFinished(ex())]).toEqual([true, false, false]);
  });
});
