const OUT = require('./env.cjs').out;
const { run, w, rows, tabs, toast, go, db, seed } = require('./seed.cjs');
const fs = require('fs');
const plan = (p, n) => p.locator('.plan-pick .plan-row').nth(n).tap();
const logged = async (p) => {
  await p.locator('.own-days .fx-cta').tap();
  await w(p);
};
const names = (p) => p.locator('.slots .slot-name').allInnerTexts();
const edit = async (p) => {
  await p.getByLabel('Add or change days').tap();
  await w(p, 100);
};
const f = (p) => p.locator('.focus:has(.fx-boxes)');
const logS = async (p, kg, r) => {
  await f(p).locator('.kg').fill(String(kg));
  await f(p).locator('.reps').fill(String(r));
  await f(p).locator('.fx-cta').tap();
  await w(p, 120);
};
const cur = async (p) => {
  const d = await db(p);
  const s = d.sessions.find((x) => !x.finishedAt);
  return s.exercises
    .map(
      (l) =>
        l.exerciseId + (l.insteadOf ? '<' + l.insteadOf : '') + ' ' + l.sets.map((x) => (x.done ? x.kg + 'x' + x.reps : '-')).join(','),
    )
    .concat(s.cut ? ['CUT ' + s.cut.map((c) => c.log.exerciseId + ':' + c.log.sets.length)] : []);
};
const list = async (p) => {
  await p.getByText("Can't do this one").tap();
  await p.getByText('Search all exercises').tap();
  await w(p, 120);
};
const pick = async (p, t) => {
  await p.getByRole('searchbox').fill(t);
  await w(p, 80);
  await p.locator('.pick-row').first().tap();
  await w(p, 250);
};
const S = (...x) => x.map(([id, n = 3]) => ({ role: 'keep', options: [{ exerciseId: id, sets: n, repMin: 8, repMax: 12 }] }));
const D = 864e5,
  now = Date.now();
const sess = (id, day, ago, logs, x = {}) => ({
  id,
  day,
  startedAt: now - ago * D,
  updatedAt: now - ago * D + 36e5,
  finishedAt: now - ago * D + 36e5,
  deload: false,
  exercises: logs.map(([e, kg, io]) => ({
    exerciseId: e,
    target: { sets: 3, repMin: 8, repMax: 12 },
    note: '',
    sets: [0, 1, 2].map((i) => ({ kg, reps: 10, done: true, doneAt: now - ago * D + 6e5 * (i + 1) })),
    ...(io ? { insteadOf: io } : {}),
  })),
  ...x,
});
const base = {
  restSec: { compound: 150, isolation: 75 },
  deloadWeeks: [],
  deloadDismissedWeek: null,
  training: 'muscle',
  fullRest: false,
  trackRir: false,
  weightGoal: null,
  askedSwaps: [],
  never: [],
  perWeek: 3,
  kept: {},
  begun: true,
  lastBackupAt: null,
};
const joints = { shoulder: { 'bench-press': 'hurts', dips: 'ok' }, knee: { squat: 'hurts' } };
const V = 7;
const load = async (p, o) => {
  await seed(p, o);
  await p.reload();
  await w(p, 500);
};
const ppl = {
  version: V,
  order: ['push', 'pull', 'legs'],
  days: {
    push: [
      { role: 'main', options: [{ exerciseId: 'bench-press', sets: 3, repMin: 6, repMax: 10 }] },
      ...S(['incline-db-press'], ['machine-shoulder-press'], ['lateral-raise']),
    ],
    pull: S(['lat-pulldown'], ['biceps-curl']),
    legs: [
      { role: 'main', options: [{ exerciseId: 'squat', sets: 3, repMin: 6, repMax: 8 }] },
      {
        role: 'rotate',
        options: [
          { exerciseId: 'calf-raise', sets: 3, repMin: 10, repMax: 15 },
          { exerciseId: 'seated-calf-raise', sets: 3, repMin: 10, repMax: 15 },
        ],
      },
    ],
  },
};
const own = {
  version: V,
  order: ['d1', 'd2'],
  names: { d1: 'Rind', d2: 'Selg' },
  days: { d1: S(['bench-press'], ['dips']), d2: S(['lat-pulldown']) },
};
const dbl = async (p, l, gap = 130) => {
  const b = await l.boundingBox();
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2;
  await p.touchscreen.tap(x, y);
  await w(p, gap);
  await p.touchscreen.tap(x, y);
  await w(p, 350);
};
const loggedSets = async (p) => {
  const d = await db(p);
  const s = d.sessions.sort((a, b) => b.startedAt - a.startedAt)[0];
  return s.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => e.exerciseId)).join();
};
const J = [];
for (const dev of ['s', 'i', 'p'])
  for (const b of ['Today only', 'From now on'])
    J.push([
      'A ' + b,
      dev,
      async (p, l) => {
        await load(p, {
          program: ppl,
          sessions: [1, 2].map((i) => sess('t' + i, 'push', i * 7, [['dips', 0, 'bench-press']])),
          settings: base,
        });
        await go(p, '#/');
        await p.locator('.list-row', { hasText: 'Push' }).tap();
        await p.getByLabel('Open Bench press big').tap();
        await logS(p, 60, 8);
        await list(p);
        await pick(p, 'dips');
        await w(p, 450);
        await dbl(p, p.locator('.sheet').getByRole('button', { name: b }));
        const x = await loggedSets(p);
        l(x == 'bench-press' && (await p.locator('.sheet').count()) == 0 ? 'OK' : 'FAIL', x, await p.locator('.sheet').count());
      },
    ]);
