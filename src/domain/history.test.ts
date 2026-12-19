import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import { historyWeeks, pastSession, sessionHeadline, shiftSession } from './history';
import { log, session, sets } from './testkit';

const fin = (day: 'push' | 'pull' | 'legs', at: string, extra = {}) =>
  session(day, at, [log('bench-press', sets('60x10', '62.5x8'))], { finishedAt: Date.parse(at) + 3_600_000, ...extra });

describe('historyWeeks', () => {
  it('groups finished, logged workouts by Tallinn week, newest first', () => {
    const a = fin('push', '2026-12-14T17:00Z'); // Mon
    const b = fin('pull', '2026-12-16T17:00Z'); // Wed
    const c = fin('legs', '2026-12-08T17:00Z', { deload: true }); // previous week
    const inProgress = session('legs', '2026-12-18T17:00Z', [log('squat', sets('100x5'))]);
    const empty = session('push', '2026-12-17T17:00Z', [], { finishedAt: 1 });
    const weeks = historyWeeks([a, c, b, inProgress, empty]);
    expect(weeks.map((w) => w.weekKey)).toEqual(['2026-12-14', '2026-12-07']);
    expect(weeks[0].sessions.map((s) => s.id)).toEqual([b.id, a.id]);
    expect(weeks[0].deload).toBe(false);
    expect(weeks[1].deload).toBe(true);
  });
});

describe('shiftSession', () => {
  it('moves start, finish and every set time by the same amount', () => {
    const s = fin('push', '2026-12-14T17:00Z');
    s.exercises[0].sets[0].doneAt = Date.parse('2026-12-14T17:10Z');
    const moved = shiftSession(s, Date.parse('2026-12-12T09:00Z'));
    expect(moved.startedAt).toBe(Date.parse('2026-12-12T09:00Z'));
    expect(moved.finishedAt).toBe(Date.parse('2026-12-12T10:00Z'));
    expect(moved.exercises[0].sets[0].doneAt).toBe(Date.parse('2026-12-12T09:10Z'));
    expect(s.startedAt).toBe(Date.parse('2026-12-14T17:00Z')); // not mutated
  });
});

describe('pastSession', () => {
  it('pre-fills from workouts before that date only, and is already finished', () => {
    const data = defaultData();
    data.sessions = [
      session('push', '2026-12-01T17:00Z', [log('bench-press', sets('55x10'))], { finishedAt: 1 }),
      session('push', '2026-12-15T17:00Z', [log('bench-press', sets('65x8'))], { finishedAt: 1 }),
    ];
    const at = Date.parse('2026-12-08T17:00Z');
    const s = pastSession(data, 'push', at, 'p');
    expect(s.startedAt).toBe(at);
    expect(s.finishedAt).toBe(at);
    expect(s.exercises[0].sets.map((x) => x.kg)).toEqual([55, 55, 55]);
  });
});

describe('sessionHeadline', () => {
  it('is the top set of the first exercise with logged sets', () => {
    const s = session('push', '2026-12-14T17:00Z', [log('a', sets('20')), log('bench-press', sets('60x10', '62.5x8'))]);
    expect(sessionHeadline(s)).toEqual({ exerciseId: 'bench-press', kg: 62.5, reps: 8 });
    expect(sessionHeadline(session('push', '2026-12-14T17:00Z'))).toBeNull();
  });
});
