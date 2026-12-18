import { describe, expect, it } from 'vitest';
import { nextDay } from './rotation';
import { log, session, sets } from './testkit';
import type { DayType } from './types';

const order: DayType[] = ['push', 'pull', 'legs'];
const done = [log('x', sets('50x10'))];

describe('nextDay', () => {
  it('starts with the first day when nothing is logged', () => {
    expect(nextDay([], order)).toBe('push');
  });

  it('follows the day of the most recent logged session, however long ago', () => {
    expect(nextDay([session('push', '2026-12-01T10:00Z', done)], order)).toBe('pull');
    expect(nextDay([session('legs', '2026-11-01T10:00Z', done)], order)).toBe('push');
  });

  it('uses start time, not array position', () => {
    const s = [session('pull', '2026-12-10T10:00Z', done), session('push', '2026-12-05T10:00Z', done)];
    expect(nextDay(s, order)).toBe('legs');
  });

  it('ignores sessions with no logged sets (opened and abandoned)', () => {
    const s = [session('push', '2026-12-10T10:00Z', done), session('pull', '2026-12-11T10:00Z', [log('x', sets('50'))])];
    expect(nextDay(s, order)).toBe('pull');
  });

  it('respects a custom order and falls back if a day was removed from it', () => {
    expect(nextDay([session('push', '2026-12-10T10:00Z', done)], ['legs', 'push', 'pull'])).toBe('pull');
    expect(nextDay([session('legs', '2026-12-10T10:00Z', done)], ['push', 'pull'])).toBe('push');
  });
});
