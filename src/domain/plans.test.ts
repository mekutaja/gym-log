import { describe, expect, it } from 'vitest';
import { parseBackupJson, toBackupJson } from '../data/backup';
import { fromCsv, toCsv } from '../data/csv';
import { defaultData } from './defaults';
import { fitTo } from './fit';
import { BEFORE_CHOICE, normalizeProgram, normalizeSettings } from './migrate';
import { EXERCISE_MUSCLES } from './muscles';
import { PLANS, addDay, daysOf, dropDay, planOf, programFor, programFromDays, switchPlan } from './plans';
import { canReplace, replaceInProgram, replacements } from './replace';
import { nextDay } from './rotation';
import { startSession } from './sessionBuilder';
import { standInsFor } from './standIn';
import { summarize } from './records';
import { log, session, sets } from './testkit';
import type { AppData, DayType, Program } from './types';
import { fillDay } from './fill';
import { dayName, dayTab, readyName } from '../ui/format';

const NOW = Date.parse('2026-02-04T10:00:00Z');
const withPlan = (id: string): AppData => ({ ...defaultData(), program: PLANS.find((p) => p.id === id)!.program?.() ?? programFromDays([{ name: 'Chest' }, { name: 'Back' }], null, []) });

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

const ready = (id: string) => PLANS.find((p) => p.id === id)!.program!();

describe('changing the plan', () => {
  it('keeps the old plan with its changes, also through a backup, and brings it back', () => {
    let d: AppData = defaultData();
    d.settings.begun = true;
    d.program = replaceInProgram(d.program, 'b', 'squat', 'smith-squat', { repMin: 8, repMax: 12 });
    const mine = d.program;
    d = { ...d, ...switchPlan(d, ready('ul')) };
    expect([planOf(d.program), d.settings.perWeek]).toEqual(['ul', 4]);
    d = parseBackupJson(toBackupJson(d, NOW));
    expect(programFor('full', d)).toEqual(mine);
    expect(programFor('own', d)).toBeNull();
    d = { ...d, ...switchPlan(d, programFor('full', d)!) };
    expect([d.program, d.settings.perWeek]).toEqual([mine, 3]);
  });

  it('a plan with workouts is kept even if no pick was ever saved', () => {
    const d = { ...defaultData(), sessions: [session('a', '2026-02-01T10:00:00Z', [log('squat', sets('60x8'))])] };
    expect(switchPlan(d, ready('ul')).settings.kept).toEqual({ full: d.program });
  });

  it('the first pick keeps nothing, and a broken kept plan is set up again', () => {
    const d = defaultData();
    expect(switchPlan(d, ready('ppl')).settings.kept).toEqual({});
    d.settings.kept = { ul: { order: ['upper'], days: {} }, ppl: defaultData().program, full: 3 } as never;
    for (const id of ['full', 'ul', 'ppl'] as const) expect(programFor(id, d)).toBeNull();
  });
});

describe('own days', () => {
  const chest = { role: 'keep' as const, options: [{ exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12 }] };
  it('days that stay keep their exercises, new ones never take over an old day', () => {
    const first = programFromDays([{ name: 'Chest' }, { name: 'Back' }], null, []);
    first.days[first.order[0]] = [chest];
    const past = [session('d7', '2026-01-01T10:00:00Z', [log('squat', sets('60x8'))])];
    const [c, b] = daysOf(first, (x) => dayName(first, x));
    const next = programFromDays([b, { name: 'Legs' }, c], first, past);
    expect(next.order.map((x) => next.names![x])).toEqual(['Back', 'Legs', 'Chest']);
    expect(next.days[c.id!]).toEqual([chest]);
    expect(next.order[1]).toBe('d8');
  });

  it('a workout keeps the name of its day after the plan changes', () => {
    const d = withPlan('own');
    const s = startSession(d, d.program.order[1], NOW, 'x');
    expect(s.name).toBe('Back');
    expect(startSession(withPlan('ul'), 'upper', NOW, 'x').name).toBeUndefined();
  });
});

