import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { defaultData } from '../domain/defaults';
import { log, session, sets } from '../domain/testkit';
import { deleteSession, loadAll, openDb, replaceAll, saveMeta, saveSession } from './db';

let n = 0;
const fresh = () => openDb(`test-${++n}`);

describe('IndexedDB store', () => {
  it('starts with the default program and no sessions', async () => {
    const db = await fresh();
    expect(await loadAll(db)).toEqual(defaultData());
  });

  it('saves, updates and deletes sessions; they survive reopening', async () => {
    const name = `test-${++n}`;
    let db = await openDb(name);
    const s = session('a', '2026-12-08T17:00Z', [log('bench-press', sets('60x10'))]);
    await saveSession(db, s);
    await saveSession(db, { ...s, exercises: [log('bench-press', sets('60x10', '60x9'))] });
    const other = session('b', '2026-12-09T17:00Z');
    await saveSession(db, other);
    await deleteSession(db, other.id);
    db.close();
    db = await openDb(name);
    const data = await loadAll(db);
    expect(data.sessions).toHaveLength(1);
    expect(data.sessions[0].exercises[0].sets).toHaveLength(2);
  });

  it('saves program, catalog and settings', async () => {
    const db = await fresh();
    const d = defaultData();
    d.program.order = ['c', 'a', 'b'];
    d.settings.restSec.compound = 180;
    await saveMeta(db, 'program', d.program);
    await saveMeta(db, 'settings', d.settings);
    const out = await loadAll(db);
    expect(out.program.order).toEqual(['c', 'a', 'b']);
    expect(out.settings.restSec.compound).toBe(180);
  });

  it('upgrades a saved Push/Pull/Legs program to full body A/B/C, keeping old workouts', async () => {
    const db = await fresh();
    const old = { order: ['push', 'pull', 'legs'], days: { push: [{ exerciseId: 'bench-press', sets: 3, repMin: 6, repMax: 10 }], pull: [], legs: [] } };
    await saveMeta(db, 'program', old as never);
    await saveSession(db, session('push', '2026-12-01T10:00Z'));
    const out = await loadAll(db);
    expect(out.program.order).toEqual(['a', 'b', 'c']);
    expect(out.sessions[0].day).toBe('push');
  });

  it('replaces everything atomically (import)', async () => {
    const db = await fresh();
    await saveSession(db, session('a', '2026-12-01T10:00Z'));
    const d = defaultData();
    d.sessions = [session('c', '2026-12-02T10:00Z'), session('b', '2026-12-03T10:00Z')];
    await replaceAll(db, d);
    const out = await loadAll(db);
    expect(out.sessions.map((s) => s.day).sort()).toEqual(['b', 'c']);
  });
});
