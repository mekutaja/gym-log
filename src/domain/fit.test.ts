import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { defaultExercises, defaultProgram, defaultSettings } from './defaults';
import { finishEstimate } from './eta';
import { fitTo, minutesLeft, ownPace, restoreCut } from './fit';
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
  it('fits every limit, keeps two sets of the first exercise, and never gains sets with less time', () => {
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

  it('cuts sets before exercises', () => {
    const d = data();
    const s = startSession(d, 'a', NOW, 'now');
    const f = fitTo(s, d, 40, NOW);
    expect(count(f)).toBeLessThan(count(s));
    expect(f.exercises.length).toBe(s.exercises.length);
    for (const day of DAY_TYPES) for (let m = 60; m >= 10; m -= 5) {
      const whole = startSession(d, day, NOW, 'now');
      const short = fitTo(whole, d, m, NOW);
      if (short.exercises.length < whole.exercises.length)
        expect(short.exercises.map((l, i) => l.sets.length - (i ? 1 : 2)), `${day} ${m}`).toEqual(short.exercises.map(() => 0));
    }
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
