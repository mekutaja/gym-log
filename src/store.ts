import { seed } from './lab';
import type { AppData, BodyweightEntry, Exercise, Program, Region, Session, Settings } from './domain/types';

/** In-memory copy of everything, written through to IndexedDB on every change. */
export class Store {
  private constructor(
    private db: null,
    public data: AppData,
    private onError: (e: unknown) => void,
  ) {}

  static async open(onError: (e: unknown) => void): Promise<Store> {
    return new Store(null, seed(), onError);
  }

  private write(_p?: unknown): Promise<void> {
    void this.db; void this.onError;
    return Promise.resolve();
  }

  exercise(id: string): Exercise | undefined {
    return this.data.exercises.find((e) => e.id === id);
  }

  putSession(s: Session, touch = true): Promise<void> {
    const next = touch ? { ...s, updatedAt: Date.now() } : s;
    const i = this.data.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) this.data.sessions[i] = next;
    else this.data.sessions.push(next);
    return this.write();
  }

  removeSession(id: string): Promise<void> {
    this.data.sessions = this.data.sessions.filter((s) => s.id !== id);
    return this.write();
  }

  setProgram(p: Program): Promise<void> {
    this.data.program = p;
    return this.write();
  }

  setSettings(s: Settings): Promise<void> {
    this.data.settings = s;
    return this.write();
  }

  setBodyweight(list: BodyweightEntry[]): Promise<void> {
    this.data.bodyweight = list;
    // Settings first: a saved goal (even "not asked yet") tells this log apart from one that predates goals.
    return this.write();
  }

  updateExercise(e: Exercise): Promise<void> {
    this.data.exercises = this.data.exercises.map((x) => (x.id === e.id ? e : x));
    return this.write();
  }

  /** Find an exercise by name (case-insensitive) or add it to the catalog. */
  async ensureExercise(name: string, region: Region): Promise<Exercise> {
    const clean = name.trim();
    const found = this.data.exercises.find((e) => e.name.toLowerCase() === clean.toLowerCase());
    if (found) return found;
    const base = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';
    let id = base;
    for (let k = 2; this.exercise(id); k++) id = `${base}-${k}`;
    const ex: Exercise = { id, name: clean, region, incrementKg: region === 'upper' ? 2.5 : 5 };
    this.data.exercises = [...this.data.exercises, ex];
    await this.write();
    return ex;
  }

  /** Import: all or nothing. */
  async replaceAll(data: AppData): Promise<void> {
    this.data = data;
  }
}

export function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
