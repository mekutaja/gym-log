import { COMPOUND_IDS, defaultSettings } from './defaults';
import type { Exercise, Settings } from './types';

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

/** Exercises saved before the compound flag existed get it from the default list. */
export function normalizeExercises(list: Exercise[]): Exercise[] {
  return list.map((e) => (e.compound === undefined && COMPOUND_IDS.has(e.id) ? { ...e, compound: true } : e));
}
