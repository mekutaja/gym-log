import { describe, expect, it } from 'vitest';
import { defaultData, defaultProgram, defaultSettings } from './defaults';
import { normalizeExercises, normalizeProgram, normalizeSettings } from './migrate';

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
    expect(out.slice(0, 3).map((e) => !!e.compound)).toEqual([true, false, true]);
  });

  it('adds new catalog exercises and renames first-version names the owner kept', () => {
    const out = normalizeExercises([
      { id: 'leg-curl', name: 'Leg curl', region: 'lower', incrementKg: 2.5 },
      { id: 'calf-raise', name: 'My calves', region: 'lower', incrementKg: 5 },
    ]);
    expect(out[0].name).toBe('Seated leg curl');
    expect(out[1]).toEqual({ id: 'calf-raise', name: 'My calves', region: 'lower', incrementKg: 5, equipment: 'other' });
    expect(out.find((e) => e.id === 'hack-squat')).toMatchObject({ region: 'lower', compound: true });
    expect(new Set(out.map((e) => e.id)).size).toBe(out.length);
  });
});

describe('equipment', () => {
  it('fills equipment once and moves barbell lifts from +5 to +2.5 kg', () => {
    const out = normalizeExercises([
      { id: 'squat', name: 'Squat', region: 'lower', incrementKg: 5 },
      { id: 'leg-press', name: 'Leg press', region: 'lower', incrementKg: 5 },
      { id: 'hammer-curl', name: 'Hammer curl', region: 'upper', incrementKg: 2.5 },
      { id: 'romanian-deadlift', name: 'RDL', region: 'lower', incrementKg: 5, equipment: 'barbell' },
    ]);
    expect(out.slice(0, 4).map((e) => [e.equipment, e.incrementKg])).toEqual([
      ['barbell', 2.5], ['other', 5], ['dumbbell', 2.5], ['barbell', 5],
    ]);
  });
});

describe('normalizeProgram', () => {
  const exercises = defaultData().exercises;
  it('replaces the old Push/Pull/Legs program with full body A/B/C', () => {
    const old = { order: ['push', 'pull', 'legs'], days: { push: [{ exerciseId: 'bench-press', sets: 3, repMin: 6, repMax: 10 }], pull: [], legs: [] } };
    expect(normalizeProgram(old, exercises)).toEqual(defaultProgram());
  });

  it('keeps a valid A/B/C program, including edits', () => {
    const p = defaultProgram();
    p.order = ['b', 'a', 'c'];
    p.days.a[1].options[0].sets = 4;
    expect(normalizeProgram(structuredClone(p), exercises)).toEqual(p);
  });

  it('adds a rotating core position to each day of a version-1 program, once', () => {
    const p = defaultProgram();
    for (const d of p.order) p.days[d] = p.days[d].slice(0, -1);
    delete p.version;
    p.days.a[1].options[0].sets = 4; // owner edits survive
    const out = normalizeProgram(p, exercises);
    expect(out.version).toBe(2);
    expect(out.days.a[1].options[0].sets).toBe(4);
    expect(out.days.c.at(-1)).toEqual(defaultProgram().days.c.at(-1));
    expect(normalizeProgram(out, exercises)).toEqual(out);
  });

  it('rejects unknown exercises and bad roles', () => {
    const p = defaultProgram();
    (p.days.c[0] as { role: string }).role = 'star';
    expect(normalizeProgram(p, exercises)).toEqual(defaultProgram());
  });
});
