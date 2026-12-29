import { doneSets } from './metrics';
import { lastLog } from './sessionBuilder';
import type { DayType, Program, Role, Session, SessionDay, Slot, SlotOption, Training } from './types';

/** The day is in this plan. Past workouts can be from another one. */
export const isProgramDay = (program: Program, d: SessionDay): d is DayType => program.order.includes(d as DayType);

/** The option for an exercise in a day, if the day has it. */
export function findOption(program: Program, day: SessionDay, exerciseId: string): SlotOption | undefined {
  if (!isProgramDay(program, day)) return undefined;
  for (const s of program.days[day]) {
    const o = s.options.find((x) => x.exerciseId === exerciseId);
    if (o) return o;
  }
  return undefined;
}

/** When the exercise last had a logged set; -Infinity if never. */
export function lastDoneAt(sessions: Session[], exerciseId: string): number {
  let at = -Infinity;
  for (const s of sessions)
    if (s.startedAt > at && s.exercises.some((e) => e.exerciseId === exerciseId && doneSets(e).length > 0)) at = s.startedAt;
  return at;
}

/** Main and Keep: their one exercise. Rotate: the option done least recently (list order breaks ties). */
export function pickOption(slot: Slot, sessions: Session[]): SlotOption {
  if (slot.role !== 'rotate' || slot.options.length < 2) return slot.options[0];
  let best = slot.options[0];
  let bestAt = lastDoneAt(sessions, best.exerciseId);
  for (const o of slot.options.slice(1)) {
    const at = lastDoneAt(sessions, o.exerciseId);
    if (at < bestAt) [best, bestAt] = [o, at];
  }
  return best;
}

/** What the next workout of a day contains. */
export function planDay(program: Program, day: DayType, sessions: Session[]): { slot: Slot; option: SlotOption }[] {
  return program.days[day].map((slot) => ({ slot, option: pickOption(slot, sessions) }));
}

/** Each day's Main lift. */
export function mainLifts(program: Program): string[] {
  return program.order
    .map((d) => program.days[d].find((s) => s.role === 'main')?.options[0]?.exerciseId)
    .filter((x): x is string => !!x);
}

/**
 * Change a position's role. Main: only one per day, moved to the top (the old Main becomes Keep).
 * Main/Keep keep only the given option.
 */
export function setRole(slots: Slot[], index: number, role: Role, keepOption = 0): Slot[] {
  const cur = slots[index];
  const options = role === 'rotate' ? cur.options : [cur.options[keepOption] ?? cur.options[0]];
  const next: Slot = { role, options };
  const rest = slots.map((s, i) => (i === index ? next : role === 'main' && s.role === 'main' ? { ...s, role: 'keep' as Role } : s));
  if (role !== 'main') return rest;
  return [next, ...rest.filter((_, i) => i !== index)];
}

/** Move a position. The Main lift is always first, so it stays and nothing goes above it. */
export function moveSlot(slots: Slot[], from: number, to: number): Slot[] {
  const first = slots[0]?.role === 'main' ? 1 : 0;
  if (from < first || !slots[from]) return slots;
  const next = [...slots];
  const [it] = next.splice(from, 1);
  next.splice(Math.min(Math.max(to, first), next.length), 0, it);
  return next;
}

/** Sets and reps an exercise had when it was last done, to add it back with. Strength changes the reps, so then they are not its own. */
export function optionBefore(sessions: Session[], exerciseId: string, training: Training): SlotOption | null {
  const t = training === 'muscle' ? lastLog(sessions, exerciseId)?.target : null;
  return t ? { exerciseId, sets: t.sets, repMin: t.repMin, repMax: t.repMax } : null;
}

/** Undo of a removal: back where it was, in the day as it is now. */
export function putBack(slots: Slot[], slot: Slot, index: number): Slot[] {
  const here = new Set(slots.flatMap((s) => s.options.map((o) => o.exerciseId)));
  if (slot.options.some((o) => here.has(o.exerciseId))) return slots;
  const main = slots[0]?.role === 'main';
  // Another one became Main meanwhile.
  const it: Slot = main && slot.role === 'main' ? { ...slot, role: 'keep' } : slot;
  const at = Math.min(Math.max(index, main ? 1 : 0), slots.length);
  return [...slots.slice(0, at), it, ...slots.slice(at)];
}

/** Undo for one exercise of a rotation: back among the others, wherever that rotation is now. Gone or no longer a rotation: nothing. */
export function putOptionBack(slots: Slot[], were: SlotOption[], index: number): Slot[] {
  const it = were[index];
  const rest = were.filter((_, n) => n !== index).map((o) => o.exerciseId);
  if (slots.some((s) => s.options.some((o) => o.exerciseId === it.exerciseId))) return slots;
  const i = slots.findIndex((s) => s.role === 'rotate' && s.options.some((o) => rest.includes(o.exerciseId)));
  return slots.map((s, n) => (n === i ? { ...s, options: [...s.options.slice(0, index), it, ...s.options.slice(index)] } : s));
}
