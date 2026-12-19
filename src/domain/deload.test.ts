import { describe, expect, it } from 'vitest';
import { defaultData, defaultSettings } from './defaults';
import { deloadAdvice, isDeloadWeek, isStalled, weeksSinceDeload } from './deload';
import { log, session, sets } from './testkit';
import type { Session } from './types';

const at = (iso: string) => new Date(iso);
const benchAt = (iso: string, spec: string) => session('push', iso, [log('bench-press', sets(spec))], { finishedAt: 1 });

describe('isDeloadWeek', () => {
  it('is true only in weeks marked as deload (Mon–Sun, Tallinn)', () => {
    const s = { ...defaultSettings(), deloadWeeks: ['2026-12-14'] };
    expect(isDeloadWeek(at('2026-12-18T10:00Z'), s)).toBe(true);
    expect(isDeloadWeek(at('2026-12-21T10:00Z'), s)).toBe(false);
  });
});

describe('weeksSinceDeload', () => {
  it('counts from the last deload week, else from the first logged workout', () => {
    const sessions = [benchAt('2026-10-06T17:00Z', '60x10')];
    expect(weeksSinceDeload(at('2026-12-18T10:00Z'), defaultSettings(), sessions)).toBe(10);
    const s = { ...defaultSettings(), deloadWeeks: ['2026-11-02', '2026-10-12'] };
    expect(weeksSinceDeload(at('2026-12-18T10:00Z'), s, sessions)).toBe(6);
    expect(weeksSinceDeload(at('2026-12-18T10:00Z'), defaultSettings(), [])).toBeNull();
  });
});

describe('isStalled', () => {
  it('needs 4 sessions; stalled when the last 3 never beat the one before them', () => {
    const base = [benchAt('2026-11-01T17:00Z', '60x10'), benchAt('2026-11-08T17:00Z', '60x9'), benchAt('2026-11-15T17:00Z', '60x10')];
    expect(isStalled(base, 'bench-press')).toBe(false); // only 3
    expect(isStalled([...base, benchAt('2026-11-22T17:00Z', '60x10')], 'bench-press')).toBe(true);
    expect(isStalled([...base, benchAt('2026-11-22T17:00Z', '62.5x10')], 'bench-press')).toBe(false);
  });

  it('ignores deload-week sessions', () => {
    const s: Session[] = [
      benchAt('2026-11-01T17:00Z', '60x10'), benchAt('2026-11-08T17:00Z', '60x10'),
      { ...benchAt('2026-11-15T17:00Z', '50x10'), deload: true },
      benchAt('2026-11-22T17:00Z', '60x10'),
    ];
    expect(isStalled(s, 'bench-press')).toBe(false); // only 3 counted
  });
});

describe('deloadAdvice', () => {
  const flat = (id: string, day: 'push' | 'pull' | 'legs', start: number) =>
    [0, 1, 2, 3].map((i) => session(day, new Date(Date.parse('2026-10-20T17:00Z') + (start + i * 7) * 86_400_000).toISOString(), [log(id, sets('60x10'))], { finishedAt: 1 }));

  it('suggests a deload after 6+ weeks when 2+ key lifts stalled', () => {
    const data = defaultData();
    data.sessions = [...flat('bench-press', 'push', 0), ...flat('squat', 'legs', 2)];
    // first workout 20.10 → week of 19.10; 18.12 is 8 weeks later → due anyway
    expect(deloadAdvice(at('2026-12-01T10:00Z'), data)).toEqual({ reason: 'stalled', weeks: 6, stalled: ['bench-press', 'squat'] });
  });

  it('is quiet before 6 weeks, or with fewer than 2 stalled lifts', () => {
    const data = defaultData();
    data.sessions = [...flat('bench-press', 'push', 0), ...flat('squat', 'legs', 2)];
    expect(deloadAdvice(at('2026-11-24T10:00Z'), data)).toBeNull(); // 5 weeks
    data.sessions = flat('bench-press', 'push', 0);
    expect(deloadAdvice(at('2026-12-01T10:00Z'), data)).toBeNull();
  });

  it('is due after 8 weeks regardless', () => {
    const data = defaultData();
    data.sessions = [benchAt('2026-10-20T17:00Z', '60x10')];
    expect(deloadAdvice(at('2026-12-18T10:00Z'), data)).toEqual({ reason: 'due', weeks: 8, stalled: [] });
  });

  it('stays quiet in a deload week or after "Not now" this week', () => {
    const data = defaultData();
    data.sessions = [benchAt('2026-10-20T17:00Z', '60x10')];
    data.settings.deloadDismissedWeek = '2026-12-14';
    expect(deloadAdvice(at('2026-12-18T10:00Z'), data)).toBeNull();
    data.settings.deloadDismissedWeek = null;
    data.settings.deloadWeeks = ['2026-12-14'];
    expect(deloadAdvice(at('2026-12-18T10:00Z'), data)).toBeNull();
  });
});
