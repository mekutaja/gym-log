import { normalizeExercises, normalizeSettings } from '../domain/migrate';
import { DAY_TYPES, type AppData, type BodyweightEntry, type DayType, type Exercise, type Session, type SetEntry } from '../domain/types';

export const BACKUP_FORMAT = 'gym-log-backup';
export const BACKUP_VERSION = 1;

export class BackupError extends Error {}

export function toBackupJson(data: AppData, now: number): string {
  return JSON.stringify(
    { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), data },
    null,
    1,
  );
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);
const isDay = (v: unknown): v is DayType => DAY_TYPES.includes(v as DayType);

function fail(msg: string): never {
  throw new BackupError(msg);
}

function checkExercise(e: unknown, i: number): Exercise {
  if (!isObj(e) || typeof e.id !== 'string' || typeof e.name !== 'string' || (e.region !== 'upper' && e.region !== 'lower') || !isNum(e.incrementKg))
    fail(`Exercise ${i + 1} is malformed.`);
  return e as unknown as Exercise;
}

function checkSet(s: unknown): s is SetEntry {
  return isObj(s) && isNumOrNull(s.kg) && isNumOrNull(s.reps) && typeof s.done === 'boolean';
}

function checkSession(s: unknown, i: number, known: Set<string>): Session {
  const where = `Session ${i + 1}`;
  if (!isObj(s) || typeof s.id !== 'string' || !isDay(s.day) || !isNum(s.startedAt) || !isNum(s.updatedAt) || !Array.isArray(s.exercises))
    fail(`${where} is malformed.`);
  for (const e of s.exercises as unknown[]) {
    if (!isObj(e) || typeof e.exerciseId !== 'string' || !Array.isArray(e.sets) || typeof e.note !== 'string')
      fail(`${where} has a malformed exercise.`);
    if (!known.has(e.exerciseId)) fail(`${where} refers to an unknown exercise "${e.exerciseId}".`);
    if (!(e.sets as unknown[]).every(checkSet)) fail(`${where} has a malformed set in "${e.exerciseId}".`);
  }
  return { deload: false, ...s } as unknown as Session;
}

/** Parse and validate a backup. All or nothing: throws BackupError with a readable reason. */
export function parseBackupJson(text: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    fail('This file is not valid JSON.');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) fail('This is not a gym-log backup file.');
  if (!isNum(raw.version) || raw.version > BACKUP_VERSION) fail('This backup comes from a newer version of the app. Update the app first.');
  const d = raw.data;
  if (!isObj(d) || !Array.isArray(d.exercises) || !Array.isArray(d.sessions) || !isObj(d.program) || !isObj(d.settings))
    fail('The backup is missing parts.');

  const exercises = d.exercises.map(checkExercise);
  const known = new Set(exercises.map((e) => e.id));

  const program = d.program;
  if (!Array.isArray(program.order) || !program.order.every(isDay) || !isObj(program.days)) fail('The program is malformed.');
  for (const day of DAY_TYPES) {
    const slots = (program.days as Record<string, unknown>)[day];
    if (!Array.isArray(slots)) fail(`The ${day} day is missing.`);
    for (const sl of slots)
      if (!isObj(sl) || !known.has(sl.exerciseId as string) || !isNum(sl.sets) || !isNum(sl.repMin) || !isNum(sl.repMax))
        fail(`The ${day} day has a malformed exercise.`);
  }

  const settings = normalizeSettings(d.settings);

  const bodyweight: BodyweightEntry[] = [];
  if (d.bodyweight !== undefined) {
    if (!Array.isArray(d.bodyweight)) fail('The bodyweight log is malformed.');
    for (const e of d.bodyweight) {
      if (!isObj(e) || typeof e.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !isNum(e.kg)) fail('The bodyweight log is malformed.');
      bodyweight.push({ date: e.date, kg: e.kg });
    }
  }

  const sessions = d.sessions.map((s, i) => checkSession(s, i, known));
  return { exercises: normalizeExercises(exercises), program: program as unknown as AppData['program'], sessions, settings, bodyweight };
}
