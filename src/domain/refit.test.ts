import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { defaultExercises, defaultProgram, defaultSettings } from './defaults';
import { AREAS, forgetJoint, loadOn, noteJoint, normalizeJoints, tooMuch } from './joints';
import { startSession } from './sessionBuilder';
import { applyRefit, refit, standInsFor } from './standIn';
import { log, session, sets } from './testkit';
import { DAY_TYPES, type AppData, type Area } from './types';

const NOW = Date.parse('2026-02-01T10:00:00Z');
const make = (): AppData => ({ exercises: defaultExercises(), program: defaultProgram(), sessions: [], settings: defaultSettings(), bodyweight: [] });
const combos: Area[][] = [...AREAS.map((a) => [a]), ['knee', 'shoulder'], ['back', 'wrist']];

describe('refit', () => {
  it('leaves nothing that loads a sore spot a lot, repeats nothing, and fills every place it can', () => {
    for (const day of DAY_TYPES) for (const sore of combos) {
      const d = make();
      const s = startSession(d, day, NOW, 'now');
      const items = refit(s, d, sore);
      const next = applyRefit(s, d, items, sore);
      const ids = next.exercises.map((l) => l.exerciseId);
      expect(ids.filter((id) => tooMuch(id, sore, {})), `${day} ${sore}`).toEqual([]);
      expect(new Set(ids).size).toBe(ids.length);
      expect(next.exercises.length).toBe(s.exercises.length - items.filter((i) => i.state === 'out').length);
      if (process.env.SHOW) console.log(`${day} ${sore}: ` + items.filter((i) => i.state !== 'same').map((i) => `${s.exercises[i.index].exerciseId} > ${i.ex?.id ?? 'OUT'}${i.state === 'other' ? '*' : ''}`).join(', '));
    }
  });

  it('changes nothing when nothing hurts', () => {
    const d = make();
    expect(refit(startSession(d, 'a', NOW, 'now'), d, []).every((i) => i.state === 'same')).toBe(true);
  });

  it('keeps leg extension for a sore knee, and offers it instead of a squat', () => {
    const d = make();
    const s = session('b', '2026-02-01T10:00:00Z', [log('squat', sets('80', '80', '80')), log('leg-curl', sets('40'))]);
    expect(refit(s, d, ['knee'])[0].ex?.id).toMatch(/leg-extension|leg-press/);
    expect(refit(session('a', '2026-02-01T10:00:00Z', [log('leg-extension', sets('40'))]), d, ['knee'])[0].state).toBe('same');
  });

  it('never touches logged sets, and gives the stand-in the sets left', () => {
    const d = make();
    const s = session('a', '2026-02-01T10:00:00Z', [log('bench-press', sets('60x9', '60', '60')), log('squat', sets('80x5'))]);
    const next = applyRefit(s, d, refit(s, d, ['wrist', 'knee']), ['wrist', 'knee']);
    expect(next.exercises[0].sets).toEqual([s.exercises[0].sets[0]]);
    expect(next.exercises[1]).toMatchObject({ insteadOf: 'bench-press' });
    expect(next.exercises[1].sets).toHaveLength(2);
    expect(next.exercises[2]).toEqual(s.exercises[1]);
  });

  it('respects what the owner put back, and what they said hurts or is fine', () => {
    const d = make();
    const s = startSession(d, 'b', NOW, 'now');
    expect(refit(s, d, ['knee'], new Set(['squat']))[0].state).toBe('same');
    d.settings.joints = noteJoint(noteJoint({}, 'knee', 'squat', 'fine'), 'knee', 'leg-curl', 'hurts');
    const items = refit(s, d, ['knee']);
    expect(items[0].state).toBe('same');
    expect(items[s.exercises.findIndex((l) => l.exerciseId === 'leg-curl')].state).not.toBe('same');
    expect(items.some((i) => i.ex?.id === 'leg-curl')).toBe(false);
  });

  it('forgets a note, and only that one', () => {
    const two = noteJoint(noteJoint(noteJoint({}, 'knee', 'squat', 'fine'), 'knee', 'leg-curl', 'hurts'), 'hip', 'squat', 'hurts');
    const one = forgetJoint(two, 'knee', 'leg-curl');
    expect(one).toEqual({ knee: { squat: 'fine' }, hip: { squat: 'hurts' } });
    expect(forgetJoint(one, 'knee', 'squat')).toEqual({ hip: { squat: 'hurts' } });
    expect(loadOn('leg-curl', 'knee', one)).toBe(1);
  });

  it('a swap during the workout still avoids the sore spot', () => {
    const d = make();
    const s = { ...startSession(d, 'a', NOW, 'now'), sore: ['wrist'] as Area[] };
    expect(standInsFor('incline-db-press', s, d).some((e) => tooMuch(e.id, ['wrist'], {}))).toBe(false);
  });

  it('knows the load of every exercise it can offer', () => {
    const d = make();
    for (const day of DAY_TYPES) for (const slot of d.program.days[day]) for (const o of slot.options) expect(loadOn(o.exerciseId, 'knee', {}), o.exerciseId).not.toBeNull();
    for (const e of refitPool(d)) expect(loadOn(e, 'knee', {}), e).not.toBeNull();
  });

  it('keeps notes and sore spots in a backup, and drops malformed ones', () => {
    const d = make();
    d.settings.joints = noteJoint({}, 'knee', 'leg-extension', 'fine');
    d.sessions.push({ ...startSession(d, 'a', NOW, 'now'), sore: ['knee'] });
    const back = parseBackupJson(toBackupJson(d, NOW));
    expect(back.settings.joints).toEqual(d.settings.joints);
    expect(back.sessions[0].sore).toEqual(['knee']);
    expect(normalizeJoints({ knee: { a: 'fine', b: 3 }, nose: { a: 'fine' }, hip: null })).toEqual({ knee: { a: 'fine' } });
  });
});

/** Every exercise offered as a stand-in for something in the program. */
function refitPool(d: AppData): string[] {
  const out = new Set<string>();
  for (const e of d.exercises) for (const x of standInsFor(e.id, session('a', '2026-02-01T10:00:00Z', []), d)) out.add(x.id);
  return [...out];
}
