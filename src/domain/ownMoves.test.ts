import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { defaultData, isOwn } from './defaults';
import { MUSCLES, muscleWeek, workOf } from './muscles';
import { OWN_MOVES } from './ownMoves';
import { standInsFor, useStandIn } from './standIn';
import { log, session, sets } from './testkit';
import type { AppData, Exercise } from './types';

const own = (extra: Partial<Exercise> = {}): Exercise => ({ id: 'mine', name: 'Mine', region: 'upper', incrementKg: 2.5, equipment: 'other', ...extra });
const make = (...mine: Exercise[]): AppData => { const d = defaultData(); return { ...d, exercises: [...d.exercises, ...mine] }; };
const now = (id: string) => session('a', '2026-12-30T10:00:00Z', [log(id, sets('40', '40'))]);
const ids = (d: AppData, id: string) => standInsFor(id, now(id), d).map((e) => e.id);

describe("someone's own exercise", () => {
  it('gets swaps for every muscle and movement', () => {
    for (const muscle of MUSCLES) for (const { id: move } of OWN_MOVES[muscle]) {
      const d = make(own({ muscle, move }));
      expect(ids(d, 'mine').length, `${muscle} ${move}`).toBeGreaterThan(0);
      expect(ids(d, 'mine')).not.toContain('mine');
    }
  });

  it('gets the same movement, and is offered for it', () => {
    const d = make(own({ muscle: 'chest', move: 'press' }));
    expect(ids(d, 'mine')[0]).toBe('machine-chest-press');
    expect(ids(d, 'bench-press')).toContain('mine');
    expect(ids(d, 'lat-pulldown')).not.toContain('mine');
    expect(ids(make(own({ muscle: 'chest', move: 'fly' })), 'pec-deck')).toContain('mine');
  });

  it('a movement the table does not have gets the same muscle, and is not offered for a press', () => {
    const raise = make(own({ muscle: 'frontDelt', move: 'raise' }));
    expect(ids(raise, 'mine')[0]).toBe('front-raise');
    expect(ids(raise, 'machine-shoulder-press')).not.toContain('mine');
    expect(ids(make(own({ muscle: 'upperBack', move: 'shrug' })), 'mine').slice(0, 2).sort()).toEqual(['barbell-shrug', 'db-shrug']);
  });

  it('added before movements were asked: swaps by its muscle, the map as it was', () => {
    const d = make(own({ muscle: 'chest' }));
    expect(ids(d, 'mine').length).toBe(3);
    expect(workOf('mine', d.exercises)).toEqual({ primary: ['chest'], secondary: undefined });
    expect(ids(make(own()), 'mine')).toEqual([]);
  });

  it('counts helper muscles half once its movement is known', () => {
    const week = (e: Exercise) => muscleWeek([session('a', '2026-12-30T10:00:00Z', [log('mine', sets('40x10', '40x10'))])], new Date('2026-12-30T12:00Z'), [e]).sets;
    expect(week(own({ muscle: 'chest', move: 'press' }))).toMatchObject({ chest: 2, frontDelt: 1, triceps: 1 });
    // Not a movement of that muscle: as if there was no answer.
    expect(week(own({ muscle: 'chest', move: 'curl' }))).toMatchObject({ chest: 2, frontDelt: 0, triceps: 0 });
  });

  it('can be swapped in and survives a backup', () => {
    const d = make(own({ muscle: 'chest', move: 'press' }));
    const s = now('bench-press');
    s.exercises = useStandIn(0, d.exercises.at(-1)!, s, d).exercises;
    d.sessions.push(s);
    const back = parseBackupJson(toBackupJson(d, 0));
    expect(back.exercises.find((e) => e.id === 'mine')).toMatchObject({ muscle: 'chest', move: 'press' });
    expect(back.sessions[0].exercises[0]).toMatchObject({ exerciseId: 'mine', insteadOf: 'bench-press' });
    expect(() => ids(make(own({ muscle: 'toString' as never, move: 'x' })), 'mine')).not.toThrow();
  });

  it('is told apart from the built-in ones', () => {
    expect(defaultData().exercises.some(isOwn)).toBe(false);
    expect(isOwn(own())).toBe(true);
  });
});
