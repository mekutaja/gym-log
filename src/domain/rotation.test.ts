import { describe, expect, it } from 'vitest';
import { nextDay } from './rotation';
import { log, session, sets } from './testkit';
import type { DayType } from './types';

const order: DayType[] = ['a', 'b', 'c'];
const done = [log('x', sets('50x10'))];

describe('nextDay', () => {
  it('starts with the first day when nothing is logged', () => {
    expect(nextDay([], order)).toBe('a');
  });

  it('follows the day of the most recent logged session, however long ago', () => {
    expect(nextDay([session('a', '2026-12-01T10:00Z', done)], order)).toBe('b');
    expect(nextDay([session('c', '2026-11-01T10:00Z', done)], order)).toBe('a');
  });

  it('uses start time, not array position', () => {
    const s = [session('b', '2026-12-10T10:00Z', done), session('a', '2026-12-05T10:00Z', done)];
    expect(nextDay(s, order)).toBe('c');
  });

  it('ignores sessions with no logged sets (opened and abandoned)', () => {
    const s = [session('a', '2026-12-10T10:00Z', done), session('b', '2026-12-11T10:00Z', [log('x', sets('50'))])];
    expect(nextDay(s, order)).toBe('b');
  });

  it('respects a custom order and falls back if a day was removed from it', () => {
    expect(nextDay([session('a', '2026-12-10T10:00Z', done)], ['c', 'a', 'b'])).toBe('b');
    expect(nextDay([session('c', '2026-12-10T10:00Z', done)], ['a', 'b'])).toBe('a');
  });

  it('fun sessions and old days do not move the rotation', () => {
    const s = [session('a', '2026-12-10T10:00Z', done), session('fun', '2026-12-11T10:00Z', done), session('push', '2026-12-12T10:00Z', done)];
    expect(nextDay(s, order)).toBe('b');
  });
});
