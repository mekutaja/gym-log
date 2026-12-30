import { describe, expect, it } from 'vitest';
import { fromCsv } from '../data/csv';
import { defaultData, defaultExercises } from './defaults';
import { BODY, KINDS, bySection, deltPart, kindOf, bodyGroup, groupsFor, inGroup, searchExercises } from './groups';
import { normalizeExercises } from './migrate';
import { EXERCISE_MUSCLES, muscleWeek } from './muscles';
import { log, session, sets } from './testkit';

const all = defaultExercises();
const labels = (d: string) => groupsFor(d).map((x) => x.label);

describe('exercise groups', () => {
  it('only offers what fits the day', () => {
    expect(labels('Push')).toEqual(['Chest', 'Delts', 'Triceps']);
    expect(labels('Pull A')).toEqual(['Back', 'Biceps', 'Rear delts', 'Forearms']);
    expect(labels('Legs')).toEqual(['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Inner thigh', 'Outer thigh', 'Abs']);
    expect(labels('Lower')).toEqual(labels('Legs'));
    expect(labels('Upper')).toEqual(['Chest', 'Back', 'Delts', 'Arms']);
    expect(labels('Full body A')).toEqual(BODY.map((b) => b.label));
    expect(labels('Monday')).toEqual(BODY.map((b) => b.label));
    expect(labels('Back & Biceps')).toEqual(['Back', 'Biceps']);
    expect(labels('Triceps and chest')).toEqual(['Triceps', 'Chest']);
    expect(labels('Selja päev')).toEqual(['Back']);
    expect(labels('Õlad + käed')).toEqual(['Delts', 'Biceps', 'Triceps', 'Forearms']);
    expect(labels('Jalad')).toEqual(labels('Legs'));
  });
  it('puts every exercise in exactly one group of the body, with known muscles', () => {
    expect(all).toHaveLength(120);
    expect(new Set(all.map((e) => e.name.toLowerCase())).size).toBe(120);
    for (const e of all) {
      expect(BODY.filter((b) => inGroup(b, [e]).length && bodyGroup(e) === b), e.id).toHaveLength(1);
      if (e.id !== 'hip-adduction-machine') expect(EXERCISE_MUSCLES[e.id], e.id).toBeDefined();
    }
  });
  it('never shows chest or triceps exercises among the pulling groups', () => {
    const pull = groupsFor('Pull').flatMap((x) => inGroup(x, all));
    expect(pull.filter((e) => EXERCISE_MUSCLES[e.id].primary.some((m) => m === 'chest' || m === 'triceps'))).toEqual([]);
  });
  it('sorts a day by muscle, each exercise once, under its first muscle', () => {
    const push = bySection(groupsFor('Push A'), all);
    expect(push.map((p) => p.group.label)).toEqual(['Chest', 'Delts', 'Triceps']);
    const ids = push.flatMap((p) => p.list.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(push[0].list.map((e) => e.id)).toContain('dips');
    expect(push[2].list.map((e) => e.id)).not.toContain('dips');
    expect(bySection(BODY, all).flatMap((p) => p.list)).toHaveLength(120);
  });
  it.each(['Push & Shoulders', 'Upper push'])('%s: no group twice', (name) => {
    const labels = groupsFor(name).map((g) => g.label);
    expect(new Set(labels).size).toBe(labels.length);
  });
  it('knows what every exercise is done with', () => {
    const kind = (id: string) => kindOf(all.find((e) => e.id === id)!);
    expect(all.filter((e) => !kindOf(e))).toEqual([]);
    expect(['bench-press', 'ez-bar-curl', 'db-fly', 'cable-fly', 'push-up', 'smith-squat'].map(kind)).toEqual(['barbell', 'barbell', 'dumbbell', 'machine', 'body', 'machine']);
    expect(kindOf({ id: 'mine', name: 'Mine', region: 'upper', incrementKg: 2.5, muscle: 'chest', equipment: 'other' })).toBeNull();
    if (process.env.SHOW) for (const k of KINDS) console.log(k.label, all.filter((e) => kindOf(e) === k.id).map((e) => e.name).join(', '));
  });
  it("finds a friend's exercises by the names in his own sheet", () => {
    const want: Record<string, string> = {
      'Row Machine': 'seated-row-machine', 'Cable Lateral Pulldown': 'lat-pulldown', 'Cable Row': 'seated-cable-row', 'Preacher Curls': 'preacher-curl',
      'Dumbbell Hammer Curls': 'hammer-curl', 'T-Row Bar': 't-bar-row', 'One Hand Pulldown Machine': 'one-arm-pulldown', 'Cable Wide Row': 'wide-grip-cable-row',
      'Cable Bar Biceps Curls': 'cable-curl', 'Cable One Hand Biceps': 'one-arm-cable-curl', 'Hack Squat': 'hack-squat', 'Machine Leg Curls': 'leg-curl',
      'Machine Leg Extension': 'leg-extension', 'Machine Abductor': 'hip-abduction', 'Machine Adductor': 'hip-adduction-machine', 'Seated Calf Raises Machine': 'seated-calf-raise',
      'Standing Calf Raises': 'calf-raise', 'Bulgarian Split Squat': 'split-squat', 'Weighted Bench ABS': 'decline-situp', 'Cable ABS': 'cable-crunch',
      'Incline Chest Press Machine': 'incline-chest-press-machine', 'Wide Chest Press Machine': 'wide-chest-press-machine', 'Machine Chest Press': 'machine-chest-press',
      'Smith Chest Press': 'smith-machine-bench-press', 'Smith Shoulder Press': 'smith-machine-shoulder-press', 'Machine Shoulder Press': 'machine-shoulder-press',
      'Cable Rope Triceps Pulldown': 'triceps-pushdown', 'Cable Bar Triceps Overhead': 'overhead-cable-extension', 'Cable One Hand Triceps': 'one-arm-cable-triceps',
      'Cable One Hand Lateral Raise': 'cable-lateral-raise', 'Dumbbell Lateral Raises': 'lateral-raise', 'Dumbbell Rear Delt Fly': 'db-reverse-fly', 'Cable One Hand Rear Delt': 'cable-rear-delt-fly',
    };
    expect(Object.keys(want)).toHaveLength(33);
    for (const [typed, id] of Object.entries(want)) expect(searchExercises(typed, all).map((e) => e.id), typed).toContain(id);
    expect(searchExercises('bench', all)[0].id).toBe('bench-press');
    expect(searchExercises('pull up', all).map((e) => e.id)).toContain('pull-up');
    expect(searchExercises('zzz', all)).toEqual([]);
  });
  it('suggests what was removed or done before first, and what the day already has last', () => {
    const likely = (e: { id: string }) => (e.id === 'bench-press' ? null : e.id === 'incline-bench-press' ? 0 : e.id === 'db-bench-press' ? 1 : 2);
    const got = searchExercises('bench press', all, likely).map((e) => e.id);
    expect(got.slice(0, 2)).toEqual(['incline-bench-press', 'db-bench-press']);
    expect(got.at(-1)).toBe('bench-press');
    expect(searchExercises('incl', all).map((e) => e.id)).toContain('incline-bench-press');
  });
  it('forgives typing slips, only when nothing fits as typed', () => {
    const first = (t: string) => searchExercises(t, all)[0]?.id;
    expect(first('bnech press')).toBe('bench-press');
    expect(first('bnec')).toBe('bench-press');
    expect(first('sqaut')).toBe('squat');
    expect(first('laterl raise')).toBe('lateral-raise');
    expect(first('romainan deadlift')).toBe('romanian-deadlift');
    expect(first('lat puldown')).toBe('lat-pulldown');
    expect(first('puldown')).toMatch(/pulldown/);
    expect(searchExercises('xyzzy', all)).toEqual([]);
    expect(searchExercises('Meadows', all)).toEqual([]);
    expect(searchExercises('row', all).every((e) => /row/i.test(e.name))).toBe(true);
  });
  it('finds DB and barbell exercises however the word is typed, closest first', () => {
    const ids = (t: string) => searchExercises(t, all).map((e) => e.id);
    for (const t of ['dumb', 'dumbell', 'dumbbel', 'dumbel', 'dumbells', 'dumbell curl', 'dumbell press', 'dumbell row']) {
      expect(ids(t).length, t).toBeGreaterThan(0);
      for (const e of searchExercises(t, all)) expect(e.equipment === 'dumbbell' || /\bDB\b/.test(e.name), `${t}: ${e.name}`).toBe(true);
    }
    for (const t of ['babell row', 'barbel row']) expect(ids(t)[0], t).toBe('barbell-row');
    expect(ids('barbel curl')[0]).toBe('barbell-curl');
    expect(ids('sqat')[0]).toBe('squat');
    expect(ids('dedlift')[0]).toBe('deadlift');
    expect(ids('deadlfit')[0]).toBe('deadlift');
    expect(searchExercises('cruch', all)[0].name).toMatch(/crunch/i);
    expect(ids('rwo')[0]).toMatch(/row/);
    expect(ids('legg press')[0]).toBe('leg-press');
    expect(ids('latt pulldown')[0]).toBe('lat-pulldown');
    expect(ids('peck deck')[0]).toBe('pec-deck');
    expect(ids('barbell squat')[0]).toBe('squat');
    expect(ids('barbell bench press')).toContain('bench-press');
    expect(ids('chin up').some((id) => /machine|row/.test(id))).toBe(false);
    expect(searchExercises('hams', all).every((e) => /leg|deadlift|hip|morning|glute|squat|lunge|step|extension/i.test(e.name))).toBe(true);
    for (const t of ['bike', 'band', 'thruster', 'swing']) expect(ids(t), t).toEqual([]);
  });
  it('puts exercises where people look for them, once under the headings', () => {
    const names = (day: string, label: string) => inGroup(groupsFor(day).find((x) => x.label === label)!, all).map((e) => e.id);
    expect(names('Pull', 'Back')).toContain('deadlift');
    expect(names('Legs', 'Hamstrings')).toContain('deadlift');
    expect(names('Legs', 'Inner thigh')).toEqual(['hip-adduction-machine']);
    expect(names('Legs', 'Outer thigh')).toEqual(['hip-abduction']);
    expect(names('Legs', 'Glutes')).toContain('hip-abduction');
    const under = (groups: typeof BODY, id: string) => bySection(groups, all).filter((x) => x.list.some((e) => e.id === id)).map((x) => x.group.label);
    expect(under(groupsFor('Legs'), 'hip-abduction')).toEqual(['Outer thigh']);
    expect(under(groupsFor('Pull'), 'deadlift')).toEqual(['Back']);
    expect(under(BODY, 'deadlift')).toEqual(['Legs']);
    expect(under(BODY, 'hip-adduction-machine')).toEqual(['Legs']);
  });
  it('says front, side or rear for every exercise under Delts and nowhere else', () => {
    const delts = groupsFor('Push').find((x) => x.label === 'Delts')!;
    const part = (id: string) => deltPart(all.find((e) => e.id === id)!);
    expect([part('overhead-press'), part('lateral-raise'), part('face-pull'), part('bench-press'), part('hip-adduction-machine')]).toEqual(['Front', 'Side', 'Rear', null, null]);
    expect(all.filter(deltPart).map((e) => e.id).sort()).toEqual(inGroup(delts, all).map((e) => e.id).sort());
  });
  it('finds the machines and other everyday gym names', () => {
    const want: Record<string, string> = {
      'low row machine': 'low-row-machine', 'machine upper back': 'upper-back-machine', 'machine pulldown': 'pulldown-machine', 'cable rope biceps curls': 'rope-biceps-curl',
      'belt squat': 'belt-squat', 'one leg extension machine': 'one-leg-extension', 'hack squat calf raises': 'calf-raise-on-hack-squat', 'cable facepull': 'face-pull',
      'machine prone leg curls': 'lying-leg-curl', 'seated biceps curls': 'biceps-curl', 'cable one hand lateral pulldown': 'one-arm-pulldown', 'cable rope triceps overhead': 'overhead-cable-extension',
      'cable bar triceps pulldown': 'triceps-pushdown', 'cable one hand triceps overhead': 'one-arm-cable-triceps', 'standing multi fly machine': 'machine-lateral-raise', 'delts machine': 'machine-lateral-raise',
      'cable wide raise': 'cable-lateral-raise', 'seated abs': 'machine-crunch', 'leg raises abs': 'hanging-leg-raise', 'machine one leg curls': 'leg-curl', 'shoulder raise': 'lateral-raise',
    };
    for (const [typed, id] of Object.entries(want)) expect(searchExercises(typed, all).map((e) => e.id), typed).toContain(id);
  });
  it('knows everyday words', () => {
    const ids = (t: string) => searchExercises(t, all).map((e) => e.id);
    const want: Record<string, string> = {
      calves: 'calf-raise', calve: 'calf-raise', calf: 'calf-raise', quads: 'squat', forearm: 'wrist-curl', core: 'cable-crunch', 'sit-ups': 'decline-situp', 'sit ups': 'decline-situp',
      'chin-ups': 'chin-up', 'pull ups': 'pull-up', flies: 'cable-fly', crossover: 'cable-fly', 'glute bridge': 'hip-thrust', 'lower back': 'back-extension', 'side delt': 'lateral-raise',
      'single leg': 'split-squat', 'bent over row': 'barbell-row', traps: 'barbell-shrug', glutes: 'hip-thrust', lats: 'lat-pulldown',
    };
    for (const [typed, id] of Object.entries(want)) expect(ids(typed), typed).toContain(id);
    expect(ids('calves').every((id) => /calf/.test(id))).toBe(true);
  });
  it("counts someone's own exercise for the muscle they picked", () => {
    const mine = { id: 'sled-push', name: 'Sled push', region: 'lower' as const, incrementKg: 5, muscle: 'quads' as const };
    const s = [session('a', '2026-12-16T17:00Z', [log('sled-push', sets('0x10', '0x10'))])];
    const week = muscleWeek(s, new Date('2026-12-18T12:00Z'), [mine]);
    expect(week.sets.quads).toBe(2);
    expect(week.unmapped).toEqual([]);
    expect(inGroup(groupsFor('Legs')[0], [mine])).toEqual([mine]);
    expect(muscleWeek(s, new Date('2026-12-18T12:00Z'), [{ ...mine, muscle: 'toes' as never }]).unmapped).toEqual(['sled-push']);
  });
  it('an exercise made by an earlier CSV import becomes the new one, and old names still import', () => {
    const made = (id: string, name: string) => ({ id, name, region: 'upper' as const, incrementKg: 2.5 });
    const ex = normalizeExercises([made('one-arm-cable-triceps', 'One-arm cable triceps'), made('hip-adduction-machine', 'Hip adduction machine')]);
    expect(ex).toHaveLength(120);
    expect(ex[0].perSide).toBe(true);
    expect(ex[1].name).toBe('Hip adduction (knees in)');
    const csv = ['session_id,date,time,day,exercise,set,kg,reps,e1rm,note', ...['Hip abduction machine', 'Hip adduction machine', 'One-arm pulldown'].map((n) => `x,2026-12-01,18:00,legs,${n},1,60,10,80,`)].join('\n');
    const got = fromCsv(csv, defaultData());
    expect(got.newExercises).toEqual([]);
    expect(got.sessions[0].exercises.map((e) => e.exerciseId)).toEqual(['hip-abduction', 'hip-adduction-machine', 'one-arm-pulldown']);
  });
});
