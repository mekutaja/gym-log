const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const U = require('./env.cjs').url;
const fill = require('./fill.cjs');
const rows = (p) => p.locator('.own-days .slot-name').allInnerTexts();
const tabs = async (p) => (await p.locator('.day-bar [role=tab]').allInnerTexts()).join();
const w = (p, n = 150) => p.waitForTimeout(n);
const go = async (p, h) => {
  await p.evaluate((h) => (location.hash = h), h);
  await w(p);
};
const done = async (p) => {
  await p.getByRole('button', { name: 'Done', exact: true }).tap();
  await w(p, 250);
};
const change = async (p, n) => {
  await p.getByText('Change plan').tap();
  await p.locator('.sheet button').filter({ hasText: n }).tap();
  await w(p, 300);
};
const dbl = async (p, l, gap = 130) => {
  const b = await l.boundingBox();
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2;
  await p.touchscreen.tap(x, y);
  await w(p, gap);
  await p.touchscreen.tap(x, y);
  await w(p, 300);
};
const plan = async (p, n) => {
  await p.locator('.plan-row').nth(n).tap();
  await w(p, 450);
};
const J = {
  async kept(p, ok) {
    await plan(p, 3);
    await p.locator('.day-chip', { hasText: 'Chest' }).tap();
    await fill(p);
    await go(p, '#/program');
    await change(p, 'Push / Pull');
    await done(p);
    await p.getByLabel('Add or change days').tap();
    await p.locator('.day-more').tap();
    await p.locator('.day-chip', { hasText: 'Arms' }).tap();
    for (const d of ['Push', 'Pull', 'Legs']) {
      await p.getByLabel('Remove ' + d).tap();
      await w(p, 450);
    }
    await done(p);
    ok('1 only Arms', (await tabs(p)) == 'Arms', await tabs(p));
    await change(p, 'My own days');
    ok('1 own days back', (await tabs(p)) == 'Chest' && (await p.locator('.slots .slot-name').count()) > 3, await tabs(p));
    await change(p, 'Push / Pull');
    ok('1 Arms kept too', (await tabs(p)) == 'Arms', await tabs(p));
  },
  async dbltap(p, ok) {
    await plan(p, 2);
    await fill(p);
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await p.getByLabel('Open Bench press big').tap();
    const f = p.locator('.focus:has(.fx-boxes)');
    const cta = await f.locator('.fx-cta').boundingBox();
    for (const quick of [0, 1]) {
      await p.getByText("Can't do this one").tap();
      await w(p);
      if (!quick) {
        await p.getByText('Search all exercises').tap();
        await w(p, 300);
      }
      const sel = quick ? '.stand' : '.pick-row:not([disabled])';
      const i = await p.locator(sel).evaluateAll(
        (l, y) => {
          const d = l.map((e) => {
            const r = e.getBoundingClientRect();
            return Math.abs(r.y + r.height / 2 - y);
          });
          return d.indexOf(Math.min(...d));
        },
        cta.y + cta.height / 2,
      );
      await p.evaluate(() => {
        window.hits = 0;
        document.addEventListener('click', (e) => {
          if (e.target.closest('.fx-cta')) window.hits++;
        });
      });
      await dbl(p, p.locator(sel).nth(i));
      ok('2 swapped, button not hit ' + quick, (await p.locator('.sheet').count()) == 0 && (await p.evaluate(() => window.hits)) == 0);
    }
    await w(p, 300);
    await f.locator('.fx-cta').tap();
    ok('2 a real tap works after', (await p.evaluate(() => window.hits)) >= 1);
  },
  async undo(p, ok) {
    await plan(p, 2);
    await done(p);
    await p.getByText('Fill it for me').tap();
    await w(p);
    ok('3 undo there', (await p.locator('.toast.undo').count()) == 1);
    await p.getByLabel('Add or change days').tap();
    ok('3 undo gone, back button free', (await p.locator('.toast.undo').count()) == 0);
    await done(p);
    ok('3 exercises stay', (await p.locator('.slots .slot-name').count()) == 5);
  },
  async days(p, ok) {
    await plan(p, 2);
    await dbl(p, p.getByLabel('Remove Pull'));
    ok('4 one gone', (await rows(p)).join() == 'Push,Legs', (await rows(p)).join());
    await p.getByLabel('Remove Legs').tap();
    ok('4 a real tap works', (await rows(p)).join() == 'Push');
    await p.getByLabel('Rename Push').tap();
    await p.locator('.day-rename input').fill('Chest');
    await p.getByLabel(/^Another/).tap();
    ok('6 + takes the new name', (await rows(p)).join() == 'Chest A,Chest B', (await rows(p)).join());
    await p.getByLabel('Rename Chest A').tap();
    await p.locator('.day-rename input').fill('');
    await p.getByLabel('Rename Chest B').tap();
    ok('6 old name back', (await rows(p)).join() == 'Chest A');
    await p.locator('.day-rename input').fill('Zzz');
    await p.keyboard.press('Escape');
    ok('12 Escape: only the rename', (await rows(p)).join() == 'Chest A,Chest B', (await rows(p)).join());
    await p.locator('.day-more').tap();
    await p.locator('.day-chip', { hasText: 'Other' }).tap();
    await p.locator('.day-type input').fill('Cardio');
    await done(p);
    ok('5 Done adds it', (await tabs(p)) == 'Chest A,Chest B,Cardio', await tabs(p));
  },
  async typed(p, ok) {
    await plan(p, 3);
    await p.locator('.day-chip', { hasText: 'Other' }).tap();
    await p.locator('.day-type input').fill('Push & Shoulders');
    await done(p);
    ok('5 first day by Done', (await tabs(p)) == 'Push & Shoulders');
    await p.getByRole('button', { name: 'Add exercise' }).tap();
    const c = await p.locator('.chips:not(.kinds) button').allInnerTexts();
    ok('10 once', new Set(c).size == c.length && c.includes('Shoulders'), c.join());
  },
  async goal(p, ok) {
    await plan(p, 2);
    await fill(p);
    await go(p, '#/program');
    const e = () => p.getByLabel('Add or change days').tap();
    await e();
    for (const d of ['Push', 'Pull', 'Legs']) {
      await p
        .getByLabel('Another ' + d)
        .first()
        .tap();
      await w(p, 100);
    }
    await done(p);
    await go(p, '#/');
    ok('7 six', /\/\s*6/.test(await p.locator('main,body').first().innerText()));
    await go(p, '#/program');
    await e();
    for (const d of ['Push B', 'Pull B', 'Legs B']) {
      await p.getByLabel('Remove ' + d).tap();
      await w(p, 450);
    }
    await done(p);
    await go(p, '#/');
    ok('7 three again', /\/\s*3/.test(await p.locator('body').innerText()));
  },
  async fillu(p, ok) {
    await plan(p, 2);
    await done(p);
    await p.getByText('Fill it for me').tap();
    await w(p);
    ok('9 undo there', (await p.locator('.toast.undo').count()) == 1);
    await p.locator('.slots .slot-main').nth(1).tap();
    await p.getByText('Move down').tap();
    await w(p);
    ok('9 gone after a change', (await p.locator('.toast.undo').count()) == 0 && (await p.locator('.slots .slot-name').count()) == 5);
  },
  async wide(p, ok) {
    await plan(p, 3);
    await p.locator('.day-chip', { hasText: 'Other' }).tap();
    await p.locator('.day-type input').fill('Kehaosadetreeningud');
    await done(p);
    for (const x of ['program', '']) {
      await go(p, '#/' + x);
      ok(
        '11 no sideways ' + x,
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        await p.evaluate(() => document.documentElement.scrollWidth),
      );
    }
    await p.screenshot({ path: OUT + 'x_wide.png' });
  },
};
(async () => {
  const b = await chromium.launch();
  const jobs = Object.entries(J).flatMap((e) => ['Pixel 7', 'iPhone 14 Pro'].map((d) => [...e, d]));
  const run = async () => {
    for (let j; (j = jobs.shift());) {
      const [k, f, d] = j;
      const c = await b.newContext({ ...devices[d] });
      const p = await c.newPage();
      p.setDefaultTimeout(4000);
      const n = k + ' ' + d[0] + ':';
      const ok = (t, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, t, v ? '' : x);
      p.on('dialog', (x) => x.accept());
      p.on('pageerror', (e) => console.log('FAIL pageerror', n, e.message));
      try {
        await p.goto(U);
        await p.getByText('Continue in the browser').tap();
        await f(p, ok);
      } catch (e) {
        console.log('FAIL', n, e.message.slice(0, 300));
        await p.screenshot({ path: OUT + 'x_' + k + d[0] + '.png' });
      }
      await c.close();
    }
  };
  await Promise.all([run(), run(), run(), run()]);
  await b.close();
})();
