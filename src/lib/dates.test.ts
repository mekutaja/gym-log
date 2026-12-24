import { describe, expect, it, vi } from 'vitest';
import { dateKey, daysBetweenKeys, formatDayMonth, formatTime, mondayOfKey, localToEpoch, weekStartKey } from './dates';

describe('dates (Europe/Tallinn)', () => {
  it('formats as d.m without leading zeros', () => {
    expect(formatDayMonth(new Date('2026-03-05T10:00:00Z'))).toBe('5.3');
    expect(formatDayMonth(new Date('2026-12-18T10:00:00Z'))).toBe('18.12');
  });

  it('uses Tallinn local date, not UTC, near midnight', () => {
    // 22:30 UTC on 18.12 is 00:30 on 19.12 in Tallinn (UTC+2 in winter).
    expect(dateKey(new Date('2026-12-18T22:30:00Z'))).toBe('2026-12-19');
    // 21:30 UTC on 20.6 is 00:30 on 21.6 in Tallinn (UTC+3 in summer).
    expect(dateKey(new Date('2026-06-20T21:30:00Z'))).toBe('2026-06-21');
  });

  it('weeks start on Monday', () => {
    expect(weekStartKey(new Date('2026-12-18T12:00:00Z'))).toBe('2026-12-14'); // Friday
    expect(weekStartKey(new Date('2026-12-14T12:00:00Z'))).toBe('2026-12-14'); // Monday
    expect(weekStartKey(new Date('2026-12-20T12:00:00Z'))).toBe('2026-12-14'); // Sunday
    // Sunday 23:30 UTC is already Monday in Tallinn.
    expect(weekStartKey(new Date('2026-12-20T23:30:00Z'))).toBe('2026-12-21');
  });

  it('handles month and year boundaries', () => {
    expect(weekStartKey(new Date('2027-01-01T12:00:00Z'))).toBe('2026-12-28');
  });
});

describe('date key helpers', () => {
  it('finds the Monday of a date key', () => {
    expect(mondayOfKey('2026-12-18')).toBe('2026-12-14');
    expect(mondayOfKey('2026-12-14')).toBe('2026-12-14');
    expect(mondayOfKey('2027-01-03')).toBe('2026-12-28');
  });

  it('counts days between keys across DST', () => {
    expect(daysBetweenKeys('2026-03-23', '2026-03-30')).toBe(7);
  });

  it('converts Tallinn wall-clock time to an instant and back', () => {
    expect(new Date(localToEpoch('2026-12-18', '19:00')).toISOString()).toBe('2026-12-18T17:00:00.000Z');
    expect(new Date(localToEpoch('2026-07-01', '07:30')).toISOString()).toBe('2026-07-01T04:30:00.000Z');
    expect(formatTime(new Date('2026-12-18T17:05:00Z'))).toBe('19:05');
  });
});

describe('dates on a phone in another time zone', () => {
  it('uses the phone\'s own days and hours', async () => {
    const before = process.env.TZ;
    try {
      for (const [tz, day, time] of [['America/Los_Angeles', '2026-12-18', '14:30'], ['Asia/Kolkata', '2026-12-19', '04:00'], ['Pacific/Auckland', '2026-12-19', '11:30']]) {
        process.env.TZ = tz;
        vi.resetModules();
        const d = await import('./dates');
        const at = new Date('2026-12-18T22:30:00Z');
        expect([d.dateKey(at), d.formatTime(at)], tz).toEqual([day, time]);
        expect(d.localToEpoch(day, time), tz).toBe(at.getTime());
      }
    } finally {
      process.env.TZ = before;
      vi.resetModules();
    }
  });
});
