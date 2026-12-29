import { dateKey, formatTime, localToEpoch } from '../lib/dates';
import { e1rm } from '../domain/metrics';
import { OLD_NAMES } from '../domain/defaults';
import { findOption } from '../domain/program';
import { isSessionDay, type AppData, type Exercise, type ExerciseLog, type Session } from '../domain/types';

export const CSV_HEADER = ['session_id', 'date', 'time', 'day', 'exercise', 'set', 'kg', 'reps', 'e1rm', 'note', 'rir'] as const;
/** Columns an import needs; later ones (rir) are optional so older exports still import. */
const REQUIRED_COLUMNS = 10;

const round1 = (n: number) => String(Math.round(n * 10) / 10);

function cell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** One row per logged set. Date and time are local; the note sits on an exercise's first row. */
export function toCsv(data: AppData): string {
  const names = new Map(data.exercises.map((e) => [e.id, e.name]));
  const rows: string[][] = [[...CSV_HEADER]];
  const sessions = [...data.sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const s of sessions) {
    const d = new Date(s.startedAt);
    for (const ex of s.exercises) {
      let n = 0;
      for (const set of ex.sets) {
        if (!set.done || set.reps === null) continue;
        n++;
        const kg = set.kg ?? 0;
        rows.push([
          s.id, dateKey(d), formatTime(d), s.day, names.get(ex.exerciseId) ?? ex.exerciseId,
          String(n), String(kg), String(set.reps), round1(e1rm(kg, set.reps)), n === 1 ? ex.note : '',
          set.rir === undefined ? '' : String(set.rir),
        ]);
      }
    }
  }
  return rows.map((r) => r.map(cell).join(',')).join('\n') + '\n';
}

/** Minimal RFC 4180 parser: quotes, doubled quotes, commas and newlines inside quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

const slug = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';

/**
 * Rebuild sessions from CSV rows. Exercises are matched to the catalog by name
 * (case-insensitive); unknown names become new catalog entries. Targets come from
 * the current program, since the CSV does not carry them.
 */
export function fromCsv(text: string, data: AppData): { sessions: Session[]; newExercises: Exercise[] } {
  const [header, ...rows] = parseCsv(text);
  if (!header || CSV_HEADER.slice(0, REQUIRED_COLUMNS).some((h, i) => header[i]?.trim().toLowerCase() !== h))
    throw new Error(`The CSV header must start with: ${CSV_HEADER.slice(0, REQUIRED_COLUMNS).join(',')}`);

  const byName = new Map(data.exercises.map((e) => [e.name.toLowerCase(), e]));
  // A file from before an exercise was renamed.
  for (const e of data.exercises) {
    const old = OLD_NAMES[e.id]?.toLowerCase();
    if (old && !byName.has(old)) byName.set(old, e);
  }
  const ids = new Set(data.exercises.map((e) => e.id));
  const newExercises: Exercise[] = [];
  const sessions = new Map<string, Session>();

  rows.forEach((r, i) => {
    const line = i + 2;
    const [id, date, time, day, name, , kgS, repsS, , note = '', rirS = ''] = r;
    const rir = /^[0-3]$/.test(rirS.trim()) ? Number(rirS) : undefined;
    const kg = Number(kgS);
    const reps = Number(repsS);
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{1,2}:\d{2}$/.test(time) || !isSessionDay(day) || !name?.trim()
      || kgS === '' || !Number.isFinite(kg) || !Number.isInteger(reps) || reps < 0)
      throw new Error(`Line ${line} of the CSV is not valid.`);

    let ex = byName.get(name.trim().toLowerCase());
    if (!ex) {
      let newId = slug(name);
      for (let k = 2; ids.has(newId); k++) newId = `${slug(name)}-${k}`;
      ex = { id: newId, name: name.trim(), region: 'upper', incrementKg: 2.5 };
      ids.add(newId);
      byName.set(name.trim().toLowerCase(), ex);
      newExercises.push(ex);
    }

    let s = sessions.get(id);
    if (!s) {
      const t = localToEpoch(date, time);
      const own = data.program.names?.[day];
      s = { id, day, ...(own ? { name: own } : {}), startedAt: t, updatedAt: t, deload: false, exercises: [] };
      sessions.set(id, s);
    }
    let log: ExerciseLog | undefined = s.exercises.find((e) => e.exerciseId === ex.id);
    if (!log) {
      const o = findOption(data.program, s.day, ex.id);
      log = { exerciseId: ex.id, target: o ? { sets: o.sets, repMin: o.repMin, repMax: o.repMax } : null, sets: [], note: '' };
      s.exercises.push(log);
    }
    if (note) log.note = note;
    log.sets.push({ kg, reps, done: true, doneAt: s.startedAt, ...(rir === undefined ? {} : { rir }) });
  });

  return { sessions: [...sessions.values()], newExercises };
}
