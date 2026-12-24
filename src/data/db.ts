import { defaultData } from '../domain/defaults';
import { normalizeExercises, normalizeProgram, normalizeSettings } from '../domain/migrate';
import type { AppData, BodyweightEntry, Exercise, Program, Session, Settings } from '../domain/types';

const VERSION = 1;
const SESSIONS = 'sessions';
const META = 'meta';

type MetaKey = 'exercises' | 'program' | 'settings' | 'bodyweight';
type MetaValue = { exercises: Exercise[]; program: Program; settings: Settings; bodyweight: BodyweightEntry[] };

const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });

export function openDb(name = 'gym-log'): Promise<IDBDatabase> {
  const r = indexedDB.open(name, VERSION);
  r.onupgradeneeded = () => {
    const db = r.result;
    if (!db.objectStoreNames.contains(SESSIONS)) db.createObjectStore(SESSIONS, { keyPath: 'id' });
    if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
  };
  return req(r);
}

/** Everything, with defaults for anything never saved. */
export async function loadAll(db: IDBDatabase): Promise<AppData> {
  const tx = db.transaction([SESSIONS, META], 'readonly');
  const meta = tx.objectStore(META);
  const [sessions, exercises, program, settings, bodyweight] = await Promise.all([
    req(tx.objectStore(SESSIONS).getAll() as IDBRequest<Session[]>),
    req(meta.get('exercises') as IDBRequest<Exercise[] | undefined>),
    req(meta.get('program') as IDBRequest<unknown>),
    req(meta.get('settings') as IDBRequest<unknown>),
    req(meta.get('bodyweight') as IDBRequest<BodyweightEntry[] | undefined>),
  ]);
  const d = defaultData();
  const ex = exercises ? normalizeExercises(exercises) : d.exercises;
  return {
    exercises: ex,
    program: program ? normalizeProgram(program, ex) : d.program,
    // Anything saved means the app was used before, even if settings never were.
    settings: normalizeSettings(settings ?? (sessions.length || exercises || program || bodyweight ? {} : undefined), Array.isArray(bodyweight) && bodyweight.length > 0),
    sessions: sessions.sort((a, b) => a.startedAt - b.startedAt),
    bodyweight: bodyweight ?? [],
  };
}

/** Each change is written straight away, so closing the app mid-set loses nothing. */
export async function saveSession(db: IDBDatabase, s: Session): Promise<void> {
  const tx = db.transaction(SESSIONS, 'readwrite');
  tx.objectStore(SESSIONS).put(s);
  await done(tx);
}

export async function deleteSession(db: IDBDatabase, id: string): Promise<void> {
  const tx = db.transaction(SESSIONS, 'readwrite');
  tx.objectStore(SESSIONS).delete(id);
  await done(tx);
}

export async function saveMeta<K extends MetaKey>(db: IDBDatabase, key: K, value: MetaValue[K]): Promise<void> {
  const tx = db.transaction(META, 'readwrite');
  tx.objectStore(META).put(value, key);
  await done(tx);
}

/** Replace all data in one transaction: an import either fully lands or changes nothing. */
export async function replaceAll(db: IDBDatabase, data: AppData): Promise<void> {
  const tx = db.transaction([SESSIONS, META], 'readwrite');
  const sessions = tx.objectStore(SESSIONS);
  const meta = tx.objectStore(META);
  sessions.clear();
  for (const s of data.sessions) sessions.put(s);
  meta.put(data.exercises, 'exercises');
  meta.put(data.program, 'program');
  meta.put(data.settings, 'settings');
  meta.put(data.bodyweight, 'bodyweight');
  await done(tx);
}
