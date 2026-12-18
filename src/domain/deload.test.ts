import { describe, expect, it } from 'vitest';
import { cycleWeek, deloadAnchor, isDeloadWeek } from './deload';
import { log, session, sets } from './testkit';
import { defaultSettings } from './defaults';

const at = (iso: string) => new Date(iso);

describe('deload cycle', () => {
  it('counts weeks from the anchor\'s Monday; week 4 of every 4 is deload', () => {
    const anchor = '2026-11-25'; // a Wednesday → cycle starts Monday 23.11
    expect(cycleWeek(at('2026-11-23T10:00Z'), anchor)).toBe(1);
    expect(cycleWeek(at('2026-12-06T10:00Z'), anchor)).toBe(2); // Sunday of week 2
    expect(cycleWeek(at('2026-12-14T10:00Z'), anchor)).toBe(4);
    expect(isDeloadWeek(at('2026-12-14T10:00Z'), anchor)).toBe(true);
    expect(cycleWeek(at('2026-12-21T10:00Z'), anchor)).toBe(1);
    expect(isDeloadWeek(at('2027-01-11T10:00Z'), anchor)).toBe(true); // 8th week
  });

  it('is never deload before the anchor or without one', () => {
    expect(isDeloadWeek(at('2026-11-01T10:00Z'), '2026-11-23')).toBe(false);
    expect(isDeloadWeek(at('2026-12-14T10:00Z'), null)).toBe(false);
  });

  it('anchors to the setting, else to the first logged session', () => {
    const s = [session('pull', '2026-11-10T10:00Z', [log('x', sets('50x10'))]), session('push', '2026-11-03T10:00Z', [log('x', sets('50'))])];
    expect(deloadAnchor(defaultSettings(), s)).toBe('2026-11-10');
    expect(deloadAnchor({ ...defaultSettings(), deloadAnchor: '2026-10-05' }, s)).toBe('2026-10-05');
    expect(deloadAnchor(defaultSettings(), [])).toBeNull();
  });
});
