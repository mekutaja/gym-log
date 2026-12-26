import { describe, expect, it } from 'vitest';
import { defaultData } from '../domain/defaults';
import { log, session, sets } from '../domain/testkit';
import { CSV_HEADER, fromCsv, parseCsv, toCsv } from './csv';

describe('CSV', () => {
  it('exports one row per logged set, Tallinn date/time, note on the first row', () => {
    const data = defaultData();
    data.sessions = [
      session('a', '2026-12-08T17:05Z', [
        { ...log('bench-press', sets('60x10', '62.5x8', '65')), note: 'wrist, "felt" off' },
      ], { id: 'abc' }),
    ];
    const lines = toCsv(data).trim().split('\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(lines[1]).toBe('abc,2026-12-08,19:05,a,Bench press,1,60,10,80,"wrist, ""felt"" off",');
    expect(lines[2]).toBe('abc,2026-12-08,19:05,a,Bench press,2,62.5,8,79.2,,');
    expect(lines).toHaveLength(3); // unlogged set skipped
  });

  it('parses quoted fields, CRLF and a trailing newline', () => {
    expect(parseCsv('a,"b,c","d ""e"""\r\n1,2,3\r\n')).toEqual([
      ['a', 'b,c', 'd "e"'],
      ['1', '2', '3'],
    ]);
  });

  it('round-trips sessions and links exercises by name, case-insensitively', () => {
    const data = defaultData();
    data.sessions = [
      session('b', '2026-12-10T16:00Z', [{ ...log('squat', sets('100x8', '100x7'), { sets: 3, repMin: 6, repMax: 8 }), note: 'deep' }], { id: 'x1' }),
    ];
    const text = toCsv(data).replace('Squat', 'SQUAT');
    const { sessions, newExercises } = fromCsv(text, data);
    expect(newExercises).toEqual([]);
    expect(sessions).toHaveLength(1);
    const s = sessions[0];
    expect(s).toMatchObject({ id: 'x1', day: 'b', startedAt: Date.parse('2026-12-10T16:00Z') });
    expect(s.exercises[0]).toMatchObject({ exerciseId: 'squat', note: 'deep', target: { sets: 3, repMin: 6, repMax: 8 } });
    expect(s.exercises[0].sets.map((x) => [x.kg, x.reps, x.done])).toEqual([[100, 8, true], [100, 7, true]]);
  });

  it('creates catalog entries for unknown exercise names', () => {
    const data = defaultData();
    const text = [CSV_HEADER.join(','), 'z,2026-12-01,18:00,push,Sled push,1,0,12,0,'].join('\n');
    const { sessions, newExercises } = fromCsv(text, data);
    expect(newExercises).toEqual([{ id: 'sled-push', name: 'Sled push', region: 'upper', incrementKg: 2.5 }]);
    expect(sessions[0].exercises[0]).toMatchObject({ exerciseId: 'sled-push', target: null });
  });

  it('round-trips reps-left and still imports older files without that column', () => {
    const data = defaultData();
    const s = session('a', '2026-12-08T17:05Z', [log('bench-press', sets('60x10'))], { id: 'r1' });
    s.exercises[0].sets[0].rir = 2;
    data.sessions = [s];
    expect(fromCsv(toCsv(data), data).sessions[0].exercises[0].sets[0].rir).toBe(2);
    const old = ['session_id,date,time,day,exercise,set,kg,reps,e1rm,note', 'o,2026-12-01,18:00,push,Bench press,1,60,10,80,'].join('\n');
    expect(fromCsv(old, data).sessions[0].exercises[0].sets[0]).toEqual({ kg: 60, reps: 10, done: true, doneAt: Date.parse('2026-12-01T16:00Z') });
  });

  it('reports the line number of a bad row', () => {
    const text = [CSV_HEADER.join(','), 'z,2026-12-01,18:00,push,Sled push,1,0,lots,0,'].join('\n');
    expect(() => fromCsv(text, defaultData())).toThrow(/line 2/i);
    expect(() => fromCsv('a,b\n1,2', defaultData())).toThrow(/header/i);
  });
});
