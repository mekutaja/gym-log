import { describe, expect, it } from 'vitest';
import { defaultData, defaultProgram } from './defaults';
import { EXERCISE_MUSCLES } from './muscles';
import { findOption, mainLifts, moveSlot, optionBefore, pickOption, planDay, putBack, putOptionBack, setRole } from './program';
import { startSession, swapExercise } from './sessionBuilder';
import { log, session, sets } from './testkit';
import type { Slot } from './types';

const rot: Slot = {
  role: 'rotate',
  options: [
    { exerciseId: 'leg-press', sets: 3, repMin: 10, repMax: 12 },
    { exerciseId: 'hack-squat', sets: 3, repMin: 8, repMax: 10 },
    { exerciseId: 'leg-extension', sets: 2, repMin: 12, repMax: 15 },
  ],
};
const did = (id: string, at: string) => session('a', at, [log(id, sets('100x10'))]);

describe('pickOption', () => {
  it('takes the first never-done option, then the least recently done', () => {
    expect(pickOption(rot, []).exerciseId).toBe('leg-press');
    expect(pickOption(rot, [did('leg-press', '2026-12-01T10:00Z')]).exerciseId).toBe('hack-squat');
    const all = [did('hack-squat', '2026-12-08T10:00Z'), did('leg-press', '2026-12-01T10:00Z'), did('leg-extension', '2026-12-15T10:00Z')];
    expect(pickOption(rot, all).exerciseId).toBe('leg-press');
  });

  it('ignores opened but unlogged exercises', () => {
    const s = session('a', '2026-12-01T10:00Z', [log('leg-press', sets('100'))]);
    expect(pickOption(rot, [s]).exerciseId).toBe('leg-press');
  });

  it('keep and main always use their one exercise', () => {
    expect(pickOption({ role: 'keep', options: [rot.options[1]] }, []).exerciseId).toBe('hack-squat');
  });
});

describe('program', () => {
  it('has one Main per day, first, a core position last, and about 21–24 sets', () => {
    const p = defaultProgram();
    for (const d of p.order) {
      expect(p.days[d][0].role).toBe('main');
      expect(p.days[d].filter((s) => s.role === 'main')).toHaveLength(1);
      const total = planDay(p, d, []).reduce((n, x) => n + x.option.sets, 0);
      expect(total).toBeGreaterThanOrEqual(21);
      expect(total).toBeLessThanOrEqual(24);
      expect(EXERCISE_MUSCLES[p.days[d].at(-1)!.options[0].exerciseId].primary).toEqual(['abs']);
    }
    expect(mainLifts(p)).toEqual(['bench-press', 'squat', 'lat-pulldown']);
  });

  it('every program exercise is in the catalog', () => {
    const d = defaultData();
    const ids = new Set(d.exercises.map((e) => e.id));
    for (const day of d.program.order) for (const s of d.program.days[day]) for (const o of s.options) expect(ids.has(o.exerciseId)).toBe(true);
  });

  it('finds an option target only in program days', () => {
    const p = defaultProgram();
    expect(findOption(p, 'b', 'squat')).toMatchObject({ sets: 3, repMin: 6, repMax: 8 });
    expect(findOption(p, 'push', 'bench-press')).toBeUndefined();
  });
});

describe('setRole', () => {
  const slots: Slot[] = [
    { role: 'main', options: [{ exerciseId: 'bench-press', sets: 3, repMin: 6, repMax: 10 }] },
    { role: 'keep', options: [{ exerciseId: 'squat', sets: 3, repMin: 6, repMax: 8 }] },
    rot,
  ];
  it('a new Main goes first and the old Main becomes Keep', () => {
    const out = setRole(slots, 1, 'main');
    expect(out.map((s) => [s.role, s.options[0].exerciseId])).toEqual([['main', 'squat'], ['keep', 'bench-press'], ['rotate', 'leg-press']]);
  });
  it('Rotate to Keep keeps only the chosen option', () => {
    expect(setRole(slots, 2, 'keep', 1)[2]).toEqual({ role: 'keep', options: [rot.options[1]] });
  });
});

describe('sessions with Rotate', () => {
  it('a workout carries the options of its Rotate positions and swaps between them', () => {
    const data = defaultData();
    const s = startSession(data, 'a', Date.parse('2026-12-21T10:00Z'), 'n');
    const quad = s.exercises[3];
    expect(quad.exerciseId).toBe('leg-press');
    expect(quad.alts?.map((o) => o.exerciseId)).toEqual(['leg-press', 'hack-squat', 'leg-extension']);
    expect(s.exercises[0].alts).toBeUndefined();
    const last = log('hack-squat', sets('80x10', '80x10'));
    const swapped = swapExercise(quad, quad.alts![1], last, false);
    expect(swapped).toMatchObject({ exerciseId: 'hack-squat', target: { sets: 3, repMin: 10, repMax: 12 }, alts: quad.alts });
    expect(swapped.sets.map((x) => x.kg)).toEqual([80, 80, 80]);
  });
});

describe('moving and removing a position', () => {
  const s = (id: string, role: Slot['role'] = 'keep'): Slot => ({ role, options: [{ exerciseId: id, sets: 3, repMin: 8, repMax: 12 }] });
  const day = [s('m', 'main'), s('b'), s('c'), s('d')];
  const names = (l: Slot[]) => l.map((x) => x.options[0].exerciseId).join('');
  it('moves, and keeps the Main lift first', () => {
    expect(names(moveSlot(day, 1, 3))).toBe('mcdb');
    expect(names(moveSlot(day, 3, 1))).toBe('mdbc');
    expect(names(moveSlot(day, 3, 0))).toBe('mdbc');
    expect(names(moveSlot(day, 0, 2))).toBe('mbcd');
    expect(names(moveSlot(day.slice(1), 2, 0))).toBe('dbc');
    expect(names(day)).toBe('mbcd');
  });
  it('puts an exercise back in its rotation', () => {
    const without = [day[0], { ...rot, options: rot.options.filter((_, n) => n !== 1) }];
    expect(putOptionBack(without, rot.options, 1)[1]).toEqual(rot);
    expect(putOptionBack([day[0], rot], rot.options, 1)).toEqual([day[0], rot]);
    expect(putOptionBack([day[0], { ...without[1], role: 'keep' }], rot.options, 1)[1].options).toHaveLength(2);
    expect(putOptionBack(day, rot.options, 1)).toEqual(day);
  });
  it('adds one back with the sets and reps it was last done with', () => {
    const t = { sets: 4, repMin: 6, repMax: 8 };
    const past = [session('a', '2026-12-08T17:05Z', [log('squat', sets('60x8'), t)])];
    expect(optionBefore(past, 'squat', 'muscle')).toEqual({ exerciseId: 'squat', ...t });
    expect(optionBefore(past, 'squat', 'strength')).toBeNull();
    expect(optionBefore(past, 'bench-press', 'muscle')).toBeNull();
  });
  it('puts a removed one back where it was, once', () => {
    for (const i of [0, 1, 2, 3]) expect(putBack(day.filter((_, n) => n !== i), day[i], i)).toEqual(day);
    expect(putBack(day, day[2], 2)).toBe(day);
    const other = [s('b', 'main'), s('c')];
    expect(putBack(other, day[0], 0).map((x) => x.role)).toEqual(['main', 'keep', 'keep']);
  });
});
