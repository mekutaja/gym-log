import { describe, expect, it } from 'vitest';
import { defaultExercises } from './defaults';
import { EXERCISE_MUSCLES } from './muscles';
import { POPULAR } from './popular';

const all = defaultExercises();

describe('popular exercises', () => {
  it('only names exercises the app knows, once each', () => {
    for (const [day, ids] of Object.entries(POPULAR)) {
      expect(new Set(ids).size, day).toBe(ids.length);
      for (const id of ids) expect(all.some((e) => e.id === id) && !!EXERCISE_MUSCLES[id], id).toBe(true);
    }
  });
});
