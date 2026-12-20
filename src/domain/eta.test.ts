import { describe, expect, it } from 'vitest';
import { finishEstimate } from './eta';
import { log, session } from './testkit';
import type { SetEntry } from './types';

const M = 60_000;
const start = Date.parse('2026-12-21T17:35Z');
const done = (min: number): SetEntry => ({ kg: 50, reps: 8, done: true, doneAt: start + min * M });
const todo = (): SetEntry => ({ kg: 50, reps: null, done: false });

describe('finishEstimate', () => {
  it('uses this workout’s own pace per set for the sets left', () => {
    const s = session('a', '2026-12-21T17:35Z', [log('a', [done(3), done(6), todo()]), log('b', [todo(), todo()])]);
    // 3 min per set, 3 sets left → 9 min after the last logged set.
    expect(finishEstimate(s, start + 6 * M)).toEqual({ minsLeft: 9, at: start + 15 * M });
    // A minute later the finish time stays, minutes left counts down.
    expect(finishEstimate(s, start + 7 * M)?.minsLeft).toBe(8);
    // Next set overdue (20 min after the last): the 2 after it still need 3 min each.
    expect(finishEstimate(s, start + 26 * M)?.minsLeft).toBe(6);
  });

  it('shows nothing before 2 logged sets or when all are done', () => {
    expect(finishEstimate(session('a', '2026-12-21T17:35Z', [log('a', [done(3), todo()])]), start + 4 * M)).toBeNull();
    expect(finishEstimate(session('a', '2026-12-21T17:35Z', [log('a', [done(3), done(6)])]), start + 7 * M)).toBeNull();
  });
});
