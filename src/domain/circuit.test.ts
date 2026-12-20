import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import { CIRCUITS, circuitSession, cueTimes, pause, position, READY_SEC, resume, schedule, skip, startRun, totalSec } from './circuit';
import { muscleWeek } from './muscles';
import type { Circuit } from './circuit';

const c: Circuit = { id: 't', name: 'T', rounds: 2, workSec: 40, restSec: 20, roundRestSec: 60, stations: ['kb-swing', 'goblet-squat'] };
const T0 = Date.parse('2026-12-20T10:00:00Z');

describe('circuit', () => {
  it('builds ready, work/rest per station, round rest between rounds', () => {
    expect(schedule(c).map((s) => s.kind)).toEqual(['ready', 'work', 'rest', 'work', 'roundRest', 'work', 'rest', 'work']);
    expect(totalSec(c)).toBe(READY_SEC + 40 + 20 + 40 + 60 + 40 + 20 + 40);
  });

  it('finds the segment by wall-clock time, pauses, resumes and skips', () => {
    let run = startRun(c, T0);
    expect(position(c, run, T0 + 15_000)).toMatchObject({ seg: { kind: 'work', round: 1, station: 0 }, remainingMs: 35_000 });
    run = pause(run, T0 + 15_000);
    expect(position(c, run, T0 + 600_000).remainingMs).toBe(35_000); // paused for ages
    run = resume(run, T0 + 600_000);
    expect(position(c, run, T0 + 605_000).remainingMs).toBe(30_000);
    run = skip(c, run, T0 + 605_000);
    expect(position(c, run, T0 + 605_000).seg).toMatchObject({ kind: 'rest', station: 1 });
    expect(position(c, run, T0 + 10_000_000).seg).toBeNull();
  });

  it('cues every change from now on, none while paused', () => {
    const run = startRun(c, T0);
    const cues = cueTimes(c, run, T0);
    expect(cues[0]).toEqual({ at: T0 + 10_000, high: true });
    expect(cues[1]).toEqual({ at: T0 + 50_000, high: false });
    expect(cueTimes(c, pause(run, T0), T0)).toEqual([]);
  });

  it('logs one set per station worked at least halfway, and counts in the muscle map', () => {
    const run = startRun(c, T0);
    // stopped 25 s into round 2, station 1: KB swing x2, goblet squat x1
    const at = T0 + (READY_SEC + 40 + 20 + 40 + 60 + 25) * 1000;
    const s = circuitSession(c, run, at, 'f');
    expect(s.day).toBe('fun');
    expect(s.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['kb-swing', 2], ['goblet-squat', 1]]);
    expect(s.exercises[0].sets[1].secs).toBe(25);
    expect(muscleWeek([s], new Date(T0)).sets.glutes).toBe(3);
  });

  it('every station is a catalog exercise with muscles', () => {
    const ids = new Set(defaultData().exercises.map((e) => e.id));
    for (const k of CIRCUITS) for (const id of k.stations) expect(ids.has(id), id).toBe(true);
  });
});
