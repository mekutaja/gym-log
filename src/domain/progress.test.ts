import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import { allBests, change, compare, liftsOf, monthReport, muscleWays, readyFor, stuckLifts } from './progress';
import { newBests } from './records';
import { log, session, sets } from './testkit';
import type { Session } from './types';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-28T18:00:00Z');
/** Workouts of one exercise, a week apart, the last one today. */
const weekly = (id: string, specs: string[], extra: Partial<Session> = {}) => specs.map((s, i) => {
  const t = NOW - (specs.length - 1 - i) * 7 * DAY;
  return session('a', new Date(t).toISOString(), [log(id, sets(...s.split(' ')))], { finishedAt: t + 3_600_000, ...extra });
});
const rep = (n: number, s: string) => Array.from({ length: n }, () => s);
const one = (specs: string[], days = 28) => compare(liftsOf(weekly('bench-press', specs)), days, NOW);

describe('compare', () => {
  it('says up, same or down against the time asked for', () => {
    expect(one([...rep(8, '60x8'), ...rep(4, '70x8')]).list[0]).toMatchObject({ way: 'up', from: { kg: 60 }, to: { kg: 70 } });
    expect(one([...rep(8, '60x8'), ...rep(4, '60x9')]).list[0].way).toBe('same');
    expect(one([...rep(8, '60x8'), ...rep(4, '50x8')]).list[0].way).toBe('down');
  });
  it('one odd day does not decide, and the latest workout has to agree', () => {
    expect(one([...rep(8, '60x8'), '60x8', '60x8', '60x8', '80x8']).list[0].way).toBe('same');
    expect(one([...rep(8, '60x8'), '70x8', '70x8', '70x8', '60x8']).list[0].way).toBe('same');
  });
  it('a short log is compared with its first workouts, never one workout twice', () => {
    const c = one(['50x8', '50x8', '60x8', '60x8'], 365);
    expect(c).toMatchObject({ fromStart: true, few: 0 });
    expect(c.list[0]).toMatchObject({ way: 'up', from: { kg: 50 }, to: { kg: 60 } });
    expect(one(rep(3, '60x8'), 365)).toMatchObject({ list: [], few: 1 });
    expect(one(rep(12, '60x8')).fromStart).toBe(false);
  });
  it('counts what was not done often enough, and leaves out what is not done now', () => {
    const old = weekly('squat', rep(4, '80x8')).map((s) => ({ ...s, startedAt: s.startedAt - 90 * DAY }));
    const rare = weekly('leg-press', ['100x8']);
    const c = compare(liftsOf([...old, ...rare, ...weekly('bench-press', rep(12, '60x8'))]), 28, NOW);
    expect(c.list.map((x) => x.lift.id)).toEqual(['bench-press']);
    expect(c.few).toBe(1);
  });
  it('leaves out lighter weeks and unfinished workouts', () => {
    expect(liftsOf(weekly('bench-press', ['60x8'], { deload: true }))).toEqual([]);
    expect(liftsOf(weekly('bench-press', ['60x8'], { finishedAt: undefined }))).toEqual([]);
  });
  it('counts bodyweight in reps', () => {
    const l = liftsOf(weekly('pull-up', ['0x5', '0x5', '0x8', '0x8']));
    expect(l[0].body).toBe(true);
    expect(change(l[0].entries.slice(0, 2), l[0].entries.slice(2))).toMatchObject({ way: 'up', from: { reps: 5 }, to: { reps: 8 } });
  });
  it('nothing logged is fine', () => expect(compare(liftsOf([]), 28, NOW)).toEqual({ list: [], few: 0, fromStart: true }));
});

it('a muscle follows most of its exercises', () => {
  const s = [...weekly('bench-press', [...rep(8, '60x8'), ...rep(4, '70x8')]), ...weekly('leg-extension', rep(12, '50x10'))];
  const w = muscleWays(compare(liftsOf(s), 28, NOW).list, defaultData().exercises);
  expect(w.chest).toMatchObject({ way: 'up', up: 1, of: 1 });
  expect(Math.round(w.chest!.by)).toBe(17);
  expect(w.quads?.way).toBe('same');
  expect(w.calves).toBeUndefined();
});

it('a muscle shows the change of the exercises that went its way', () => {
  const s = [...weekly('bench-press', [...rep(8, '60x8'), ...rep(4, '66x8')]), ...weekly('machine-chest-press', rep(12, '50x10'))];
  const { chest } = muscleWays(compare(liftsOf(s), 28, NOW).list, defaultData().exercises);
  expect(chest).toMatchObject({ way: 'up', up: 1, of: 2 });
  expect(chest!.by).toBeCloseTo(10);
});

describe('readyFor', () => {
  const run = (id: string, spec: string) => {
    const sessions = weekly(id, rep(3, spec));
    return readyFor(liftsOf(sessions), { ...defaultData(), sessions });
  };
  it('lists what reached the top reps on every set, with the weight the workout will suggest', () => {
    expect(run('leg-extension', '50x20 50x20 50x20 50x20')).toMatchObject([{ id: 'leg-extension' }]);
    expect(run('leg-extension', '50x20 50x20 50x20 50x20')[0].next).toBeGreaterThan(50);
    expect(run('leg-extension', '50x5 50x5 50x5')).toEqual([]);
  });
});

describe('stuckLifts', () => {
  const run = (specs: string[]) => stuckLifts(liftsOf(weekly('bench-press', specs)), NOW);
  it('needs 12 weeks at the same weight without more reps', () => {
    expect(run([...rep(3, '55x8'), ...rep(14, '60x8')])).toMatchObject([{ kg: 60, times: 14 }]);
    expect(run([...rep(12, '55x8'), ...rep(6, '60x8')])).toEqual([]);
    expect(run(['55x8', '60x8', '60x8', '70x8'])).toEqual([]); // heavier in the latest workout
    expect(run([...rep(10, '70x8'), ...rep(5, '60x8')])).toEqual([]); // came down lately
    expect(run([...rep(10, '70x8'), ...rep(14, '60x8')])).toMatchObject([{ kg: 60, times: 14 }]);
    expect(run([...rep(10, '60x6'), ...rep(4, '60x10')])).toEqual([]);
  });
});

it('allBests finds the same workouts as the lit sets in a workout', () => {
  const s = weekly('bench-press', ['60x8', '60x8 60x9', '55x5', '62.5x8 65x8', '70x2', '60x20']);
  const lit = s.filter((x) => newBests(x.exercises[0], x, s).some(Boolean)).map((x) => x.startedAt);
  const all = allBests(s);
  expect(all.map((b) => b.at).reverse()).toEqual(lit);
  expect(all.at(-1)).toMatchObject({ set: { reps: 9 }, was: { reps: 8 } });
});

it('monthReport compares with the month before', () => {
  const at = (d: string, kg: number) => session('a', `${d}T10:00:00Z`, [log('bench-press', sets(`${kg}x8`, `${kg}x8`))], { finishedAt: 1 });
  const r = monthReport([at('2026-11-03', 60), at('2026-11-10', 60), at('2026-12-01', 70), at('2026-12-08', 70), at('2026-12-15', 70)], '2026-12');
  expect(r).toMatchObject({ workouts: 3, sets: 6, before: { workouts: 2, sets: 4 } });
  expect(r.bests).toHaveLength(1);
  expect(r.list[0].way).toBe('up');
});
