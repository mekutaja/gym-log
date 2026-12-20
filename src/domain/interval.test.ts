import { describe, expect, it } from 'vitest';
import { cleanCfg, cueTimes, pause, position, READY_SEC, resume, schedule, skip, startRun, totalSec } from './interval';

const c = { workSec: 40, restSec: 20, rounds: 3 };
const T0 = Date.parse('2026-12-20T10:00:00Z');

describe('interval timer', () => {
  it('builds ready, then work with rest between rounds', () => {
    expect(schedule(c).map((s) => s.kind)).toEqual(['ready', 'work', 'rest', 'work', 'rest', 'work']);
    expect(totalSec(c)).toBe(READY_SEC + 3 * 40 + 2 * 20);
    expect(schedule({ ...c, restSec: 0 }).map((s) => s.kind)).toEqual(['ready', 'work', 'work', 'work']);
  });

  it('finds the segment by wall-clock time, pauses, resumes and skips', () => {
    let run = startRun(c, T0);
    expect(position(run, T0 + 15_000)).toMatchObject({ seg: { kind: 'work', round: 1 }, remainingMs: 35_000 });
    run = pause(run, T0 + 15_000);
    expect(position(run, T0 + 600_000).remainingMs).toBe(35_000);
    run = resume(run, T0 + 600_000);
    expect(position(run, T0 + 605_000).remainingMs).toBe(30_000);
    run = skip(run, T0 + 605_000);
    expect(position(run, T0 + 605_000).seg).toMatchObject({ kind: 'rest', round: 2 });
    expect(position(run, T0 + 10_000_000).seg).toBeNull();
  });

  it('cues every change from now on, none while paused', () => {
    const run = startRun(c, T0);
    const cues = cueTimes(run, T0);
    expect(cues[0]).toEqual({ at: T0 + 10_000, high: true });
    expect(cues[1]).toEqual({ at: T0 + 50_000, high: false });
    expect(cues.at(-1)).toEqual({ at: T0 + totalSec(c) * 1000, high: true });
    expect(cueTimes(pause(run, T0), T0)).toEqual([]);
  });

  it('cleans bad settings', () => {
    expect(cleanCfg({ workSec: 2, restSec: -5, rounds: 999 })).toEqual({ workSec: 5, restSec: 0, rounds: 50 });
    expect(cleanCfg(null)).toEqual({ workSec: 40, restSec: 20, rounds: 8 });
  });
});
