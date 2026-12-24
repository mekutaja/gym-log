import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { fromCsv, toCsv } from '../data/csv';
import { defaultData } from './defaults';
import { fitTo } from './fit';
import { BEFORE_CHOICE, normalizeProgram, normalizeSettings } from './migrate';
import { EXERCISE_MUSCLES } from './muscles';
import { PLANS } from './plans';
import { canReplace, replaceInProgram, replacements } from './replace';
import { nextDay } from './rotation';
import { startSession } from './sessionBuilder';
import { applyRefit, refit, standInsFor } from './standIn';
import { summarize } from './records';
import { log, session, sets } from './testkit';
import type { AppData } from './types';

const NOW = Date.parse('2026-02-04T10:00:00Z');
const withPlan = (id: string): AppData => ({ ...defaultData(), program: PLANS.find((p) => p.id === id)!.program() });

describe('plans', () => {
  it.each(PLANS.map((p) => p.id))('%s: every day starts, fits, swaps, comes next in turn and survives a backup', (id) => {
    const d = withPlan(id);
    const { order } = d.program;
    order.forEach((day, i) => {
      const s = startSession(d, day, NOW, `t${i}`);
      const ids = s.exercises.map((l) => l.exerciseId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((x) => EXERCISE_MUSCLES[x] && d.exercises.some((e) => e.id === x)), ids.join()).toBe(true);
      expect(fitTo(s, d, 20, NOW).exercises.length).toBeLessThanOrEqual(ids.length);
      const hurt = applyRefit(s, d, refit(s, d, ['knee']), ['knee']);
      expect(hurt.exercises.length).toBeLessThanOrEqual(ids.length);
      expect(summarize(s, []).done).toBe(0);
      if (ids.length) {
        const to = replacements(d, day, ids[0])[0];
        expect(canReplace(d.program, day, ids[0], to.ex.id)).toBe(true);
        expect(replaceInProgram(d.program, day, ids[0], to.ex.id, to).days[day][0].options[0].exerciseId).toBe(to.ex.id);
      }
      const logged = session(day, '2026-02-01T10:00:00Z', [log('squat', sets('60x8'))]);
      expect(nextDay([logged], order)).toBe(order[(i + 1) % order.length]);
      const back = parseBackupJson(toBackupJson({ ...d, sessions: [logged] }, NOW));
      expect(back.program).toEqual(d.program);
      expect(back.sessions).toEqual([logged]);
      expect(fromCsv(toCsv({ ...d, sessions: [logged] }), d).sessions[0].day).toBe(day);
    });
  });

  it('a workout from another plan stays in history and the new plan starts at its first day', () => {
    const d = withPlan('ul');
    const old = session('c', '2026-02-01T10:00:00Z', [log('squat', sets('60x8'))]);
    expect(nextDay([old], d.program.order)).toBe('upper');
    expect(canReplace(d.program, 'c', 'squat', 'hack-squat')).toBe(false);
    expect(canReplace(defaultData().program, 'push', 'bench-press', 'pec-deck')).toBe(false);
  });

  it('a broken plan falls back instead of crashing', () => {
    const d = withPlan('ul');
    for (const bad of [{ ...d.program, order: ['upper', 'nose'] }, { ...d.program, days: { upper: [] } }, { ...d.program, order: ['upper', 'upper'] }, { order: ['upper'], days: { upper: d.program.days.upper } }])
      expect(normalizeProgram(bad, d.exercises)).toEqual(defaultData().program);
  });
});

describe('what is never offered', () => {
  it('stays as it was on phones from before it was a choice; new phones start open, with the plan to pick', () => {
    expect(normalizeSettings({ trackRir: true })).toMatchObject({ never: BEFORE_CHOICE, begun: true, perWeek: 3 });
    expect(normalizeSettings(undefined)).toMatchObject({ never: [], begun: false });
    const mine = { ...defaultData().settings, never: ['squat'], perWeek: 4, begun: true };
    expect(normalizeSettings(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
    expect(normalizeSettings({ never: [1, 'squat'], perWeek: 99 })).toMatchObject({ never: ['squat'], perWeek: 3 });
  });

  it('is never offered', () => {
    const d = defaultData();
    const s = session('b', '2026-02-04T10:00:00Z', [log('squat', sets('60'))]);
    const first = standInsFor('squat', s, d)[0].id;
    d.settings.never = [first];
    expect(standInsFor('squat', s, d).map((e) => e.id)).not.toContain(first);
  });
});