for (const dev of ['s', 'i', 'p'])
  J.push([
    'CD',
    dev,
    async (p, l) => {
      await dbl(p, p.locator('.plan-row').nth(2));
      l((await p.locator('.day-rename').count()) == 0 && (await p.locator('.own-days').count()) == 1 ? 'OK' : 'FAIL', 'plan');
      await w(p, 450);
      await p.locator('.own-days [aria-label=Back]').tap();
      await p.locator('.plan-row').nth(3).tap();
      await dbl(p, p.locator('.day-chip', { hasText: 'Chest' }));
      l((await rows(p)).join() == 'Chest' ? 'OK' : 'FAIL', await rows(p));
      for (let i = 0; i < 8; i++) {
        await p.getByLabel('Another Chest').first().tap();
        await w(p, 60);
      }
      if (await p.locator('.day-more').isVisible()) await p.locator('.day-more').tap();
      await p.locator('.day-chip', { hasText: 'Other' }).tap();
      const t = p.locator('.day-type input');
      await t.fill('Abs');
      await p.keyboard.press('Enter');
      await w(p);
      l((await t.inputValue()) == 'Abs' ? 'OK' : 'FAIL', 'text stays');
      await p.getByRole('button', { name: 'Done' }).tap();
      await w(p);
      l((await p.locator('.own-days').count()) == 1 && (await t.inputValue()) == 'Abs' ? 'OK' : 'FAIL', 'Done says it');
      await p.keyboard.press('Escape');
      l((await p.locator('.own-days').count()) == 1 && (await rows(p)).length == 9 ? 'OK' : 'FAIL', 'Escape keeps days');
    },
  ]);
for (const dev of ['i', 'p'])
  J.push([
    'E',
    dev,
    async (p, l) => {
      await p.locator('.plan-row').nth(2).tap();
      await w(p, 450);
      await p.getByRole('button', { name: 'Done' }).tap();
      await p.getByText('Fill it for me').tap();
      await go(p, '#/');
      await p.getByRole('button', { name: 'Start workout' }).tap();
      await p.getByLabel('Open Bench press big').tap();
      await p.getByText("Can't do this one").tap();
      await p.getByRole('radio', { name: 'From now on' }).tap();
      await p.locator('.stand').first().tap();
      await w(p, 100);
      const u = p.locator('.toast.undo button');
      const had = await u.count();
      if (had) await u.tap();
      await w(p);
      const n = (await db(p)).program.days.push.length;
      l(had && n == 5 ? 'OK' : 'FAIL', 'undo there', had, 'left', n);
    },
  ]);
run(J.filter((j) => !process.env.O || j[0] == process.env.O));
