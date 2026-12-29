import { describe, expect, it } from 'vitest';
import { defaultExercises } from './defaults';
import { EXERCISE_MUSCLES } from './muscles';
import { POPULAR, popularFor } from './popular';

const all = defaultExercises();

describe('popular exercises for an own day', () => {
  it('only names exercises the app knows, once each', () => {
    for (const [day, ids] of Object.entries(POPULAR)) {
      expect(new Set(ids).size, day).toBe(ids.length);
      for (const id of ids) expect(all.some((e) => e.id === id) && !!EXERCISE_MUSCLES[id], id).toBe(true);
    }
  });
  it('offers five, and the next one when one is added', () => {
    expect(popularFor('Chest', [], all, []).map((e) => e.id)).toEqual(POPULAR.chest.slice(0, 5));
    expect(popularFor('Chest', ['bench-press'], all, []).map((e) => e.id)).toEqual(POPULAR.chest.slice(1, 6));
  });
  it('leaves out what this person never wants, and stops when the day is full', () => {
    expect(popularFor('chest', [], all, ['dips']).some((e) => e.id === 'dips')).toBe(false);
    expect(popularFor('Chest', ['1', '2', '3', '4', '5', '6'], all, [])).toEqual([]);
  });
  it('a name of their own gets the full body ones', () => {
    expect(popularFor('Monday', [], all, [])[0].id).toBe('squat');
  });
});
