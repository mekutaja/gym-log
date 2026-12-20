import { COMPOUND_IDS, OLD_NAMES, PROGRAM_VERSION, coreSlots, defaultExercises, defaultProgram, defaultSettings } from './defaults';
import { DAY_TYPES, type Exercise, type Program, type Settings } from './types';

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Settings from any app version (or a backup) into the current shape. */
export function normalizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const rest = isObj(raw.restSec) && isNum(raw.restSec.compound) && isNum(raw.restSec.isolation)
    ? { compound: raw.restSec.compound, isolation: raw.restSec.isolation }
    : d.restSec; // the old per-day rest is replaced by the new defaults
  return {
    restSec: rest,
    deloadWeeks: Array.isArray(raw.deloadWeeks) ? raw.deloadWeeks.filter((w): w is string => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w)) : d.deloadWeeks,
    deloadDismissedWeek: typeof raw.deloadDismissedWeek === 'string' ? raw.deloadDismissedWeek : null,
    trackRir: typeof raw.trackRir === 'boolean' ? raw.trackRir : d.trackRir,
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
    const renamed = OLD_NAMES[x.id] === x.name ? catalog.get(x.id)?.name : undefined;
    return renamed ? { ...x, name: renamed } : x;
  });
  const have = new Set(out.map((e) => e.id));
  return [...out, ...[...catalog.values()].filter((d) => !have.has(d.id))];
}

const ROLES = ['main', 'keep', 'rotate'];

/** A full body A/B/C program as saved by this version, or null. */
function validProgram(raw: unknown, known: Set<string>): Program | null {
  if (!isObj(raw) || !Array.isArray(raw.order) || !raw.order.length || !isObj(raw.days)) return null;
  if (!raw.order.every((d) => DAY_TYPES.includes(d))) return null;
  for (const day of DAY_TYPES) {
    const slots = raw.days[day];
    if (!Array.isArray(slots)) return null;
    for (const sl of slots) {
      if (!isObj(sl) || !ROLES.includes(sl.role as string) || !Array.isArray(sl.options) || !sl.options.length) return null;
      for (const o of sl.options)
        if (!isObj(o) || !known.has(o.exerciseId as string) || !isNum(o.sets) || !isNum(o.repMin) || !isNum(o.repMax)) return null;
    }
  }
  return raw as unknown as Program;
}

/** The saved program, or the default full body A/B/C for the old Push/Pull/Legs (or anything broken). */
export function normalizeProgram(raw: unknown, exercises: Exercise[]): Program {
  const p = validProgram(raw, new Set(exercises.map((e) => e.id)));
  if (!p) return defaultProgram();
  if ((p.version ?? 1) >= PROGRAM_VERSION) return p;
  // Version 2, once: a rotating core position at the end of each day (unless one is already there).
  const core = coreSlots();
  const coreIds = new Set(DAY_TYPES.flatMap((d) => core[d].options.map((o) => o.exerciseId)));
  const days = { ...p.days };
  for (const d of DAY_TYPES)
    if (!days[d].some((s) => s.options.some((o) => coreIds.has(o.exerciseId)))) days[d] = [...days[d], core[d]];
  return { ...p, version: PROGRAM_VERSION, days };
}
