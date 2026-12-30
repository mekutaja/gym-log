import { groupsFor, inGroup } from './groups';
import { PLANS, baseName } from './plans';
import { POPULAR } from './popular';
import type { DayType, Exercise, Program, Slot } from './types';

const keep = (exerciseId: string, repMin: number, repMax: number): Slot => ({ role: 'keep', options: [{ exerciseId, sets: 3, repMin, repMax }] });

/** A second day of the same kind: other exercises for the same muscles. Our own choice from the catalog, not from a study. */
const SECOND: Record<string, Slot[]> = {
  push: [keep('overhead-press', 6, 10), keep('db-bench-press', 8, 10), keep('pec-deck', 10, 12), keep('cable-lateral-raise', 12, 15), keep('overhead-cable-extension', 10, 12)],
  pull: [keep('barbell-row', 6, 10), keep('close-grip-pulldown', 8, 12), keep('reverse-pec-deck', 12, 15), keep('incline-db-curl', 10, 12), keep('preacher-curl', 10, 12)],
  legs: [keep('romanian-deadlift', 6, 10), keep('hack-squat', 8, 12), keep('split-squat', 10, 12), keep('lying-leg-curl', 10, 12), keep('seated-calf-raise', 10, 15), keep('cable-crunch', 10, 15)],
  upper: [keep('incline-bench-press', 6, 10), keep('pull-up', 6, 10), keep('seated-db-shoulder-press', 8, 10), keep('chest-supported-db-row', 8, 12), keep('cable-lateral-raise', 12, 15), keep('db-overhead-extension', 10, 12), keep('hammer-curl', 10, 12)],
};
SECOND.lower = SECOND.legs;

/** The ready-made days with this name: Full body has three. */
function ready(base: string): Slot[][] {
  const day = (plan: string, id: string) => PLANS.find((p) => p.id === plan)!.program!().days[id];
  if (base === 'full body') return ['a', 'b', 'c'].map((id) => day('full', id));
  if (base === 'upper' || base === 'lower') return [day('ul', base), SECOND[base]];
  return base === 'push' || base === 'pull' || base === 'legs' ? [day('ppl', base), SECOND[base]] : [];
}

const COUNT = 6;

/** Exercises for an empty day, by its name. A second Push gets other exercises than the first. Never what this person doesn't want. */
export function fillDay(program: Program, day: DayType, nameOf: (d: DayType) => string, exercises: Exercise[], never: string[]): Slot[] {
  const base = baseName(nameOf(day)).toLowerCase();
  const used = new Set(program.order.filter((d) => d !== day && baseName(nameOf(d)).toLowerCase() === base)
    .flatMap((d) => program.days[d].flatMap((s) => s.options.map((o) => o.exerciseId))));
  const fits = (id: string) => !never.includes(id) && exercises.some((e) => e.id === id);
  const own = (slots: Slot[]) => slots
    .map((s) => ({ ...s, options: s.options.filter((o) => fits(o.exerciseId)) }))
    .filter((s) => s.options.length);
  const same = (slots: Slot[]) => slots.flatMap((s) => s.options).filter((o) => used.has(o.exerciseId)).length;
  // The day's own one first ("Full body B" gets B), as long as it doesn't repeat another day.
  const letter = nameOf(day).slice(baseName(nameOf(day)).length).trim();
  const sets = ready(base);
  const mine = base === 'full body' && letter ? sets[letter.charCodeAt(0) - 65] : undefined;
  const fine = (s: Slot[]) => s.length > 2 && same(s) * 2 < s.length;
  const best = mine && fine(own(mine)) ? own(mine) : sets.map(own).filter(fine).sort((x, y) => same(x) - same(y))[0];
  if (best) return best;

  // Taking turns between the muscles of the day, the best known first.
  const groups = groupsFor(nameOf(day));
  const lists = groups.map((g) => {
    const list = inGroup(g, exercises).filter((e) => fits(e.id));
    const fresh = list.filter((e) => !used.has(e.id));
    return fresh.length ? fresh : list;
  });
  const known = POPULAR[base]?.filter((id) => fits(id) && !used.has(id)) ?? [];
  const ids: string[] = known.length >= COUNT - 1 ? known.slice(0, COUNT) : [];
  for (let i = 0; !known.length || ids.length < COUNT; i++) {
    const row = lists.flatMap((l) => l[i] ?? []);
    if (!row.length) break;
    for (const e of row) if (!ids.includes(e.id) && ids.length < COUNT) ids.push(e.id);
    if (ids.length >= COUNT) break;
  }
  return ids.map((id) => (exercises.find((e) => e.id === id)!.compound ? keep(id, 8, 12) : keep(id, 10, 15)));
}
