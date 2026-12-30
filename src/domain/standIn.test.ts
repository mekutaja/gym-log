import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { defaultExercises, defaultProgram } from './defaults';
import { BEFORE_CHOICE, normalizeSettings } from './migrate';
import { startSession } from './sessionBuilder';
import { backToPlanned, standInLog, standInsFor, useStandIn } from './standIn';
import { suggest } from './suggest';
import { log, session, sets } from './testkit';
import { DAY_TYPES, type AppData, type Session } from './types';

const NOW = Date.parse('2026-02-01T10:00:00Z');
const make = (sessions: Session[] = []): AppData => ({ exercises: defaultExercises(), program: defaultProgram(), sessions, settings: normalizeSettings({}), bodyweight: [] });
const REJECTED = BEFORE_CHOICE; // a phone from before this was a choice
const ex = (d: AppData, id: string) => d.exercises.find((e) => e.id === id)!;
const ids = (d: AppData, s: Session, id: string) => standInsFor(id, s, d).map((e) => e.id);

describe('standInsFor', () => {
  it('has a stand-in for every exercise in the program, never a rejected or already planned one', () => {
    const d = make();
    for (const day of DAY_TYPES)
      for (const slot of d.program.days[day])
        for (const o of slot.options) {
          const s = startSession(d, day, NOW, 'now');
          const got = ids(d, s, o.exerciseId);
          expect(got.length, `${day} ${o.exerciseId}`).toBeGreaterThan(0);
          expect(got.filter((x) => REJECTED.includes(x) || s.exercises.some((l) => l.exerciseId === x))).toEqual([]);
        }
  });

  it('offers an added popular lift after the rest, until it has been done', () => {
    const now = session('a', '2026-02-01T10:00:00Z', [log('bench-press', [])]);
    expect(ids(make(), now, 'bench-press')).not.toContain('smith-machine-bench-press');
    const done = session('a', '2026-01-01T10:00:00Z', [log('smith-machine-bench-press', [{ kg: 40, reps: 8, done: true }])]);
    expect(ids(make([done]), now, 'bench-press')).toContain('smith-machine-bench-press');
  });

  it('puts the higher tier first, and other equipment before the same station', () => {
    const d = make();
    expect(ids(d, session('a', '2026-02-01T10:00:00Z', [log('bench-press', sets('60'))]), 'bench-press')).toEqual(['machine-chest-press', 'incline-db-press', 'pec-deck']);
    expect(ids(d, session('a', '2026-02-01T10:00:00Z', [log('overhead-cable-extension', sets('20'))]), 'overhead-cable-extension')).toEqual(['db-overhead-extension', 'triceps-pushdown', 'seated-dip-machine']);
  });

  it('offers nothing for an exercise it does not know', () => {
    expect(ids(make(), session('a', '2026-02-01T10:00:00Z', [log('my-own', sets('20'))]), 'my-own')).toEqual([]);
  });
});

describe('useStandIn and backToPlanned', () => {
  const past = session('b', '2026-01-28T10:00:00Z', [log('machine-chest-press', sets('50x10', '50x10', '50x10')), log('bench-press', sets('60x8', '60x8', '60x8'))]);
  const t = { sets: 3, repMin: 6, repMax: 10 };
  const start = (...s: string[]) => session('a', '2026-02-01T10:00:00Z', [log('bench-press', sets(...s), t), log('seated-cable-row', sets('40', '40'))]);

  it('replaces an untouched exercise, with the weight the stand-in earned and its own reps', () => {
    const d = make([past]);
    const r = useStandIn(0, ex(d, 'machine-chest-press'), start('60', '60', '60'), d);
    expect(r.at).toBe(0);
    expect(r.exercises).toHaveLength(2);
    expect(r.exercises[0]).toMatchObject({ exerciseId: 'machine-chest-press', insteadOf: 'bench-press', target: { sets: 3, repMin: 8, repMax: 10 } });
    expect(r.exercises[0].sets.map((s) => s.kg)).toEqual([52.5, 52.5, 52.5]);
  });

  it('keeps logged sets and gives the stand-in only what is left', () => {
    const d = make([past]);
    const s = start('60x8', '60', '60');
    const r = useStandIn(0, ex(d, 'machine-chest-press'), s, d);
    expect(r.at).toBe(1);
    expect(r.exercises[0].sets).toEqual([s.exercises[0].sets[0]]);
    expect(r.exercises[1].sets).toHaveLength(2);
    expect(s.exercises).toHaveLength(2); // the old list is not changed in place
  });

  it('goes back, joining the planned exercise up again and keeping sets done on the stand-in', () => {
    const d = make([past]);
    const s = start('60x8', '60', '60');
    s.exercises = useStandIn(0, ex(d, 'machine-chest-press'), s, d).exercises;
    s.exercises[1] = { ...s.exercises[1], sets: s.exercises[1].sets.map((x, i) => (i ? x : { ...x, reps: 9, done: true })) };
    const r = backToPlanned(1, s, d)!;
    expect(r.exercises.map((l) => [l.exerciseId, l.sets.filter((x) => x.done).length, l.sets.length])).toEqual([
      ['bench-press', 1, 2], ['machine-chest-press', 1, 1], ['seated-cable-row', 0, 2]]);
    expect(r.at).toBe(0);
    expect(r.exercises[0].sets[1].kg).toBe(60);
  });

  it('goes back to the start when nothing was logged, also after two stand-ins in a row', () => {
    const d = make([past]);
    const s = start('60', '60', '60');
    s.exercises = useStandIn(0, ex(d, 'machine-chest-press'), s, d).exercises;
    s.exercises = useStandIn(0, ex(d, 'pec-deck'), s, d).exercises;
    expect(s.exercises[0].insteadOf).toBe('bench-press');
    const r = backToPlanned(0, s, d)!;
    expect(r.exercises[0]).toMatchObject({ exerciseId: 'bench-press', target: t });
    expect(r.exercises[0].insteadOf).toBeUndefined();
    expect(r.exercises[0].sets.map((x) => x.kg)).toEqual([60, 60, 60]);
  });

  it('does not earn a heavier weight from fewer sets than planned', () => {
    const d = make([past]);
    const l = standInLog(0, ex(d, 'machine-chest-press'), start('60x8', '60', '60'), d);
    const done = session('a', '2026-02-01T10:00:00Z', [{ ...l, sets: l.sets.map((x) => ({ ...x, reps: 12, done: true })) }]);
    expect(suggest(ex(d, 'machine-chest-press'), l.target!, [done]).kind).toBe('same');
  });

  it('survives a backup', () => {
    const d = make([past]);
    const s = start('60', '60', '60');
    s.exercises = useStandIn(0, ex(d, 'machine-chest-press'), s, d).exercises;
    d.sessions.push(s);
    expect(parseBackupJson(toBackupJson(d, NOW)).sessions[1].exercises[0].insteadOf).toBe('bench-press');
  });
});

it('does not offer what was cut for time: it can still come back', () => {
  const d = make();
  const s = session('b', '2026-02-01T10:00:00Z', [log('squat', sets('80x8', '80', '80'))]);
  const [first] = standInsFor('squat', s, d);
  const cut = { ...s, cut: [{ at: 1, log: log(first.id, sets('60')) }] };
  expect(standInsFor('squat', cut, d).map((e) => e.id)).not.toContain(first.id);
});
