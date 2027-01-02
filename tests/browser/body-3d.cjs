// The 3D body on Today and Progress: loads, turns, taps, keeps the list right, stands still, works offline, and the flat picture without 3D. Made-up workouts.
const { run, w, seed } = require('./seed.cjs');
const checks = (log) => (n, v, x = '') => log(v ? 'ok  ' : 'FAIL', n, v ? '' : x);
const sets = (n) => Array.from({ length: n }, () => ({ kg: 50, reps: 8, done: true, doneAt: Date.now() }));
const madeUp = () => {
  const at = Date.now() - 60_000;
  const one = (exerciseId, n) => ({ exerciseId, target: { sets: n, repMin: 8, repMax: 12 }, note: '', sets: sets(n) });
  return [{ id: 'made-up-1', day: 'a', startedAt: at, updatedAt: at, finishedAt: at + 1000, deload: false, exercises: [one('bench-press', 12), one('leg-curl', 3)] }];
};
const start = async (p) => {
  await p.locator('.plan-row').first().tap();
  await p.getByRole('button', { name: 'Done' }).tap();
  await seed(p, { sessions: madeUp() });
  await p.reload();
  await p.getByText('Continue in the browser').tap({ timeout: 800 }).catch(() => {});
  await p.locator('.tab', { hasText: 'Today' }).tap();
  await p.locator('.body-card').evaluate((e) => e.scrollIntoView({ block: 'center' }));
};
const shot = (p) => p.locator('.bm-stage canvas').screenshot().then((b) => b.toString('base64'));
const settled = async (p) => {
  let a = await shot(p);
  for (let i = 0; i < 20; i++) {
    await w(p, 250);
    const b = await shot(p);
    if (a === b) return b;
    a = b;
  }
  return null;
};
const on = (p) => p.locator('.bm-sides .on').allInnerTexts().then((l) => l.join());
const marked = (p) => p.locator('.bm-list .on').getAttribute('data-muscle', { timeout: 500 }).catch(() => 'nothing');
const row = (p, m) => p.locator(`.bm-list [data-muscle=${m}]`);

