import { defaultProgram } from './defaults';
import { canOffer } from './gym';
import { standInsFor } from './standIn';
import type { AppData, Program, Session, Slot } from './types';

/**
 * The standard A/B/C program made for this person's gym. An exercise that can't be done there makes way for the best
 * one that can; a place that nothing fits is left out.
 */
export function programFor(data: AppData): Program {
  const base = defaultProgram();
  const ok = (id: string) => canOffer(id, data.settings);
  const days = { ...base.days };
  // Already picked anywhere in the program: another exercise goes first if there is one, so days differ.
  const picked = new Set<string>();
  for (const day of base.order) {
    const slots = base.days[day];
    const out: (Slot | null)[] = slots.map((s) => {
      const options = s.options.filter((o) => ok(o.exerciseId));
      return options.length ? { role: s.role === 'rotate' && options.length === 1 ? 'keep' : s.role, options } : null;
    });
    for (const s of out) for (const o of s?.options ?? []) picked.add(o.exerciseId);
    slots.forEach((s, i) => {
      if (out[i]) return;
      const ids = out.flatMap((x) => x?.options ?? []).map((o) => o.exerciseId);
      const view: Session = {
        id: '', day, startedAt: 0, updatedAt: 0, deload: false,
        exercises: ids.map((exerciseId) => ({ exerciseId, target: null, sets: [], note: '' })),
      };
      const all = s.options.flatMap((o) => standInsFor(o.exerciseId, view, { ...data, sessions: [] }, []));
      const ex = all.find((e) => !picked.has(e.id)) ?? all[0];
      if (!ex) return;
      picked.add(ex.id);
      const o = s.options[0];
      // Few reps are for a barbell or a machine you can load a lot.
      const light = ex.bodyweight || ex.equipment === 'dumbbell' || !ex.compound;
      const reps = light && o.repMin < 8 ? { repMin: 8, repMax: 12 } : { repMin: o.repMin, repMax: o.repMax };
      out[i] = { role: s.role === 'rotate' ? 'keep' : s.role, options: [{ exerciseId: ex.id, sets: o.sets, ...reps }] };
    });
    const left = out.filter((x): x is Slot => x !== null);
    // The main lift comes first, so if nothing could replace it the next one takes its role.
    if (left.length && !left.some((x) => x.role === 'main')) left[0] = { role: 'main', options: [left[0].options[0]] };
    days[day] = left;
  }
  return { ...base, days };
}