describe('setting up days', () => {
  const names = (l: { name: string }[]) => l.map((d) => d.name).join(', ');
  const ppl = () => daysOf(ready('ppl'), readyName);
  it('a second Push makes Push A and Push B, a third Push C, and taking them off undoes it', () => {
    const two = addDay(ppl(), 'Push');
    expect(names(two)).toBe('Push A, Pull, Legs, Push B');
    const three = addDay(two, 'Push A');
    expect(names(three)).toBe('Push A, Pull, Legs, Push B, Push C');
    expect(names(addDay(dropDay(three, 3), 'Push'))).toBe('Push A, Pull, Legs, Push C, Push B');
    expect(names(dropDay(two, 3))).toBe('Push, Pull, Legs');
    expect(names(dropDay(two, 0))).toBe('Pull, Legs, Push');
    expect(names(addDay([], 'Push B'))).toBe('Push B');
    expect(names(addDay(ppl(), 'push b'))).toBe('Push, Pull, Legs, push b');
    expect(names(addDay(daysOf(ready('full'), readyName), 'Full body A'))).toBe('Full body A, Full body B, Full body C, Full body D');
    const full = daysOf(ready('full'), readyName);
    expect(names(dropDay(dropDay(full, 2, full), 1, full))).toBe('Full body A');
  });
  it('starts empty, stays the same plan, and a day that stays keeps its exercises and its past', () => {
    const p = programFromDays(addDay(ppl(), 'Push'), null, [], readyName);
    expect(p.order).toEqual(['push', 'pull', 'legs', 'd1']);
    expect(p.names).toEqual({ push: 'Push A', d1: 'Push B' });
    expect(Object.values(p.days).flat()).toEqual([]);
    expect([planOf(p), dayTab(p, 'push'), dayTab(p, 'pull')]).toEqual(['ppl', 'Push A', 'Pull']);
    expect(planOf({ ...p, order: ['d1', 'push', 'pull', 'legs'] })).toBe('ppl');
    const now = ready('ppl');
    const more = programFromDays(addDay(daysOf(now, readyName), 'Push'), now, [], readyName);
    expect(more.days.push).toEqual(now.days.push);
    expect(more.days.d1).toEqual([]);
    const d = { ...defaultData(), program: more };
    expect(parseBackupJson(toBackupJson(d, NOW)).program).toEqual(more);
    expect(programFromDays([{ name: 'X' }], null, [], readyName, [{ order: ['d4'], days: {} } as Program, {} as Program]).order).toEqual(['d5']);
  });
  it('a day taken off and put back is still the same day', () => {
    const before = ppl();
    expect(addDay(dropDay(before, 1, before), 'Pull', before).at(-1)).toEqual({ id: 'pull', name: 'Pull' });
  });
  it('a plan with all its own days taken off stays that plan, so someone\'s own days are not overwritten', () => {
    const mine = programFromDays([{ name: 'Rind' }], null, []);
    mine.days.d1 = ready('ppl').days.push;
    let d = { ...defaultData(), program: mine };
    d.settings = { ...d.settings, begun: true };
    d = { ...d, ...switchPlan(d, ready('ppl')) };
    const arms = programFromDays([{ name: 'Arms' }], d.program, [], readyName, [mine], 'ppl');
    expect([planOf(arms), arms.order]).toEqual(['ppl', ['d2']]);
    d = parseBackupJson(toBackupJson({ ...d, ...switchPlan(d, arms) }, NOW));
    expect(d.program).toEqual(arms);
    expect(programFor('own', d)).toEqual(mine);
    d = { ...d, ...switchPlan(d, programFor('own', d)!) };
    expect(programFor('ppl', d)).toEqual(arms);
  });
  it('the number of workouts goes back down with the days', () => {
    let d = { ...defaultData(), program: ready('ppl') };
    d.settings = { ...d.settings, begun: true, perWeek: 3 };
    d = { ...d, ...switchPlan(d, programFromDays(['Push', 'Pull', 'Legs'].reduce((l, n) => addDay(l, n), ppl()), d.program, [], readyName)) };
    expect(d.settings.perWeek).toBe(6);
    expect(switchPlan(d, ready('ppl')).settings.perWeek).toBe(3);
  });
  it('changing the days keeps the number of workouts someone set', () => {
    const d = { ...defaultData(), program: ready('ppl') };
    d.settings = { ...d.settings, begun: true, perWeek: 5 };
    expect(switchPlan(d, programFromDays(addDay(ppl(), 'Push'), d.program, [], readyName)).settings).toMatchObject({ perWeek: 5, kept: {} });
    d.settings.perWeek = 3;
    expect(switchPlan(d, programFromDays(addDay(ppl(), 'Push'), d.program, [], readyName)).settings.perWeek).toBe(4);
  });
});

describe('fill it for me', () => {
  const all = defaultData().exercises;
  const make = (...names: string[]) => names.reduce<{ p: Program; at: (i: number) => string[] }>((x, _, i) => {
    const day = x.p.order[i];
    x.p.days[day] = fillDay(x.p, day, (d: DayType) => x.p.names?.[d] ?? '', all, []);
    return x;
  }, (() => { const p = programFromDays(names.map((name) => ({ name })), null, []); return { p, at: (i: number) => p.days[p.order[i]].flatMap((s) => s.options.map((o) => o.exerciseId)) }; })());
  it('gives the ready-made day first, and other exercises for a second one', () => {
    const { p, at } = make('Push A', 'Pull', 'Legs', 'Push B', 'Push C');
    expect(p.days.d1).toEqual(ready('ppl').days.push);
    expect(p.days.d3).toEqual(ready('ppl').days.legs);
    expect(at(3).filter((x) => at(0).includes(x))).toEqual([]);
    expect(at(4).filter((x) => [...at(0), ...at(3)].includes(x))).toEqual([]);
    expect(at(4).length).toBeGreaterThan(3);
    const full = make('Full body A', 'Full body B', 'Full body C', 'Full body D');
    expect([full.p.days.d1, full.p.days.d2, full.p.days.d3]).toEqual(['a', 'b', 'c'].map((x) => ready('full').days[x]));
  });
  it.each(['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body', 'Chest', 'Back', 'Shoulders', 'Arms', 'Abs', 'Monday', 'Selja päev', 'Back & Biceps'])('%s: known exercises, none twice, never what someone does not want', (name) => {
    const { p, at } = make(`${name} A`, `${name} B`);
    for (const i of [0, 1]) {
      expect(at(i).length, `${name} ${i}: ${at(i)}`).toBeGreaterThanOrEqual(4);
      expect(new Set(at(i)).size).toBe(at(i).length);
      expect(at(i).every((id) => all.some((e) => e.id === id))).toBe(true);
    }
    if (process.env.SHOW) console.log(name, at(0).join(' '), '|', at(1).join(' '));
    p.days.d1 = [];
    const never = at(1).slice(0, 2);
    expect(fillDay(p, 'd1', (d) => p.names![d], all, never).flatMap((s) => s.options.map((o) => o.exerciseId)).filter((x) => never.includes(x))).toEqual([]);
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
