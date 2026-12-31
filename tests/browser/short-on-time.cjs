const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const U = require('./env.cjs').url;
const fill = require('./fill.cjs');

(async () => {
  const b = await chromium.launch();
  for (const [name, device] of [['iPhone', 'iPhone 14 Pro'], ['Android', 'Pixel 7']]) {
    const c = await b.newContext({ ...devices[device], colorScheme: 'dark' });
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    const ok = (what, v, extra = '') => console.log(`${v ? 'ok  ' : 'FAIL'} ${name}: ${what} ${v ? '' : extra}`);
    try {
      await p.goto(U);
      await p.getByText('Continue in the browser').tap({ timeout: 2500 }).catch(() => {});
      await p.locator('.plan-row').first().tap();
      await fill(p);
      await p.getByText('Short on time?').tap();
      const slide = (m) => p.locator('.short-range').evaluate((r, m) => { r.value = String(m); r.dispatchEvent(new Event('input')); }, m);
      const kept = () => p.locator('.hurts .hurt-list li:not(.out) b').allInnerTexts();
      await slide(30);
      const thirty = await kept();
      ok('30 min keeps three lifts', thirty.length === 3, thirty.join());
      const pips = await p.locator('.hurts .hurt-list li:not(.out) .short-pips').evaluateAll((l) => l.map((x) => x.querySelectorAll('i.on').length));
      ok('with three sets each', pips.join() === '3,3,3', pips.join());
      ok('says big lifts keep three sets', await p.getByText('big lifts keep three sets').isVisible());
      await p.screenshot({ path: `${OUT}short-${name}.png` });
      await p.locator('.hurts .fx-cta').tap();
      ok('workout starts with 9 sets', (await p.locator('.progress-text').innerText()) === '0 of 9 sets', await p.locator('.progress-text').innerText());

      // A cut exercise added again comes back once, also after the workout is made whole again.
      const out = (await p.getByRole('heading', { level: 2 }).allInnerTexts()).join();
      await p.getByRole('button', { name: 'Add exercise' }).tap();
      await p.locator('input[type=search]').fill('DB Romanian deadlift');
      await p.locator('.sheet.pick').getByText('DB Romanian deadlift', { exact: true }).tap();
      await p.waitForTimeout(400);
      ok('added back', !out.includes('Romanian') && (await p.getByRole('heading', { level: 2, name: /DB Romanian/ }).count()) === 1);
      await p.getByRole('button', { name: 'Shortened. Change it' }).tap();
      const max = await p.locator('.short-range').getAttribute('max');
      await slide(max);
      await p.locator('.hurts .fx-cta').tap();
      ok('whole workout has 24 sets, none twice', (await p.locator('.progress-text').innerText()) === '0 of 24 sets', await p.locator('.progress-text').innerText());
    } catch (e) {
      console.log('EXC', e.message.slice(0, 600));
      await p.screenshot({ path: `${OUT}short-exc-${name}.png` });
    }
    await c.close();
  }
  await b.close();
})();
