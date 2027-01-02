// The Progress tab: empty, compared over four times, its pages, back, and small screens. All workouts are made up.
const { run, w, go, seed } = require('./seed.cjs');
const DAY = 86_400_000;
/** Kg and reps by how far the made-up year has come (0 to 1). */
const LIFTS = {
  'bench-press': (x) => [40 + Math.floor(x * 9) * 2.5, 8],
  'lat-pulldown': (x) => [45 + Math.floor(x * 5) * 2.5, 10],
  'leg-press': (x) => [x < 0.3 ? 100 : 120, 10],
  'leg-curl': (x) => [x < 0.8 ? 40 : 30, 10],
  'triceps-pushdown': (x) => [20 + Math.floor(x * 8) * 1.25, 12],
  'lateral-raise': () => [8, 12],
  'pull-up': (x) => [0, 4 + Math.floor(x * 6)],
  'leg-extension': () => [50, 25],
};
const madeUp = (days) => {
  const n = Math.floor(days / 3.5);
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = Date.now() - 3_600_000 * 2 - (n - i) * 3.5 * DAY;
    return {
      id: `made-up-${i}`, day: ['a', 'b', 'c'][i % 3], startedAt: at, updatedAt: at, finishedAt: at + 3_600_000, deload: false,
      exercises: Object.entries(LIFTS).map(([exerciseId, f]) => {
        const [kg, reps] = f(n ? i / n : 1);
        return { exerciseId, target: { sets: 3, repMin: 8, repMax: 12 }, note: '', sets: [1, 2, 3, 4].map(() => ({ kg, reps, done: true, doneAt: at })) };
      }),
    };
  });
};
const start = async (p, days) => {
  await p.locator('.plan-row').first().tap();
  await require('./fill.cjs')(p);
  if (days !== null) await seed(p, { sessions: madeUp(days) });
  await p.reload();
  await w(p, 400);
  await p.getByText('Continue in the browser').tap({ timeout: 800 }).catch(() => {});
  await p.locator('.tab', { hasText: 'Progress' }).tap();
  await w(p);
};
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const checks = (log) => (n, v, x = '') => log(v ? 'ok  ' : 'FAIL', n, v ? '' : x);

const full = async (p, log) => {
  const ok = checks(log);
  const h1 = () => p.locator('h1').innerText();
  await start(p, null);
  ok('empty says what comes', await p.getByText('After a few workouts').isVisible());
  await go(p, '#/');
  await seed(p, { sessions: madeUp(420) });
  await p.reload();
  await w(p, 400);
  await p.getByText('Continue in the browser').tap({ timeout: 800 }).catch(() => {});
  await p.locator('.tab', { hasText: 'Progress' }).tap();
  await w(p);
  ok('five tabs', (await p.locator('.tab').count()) === 5);
  ok('starts at 3 months', await p.getByText('than 3 months ago').isVisible());
  await p.shot('progress_main');
  for (const [b, t] of [['4 weeks', 'than 4 weeks ago'], ['6 months', 'than 6 months ago'], ['Year', 'than a year ago']]) {
    await p.getByRole('radio', { name: b }).tap();
    ok(b, await p.getByText(t).isVisible());
  }
  ok('chosen button', (await p.locator('.pg-seg .on').innerText()) === 'Year');
  const up = Number(await p.locator('.pg-big b').innerText());
  ok('a year of made-up rises', up >= 4, up);
  ok('three rises shown', (await p.locator('.pg-then').count()) === 3);
  ok('ready for more weight', await p.locator('.pg-hot', { hasText: 'Leg extension' }).isVisible());
  ok('stuck weight', await p.locator('.panel', { hasText: 'Same weight for a long time' }).getByText('Lateral raise').isVisible());
  ok('fits', await fits(p));
  ok('touch size', (await p.locator('main button').evaluateAll((l) => l.filter((x) => x.offsetHeight < (x.dataset.muscle ? 34 : 44)).length)) === 0);

  await p.locator('.pg-rest').tap();
  await w(p);
  ok('all exercises', (await h1()) === 'All exercises' && (await p.locator('.pg-bars li').count()) === 8);
  ok('all fits', await fits(p));
  await p.shot('progress_all');
  await p.getByRole('button', { name: 'Progress', exact: true }).tap();
  await w(p);
  ok('back to the screen', (await h1()) === 'Progress');

  // These run without 3D, so this is the flat picture with the list under it. The 3D one is in body-3d.cjs.
  const detail = p.locator('.pg-detail');
  ok('no muscle open at first', !(await detail.isVisible()));
  const chest = p.locator('.pg-body [data-muscle=chest]').first();
  await chest.waitFor();
  await p.evaluate(() => document.querySelector('.pg-body').scrollIntoView({ block: 'center' }));
  await w(p);
  const box = await chest.boundingBox();
  await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await w(p, 500);
  ok('tap a muscle', (await detail.locator('h3').innerText()) === 'Chest' && (await detail.getByText('Bench press').isVisible()));
  ok('and its row is marked', (await p.locator('.pg-muscles .on').getAttribute('data-muscle')) === 'chest');
  await p.locator('.pg-muscles [data-muscle=hamstrings]').tap();
  await w(p, 500);
  ok('tap a row', /Hamstrings[^]*0 of 1 stronger[^]*Seated leg curl/.test(await detail.innerText()), await detail.innerText());
  ok('fits with a muscle open', await fits(p));
  await p.locator('.pg-muscles [data-muscle=hamstrings]').tap();
  ok('tap again closes it', !(await detail.isVisible()));
  const at = await p.evaluate(() => scrollY);
  await p.locator('.pg-rest').evaluate((e) => e.click());
  await w(p);
  await p.back();
  ok('back returns to the same place', (await h1()) === 'Progress' && Math.abs((await p.evaluate(() => scrollY)) - at) < 5, at);

  await p.locator('.list-row').first().tap();
  await w(p);
  ok('month report', (await h1()) === 'Month report' && (await p.locator('.pg-tiles div').count()) === 3);
  const month = await p.locator('.pg-month h2').innerText();
  ok('no month after the last', await p.getByRole('button', { name: 'Month after' }).isDisabled());
  await p.getByRole('button', { name: 'Month before' }).tap();
  await w(p);
  ok('month before', (await p.locator('.pg-month h2').innerText()) !== month);
  ok('month fits', await fits(p));
  await p.shot('progress_month');
  await p.back();
  ok('back leaves the report', (await h1()) === 'Progress');
  await p.locator('.list-row').nth(1).tap();
  await w(p);
  ok('new bests', (await p.locator('.pg-line li').count()) > 5 && (await p.locator('.pg-cols div').count()) === 12);
  ok('bests fit', await fits(p));
  await p.shot('progress_bests');
};

const short = async (p, log) => {
  const ok = checks(log);
  await start(p, 40);
  ok('short log: against the first workouts', await p.getByText('than when you started').isVisible());
  ok('fits', await fits(p));
  ok('tab names fit', await p.locator('.tab span').evaluateAll((l) => l.every((x) => x.scrollWidth <= x.parentElement.clientWidth)));
  await p.shot('progress_small');
};
const first = async (p, log) => {
  const ok = checks(log);
  await start(p, 0);
  ok('one workout: nothing to compare yet', await p.getByText('Nothing to compare yet').isVisible());
  ok('no made-up numbers', (await p.locator('.pg-big').count()) === 0 && !/NaN|Infinity|undefined/.test(await p.locator('main').innerText()));
};
run([['progress', 'i', full], ['progress', 'p', full], ['short log', 's', short], ['first workout', 'g', first]]);
