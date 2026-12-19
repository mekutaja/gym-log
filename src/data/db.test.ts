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
    const s = session('push', '2026-12-08T17:00Z', [log('bench-press', sets('60x10'))]);
    await saveSession(db, s);
    await saveSession(db, { ...s, exercises: [log('bench-press', sets('60x10', '60x9'))] });
    const other = session('pull', '2026-12-09T17:00Z');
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
    d.program.order = ['legs', 'push', 'pull'];
    d.settings.restSec.compound = 180;
    await saveMeta(db, 'program', d.program);
    await saveMeta(db, 'settings', d.settings);
    const out = await loadAll(db);
    expect(out.program.order).toEqual(['legs', 'push', 'pull']);
    expect(out.settings.restSec.compound).toBe(180);
  });

  it('replaces everything atomically (import)', async () => {
    const db = await fresh();
    await saveSession(db, session('push', '2026-12-01T10:00Z'));
    const d = defaultData();
    d.sessions = [session('legs', '2026-12-02T10:00Z'), session('pull', '2026-12-03T10:00Z')];
    await replaceAll(db, d);
    const out = await loadAll(db);
    expect(out.sessions.map((s) => s.day).sort()).toEqual(['legs', 'pull']);
  });
});
