import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { defaultExercises, defaultProgram, defaultSettings } from './defaults';
import { finishEstimate } from './eta';
import { bringBack, fitTo, forgetCut, minutesLeft, ownPace, restoreCut } from './fit';
import { PLANS } from './plans';
import { isCompound } from './training';
import { startSession } from './sessionBuilder';
import { useStandIn } from './standIn';
import { DAY_TYPES, type AppData, type Session } from './types';

const NOW = Date.parse('2026-02-04T10:00:00Z');
const MIN = 60_000;
const base = (): AppData => ({ exercises: defaultExercises(), program: defaultProgram(), sessions: [], settings: defaultSettings(), bodyweight: [] });
/** Past workouts at a steady pace, seconds per set. */
function data(pace = 150): AppData {
  const d = base();
  (['a', 'b', 'c'] as const).forEach((day, k) => {
    const at = NOW - (9 - k * 2) * 86_400_000;
    const s = startSession(d, day, at, `p${k}`);
    let n = 0;
    s.exercises = s.exercises.map((l) => ({ ...l, sets: l.sets.map(() => ({ kg: 20, reps: 10, done: true, doneAt: at + ++n * pace * 1000 })) }));
    d.sessions.push({ ...s, finishedAt: at + n * pace * 1000 });
  });
  return d;
}
const count = (s: Session) => s.exercises.reduce((n, l) => n + l.sets.length, 0);
const logSome = (s: Session, n: number, pace = 150): Session => {
  let k = 0;
  return { ...s, exercises: s.exercises.map((l) => ({ ...l, sets: l.sets.map((x) => (k < n ? { kg: 20, reps: 9, done: true, doneAt: s.startedAt + ++k * pace * 1000 } : x)) })) };
};

