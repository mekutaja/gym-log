import { deleteSession, loadAll, openDb, replaceAll, saveMeta, saveSession } from './data/db';
import { staleSessions } from './domain/today';
import { isOwn } from './domain/defaults';
import { workOf, type Muscle } from './domain/muscles';
import { saidMove } from './domain/ownMoves';
import type { AppData, BodyweightEntry, Exercise, Program, Region, Session, Settings } from './domain/types';

/** In-memory copy of everything, written through to IndexedDB on every change. */
export class Store {
  private constructor(
    private db: IDBDatabase,
    public data: AppData,
    private onError: (e: unknown) => void,
  ) {}

  static async open(onError: (e: unknown) => void): Promise<Store> {
    const db = await openDb();
    const store = new Store(db, await loadAll(db), onError);
    // Quietly close workouts left open (no Finish tap) more than 12 h ago.
    for (const s of staleSessions(store.data.sessions, Date.now())) {
      const last = Math.max(s.startedAt, ...s.exercises.flatMap((e) => e.sets.map((x) => x.doneAt ?? 0)));
      await store.putSession({ ...s, finishedAt: last }, false);
    }
    return store;
  }

  private write(p: Promise<void>): Promise<void> {
    return p.catch((e) => this.onError(e));
  }

  exercise(id: string): Exercise | undefined {
    return this.data.exercises.find((e) => e.id === id);
  }

  putSession(s: Session, touch = true): Promise<void> {
    const next = touch ? { ...s, updatedAt: Date.now() } : s;
    const i = this.data.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) this.data.sessions[i] = next;
    else this.data.sessions.push(next);
    return this.write(saveSession(this.db, next));
  }

  removeSession(id: string): Promise<void> {
    this.data.sessions = this.data.sessions.filter((s) => s.id !== id);
    return this.write(deleteSession(this.db, id));
  }

  setProgram(p: Program): Promise<void> {
    this.data.program = p;
    return this.write(saveMeta(this.db, 'program', p));
  }

  setSettings(s: Settings): Promise<void> {
    this.data.settings = s;
    return this.write(saveMeta(this.db, 'settings', s));
  }

  setBodyweight(list: BodyweightEntry[]): Promise<void> {
    this.data.bodyweight = list;
    // Settings first: a saved goal (even "not asked yet") tells this log apart from one that predates goals.
    return this.write(saveMeta(this.db, 'settings', this.data.settings).then(() => saveMeta(this.db, 'bodyweight', list)));
  }

  updateExercise(e: Exercise): Promise<void> {
    this.data.exercises = this.data.exercises.map((x) => (x.id === e.id ? e : x));
    return this.write(saveMeta(this.db, 'exercises', this.data.exercises));
  }

  /** Find an exercise by name (case-insensitive) or add it to the catalog. */
  async ensureExercise(name: string, region: Region, muscle?: Muscle, move?: string): Promise<Exercise> {
    const clean = name.trim();
    const found = this.data.exercises.find((e) => e.name.toLowerCase() === clean.toLowerCase());
    if (found) {
      // Added earlier without a muscle, or without how it moves: now it has them. Built-in ones are left as they are.
      if (!isOwn(found)) return found;
      if (muscle && !workOf(found.id, [found])) await this.updateExercise({ ...found, muscle, move });
      else if (move && found.muscle === muscle && !saidMove(found)) await this.updateExercise({ ...found, move });
      return this.exercise(found.id)!;
    }
    const base = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';
    let id = base;
    for (let k = 2; this.exercise(id); k++) id = `${base}-${k}`;
    const ex: Exercise = { id, name: clean, region, incrementKg: region === 'upper' ? 2.5 : 5, ...(muscle ? { muscle, ...(move ? { move } : {}) } : {}) };
    this.data.exercises = [...this.data.exercises, ex];
    await this.write(saveMeta(this.db, 'exercises', this.data.exercises));
    return ex;
  }

  /** Import: all or nothing. */
  async replaceAll(data: AppData): Promise<void> {
    await replaceAll(this.db, data); // let errors reach the caller
    this.data = data;
  }
}

export function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
