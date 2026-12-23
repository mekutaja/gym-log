import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { defaultExercises, defaultProgram, defaultSettings } from './defaults';
import { mainLifts } from './program';
import { canReplace, replaceInProgram, replacements, settleInSession, shouldAsk, swapKey } from './replace';
import { startSession } from './sessionBuilder';
import { useStandIn } from './standIn';
import { log, session, sets } from './testkit';
import { DAY_TYPES, type AppData, type Session } from './types';

const NOW = Date.parse('2026-02-01T10:00:00Z');
const make = (sessions: Session[] = []): AppData => ({ exercises: defaultExercises(), program: defaultProgram(), sessions, settings: defaultSettings(), bodyweight: [] });
const reps = { repMin: 8, repMax: 12 };

describe('replaceInProgram', () => {
  it('makes a Smith squat the Main lift, in that day only, and back again', () => {
    const d = make();
    const p = replaceInProgram(d.program, 'b', 'squat', 'smith-squat', reps);
    expect(p.days.b[0]).toMatchObject({ role: 'main', options: [{ exerciseId: 'smith-squat', sets: d.program.days.b[0].options[0].sets, ...reps }] });
    expect(mainLifts(p)).toContain('smith-squat');
    expect(p.days.a).toBe(d.program.days.a);
    expect(d.program.days.b[0].options[0].exerciseId).toBe('squat');
    d.program = p;
    const [first] = replacements(d, 'b', 'smith-squat');
    expect(first.ex.id).toBe('squat');
    const back = replaceInProgram(p, 'b', 'smith-squat', 'squat', first);
    const { was: _w, ...o } = back.days.b[0].options[0];
    expect(o).toEqual(defaultProgram().days.b[0].options[0]);
    expect(startSession(d, 'b', NOW, 'n').exercises[0].exerciseId).toBe('smith-squat');
  });

  it('replaces only one exercise of those that take turns', () => {
    const p = replaceInProgram(defaultProgram(), 'a', 'hack-squat', 'smith-squat', reps);
    expect(p.days.a[3].options.map((o) => o.exerciseId)).toEqual(['leg-press', 'smith-squat', 'leg-extension']);
  });

  it('never puts the same exercise twice in a day', () => {
    const p = defaultProgram();
    expect(canReplace(p, 'a', 'leg-press', 'hack-squat')).toBe(false);
    expect(replaceInProgram(p, 'a', 'leg-press', 'hack-squat', reps)).toBe(p);
    const d = make();
    for (const day of DAY_TYPES) {
      const has = new Set(p.days[day].flatMap((s) => s.options.map((o) => o.exerciseId)));
      for (const id of has) expect(replacements(d, day, id).filter((r) => has.has(r.ex.id)), `${day} ${id}`).toEqual([]);
    }
  });

  it('survives a backup', () => {
    const d = make();
    d.program = replaceInProgram(d.program, 'b', 'squat', 'smith-squat', reps);
    d.settings.askedSwaps = ['b:squat>smith-squat'];
    const back = parseBackupJson(toBackupJson(d, NOW));
    expect(back.program).toEqual(d.program);
    expect(back.settings.askedSwaps).toEqual(d.settings.askedSwaps);
  });
});

describe('asking to make a swap permanent', () => {
  const swapped = (i: number, x: Partial<Session> = {}) => session('b', `2026-01-${10 + i}T10:00:00Z`, [{ ...log('smith-squat', sets('60x8')), insteadOf: 'squat' }], x);
  const now = session('b', '2026-02-01T10:00:00Z', [log('squat', sets('80'))]);
  const ask = (d: AppData, s = now) => shouldAsk(d, s, 'squat', 'smith-squat');

  it('asks on the third time, once', () => {
    expect(ask(make([swapped(1)]))).toBe(false);
    const d = make([swapped(1), swapped(2)]);
    expect(ask(d)).toBe(true);
    d.settings.askedSwaps = [swapKey('b', 'squat', 'smith-squat')];
    expect(ask(d)).toBe(false);
  });

  it('does not count days when something hurt, or ask on one', () => {
    expect(ask(make([swapped(1), swapped(2, { sore: ['knee'] })]))).toBe(false);
    expect(ask(make([swapped(1), swapped(2)]), { ...now, sore: ['knee'] })).toBe(false);
  });

  it('settles the workout: no longer a stand-in, logged sets untouched', () => {
    const d = make();
    const s = session('b', '2026-02-01T10:00:00Z', [log('squat', sets('80x8', '80', '80'))]);
    s.exercises = useStandIn(0, d.exercises.find((e) => e.id === 'smith-squat')!, s, d).exercises;
    const p = replaceInProgram(d.program, 'b', 'squat', 'smith-squat', reps);
    const out = settleInSession(s, p, 'squat', 'smith-squat');
    expect(out.map((l) => [l.exerciseId, l.sets.length, l.insteadOf])).toEqual([['squat', 1, undefined], ['smith-squat', 2, undefined]]);
  });
});
