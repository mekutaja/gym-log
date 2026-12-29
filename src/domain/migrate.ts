import { COMPOUND_IDS, OLD_NAMES, PROGRAM_VERSION, coreSlots, defaultExercises, defaultProgram, defaultSettings, v3Slots, v5Triceps } from './defaults';
import { normalizeJoints } from './joints';
import { DAY_TYPES, isPlanDay, type Exercise, type Program, type Settings, type Slot } from './types';

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Never offered by versions from before this was a choice. Those phones keep it that way; new ones start with nothing ruled out. */
export const BEFORE_CHOICE = [
  'split-squat', 'step-up', 'chest-supported-db-row', 'one-arm-db-row', 't-bar-row', 'cable-fly', 'cable-crunch', 'ab-wheel',
  'decline-situp', 'skull-crusher', 'reverse-pec-deck', 'face-pull', 'pallof-press', 'dead-bug', 'russian-twist',
  'db-bench-press', 'push-up', 'pull-up', 'goblet-squat',
];

/**
 * Settings from any app version (or a backup) into the current shape.
 * Weight logged before goals existed was judged against losing, so that stays the goal.
 */
export function normalizeSettings(raw: unknown, hasWeight = false): Settings {
  const d = defaultSettings();
  if (hasWeight) d.weightGoal = 'lose';
  if (!isObj(raw)) return d;
  const rest = isObj(raw.restSec) && isNum(raw.restSec.compound) && isNum(raw.restSec.isolation)
    ? { compound: raw.restSec.compound, isolation: raw.restSec.isolation }
    : d.restSec; // the old per-day rest is replaced by the new defaults
  return {
    restSec: rest,
    deloadWeeks: Array.isArray(raw.deloadWeeks) ? raw.deloadWeeks.filter((w): w is string => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w)) : d.deloadWeeks,
    deloadDismissedWeek: typeof raw.deloadDismissedWeek === 'string' ? raw.deloadDismissedWeek : null,
    training: raw.training === 'strength' ? 'strength' : 'muscle',
    fullRest: raw.fullRest === true,
    trackRir: typeof raw.trackRir === 'boolean' ? raw.trackRir : d.trackRir,
    weightGoal: raw.weightGoal === null || ['lose', 'keep', 'gain', 'none'].includes(raw.weightGoal as string) ? (raw.weightGoal as Settings['weightGoal']) : d.weightGoal,
    joints: normalizeJoints(raw.joints),
    askedSwaps: Array.isArray(raw.askedSwaps) ? raw.askedSwaps.filter((x): x is string => typeof x === 'string') : [],
    never: Array.isArray(raw.never) ? raw.never.filter((x): x is string => typeof x === 'string') : BEFORE_CHOICE,
    perWeek: isNum(raw.perWeek) && raw.perWeek >= 1 && raw.perWeek <= 7 ? raw.perWeek : d.perWeek,
    // Checked against the exercise list when it is used (plans.ts).
    kept: isObj(raw.kept) ? (raw.kept as Settings['kept']) : {},
    // Settings from before the first start existed belong to someone who is already going.
    begun: typeof raw.begun === 'boolean' ? raw.begun : true,
    lastBackupAt: isNum(raw.lastBackupAt) ? raw.lastBackupAt : null,
  };
}

/**
 * Exercises from any app version: missing catalog exercises are added, the compound
 * flag is filled in, and first-version names are updated unless the owner renamed them.
 */
export function normalizeExercises(list: Exercise[]): Exercise[] {
  const catalog = new Map(defaultExercises().map((d) => [d.id, d]));
  const out = list.map((e) => {
    let x = e;
    if (x.compound === undefined && COMPOUND_IDS.has(x.id)) x = { ...x, compound: true };
    if (x.equipment === undefined) {
      // Once only: equipment from the catalog; barbell lifts move from the old +5 kg to +2.5 kg.
      const equipment = catalog.get(x.id)?.equipment ?? 'other';
      x = { ...x, equipment, ...(equipment === 'barbell' && x.incrementKg === 5 ? { incrementKg: 2.5 } : {}) };
    }
    if (x.perSide === undefined && catalog.get(x.id)?.perSide) x = { ...x, perSide: true };
    // One short-lived version gave cables a 5 kg step; back to 2.5 (owner, 26.12.2026).
    const { stack, ...rest } = x as Exercise & { stack?: boolean };
    if (stack !== undefined) x = { ...rest, ...(rest.incrementKg === 5 ? { incrementKg: 2.5 } : {}) };
    const renamed = OLD_NAMES[x.id] === x.name ? catalog.get(x.id)?.name : undefined;
    return renamed ? { ...x, name: renamed } : x;
  });
  const have = new Set(out.map((e) => e.id));
  return [...out, ...[...catalog.values()].filter((d) => !have.has(d.id))];
}

