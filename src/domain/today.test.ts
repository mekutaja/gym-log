import { describe, expect, it } from 'vitest';
import { activeSession, staleSessions, weekCount } from './today';
import { log, session, sets } from './testkit';

const H = 3_600_000;
const done = () => [log('x', sets('50x10'))];

describe('activeSession', () => {
  it('is the newest unfinished session started within 12 hours', () => {
    const now = Date.parse('2026-12-18T18:00Z');
    const a = session('push', '2026-12-18T17:00Z', done());
    const finished = session('pull', '2026-12-18T17:30Z', done(), { finishedAt: now });
    expect(activeSession([a, finished], now)?.id).toBe(a.id);
    expect(activeSession([a], now + 13 * H)).toBeNull();
    expect(activeSession([], now)).toBeNull();
  });

  it('lists unfinished sessions older than 12 hours so they can be closed quietly', () => {
    const now = Date.parse('2026-12-18T18:00Z');
    const old = session('push', '2026-12-17T17:00Z', done());
    const fresh = session('pull', '2026-12-18T17:00Z', done());
    expect(staleSessions([old, fresh], now).map((s) => s.id)).toEqual([old.id]);
  });
});

describe('weekCount', () => {
  it('counts logged sessions in the current Tallinn week (Mon–Sun)', () => {
    const now = new Date('2026-12-18T12:00Z'); // Friday
    const s = [
      session('push', '2026-12-14T08:00Z', done()), // Mon, counts
      session('pull', '2026-12-16T17:00Z', done()), // Wed, counts
      session('legs', '2026-12-17T17:00Z', [log('x', sets('50'))]), // nothing logged
      session('legs', '2026-12-13T21:30Z', done()), // Sun 23:30 Tallinn, previous week
    ];
    expect(weekCount(s, now)).toBe(2);
  });
});
