import { describe, expect, it } from 'vitest';
import { bodyweightTrend, rateVerdict, upsertBodyweight } from './bodyweight';

describe('bodyweight', () => {
  it('keeps one entry per day, sorted by date', () => {
    let list = upsertBodyweight([], '2026-12-10', 82.4);
    list = upsertBodyweight(list, '2026-12-03', 82.9);
    list = upsertBodyweight(list, '2026-12-10', 82.2);
    expect(list).toEqual([{ date: '2026-12-03', kg: 82.9 }, { date: '2026-12-10', kg: 82.2 }]);
  });

  it('rate per week compares the latest entry with the one closest to a week or more before it', () => {
    const list = [
      { date: '2026-11-26', kg: 83.4 },
      { date: '2026-12-03', kg: 82.9 },
      { date: '2026-12-08', kg: 82.6 },
      { date: '2026-12-10', kg: 82.5 },
    ];
    const t = bodyweightTrend(list)!;
    expect(t.latest).toEqual({ date: '2026-12-10', kg: 82.5 });
    expect(t.ratePerWeek).toBeCloseTo(-0.4, 2); // vs 3.12 (7 days)
  });

  it('has no rate until entries span at least 6 days', () => {
    expect(bodyweightTrend([{ date: '2026-12-08', kg: 82 }, { date: '2026-12-10', kg: 81.8 }])!.ratePerWeek).toBeNull();
    expect(bodyweightTrend([])).toBeNull();
  });

  it('judges the rate against the 0.25–0.6 kg/week loss target, without drama', () => {
    expect(rateVerdict(-0.4)).toBe('on-target');
    expect(rateVerdict(-0.9)).toBe('fast');
    expect(rateVerdict(-0.1)).toBe('slow');
    expect(rateVerdict(0.3)).toBe('gaining');
  });
});
