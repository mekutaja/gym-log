const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const U = require('./env.cjs').url;
const J = {
  async main(p, ok, B, st) {
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await p.getByRole('button', { name: 'Open Bench press big' }).tap();
    const f = p.locator('.focus:has(.fx-boxes)');
    await f.locator('.kg').fill('60');
    await f.locator('.reps').fill('8');
    await f.locator('.fx-cta').tap();
    await p.locator('.timer-open').tap();
    await p.waitForTimeout(100);
    ok('big timer open, 3 layers', (await p.locator('.bigt').isVisible()) && (await st()).layer == 3, JSON.stringify(await st()));
    await B();
    ok('back 1: timer small', !(await p.locator('.bigt').isVisible()) && (await f.isVisible()));
    await B();
    ok('back 2: workout list', !(await f.isVisible()) && (await p.locator('.finish').isVisible()));
    await B();
    ok('back 3: Today', await p.getByText('Resume workout').isVisible());
    ok('next back leaves app', (await st().then((s) => !s.layer)) && (await p.idx()) === 0, String(await p.idx()));
    await p.getByText('Resume workout').tap();
    await p.getByRole('button', { name: 'Open Seated cable row big' }).tap();
    await p.waitForTimeout(100);
    await p.getByRole('button', { name: 'Close', exact: true }).tap();
    await p.waitForTimeout(300);
    ok('X also takes back its step', (await st()).layer == 1 && (await p.idx()) == 1);
    await p.locator('.finish').tap();
    await p.waitForTimeout(300);
    ok('finish screen', await p.getByText('Done.').isVisible());
    await B();
    ok(
      'back closes finish screen',
      !(await p.getByText('Done.').isVisible()) && (await p.getByRole('button', { name: 'Start workout' }).isVisible()),
    );
    ok('clean end', (await p.idx()) === 0);
  },
  async sheets(p, ok, B, st) {
    await p.locator('.tab').nth(3).tap();
    await p.locator('.tab').nth(0).tap();
    await p.getByText('Short on time?').tap();
    await p.waitForTimeout(100);
    await B();
    ok(
      'back closes Short on time, stays on Today',
      !(await p.getByText('How long do you have?').isVisible()) && (await p.getByRole('button', { name: 'Start workout' }).isVisible()),
    );
    await B();
    ok('then Settings', await p.getByRole('heading', { name: 'Settings' }).isVisible());
    await p.locator('.tab').nth(2).tap();
    await p.getByText('Change plan').tap();
    await p.waitForTimeout(100);
    await B();
    ok(
      'back closes Change plan',
      (await p.locator('.sheet').count()) == 0 && (await p.getByRole('heading', { name: 'Program' }).isVisible()),
    );
    await p.locator('.tab').nth(0).tap();
    await p.getByRole('button', { name: 'Timer', exact: true }).tap();
    await p.waitForTimeout(100);
    await B();
    ok('back closes interval timer', await p.getByRole('button', { name: 'Start workout' }).isVisible());
    ok('hurts gone', (await p.getByText('Something hurts').count()) == 0);
    await p.locator('.tab').nth(2).tap();
    await p.getByLabel('Add or change days').tap();
    await p.waitForTimeout(100);
    await B();
    ok(
      'back closes Your days',
      (await p.locator('.own-days').count()) == 0 && (await p.getByRole('heading', { name: 'Program' }).isVisible()),
    );
    await p.getByRole('button', { name: /Add exercise/ }).tap();
    await p.waitForTimeout(100);
    await B();
    ok('back closes the list', (await p.locator('.sheet').count()) == 0);
  },
  async tabs(p, ok, B, st) {
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await p.waitForTimeout(100);
    await p.locator('.tab').nth(0).tap();
    await p.waitForTimeout(200);
    ok('tapping Today in a workout keeps it', await p.locator('.finish').isVisible());
    await p.locator('.tab').nth(1).tap();
    await p.waitForTimeout(200);
    await B();
    ok('History, back: workout', await p.locator('.finish').isVisible());
    await B();
    ok('back: Today', await p.getByText('Resume workout').isVisible());
    await p.getByText('Resume workout').tap();
    await p.waitForTimeout(100);
    await p.reload();
    await p.waitForTimeout(400);
    await p.locator('.session-head').tap();
    await p.waitForTimeout(200);
    await B();
    ok('after a reload, back: Today', await p.getByText('Resume workout').isVisible());
  },
  async swap(p, ok, B) {
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await p.getByRole('button', { name: 'Open Bench press big' }).tap();
    await p.getByText("Can't do this one").tap();
    await p.waitForTimeout(100);
    await B();
    ok(
      'back closes stand-ins, exercise stays',
      (await p.locator('.sheet').count()) == 0 && (await p.locator('.focus:has(.fx-boxes)').isVisible()),
    );
    await p.getByText("Can't do this one").tap();
    await p.getByText('Search all exercises').tap();
    await p.waitForTimeout(400);
    ok('list open', (await p.locator('.sheet.pick').count()) == 1);
    await B();
    ok(
      'back closes the swap list, exercise stays',
      (await p.locator('.sheet').count()) == 0 && (await p.locator('.focus:has(.fx-boxes)').isVisible()),
    );
  },
  async iphone(p, ok, B, st) {
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await p.waitForTimeout(200);
    ok('untouched on iPhone', !(await st()).layer);
  },
};
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    Object.entries(J).map(async ([k, f]) => {
      const c = await b.newContext({ ...devices[k == 'iphone' ? 'iPhone 14 Pro' : 'Pixel 7'] });
      const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', k + ':', n, v ? '' : x);
      try {
        const s = await c.newPage();
        await s.goto(U);
        await s.getByText('Continue in the browser').tap();
        await s.locator('.plan-row').first().tap();
        await require('./fill.cjs')(s);
        await s.waitForTimeout(300);
        await s.close();
        const p = await c.newPage();
        p.setDefaultTimeout(4000);
        p.on('pageerror', (e) => console.log('FAIL pageerror', e.message));
        await p.goto(U);
        const cdp = await c.newCDPSession(p);
        const H = async () => {
          const h = await cdp.send('Page.getNavigationHistory');
          const own = h.entries.map((e, i) => [e, i]).filter(([e]) => e.url !== 'about:blank');
          return { h, first: own[0][1] };
        };
        p.idx = async () => {
          const { h, first } = await H();
          return h.currentIndex - first;
        };
        const B = async () => {
          const { h } = await H();
          await cdp.send('Page.navigateToHistoryEntry', { entryId: h.entries[h.currentIndex - 1].id });
          await p.waitForTimeout(350);
        };
        await f(p, ok, B, () => p.evaluate(() => history.state || {}));
      } catch (e) {
        console.log('FAIL', k, e.message.slice(0, 250));
      }
    }),
  );
  await b.close();
})();