const body = async (p, log) => {
  const ok = checks(log);
  await start(p);
  p.setDefaultTimeout(15_000); // drawing without a graphics card is slow
  const canvas = p.locator('.bm-stage canvas');
  await canvas.waitFor({ timeout: 40_000 });
  await canvas.scrollIntoViewIfNeeded();
  await p.locator('.body-card').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const first = await settled(p);
  ok('the body stands still and stops changing', first);
  ok('something is drawn', first && first.length > 20_000, first?.length);
  ok('all 15 muscles are in the list', (await p.locator('.bm-list li').count()) === 15);
  ok('most sets first', (await p.locator('.bm-list li').first().innerText()).replace(/\s+/g, ' ') === 'Chest 12');
  ok('helpers count half', /6/.test(await row(p, 'triceps').innerText()));
  ok('not trained is grey', await row(p, 'calves').evaluate((e) => e.classList.contains('zero')));
  ok('nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('front first', (await on(p)) === 'Front', await on(p));
  const box = await canvas.boundingBox();
  await p.touchscreen.tap(box.x + box.width * 0.4, box.y + box.height * 0.3);
  await w(p);
  ok('tapping the chest marks it in the list', (await marked(p)) === 'chest', await marked(p));
  await p.touchscreen.tap(box.x + 4, box.y + 4);
  await w(p);
  ok('tapping beside him clears it', (await p.locator('.bm-list .on').count()) === 0);
  await p.getByRole('button', { name: 'Back', exact: true }).tap();
  const back = await settled(p);
  ok('the button turns him round', (await on(p)) === 'Back' && back !== first);
  await p.touchscreen.tap(box.x + box.width * 0.58, box.y + box.height * 0.60);
  await w(p);
  ok('tapping the back of a thigh finds hamstrings', (await marked(p)) === 'hamstrings', await marked(p));
  await p.touch('touchStart', box.x + 20, box.y + 100);
  for (let x = 30; x <= 120; x += 10) await p.touch('touchMove', box.x + x, box.y + 100);
  await p.touch('touchEnd');
  const turned = await settled(p);
  ok('dragging turns him', turned && turned !== back);
  ok('a page can still scroll over him', (await canvas.evaluate((c) => getComputedStyle(c).touchAction)) === 'pan-y');
  await p.getByRole('tab', { name: 'Last week' }).tap();
  await settled(p);
  ok('last week is empty', (await p.locator('.bm-list .zero').count()) === 15);
  ok('and still has the body', (await canvas.count()) === 1);
  await p.getByRole('tab', { name: 'This week' }).tap();
  await p.locator('.tab', { hasText: 'History' }).tap();
  await p.locator('.tab', { hasText: 'Today' }).tap();
  await p.locator('.body-card').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.locator('.body-card').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const again = await settled(p);
  ok('he is there after another screen', again && again.length > 20_000);
  await p.shot('body_3d_' + (await p.evaluate(() => innerWidth)));
};

/** Bench goes up, leg curl goes down, twice a week for half a year. */
const halfYear = () => Array.from({ length: 52 }, (_, i) => {
  const at = Date.now() - 7_200_000 - (51 - i) * 3.5 * 86_400_000;
  const one = (exerciseId, kg) => ({ exerciseId, target: { sets: 3, repMin: 8, repMax: 12 }, note: '', sets: [1, 2, 3].map(() => ({ kg, reps: 8, done: true, doneAt: at })) });
  return { id: `made-up-${i}`, day: 'a', startedAt: at, updatedAt: at, finishedAt: at + 1000, deload: false, exercises: [one('bench-press', i < 30 ? 50 : 60), one('leg-curl', i < 30 ? 40 : 30), one('leg-extension', 50)] };
});
const progress = async (p, log) => {
  const ok = checks(log);
  await p.locator('.plan-row').first().tap();
  await p.getByRole('button', { name: 'Done' }).tap();
  await seed(p, { sessions: halfYear() });
  await p.reload();
  await p.getByText('Continue in the browser').tap({ timeout: 800 }).catch(() => {});
  await p.locator('.tab', { hasText: 'Progress' }).tap();
  p.setDefaultTimeout(15_000);
  const middle = () => p.locator('.pg-body .bm-3d').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await middle();
  const canvas = p.locator('.pg-body canvas');
  await canvas.waitFor({ timeout: 40_000 });
  const first = await settled(p);
  ok('Progress: the body stands still', first && first.length > 15_000, first?.length);
  ok('Progress: biggest rise first', /^Chest/.test(await p.locator('.pg-muscles li').first().innerText()));
  const box = await canvas.boundingBox();
  // The body is as high as the picture, or as wide on a narrow one.
  const scale = Math.min(box.height, (box.width / 0.82) * 2.02);
  await p.touchscreen.tap(box.x + box.width / 2 - scale * 0.04, box.y + box.height / 2 - scale * 0.2);
  await w(p, 600);
  ok('Progress: tapping the chest opens its exercises', /^Chest[^]*1 of 1 stronger[^]*Bench press/.test(await p.locator('.pg-detail').innerText({ timeout: 2000 }).catch(() => 'nothing')));
  await p.locator('.pg-muscles [data-muscle=hamstrings]').tap();
  const back = await settled(p);
  ok('Progress: a muscle behind turns him round', (await on(p)) === 'Back' && back !== first, await on(p));
  await p.getByRole('radio', { name: '4 weeks' }).tap();
  await settled(p);
  ok('Progress: another time keeps the body and the muscle', (await canvas.count()) === 1 && (await p.locator('.pg-detail h3').innerText()) === 'Hamstrings');
  ok('Progress: nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('Progress: no name cut off', await p.locator('.pg-muscles button').evaluateAll((l) => l.every((x) => x.scrollWidth <= x.clientWidth + 1)));
  await p.getByRole('radio', { name: '3 months' }).tap();
  await middle();
  await settled(p);
  await p.shot('progress_3d_' + (await p.evaluate(() => innerWidth)));
};

const offline = async (p, log, c) => {
  const ok = checks(log);
  await start(p);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await c.setOffline(true);
  await p.reload();
  await p.getByText('Continue in the browser').tap({ timeout: 800 }).catch(() => {});
  await p.locator('.tab', { hasText: 'Today' }).tap();
  await p.locator('.body-card').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  ok('offline: the 3D body still comes', await p.locator('.bm-stage canvas').waitFor({ timeout: 20_000 }).then(() => true, () => false));
};

const flat = async (p, log) => {
  const ok = checks(log);
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : get.call(this, kind, ...a); };
  });
  await start(p);
  await p.locator('.body-card .bm-svg').waitFor({ timeout: 10_000 });
  ok('without 3D the flat picture shows', true);
  ok('and no empty 3D box', (await p.locator('.bm-3d').count()) === 0);
  ok('with its numbers', (await p.locator('.bm-num').first().innerHTML()) === '12');
};

// Drawing 3D without a graphics card.
run([['Progress', 'i', progress], ['Progress', 's', progress], ['3D body', 'i', body], ['3D body', 's', body], ['no 3D', 'g', flat], ['offline', 'p', offline]], ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']);
