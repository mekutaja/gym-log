import { describe, expect, it } from 'vitest';
import { defaultData } from '../domain/defaults';
import { log, session, sets } from '../domain/testkit';
import { BackupError, parseBackupJson, toBackupJson } from './backup';

function sample() {
  const data = defaultData();
  data.sessions = [session('push', '2026-12-08T17:00Z', [{ ...log('bench-press', sets('60x10', '60x9')), note: 'wrist felt off' }])];
  return data;
}

describe('JSON backup', () => {
  it('round-trips everything', () => {
    const data = sample();
    const text = toBackupJson(data, Date.parse('2026-12-18T10:00Z'));
    expect(JSON.parse(text)).toMatchObject({ format: 'gym-log-backup', version: 1, exportedAt: '2026-12-18T10:00:00.000Z' });
    expect(parseBackupJson(text)).toEqual(data);
  });

  it('restores bodyweight, and upgrades backups from before it and the new settings existed', () => {
    const data = sample();
    data.bodyweight = [{ date: '2026-12-10', kg: 82.5 }];
    expect(parseBackupJson(toBackupJson(data, 0)).bodyweight).toEqual(data.bodyweight);
    const raw = JSON.parse(toBackupJson(sample(), 0));
    delete raw.data.bodyweight;
    raw.data.settings = { restSec: { push: 90, pull: 90, legs: 120 }, deloadAnchor: null, lastBackupAt: null };
    const out = parseBackupJson(JSON.stringify(raw));
    expect(out.bodyweight).toEqual([]);
    expect(out.settings.restSec).toEqual({ compound: 150, isolation: 90 });
  });

  it('rejects files that are not a gym-log backup, with a readable reason', () => {
    expect(() => parseBackupJson('not json')).toThrow(BackupError);
    expect(() => parseBackupJson('{"hello":1}')).toThrow(/not a gym-log backup/i);
    expect(() => parseBackupJson(JSON.stringify({ format: 'gym-log-backup', version: 99, data: {} }))).toThrow(/newer version/i);
  });

  it('rejects a backup with broken sessions instead of importing half of it', () => {
    const raw = JSON.parse(toBackupJson(sample(), 0));
    raw.data.sessions[0].exercises[0].sets[0].reps = 'ten';
    expect(() => parseBackupJson(JSON.stringify(raw))).toThrow(/session 1/i);
  });

  it('rejects sessions that point at unknown exercises', () => {
    const raw = JSON.parse(toBackupJson(sample(), 0));
    raw.data.sessions[0].exercises[0].exerciseId = 'ghost';
    expect(() => parseBackupJson(JSON.stringify(raw))).toThrow(/unknown exercise/i);
  });
});
