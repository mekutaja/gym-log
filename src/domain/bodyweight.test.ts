import { describe, expect, it } from 'vitest';
import { bodyweightTrend, rateText, upsertBodyweight, weighInDue } from './bodyweight';

describe('bodyweight', () => {
  it('keeps one entry per day, sorted by date', () => {
    let list = upsertBodyweight([], '2026-12-10', 70.4);
    list = upsertBodyweight(list, '2026-12-03', 70.9);
    list = upsertBodyweight(list, '2026-12-10', 70.2);
    expect(list).toEqual([{ date: '2026-12-03', kg: 70.9 }, { date: '2026-12-10', kg: 70.2 }]);
  });

  it('rate per week compares the latest entry with the one closest to a week or more before it', () => {
    const list = [
      { date: '2026-11-26', kg: 71.4 },
      { date: '2026-12-03', kg: 70.9 },
      { date: '2026-12-08', kg: 70.6 },
      { date: '2026-12-10', kg: 70.5 },
    ];
    const t = bodyweightTrend(list)!;
    expect(t.latest).toEqual({ date: '2026-12-10', kg: 70.5 });
    expect(t.ratePerWeek).toBeCloseTo(-0.4, 2); // vs 3.12 (7 days)
  });

  it('has no rate until entries span at least 6 days', () => {
    expect(bodyweightTrend([{ date: '2026-12-08', kg: 70 }, { date: '2026-12-10', kg: 69.8 }])!.ratePerWeek).toBeNull();
    expect(bodyweightTrend([])).toBeNull();
  });

  it('asks for a weigh-in after a week, never before the first one', () => {
    const list = [{ date: '2026-12-03', kg: 70 }, { date: '2026-12-10', kg: 70 }];
    expect(weighInDue([], '2026-12-20')).toBe(false);
    expect(weighInDue(list, '2026-12-16')).toBe(false);
    expect(weighInDue(list, '2026-12-17')).toBe(true);
    expect(weighInDue(list, '2027-01-20')).toBe(true);
  });

  it('judges the rate by the goal, and not at all without one', () => {
    expect(rateText(-0.4, 70, 'lose')).toContain('inside');
    expect(rateText(-0.9, 70, 'lose')).toContain('faster');
    expect(rateText(-0.1, 70, 'lose')).toContain('slower');
    expect(rateText(0.3, 70, 'lose')).toBe('Up 0.3 kg a week.');
    expect(rateText(0.2, 70, 'keep')).toBe('Holding steady.');
    expect(rateText(-0.5, 70, 'keep')).toBe('Down 0.5 kg a week.');
    expect(rateText(0.3, 70, 'gain')).toBe('Up 0.3 kg a week: inside the 0.2–0.4 kg target.');
    expect(rateText(0.16, 70, 'gain')).toContain('inside');
    expect(rateText(0.6, 70, 'gain')).toContain('faster');
    expect(rateText(0.1, 70, 'gain')).toContain('slower');
    expect(rateText(-0.3, 70, 'gain')).toBe('Down 0.3 kg a week.');
    expect(rateText(-0.9, 70, 'none')).toBe('Down 0.9 kg a week.');
    expect(rateText(0, 70, null)).toBe('About the same as last week.');
  });
});
