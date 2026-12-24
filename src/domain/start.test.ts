import { describe, expect, it } from 'vitest';
import { defaultData } from './defaults';
import { canOffer, GEAR, gymHas, type Gear } from './gym';
import { AREAS, loadOn } from './joints';
import { BEFORE_CHOICE, normalizeSettings } from './migrate';
import { EXERCISE_MUSCLES } from './muscles';
import { startSession } from './sessionBuilder';
import { refit, standInsFor } from './standIn';
import { programFor } from './start';
import { suggest } from './suggest';
import { log, session, sets } from './testkit';
import { DAY_TYPES, type AppData } from './types';

const make = (gear: Gear[] | null, never: string[] = []): AppData => {
  const d = defaultData();
  d.settings = { ...d.settings, gear, never };
  d.program = programFor(d);
  return d;
};
const HOME: Gear[] = ['dumbbell', 'bench'];
const all = (d: AppData) => DAY_TYPES.flatMap((day) => d.program.days[day].flatMap((s) => s.options.map((o) => o.exerciseId)));
const NOW = Date.parse('2026-02-04T10:00:00Z');

describe('programFor', () => {
  it('is the standard program in a gym with everything', () => {
    expect(make(null).program).toEqual(defaultData().program);
    expect(make(GEAR.map(([id]) => id)).program).toEqual(defaultData().program);
  });

  it('dumbbells and a bench: full days, and most of the body', () => {
    const d = make(HOME);
    for (const day of DAY_TYPES) expect(d.program.days[day].length, day).toBeGreaterThanOrEqual(7);
    const worked = new Set(all(d).flatMap((id) => EXERCISE_MUSCLES[id].primary));
    for (const m of ['chest', 'upperBack', 'quads', 'glutes', 'hamstrings', 'sideDelt', 'rearDelt', 'frontDelt', 'biceps', 'triceps', 'calves', 'abs'] as const) expect(worked, m).toContain(m);
  });

  it('needs nothing beyond dumbbells, a bench and the floor', () => {
    const floor = ['dead-bug', 'lying-leg-raise', 'reverse-crunch', 'russian-twist', 'heel-taps', 'push-up'];
    const ids = new Set(DAY_TYPES.flatMap((day) => make(HOME).program.days[day].flatMap((s) => s.options.map((o) => o.exerciseId))));
    for (const e of defaultData().exercises)
      if (ids.has(e.id) && !floor.includes(e.id)) expect([e.id, e.equipment === 'dumbbell' || e.id === 'side-bend']).toEqual([e.id, true]);
  });

  it('any gym: only what it has, one main lift first, nothing twice in a day', () => {
    // Every single piece of equipment missing, every pair as the whole gym, and an empty room.
    const gyms: Gear[][] = [[], ...GEAR.map(([g]) => GEAR.map(([x]) => x).filter((x) => x !== g)), ...GEAR.flatMap(([a]) => GEAR.map(([b]) => [a, b]))];
    for (const gear of gyms) {
      const d = make(gear, ['push-up']);
      for (const day of DAY_TYPES) {
        const slots = d.program.days[day];
        const ids = slots.flatMap((s) => s.options.map((o) => o.exerciseId));
        const about = `${gear.join()} ${day}: ${ids.join()}`;
        expect(ids.length, about).toBeGreaterThan(0);
        expect(new Set(ids).size, about).toBe(ids.length);
        expect(ids.every((id) => canOffer(id, d.settings)), about).toBe(true);
        expect(slots.map((s) => s.role === 'main'), about).toEqual(slots.map((_, i) => i === 0));
        expect(slots.every((s) => (s.role === 'rotate') === (s.options.length > 1)), about).toBe(true);
        const s = startSession(d, day, NOW, 'now');
        for (const l of s.exercises) for (const e of standInsFor(l.exerciseId, s, d)) expect(canOffer(e.id, d.settings), e.id).toBe(true);
        for (const it of refit(s, d, ['knee', 'back'])) if (it.ex) expect(canOffer(it.ex.id, d.settings), it.ex.id).toBe(true);
      }
    }
  });

  it('leaves out what this person never wants', () => {
    expect(all(make(null, ['bench-press', 'hack-squat'])).filter((id) => ['bench-press', 'hack-squat'].includes(id))).toEqual([]);
  });
});

describe('equipment and choices', () => {
  it('takes any one way to do an exercise', () => {
    expect(gymHas('calf-raise', ['smith'])).toBe(true);
    expect(gymHas('bench-press', ['barbell'])).toBe(false);
    expect(gymHas('my-own-lift', [])).toBe(true);
  });

  it('knows the joints and muscles of everything it can offer', () => {
    const d = defaultData();
    const s = session('a', '2026-02-04T10:00:00Z');
    for (const e of d.exercises) for (const x of standInsFor(e.id, s, d)) {
      for (const a of AREAS) expect(loadOn(x.id, a, {}), x.id).not.toBeNull();
      expect(EXERCISE_MUSCLES[x.id]?.primary.length, x.id).toBeGreaterThan(0);
    }
  });

  it('a phone from before keeps what was never offered; a new one starts open, with the first start ahead', () => {
    expect(normalizeSettings({ trackRir: true })).toMatchObject({ never: BEFORE_CHOICE, gear: null, begun: true, perWeek: 3 });
    expect(normalizeSettings(undefined)).toMatchObject({ never: [], gear: null, begun: false });
    const mine = { ...defaultData().settings, never: ['squat'], gear: HOME, perWeek: 2, known: { squat: { kg: 80, reps: 5 } }, begun: true };
    expect(normalizeSettings(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
    expect(normalizeSettings({ never: [1, 'squat'], gear: ['dumbbell', 'rocket'], known: { a: { kg: -1, reps: 5 }, b: 3 }, perWeek: 99 }))
      .toMatchObject({ never: ['squat'], gear: ['dumbbell'], known: {}, perWeek: 3 });
  });
});

describe('first weights', () => {
  const d = defaultData();
  const ex = (id: string) => d.exercises.find((e) => e.id === id)!;
  const t = { sets: 3, repMin: 8, repMax: 10 };
  const known = { squat: { kg: 100, reps: 5 } };
  it('come from the lifts told at the start, until something is logged', () => {
    const own = suggest(ex('squat'), t, [], undefined, known);
    expect(own).toMatchObject({ kind: 'start', why: 'From what you told at the start' });
    expect(own.kg).toBeLessThan(100); // more reps than the 5 told, so lighter
    expect(suggest(ex('leg-press'), t, [], undefined, known).kg).toBeGreaterThan(own.kg!);
    const past = [session('b', '2026-02-01T10:00:00Z', [log('squat', sets('60x8', '60x8', '60x8'))])];
    expect(suggest(ex('squat'), t, past, undefined, known).kg).toBe(60);
    expect(suggest(ex('smith-squat'), t, past, undefined, known).kg).toBeLessThan(60);
  });
  it('look one step further when nothing close is known', () => {
    const past = [session('b', '2026-02-01T10:00:00Z', [log('lateral-raise', sets('8x12'))])];
    expect(suggest(ex('cable-y-raise'), t, past)).toMatchObject({ kind: 'start' });
    expect(suggest(ex('leg-press'), t, past).kind).toBe('find');
  });
  it('give a beginner no number', () => {
    expect(suggest(ex('squat'), t, []).kind).toBe('find');
  });
});
