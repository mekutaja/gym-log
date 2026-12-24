import { doneSets } from './metrics';
import type { DayType, Program, Role, Session, SessionDay, Slot, SlotOption } from './types';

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