const ROLES = ['main', 'keep', 'rotate'];

/** A program as saved by this or an earlier version, or null. Before version 7 there was only A/B/C. */
export function validProgram(raw: unknown, known: Set<string>): Program | null {
  if (!isObj(raw) || !Array.isArray(raw.order) || !raw.order.length || !isObj(raw.days)) return null;
  const old = (isNum(raw.version) ? raw.version : 1) < PROGRAM_VERSION;
  if (!raw.order.every((d) => (old ? (DAY_TYPES as readonly unknown[]).includes(d) : isPlanDay(d))) || new Set(raw.order).size !== raw.order.length) return null;
  for (const day of old ? DAY_TYPES : (raw.order as string[])) {
    const slots = raw.days[day];
    if (!Array.isArray(slots)) return null;
    for (const sl of slots) {
      if (!isObj(sl) || !ROLES.includes(sl.role as string) || !Array.isArray(sl.options) || !sl.options.length) return null;
      for (const o of sl.options)
        if (!isObj(o) || !known.has(o.exerciseId as string) || !isNum(o.sets) || !isNum(o.repMin) || !isNum(o.repMax)) return null;
    }
  }
  if (raw.names !== undefined && (!isObj(raw.names) || Object.values(raw.names).some((n) => typeof n !== 'string'))) return null;
  return raw as unknown as Program;
}

/** The saved program, or the default full body A/B/C for the old Push/Pull/Legs (or anything broken). */
export function normalizeProgram(raw: unknown, exercises: Exercise[]): Program {
  const p = validProgram(raw, new Set(exercises.map((e) => e.id)));
  if (!p) return defaultProgram();
  const version = p.version ?? 1;
  if (version >= PROGRAM_VERSION) return p;
  const days = { ...p.days };
  if (version < 2) {
    // Version 2, once: a rotating core position at the end of each day (unless one is already there).
    const core = coreSlots();
    const coreIds = new Set(DAY_TYPES.flatMap((d) => core[d].options.map((o) => o.exerciseId)));
    for (const d of DAY_TYPES)
      if (!days[d].some((s) => s.options.some((o) => coreIds.has(o.exerciseId)))) days[d] = [...days[d], core[d]];
  }
  if (version < 3) for (const d of DAY_TYPES) days[d] = days[d].map(toV3);
  if (version < 4) for (const d of DAY_TYPES) days[d] = days[d].map(toV4);
  if (version < 5) toV5(days);
  if (version < 6) for (const d of DAY_TYPES) days[d] = days[d].map(toV6);
  days.a = toV7(days.a);
  return { ...p, version: PROGRAM_VERSION, days };
}

const OLD_ROWS = new Set(['t-bar-row', 'chest-supported-db-row', 'one-arm-db-row']);
const OLD_CORE_A = new Set(['cable-crunch', 'ab-wheel', 'decline-situp']);
const has = (s: Slot, ids: Set<string>) => s.options.some((o) => ids.has(o.exerciseId));

/** Version 3, once: the owner's gym and taste (21.12.2026). Untouched positions stay as they are. */
function toV3(slot: Slot): Slot {
  const v3 = v3Slots();
  const core = coreSlots();
  const ids = (sl: Slot) => sl.options.map((o) => o.exerciseId);
  // Positions to replace whole, keeping the owner's role where it still fits.
  const replace = (to: Slot): Slot => (slot.role === 'rotate' ? to : { role: slot.role, options: [to.options[0]] });
  if (has(slot, OLD_ROWS)) return replace(v3.row2);
  if (has(slot, new Set(['face-pull']))) return replace(v3.rearDelt);
  if (has(slot, OLD_CORE_A)) return replace(core.a);
  let options = slot.options.map((o) => (o.exerciseId === 'romanian-deadlift' ? { ...o, exerciseId: 'db-romanian-deadlift' } : o));
  if (options.some((o) => o.exerciseId === 'cable-fly')) {
    const rest = options.filter((o) => o.exerciseId !== 'cable-fly');
    options = rest.length ? rest : options.map((o) => ({ ...o, exerciseId: 'pec-deck' }));
  }
  if (slot.role === 'rotate' && ids(slot).includes('hanging-knee-raise') && !ids(slot).includes('heel-taps')) {
    const t = options[0];
    options = [...options, { exerciseId: 'heel-taps', sets: t.sets, repMin: t.repMin, repMax: t.repMax }];
  }
  return { ...slot, options };
}

