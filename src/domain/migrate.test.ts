import { describe, expect, it } from 'vitest';
import { defaultSettings } from './defaults';
import { normalizeExercises, normalizeSettings } from './migrate';

describe('normalizeSettings', () => {
  it('upgrades the old per-day rest and fixed deload cycle', () => {
    const old = { restSec: { push: 90, pull: 90, legs: 120 }, deloadAnchor: '2026-11-23', lastBackupAt: 5 };
    expect(normalizeSettings(old)).toEqual({ ...defaultSettings(), lastBackupAt: 5 });
  });

  it('keeps valid new settings and fills anything missing', () => {
    const s = { restSec: { compound: 180, isolation: 60 }, deloadWeeks: ['2026-12-14'], trackRir: true };
    expect(normalizeSettings(s)).toEqual({ ...defaultSettings(), ...s });
  });

  it('survives garbage', () => {
    expect(normalizeSettings(undefined)).toEqual(defaultSettings());
    expect(normalizeSettings({ restSec: 'x', deloadWeeks: [1, 'a'], trackRir: 'yes' })).toEqual(defaultSettings());
  });
});

describe('normalizeExercises', () => {
  it('marks known compound lifts that predate the flag', () => {
    const out = normalizeExercises([
      { id: 'bench-press', name: 'Bench press', region: 'upper', incrementKg: 2.5 },
      { id: 'lateral-raise', name: 'Lateral raises', region: 'upper', incrementKg: 2.5 },
      { id: 'dips', name: 'Dips', region: 'upper', incrementKg: 2.5, compound: true },
    ]);
    expect(out.map((e) => !!e.compound)).toEqual([true, false, true]);
  });
});
