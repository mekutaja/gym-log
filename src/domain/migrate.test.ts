import { describe, expect, it } from 'vitest';
import { PROGRAM_VERSION, defaultData, defaultProgram, defaultSettings } from './defaults';
import { BEFORE_CHOICE, normalizeExercises, normalizeProgram, normalizeSettings } from './migrate';
import type { Program } from './types';

/** Settings saved before gym, choices and the first start existed. */
const earlier = () => ({ ...defaultSettings(), never: BEFORE_CHOICE, begun: true });

describe('normalizeSettings', () => {
  it('upgrades the old per-day rest and fixed deload cycle', () => {
    const old = { restSec: { push: 90, pull: 90, legs: 120 }, deloadAnchor: '2026-11-23', lastBackupAt: 5 };
    expect(normalizeSettings(old)).toEqual({ ...earlier(), lastBackupAt: 5 });
  });

  it('keeps valid new settings and fills anything missing', () => {
    const s = { restSec: { compound: 180, isolation: 60 }, deloadWeeks: ['2026-12-14'], trackRir: true };
    expect(normalizeSettings(s)).toEqual({ ...earlier(), ...s });
  });

  it('weight logged before goals existed keeps losing as the goal; a saved answer always wins', () => {
    const old = { trackRir: false };
    expect(normalizeSettings(old, true).weightGoal).toBe('lose');
    expect(normalizeSettings(undefined, true).weightGoal).toBe('lose');
    expect(normalizeSettings(old).weightGoal).toBeNull();
    for (const weightGoal of ['gain', 'none', null]) expect(normalizeSettings({ weightGoal }, true).weightGoal).toBe(weightGoal);
    expect(normalizeSettings({ weightGoal: 'fly' }).weightGoal).toBeNull();
  });

  it('survives garbage', () => {
    expect(normalizeSettings(undefined)).toEqual(defaultSettings());
    expect(normalizeSettings({ restSec: 'x', deloadWeeks: [1, 'a'], trackRir: 'yes' })).toEqual(earlier());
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
    expect(out.version).toBe(PROGRAM_VERSION);
    expect(out.days.a[1].options[0].sets).toBe(4);
    expect(out.days.c.at(-1)).toEqual(defaultProgram().days.c.at(-1));
    expect(normalizeProgram(out, exercises)).toEqual(out);
  });

  /** The default program as version 6 shipped it. */
  function v6Default(): Program {
    const p = defaultProgram();
    p.version = 6;
    p.days.a[7] = { role: 'keep', options: [p.days.a[7].options[0]] };
    return p;
  }

  it('version 7 adds back extension next to side bend, once, without repeating version 6', () => {
    const out = normalizeProgram(v6Default(), exercises);
    expect(out).toEqual(defaultProgram());
    expect(normalizeProgram(structuredClone(out), exercises)).toEqual(out);
    const p = v6Default();
    p.days.c[1].options[0].exerciseId = 'split-squat'; // put back by the owner after version 6
    p.days.a = p.days.a.slice(0, -1); // side bend removed by the owner
    const kept = normalizeProgram(structuredClone(p), exercises);
    expect(kept.days).toEqual(p.days);
  });

  /** The default program as version 5 shipped it. */
  function v5Default(): Program {
    const p = v6Default();
    p.version = 5;
    p.days.b[4].options.splice(1, 0, { ...p.days.b[4].options[0], exerciseId: 'reverse-pec-deck' });
    p.days.b[5].options[0].exerciseId = 'lateral-raise';
    const lunge = p.days.c[1].options[0];
    p.days.c[1] = { role: 'rotate', options: [{ ...lunge, exerciseId: 'split-squat' }, lunge] };
    p.days.c[4].options[1].exerciseId = 'cable-curl';
    return p;
  }

  it('turns the version-5 default into the current default, once', () => {
    const out = normalizeProgram(v5Default(), exercises);
    expect(out).toEqual(defaultProgram());
    expect(normalizeProgram(structuredClone(out), exercises)).toEqual(out);
  });

  it('version 6 keeps owner edits and does not repeat version 5', () => {
    const p = v5Default();
    p.days.c[4].options[1].sets = 4;
    p.days.b[4] = { role: 'keep', options: [{ exerciseId: 'reverse-pec-deck', sets: 2, repMin: 15, repMax: 20 }] };
    p.days.c = p.days.c.filter((s) => s.options[0].exerciseId !== 'triceps-pushdown'); // removed by the owner
    const out = normalizeProgram(p, exercises);
    expect(out.days.c[4].options[1]).toMatchObject({ exerciseId: 'face-away-cable-curl', sets: 4 });
    expect(out.days.b[4]).toEqual({ role: 'keep', options: [{ exerciseId: 'cable-rear-delt-fly', sets: 2, repMin: 15, repMax: 20 }] });
    expect(out.days.c.some((s) => s.options[0].exerciseId === 'triceps-pushdown')).toBe(false);
  });

  /** The default program as version 4 shipped it. */
  function v4Default(): Program {
    const p = v5Default();
    p.version = 4;
    p.days.a[4].options[0].exerciseId = 'lateral-raise';
    p.days.b[1] = { role: 'keep', options: [p.days.b[1].options[0]] };
    p.days.c[1].options.push({ ...p.days.c[1].options[0], exerciseId: 'step-up' });
    p.days.c.splice(5, 1); // no triceps on C
    return p;
  }

  it('turns the version-4 default into the current default, once', () => {
    const out = normalizeProgram(v4Default(), exercises);
    expect(out).toEqual(defaultProgram());
    expect(normalizeProgram(structuredClone(out), exercises)).toEqual(out);
  });

  it('version 5 keeps owner edits and does not repeat version 4', () => {
    const p = v4Default();
    p.days.a[4].options[0].sets = 4;
    p.days.a[7].options[0].exerciseId = 'russian-twist'; // put back by the owner after version 4
    p.days.b[1].options[0].repMax = 12;
    p.days.c[1] = { role: 'keep', options: [{ exerciseId: 'step-up', sets: 2, repMin: 8, repMax: 8 }] };
    p.days.c = p.days.c.filter((s) => s.options[0].exerciseId !== 'preacher-curl');
    const out = normalizeProgram(p, exercises);
    expect(out.days.a[4].options[0]).toMatchObject({ exerciseId: 'cable-lateral-raise', sets: 4 });
    expect(out.days.a[7].options[0].exerciseId).toBe('russian-twist');
    expect(out.days.b[1].options.map((o) => [o.exerciseId, o.repMax])).toEqual([['incline-db-press', 12], ['machine-chest-press', 12]]);
    expect(out.days.b.some((s) => s.options[0].exerciseId === 'leaning-lateral-raise')).toBe(true);
    expect(out.days.c[1]).toEqual({ role: 'keep', options: [{ exerciseId: 'walking-lunge', sets: 2, repMin: 8, repMax: 8 }] });
    expect(out.days.c.at(-2)?.options[0].exerciseId).toBe('triceps-pushdown');
  });

  /** The default program as version 2 shipped it. */
  function v2Default(): Program {
    const p = v4Default();
    const r = (ids: string[], s: number, a: number, b: number) => ({ role: 'rotate' as const, options: ids.map((exerciseId) => ({ exerciseId, sets: s, repMin: a, repMax: b })) });
    p.version = 2;
    p.days.a[2].options[0].exerciseId = 'romanian-deadlift';
    p.days.a[7] = r(['cable-crunch', 'ab-wheel', 'decline-situp'], 3, 10, 15);
    p.days.b[3] = r(['chest-supported-db-row', 'one-arm-db-row', 't-bar-row'], 3, 10, 10);
    p.days.b[4] = r(['face-pull', 'reverse-pec-deck'], 3, 15, 15);
    p.days.c[3] = r(['cable-fly', 'pec-deck', 'db-fly'], 3, 12, 12);
    p.days.c[6] = r(['hanging-knee-raise', 'lying-leg-raise', 'reverse-crunch'], 3, 10, 15);
    return p;
  }

  it('turns the version-2 default into the current default, once', () => {
    const out = normalizeProgram(v2Default(), exercises);
    expect(out).toEqual(defaultProgram());
    expect(normalizeProgram(structuredClone(out), exercises)).toEqual(out);
  });

  it('keeps owner edits and roles in version 3', () => {
    const p = v2Default();
    p.days.a[2].options[0].sets = 4; // RDL edited
    p.days.b[3] = { role: 'keep', options: [{ exerciseId: 't-bar-row', sets: 4, repMin: 8, repMax: 8 }] };
    p.days.c[3] = { role: 'keep', options: [{ exerciseId: 'cable-fly', sets: 3, repMin: 12, repMax: 12 }] };
    p.days.c[6].options[0].sets = 2;
    const out = normalizeProgram(p, exercises);
    expect(out.days.a[2].options[0]).toEqual({ exerciseId: 'db-romanian-deadlift', sets: 4, repMin: 8, repMax: 10 });
    expect(out.days.b[3]).toEqual({ role: 'keep', options: [{ exerciseId: 'seated-row-machine', sets: 3, repMin: 10, repMax: 10 }] });
    expect(out.days.c[3].options.map((o) => o.exerciseId)).toEqual(['pec-deck']);
    expect(out.days.c.at(-1)?.options.at(-1)).toEqual({ exerciseId: 'heel-taps', sets: 2, repMin: 10, repMax: 15 });
  });

  it('version 4 trims core A and B, keeping owner targets', () => {
    const p = defaultProgram();
    const r = (ids: string[], s: number) => ({ role: 'rotate' as const, options: ids.map((exerciseId) => ({ exerciseId, sets: s, repMin: 10, repMax: 15 })) });
    p.version = 3;
    p.days.a[7] = r(['russian-twist', 'side-bend'], 4);
    p.days.b[7] = r(['pallof-press', 'cable-woodchop', 'dead-bug'], 2);
    p.days.c[2] = { role: 'keep', options: [{ exerciseId: 'dead-bug', sets: 3, repMin: 8, repMax: 8 }] };
    const out = normalizeProgram(p, exercises);
    expect(out.days.a[7]).toEqual({ role: 'rotate', options: ['side-bend', 'back-extension'].map((exerciseId) => ({ exerciseId, sets: 4, repMin: 10, repMax: 15 })) });
    expect(out.days.b[7]).toEqual({ role: 'keep', options: [{ exerciseId: 'cable-woodchop', sets: 2, repMin: 10, repMax: 15 }] });
    expect(out.days.c[2].options[0]).toEqual({ exerciseId: 'cable-woodchop', sets: 3, repMin: 8, repMax: 8 });
    expect(out.days.c.at(-1)?.options.map((o) => o.exerciseId)).toContain('heel-taps');
  });

  it('rejects unknown exercises and bad roles', () => {
    const p = defaultProgram();
    (p.days.c[0] as { role: string }).role = 'star';
    expect(normalizeProgram(p, exercises)).toEqual(defaultProgram());
  });
});