/** Dropped in version 4 (docs/research/core.md), with what replaces each if nothing else is left. */
const V4_DROPPED: Record<string, string> = { 'russian-twist': 'side-bend', 'pallof-press': 'cable-woodchop', 'dead-bug': 'cable-woodchop' };

/** Version 4, once: core A is side bend, core B is woodchop. A position left with one exercise stops rotating. */
function toV4(slot: Slot): Slot {
  if (!slot.options.some((o) => o.exerciseId in V4_DROPPED)) return slot;
  const rest = slot.options.filter((o) => !(o.exerciseId in V4_DROPPED));
  const options = rest.length ? rest : [{ ...slot.options[0], exerciseId: V4_DROPPED[slot.options[0].exerciseId] }];
  return { role: slot.role === 'rotate' && options.length === 1 ? 'keep' : slot.role, options };
}

const CURLS = new Set(['biceps-curl', 'incline-db-curl', 'preacher-curl', 'cable-curl', 'hammer-curl']);

/** Version 5, once: the owner's picks from docs/research/nippard-tiers.md (22.12.2026). Targets and other edits stay. */
function toV5(days: Program['days']): void {
  const dayHas = (d: keyof Program['days'], id: string) => days[d].some((s) => has(s, new Set([id])));

  // A: one-arm cable lateral raise instead of dumbbells (B keeps dumbbells).
  if (!dayHas('a', 'cable-lateral-raise'))
    days.a = days.a.map((s) => ({
      ...s,
      options: s.options.map((o) => (o.exerciseId === 'lateral-raise' ? { ...o, exerciseId: 'cable-lateral-raise' } : o)),
    }));

  // B: machine chest press rotates with incline DB press.
  if (!dayHas('b', 'machine-chest-press'))
    days.b = days.b.map((s) => {
      const incline = s.options.find((o) => o.exerciseId === 'incline-db-press');
      if (!incline || s.role === 'main') return s;
      return { role: 'rotate', options: [...s.options, { ...incline, exerciseId: 'machine-chest-press' }] };
    });

  // C: no step-ups; triceps pushdown after the curls (or before the last position).
  days.c = days.c.map((s) => {
    if (!has(s, new Set(['step-up']))) return s;
    const rest = s.options.filter((o) => o.exerciseId !== 'step-up');
    const options = rest.length ? rest : [{ ...s.options[0], exerciseId: 'split-squat' }];
    return { role: s.role === 'rotate' && options.length === 1 ? 'keep' : s.role, options };
  });
  if (!dayHas('c', 'triceps-pushdown')) {
    const curl = days.c.findIndex((s) => has(s, CURLS));
    const at = curl >= 0 ? curl + 1 : Math.max(days.c.length - 1, 0);
    days.c = [...days.c.slice(0, at), v5Triceps(), ...days.c.slice(at)];
  }
}

/** Dropped in version 6, with what replaces each if nothing else is left. */
const V6_DROPPED: Record<string, string> = { 'reverse-pec-deck': 'cable-rear-delt-fly', 'split-squat': 'walking-lunge' };
const V6_SWAPPED: Record<string, string> = { 'cable-curl': 'face-away-cable-curl', 'lateral-raise': 'leaning-lateral-raise' };

/** Version 6, once: the owner's answers of 22.12.2026. Targets stay; a position left with one exercise stops rotating. */
function toV6(slot: Slot): Slot {
  if (!slot.options.some((o) => o.exerciseId in V6_DROPPED || o.exerciseId in V6_SWAPPED)) return slot;
  const kept = slot.options.filter((o) => !(o.exerciseId in V6_DROPPED));
  const options = (kept.length ? kept : [{ ...slot.options[0], exerciseId: V6_DROPPED[slot.options[0].exerciseId] }])
    .map((o) => ({ ...o, exerciseId: V6_SWAPPED[o.exerciseId] ?? o.exerciseId }))
    .filter((o, i, all) => all.findIndex((x) => x.exerciseId === o.exerciseId) === i);
  return { role: slot.role === 'rotate' && options.length === 1 ? 'keep' : slot.role, options };
}

/** Version 7, once: 45° back extension takes turns with side bend on day A (22.12.2026). */
function toV7(slots: Slot[]): Slot[] {
  if (slots.some((s) => has(s, new Set(['back-extension'])))) return slots;
  return slots.map((s) => {
    const bend = s.options.find((o) => o.exerciseId === 'side-bend');
    if (!bend || s.role === 'main') return s;
    return { role: 'rotate', options: [...s.options, { ...bend, exerciseId: 'back-extension' }] };
  });
}
