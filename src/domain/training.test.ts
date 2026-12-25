import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import { replacements, replaceInProgram } from './replace';
import { startSession } from './sessionBuilder';
import { standInLog } from './standIn';
import { suggest } from './suggest';
import { log, session, sets } from './testkit';
import { restFor } from './training';
import type { AppData } from './types';

const data = (training: 'muscle' | 'strength'): AppData => {
  const d = defaultData();
  d.settings.training = training;
  return d;
};
const ex = (d: AppData, id: string) => d.exercises.find((e) => e.id === id)!;
const start = (d: AppData) => startSession(d, 'a', Date.parse('2026-12-25T10:00:00Z'), 'x');
const target = (d: AppData, id: string) => start(d).exercises.find((l) => l.exerciseId === id)!.target;

describe('strength training', () => {
  it('makes big lifts heavier and leaves small ones and the program alone', () => {
    const d = data('strength');
    const before = JSON.stringify(d.program);
    expect(target(d, 'bench-press')).toEqual({ sets: 4, repMin: 3, repMax: 5 });
    expect(start(d).exercises[0].sets).toHaveLength(4);
    expect(target(d, 'seated-cable-row')).toEqual({ sets: 3, repMin: 5, repMax: 8 });
    expect(target(d, 'incline-db-curl')).toEqual({ sets: 3, repMin: 10, repMax: 12 });
    expect(JSON.stringify(d.program)).toBe(before);
    expect(target(data('muscle'), 'bench-press')).toEqual({ sets: 3, repMin: 6, repMax: 10 });
  });

  it('rests big lifts at least 3 minutes', () => {
    const d = data('strength');
    expect(restFor(d.settings, ex(d, 'bench-press'))).toBe(180);
    expect(restFor(d.settings, ex(d, 'incline-db-curl'))).toBe(90);
    expect(restFor(data('muscle').settings, ex(d, 'bench-press'))).toBe(150);
  });

  it('works the weight out again when the rep range moves', () => {
    const d = data('strength');
    const past = [session('a', '2026-12-18T10:00:00Z', [log('bench-press', sets('60x8', '60x8', '60x8'), { sets: 3, repMin: 6, repMax: 10 })])];
    const up = suggest(ex(d, 'bench-press'), { sets: 4, repMin: 3, repMax: 5 }, past);
    expect(up).toMatchObject({ kind: 'up', kg: 62.5 });
    const back = [session('a', '2026-12-18T10:00:00Z', [log('bench-press', sets('70x4', '70x4', '70x4', '70x4'), { sets: 4, repMin: 3, repMax: 5 })])];
    expect(suggest(ex(d, 'bench-press'), { sets: 3, repMin: 6, repMax: 10 }, back)).toMatchObject({ kind: 'down', kg: 57.5 });
  });

  it('never writes strength numbers into the program', () => {
    const d = data('strength');
    const s = start(d);
    expect(standInLog(0, ex(d, 'machine-chest-press'), s, d).target).toEqual({ sets: 4, repMin: 3, repMax: 5 });
    const r = replacements(d, 'a', 'bench-press').find((x) => x.ex.id === 'machine-chest-press')!;
    expect(r).toMatchObject({ repMin: 8, repMax: 10 });
    const next = replaceInProgram(d.program, 'a', 'bench-press', r.ex.id, r);
    expect(next.days.a[0].options[0]).toMatchObject({ sets: 3, repMin: 8, repMax: 10 });
  });
});
