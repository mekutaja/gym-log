import { expect, it } from 'vitest';
import { defaultExercises, defaultProgram, defaultSettings } from './defaults';
import { fitTo, restoreCut } from './fit';
import { canReplace, replaceInProgram, settleInSession } from './replace';
import { startSession } from './sessionBuilder';
import { backToPlanned, standInsFor, useStandIn } from './standIn';
import { DAY_TYPES, type AppData, type Session } from './types';

/** Same "random" numbers every run. */
function dice(seed: number) {
  let x = seed + 1;
  return (n: number) => {
    x = (x * 48271) % 2147483647;
    return x % n;
  };
}

it('any mix of swapping, hurting, shortening and logging never loses a logged set or doubles an exercise', () => {
  for (let run = 0; run < 1500; run++) {
    const roll = dice(run);
    const data: AppData = { exercises: defaultExercises(), program: defaultProgram(), sessions: [], settings: defaultSettings(), bodyweight: [] };
    const now = Date.parse('2026-02-04T10:00:00Z');
    let s: Session = startSession(data, DAY_TYPES[run % 3], now, 'now');
    const logged: string[] = [];
    const trail: string[] = [];
    let clock = now;
    for (let step = 0; step < 25; step++) {
      const open = s.exercises.map((_, i) => i).filter((i) => s.exercises[i].sets.some((x) => !x.done));
      if (!open.length) { s = restoreCut(s); if (!s.exercises.some((l) => l.sets.some((x) => !x.done))) break; continue; }
      const i = open[roll(open.length)];
      const log = s.exercises[i];
      const what = roll(7);
      trail.push(`${what}:${log.exerciseId}`);
      if (what <= 1) {
        clock += 150_000;
        const k = log.sets.findIndex((x) => !x.done);
        // The clock marks each set, so it can be found again.
        s = { ...s, exercises: s.exercises.map((l, j) => (j !== i ? l : { ...l, sets: l.sets.map((x, m) => (m === k ? { kg: 20, reps: 8, done: true, doneAt: clock } : x)) })) };
        logged.push(`${log.exerciseId}@${clock}`);
      } else if (what === 2) {
        const all = standInsFor(log.exerciseId, s, data);
        if (all.length) s = { ...s, exercises: useStandIn(i, all[roll(all.length)], s, data).exercises };
      } else if (what === 3) {
        const back = log.insteadOf ? backToPlanned(i, s, data) : null;
        if (back) s = { ...s, exercises: back.exercises };
      } else if (what === 4) {
        // Anything from the whole list.
        const used = new Set(s.exercises.flatMap((l) => [l.exerciseId, l.insteadOf]));
        const any = data.exercises.filter((e) => !used.has(e.id));
        s = { ...s, exercises: useStandIn(i, any[roll(any.length)], s, data).exercises };
      } else if (what === 5) s = roll(3) ? fitTo(s, data, 10 + roll(10) * 5, clock) : restoreCut(s);
      else if (log.insteadOf && canReplace(data.program, s.day, log.insteadOf, log.exerciseId)) {
        data.program = replaceInProgram(data.program, s.day, log.insteadOf, log.exerciseId, { repMin: 8, repMax: 12 });
        s = { ...s, exercises: settleInSession(s, data.program, log.insteadOf, log.exerciseId) };
      }
      const ids = s.exercises.map((l) => l.exerciseId);
      const has = s.exercises.flatMap((l) => l.sets.filter((x) => x.done).map((x) => `${l.exerciseId}@${x.doneAt}`));
      const about = `run ${run}: ${trail.join(' ')}`;
      expect(has.sort(), about).toEqual([...logged].sort());
      expect(new Set(ids).size, about).toBe(ids.length);
      expect(s.exercises.every((l) => l.sets.length > 0), about).toBe(true);
    }
    const whole = restoreCut(s);
    expect(whole.cut).toBeUndefined();
    expect(new Set(whole.exercises.map((l) => l.exerciseId)).size, `run ${run}: ${trail.join(' ')} restore`).toBe(whole.exercises.length);
  }
});