describe('fitTo', () => {
  it('fits every limit, keeps at least two sets of the first exercise, and never gains sets with less time', () => {
    const d = data();
    for (const day of DAY_TYPES) {
      const s = startSession(d, day, NOW, 'now');
      let prev = count(s);
      for (let m = 60; m >= 10; m -= 5) {
        const f = fitTo(s, d, m, NOW);
        expect(minutesLeft(f, d, NOW), `${day} ${m}`).toBeLessThanOrEqual(m);
        expect(f.exercises[0].exerciseId).toBe(s.exercises[0].exerciseId);
        expect(f.exercises[0].sets.length).toBeGreaterThanOrEqual(2);
        expect(count(f)).toBeLessThanOrEqual(prev);
        prev = count(f);
      }
    }
  });

  const sets = (s: Session) => Object.fromEntries(s.exercises.map((l) => [l.exerciseId, l.sets.length]));
  const plan = (id: 'full' | 'ul' | 'ppl', training: 'muscle' | 'strength' = 'muscle') => {
    const d = base();
    if (id !== 'full') d.program = PLANS.find((p) => p.id === id)!.program!();
    d.settings.training = training;
    return d;
  };

  it('keeps three sets for big lifts and takes small ones first', () => {
    const d = plan('full');
    const s = startSession(d, 'a', NOW, 'now');
    expect(sets(fitTo(s, d, 45, NOW))).toMatchObject({ 'bench-press': 3, 'seated-cable-row': 3, 'db-romanian-deadlift': 3, 'leg-press': 3 });
    expect(Object.keys(sets(fitTo(s, d, 45, NOW)))).toHaveLength(6);
    expect(sets(fitTo(s, d, 30, NOW))).toEqual({ 'bench-press': 3, 'seated-cable-row': 3, 'leg-press': 3 });
    expect(sets(fitTo(s, d, 20, NOW))).toEqual({ 'bench-press': 3, 'seated-cable-row': 3 });
    expect(sets(fitTo(s, d, 10, NOW))).toEqual({ 'bench-press': 3 });
  });

  it('on every day of every plan, a lower limit only drops a big lift below three when no small lift is left', () => {
    for (const id of ['full', 'ul', 'ppl'] as const) for (const training of ['muscle', 'strength'] as const) {
      const d = plan(id, training);
      for (const day of d.program.order) {
        const s = startSession(d, day, NOW, 'now');
        let prev = count(s);
        for (let m = 75; m >= 10; m -= 1) {
          const f = fitTo(s, d, m, NOW);
          const at = `${id} ${training} ${day} ${m}`;
          expect(minutesLeft(f, d, NOW), at).toBeLessThanOrEqual(m);
          expect(f.exercises[0].exerciseId, at).toBe(s.exercises[0].exerciseId);
          expect(count(f), at).toBeLessThanOrEqual(prev);
          prev = count(f);
          const by = new Map(d.exercises.map((e) => [e.id, e]));
          const small = f.exercises.filter((l, i) => i && !by.get(l.exerciseId)!.compound);
          const bigShort = s.exercises.filter((l, i) => i && by.get(l.exerciseId)!.compound && (f.exercises.find((x) => x.exerciseId === l.exerciseId)?.sets.length ?? 0) < 3);
          if (bigShort.length) expect(small, at).toEqual([]);
        }
      }
    }
  });

  it('takes RDL instead of leg press when hamstrings are short this week', () => {
    const d = plan('full');
    const s = startSession(d, 'a', NOW, 'now');
    const past = (day: 'b' | 'c') => {
      const at = NOW - 2 * 86_400_000;
      const x = startSession(d, day, at, day);
      return { ...x, finishedAt: at + 1, exercises: x.exercises.map((l) => ({ ...l, sets: l.sets.map(() => ({ kg: 20, reps: 10, done: true, doneAt: at + 1 })) })) };
    };
    d.sessions = [past('c')];
    expect(Object.keys(sets(fitTo(s, d, 30, NOW)))).toContain('db-romanian-deadlift');
    expect(Object.keys(sets(fitTo(s, d, 30, NOW)))).not.toContain('leg-press');
    d.sessions = [past('b')];
    expect(Object.keys(sets(fitTo(s, d, 30, NOW)))).toContain('leg-press');
  });

  it('counts a stand-in as the big lift it replaces', () => {
    const d = plan('full');
    const s = startSession(d, 'a', NOW, 'now');
    s.exercises = useStandIn(1, d.exercises.find((e) => e.id === 'straight-arm-pulldown')!, s, d).exercises;
    expect(sets(fitTo(s, d, 20, NOW))).toEqual({ 'bench-press': 3, 'straight-arm-pulldown': 3 });
  });

  it('counts an own exercise by how it moves, unless Small was chosen', () => {
    const d = plan('full');
    const own = { id: 'my-row', name: 'My row', region: 'upper' as const, incrementKg: 2.5, muscle: 'lats' as const, move: 'row' };
    expect(isCompound(own)).toBe(true);
    expect(isCompound({ ...own, compound: false })).toBe(false);
    expect(isCompound({ ...own, move: undefined })).toBe(false);
    d.exercises.push(own);
    d.program.days.a[1] = { role: 'keep', options: [{ exerciseId: 'my-row', sets: 3, repMin: 8, repMax: 10 }] };
    expect(sets(fitTo(startSession(d, 'a', NOW, 'now'), d, 20, NOW))).toEqual({ 'bench-press': 3, 'my-row': 3 });
  });

  it('mid-workout, finishes a started lift first and never loses logged sets', () => {
    const d = plan('full');
    const s = logSome(startSession(d, 'a', NOW, 'now'), 4);
    for (let m = 40; m >= 1; m -= 1) {
      const f = fitTo(s, d, m, NOW + 10 * MIN);
      expect(f.exercises.flatMap((l) => l.sets.filter((x) => x.done))).toHaveLength(4);
      expect(f.exercises.flatMap((l) => l.sets.filter((x) => !x.done)).length).toBeGreaterThan(0);
      expect(restoreCut(f)).toEqual(s);
    }
    expect(sets(fitTo(s, d, 8, NOW + 10 * MIN))['seated-cable-row']).toBe(3);
  });

  it('adding a cut exercise again brings it back once', () => {
    const d = plan('full');
    const f = fitTo(startSession(d, 'a', NOW, 'now'), d, 30, NOW);
    f.exercises.push(bringBack(f, 'db-romanian-deadlift')!);
    expect(sets(restoreCut(f))['db-romanian-deadlift']).toBe(3);
    forgetCut(f, 'cable-lateral-raise');
    expect(Object.keys(sets(restoreCut(f)))).not.toContain('cable-lateral-raise');
  });

  it('never touches logged sets', () => {
    const d = data();
    const s = logSome(startSession(d, 'a', NOW, 'now'), 7);
    const f = fitTo(s, d, 10, NOW + 18 * MIN);
    expect(f.exercises.flatMap((l) => l.sets.filter((x) => x.done))).toEqual(s.exercises.flatMap((l) => l.sets.filter((x) => x.done)));
    expect(count(f)).toBeLessThan(count(s));
  });

  it('can always go back, also after a second cut and more logged sets', () => {
    const d = data();
    const s = startSession(d, 'b', NOW, 'now');
    const twice = fitTo(fitTo(s, d, 35, NOW), d, 15, NOW);
    expect(restoreCut(twice)).toEqual(s);
    expect(fitTo(twice, d, 999, NOW)).toEqual(s);
    const later = logSome(twice, 3);
    expect(count(restoreCut(later))).toBe(count(s));
    expect(restoreCut(later).exercises.map((l) => l.exerciseId)).toEqual(s.exercises.map((l) => l.exerciseId));
  });

  it('during a workout, says the same as "min left" afterwards', () => {
    const d = data();
    const now = NOW + 15 * MIN;
    const f = fitTo(logSome(startSession(d, 'a', NOW, 'now'), 6), d, 25, now);
    expect(finishEstimate(f, now)!.minsLeft).toBeLessThanOrEqual(25);
    expect(minutesLeft(f, d, now)).toBe(finishEstimate(f, now)!.minsLeft);
  });

  it('gives cut sets back to a stand-in', () => {
    const d = data();
    const f = fitTo(startSession(d, 'b', NOW, 'now'), d, 30, NOW);
    f.exercises = useStandIn(0, d.exercises.find((e) => e.id === 'smith-squat')!, f, d).exercises;
    const back = restoreCut(f);
    expect(back.exercises.filter((l) => l.exerciseId === 'squat')).toEqual([]);
    expect(back.exercises[0]).toMatchObject({ exerciseId: 'smith-squat' });
    expect(back.exercises[0].sets).toHaveLength(3);
  });

  it('survives a backup', () => {
    const d = data();
    d.sessions.push(fitTo(startSession(d, 'a', NOW, 'now'), d, 20, NOW));
    expect(parseBackupJson(toBackupJson(d, NOW)).sessions.at(-1)).toEqual(d.sessions.at(-1));
  });
});

describe('time', () => {
  it('uses own pace, and today\'s pace once the workout is going', () => {
    expect(ownPace(data(120).sessions)).toBe(120);
    expect(ownPace([])).toBe(165);
    const d = data(120);
    const s = startSession(d, 'a', NOW, 'now');
    expect(Math.abs(minutesLeft(s, d, NOW) - (count(s) * 120) / 60)).toBeLessThanOrEqual(4);
    const live = logSome(s, 6, 200);
    const now = NOW + 6 * 200_000;
    expect(minutesLeft(live, d, now)).toBe(finishEstimate(live, now)!.minsLeft);
  });
});
