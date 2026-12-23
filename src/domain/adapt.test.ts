import { describe, expect, it } from 'vitest';
import { seedAt } from './adapt.testkit';
import { adapt, standIn, easeFor, minutes, ok, type Area, type Today } from './adapt';
const T: Today = { mins: null, sore: [], gear: 'gym', ease: null };
const days = ['a', 'b', 'c'] as const;
describe('adapt', () => {
  it('changes nothing on a normal day', () => { for (const d of days) { const { data, s } = seedAt(d); expect(adapt(s, data, T).items.every((i) => i.state === 'same')).toBe(true); } });
  it('fits every time limit, keeps Main at two sets, and never grows with less time', () => {
    for (const d of days) { const { data, s } = seedAt(d); let prev = Infinity;
      for (let m = 60; m >= 10; m -= 5) { const r = adapt(s, data, { ...T, mins: m }); expect(r.mins).toBeLessThanOrEqual(m); expect(r.mins).toBeLessThanOrEqual(prev); expect(r.items[0].log.sets.length).toBeGreaterThanOrEqual(2); prev = r.mins; } } });
  it('never leaves an exercise that loads a sore area or needs missing equipment, and never repeats one', () => {
    for (const d of days) for (const gear of ['gym', 'dumbbells', 'none'] as const) for (const a of [[], ['shoulder'], ['elbow'], ['wrist'], ['back'], ['hip'], ['knee'], ['knee', 'shoulder']] as Area[][]) {
      const { data, s } = seedAt(d); const t = { ...T, gear, sore: a }; const ids = adapt(s, data, t).items.filter((i) => i.log.sets.length).map((i) => i.log.exerciseId);
      expect(ids.filter((x) => !ok(x, t)), `${d} ${gear} ${a}`).toEqual([]); expect(new Set(ids).size).toBe(ids.length); } });
  it('never touches logged sets', () => { const { data, s } = seedAt('a'); s.exercises[0].sets[0] = { kg: 60, reps: 9, done: true, doneAt: s.startedAt + 1 };
    const r = adapt(s, data, { ...T, mins: 10, sore: ['shoulder'], gear: 'none' }); expect(r.items[0].log.sets).toEqual([s.exercises[0].sets[0]]); });
  it('comes back lighter only after two weeks', () => { expect(easeFor(null)).toBeNull(); expect(easeFor(13)).toBeNull(); expect(easeFor(14)!.share).toBe(0.9); expect(easeFor(60)!.share).toBe(0.7);
    const { data, s } = seedAt('a'); const r = adapt(s, data, { ...T, ease: easeFor(23) }); r.items.forEach((i, k) => { const was = s.exercises[k].sets[0].kg!; expect(i.log.sets[0].kg!).toBeLessThanOrEqual(was); }); });
  it('estimates near the usual length', () => { const { data, s } = seedAt('a'); expect(minutes(s.exercises, data)).toBeGreaterThan(40); expect(minutes(s.exercises, data)).toBeLessThan(75); });
  it('a second swap still respects the sore area', () => { for (const d of days) for (const a of ['shoulder', 'elbow', 'knee', 'back'] as Area[]) { const { data, s } = seedAt(d); const logs = adapt(s, data, { ...T, sore: [a] }).items.filter((i) => i.log.sets.length).map((i) => i.log);
    for (const l of logs) { const t = { ...T, sore: [a], taken: [l.exerciseId] }; const id = standIn(l.exerciseId, t, data, new Set(logs.map((x) => x.exerciseId))); if (id) expect(ok(id, t)).toBe(true); } } });
  it('does not add a second hinge for a sore knee', () => { const { data, s } = seedAt('a'); const r = adapt(s, data, { ...T, sore: ['knee'] }); expect(r.items.find((i) => i.log.exerciseId === 'romanian-deadlift')).toBeUndefined(); });
});
