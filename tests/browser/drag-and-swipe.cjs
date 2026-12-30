const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const S = OUT;
const U = require('./env.cjs').url;
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x));
const J = ['iPhone 14 Pro', 'Pixel 7', 'Galaxy S8'].map((D) => async (b) => {
  const c = await b.newContext({ ...devices[D], colorScheme: 'dark' });
  const p = await c.newPage();
  p.setDefaultTimeout(5000);
  p.on('pageerror', (e) => console.log('FAIL pageerror', D, e.message));
  const t = (n) => D + ' ' + n;
  const cdp = await c.newCDPSession(p);
  const w = (ms) => p.waitForTimeout(ms);
  const shot = (n) => (D == 'iPhone 14 Pro' ? p.screenshot({ path: S + n + '.png' }) : 0);
  const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
  const names = async () =>
    (await p.locator('.slots>li .slot-name').allInnerTexts()).map((s) => s.replace(/^(MAIN|KEEP|ROTATE)\s*/i, '').trim());
  const box = async (n, s = '.slot-name') => {
    const l = p.locator('.slots>li', { hasText: n }).locator(s).first();
    const r = await l.boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  const drag = async (n, to, { hold = 1100, sel = '.slot-name', mid, dy = 0 } = {}) => {
    const [x, y] = await box(n, sel);
    const Y = to == null ? y + dy : (await box(to))[1] + dy;
    await T('touchStart', x, y);
    await w(hold);
    for (let i = 1; i <= 8; i++) {
      await T('touchMove', x, y + ((Y - y) * i) / 8);
      await w(16);
    }
    await w(220);
    if (mid) await mid();
    await T('touchEnd');
    await w(150);
  };
  const swipe = async (n, d = -120) => {
    const [x, y] = await box(n);
    const X = x + 60;
    await T('touchStart', X, y);
    for (let i = 1; i <= 6; i++) {
      await T('touchMove', X + (d * i) / 6, y);
      await w(16);
    }
    await T('touchEnd');
    await w(260);
  };
  try {
    await p.goto(U);
    await p.getByText('Continue in the browser').tap();
    await p.locator('.plan-row').nth(2).tap();
    await require('./fill.cjs')(p);
    await p.evaluate(() => (location.hash = '#/program'));
    await p.getByRole('tab', { name: 'Legs' }).tap();
    await p.getByRole('tab', { name: 'Legs' }).evaluate(() => scrollTo(0, 120));
    await w(200);
    const start = await names();
    ok(t('start'), start.join() == 'Squat,DB Romanian deadlift,Leg press,Seated leg curl,Standing calf raise,Hanging knee raise', start);
    ok(t('no handle on main'), (await p.locator('.grip').count()) == 5);
    await shot('dr1');
    const sy = await p.evaluate(() => scrollY);
    await drag('Standing calf', 'Leg press', { dy: -20, mid: () => shot('dr2') });
    let n = await names();
    ok(t('hold + drag up'), n.join() == 'Squat,DB Romanian deadlift,Standing calf raise,Leg press,Seated leg curl,Hanging knee raise', n);
    ok(t('page did not scroll'), (await p.evaluate(() => scrollY)) == sy);
    ok(t('did not open'), (await p.locator('.editing').count()) == 0);
    await drag('Standing calf', 'Seated leg curl', { sel: '.grip', dy: 20 });
    n = await names();
    ok(t('hold on handle, back down'), n.join() == start.join(), n);
    await drag('Leg press', 'Squat', { dy: -30 });
    n = await names();
    ok(t('never above main'), n[0] == 'Squat' && n[1] == 'Leg press', n);
    await drag('Squat', 'Seated leg curl');
    n = await names();
    ok(t('main stays'), n[0] == 'Squat', n);
    await drag('Leg press', 'Seated leg curl', { hold: 700 });
    n = await names();
    ok(t('0.7 s is not enough'), n[1] == 'Leg press' && (await p.locator('.lifted').count()) == 0, n);
    await p.evaluate(() => scrollTo(0, 120));
    await w(300);
    await swipe('Seated leg curl');
    ok(t('swipe shows bin'), (await p.locator('.bin').isVisible()) && (await p.locator('.editing').count()) == 0);
    await shot('dr3');
    await p.locator('.slots>li', { hasText: 'Hanging' }).locator('.slot-main').tap();
    await w(300);
    ok(t('tap elsewhere closes'), (await p.locator('.bin').count()) == 0);
    if (await p.locator('.editing').count()) await p.locator('.editing .slot-main').tap();
    await swipe('Leg press', -20);
    ok(t('small swipe closes'), (await p.locator('.bin').count()) == 0 || (await w(200), (await p.locator('.bin').count()) == 0));
    await swipe('Leg press');
    const [x, y] = await box('Leg press', '.slot-sub');
    await T('touchStart', Math.max(x, 40), y);
    await T('touchEnd');
    await w(300);
    ok(t('tap on swiped row closes, not opens'), (await p.locator('.bin').count()) == 0 && (await p.locator('.editing').count()) == 0);
    const b4 = await names();
    await swipe('Seated leg curl');
    await p.locator('.bin').tap();
    await w(100);
    n = await names();
    ok(t('removed'), !n.includes('Seated leg curl') && n.length == 5, n);
    await shot('dr4');
    await p.getByRole('button', { name: 'Undo' }).tap();
    n = await names();
    ok(t('undo'), n.join() == b4.join(), n);
    await swipe('Squat');
    await p.locator('.bin').tap();
    n = await names();
    ok(t('main removable'), !n.includes('Squat'), n);
    await p.getByRole('button', { name: 'Undo' }).tap();
    ok(t('main undo first'), (await names())[0] == 'Squat' && (await p.locator('.role-main').count()) == 1);
    await swipe('Hanging');
    await p.locator('.bin').tap();
    n = await names();
    ok(t('last row removed'), n.length == 5, n);
    await w(+process.env.W || 300);
    await p.reload();
    await p.getByRole('tab', { name: 'Legs' }).tap();
    n = await names();
    ok(t('saved after reload'), n.length == 5 && n[1] == 'Leg press', n);
    await p.evaluate(() => scrollTo(0, 120));
    await w(200);
    await swipe('Standing calf');
    await p.locator('.bin').tap();
    await p.getByRole('button', { name: 'Add exercise', exact: true }).tap();
    await p.getByRole('tab', { name: 'Calves' }).tap();
    await p.getByRole('button', { name: 'Add Standing calf raise' }).tap();
    await p.locator('.pick').getByRole('button', { name: 'Close', exact: true }).tap();
    ok(
      t('added back with its reps'),
      (await p.locator('.slots>li').last().innerText()).includes('3 × 10–15'),
      await p.locator('.slots>li').last().innerText(),
    );
    await p.evaluate(() => scrollTo(0, 120));
    await w(200);
    await p.locator('.slots>li', { hasText: 'Leg press' }).locator('.slot-main').tap();
    ok(t('tap opens'), await p.locator('.editing').isVisible());
    await p.locator('.editing').scrollIntoViewIfNeeded();
    await w(150);
    await shot('dr5');
    await p.getByRole('button', { name: 'Move Leg press down' }).tap();
    n = await names();
    ok(
      t('Move down button, stays open'),
      n[2] == 'Leg press' &&
        (await p
          .locator('.editing')
          .innerText()
          .then((s) => s.includes('Leg press'))),
      n,
    );
    ok(
      t('up off at top'),
      (await p.getByRole('button', { name: 'Move Leg press up' }).tap(),
      await p.getByRole('button', { name: 'Move Leg press up' }).isDisabled()),
    );
    await p.locator('.editing .slot-main').tap();
    await p.setViewportSize({ width: p.viewportSize().width, height: 480 });
    await p.evaluate(() => scrollTo(0, 0));
    await w(100);
    const last = (await names()).at(-1);
    await p
      .locator('.slots>li')
      .nth(1)
      .evaluate((e) => scrollTo(0, e.offsetTop - 0 + e.closest('ul').offsetTop - 250 > 0 ? 120 : 0));
    await w(150);
    const s0 = await p.evaluate(() => scrollY);
    {
      const [x, y] = await box('Leg press');
      await T('touchStart', x, y);
      await w(1100);
      for (let i = 1; i <= 6; i++) {
        await T('touchMove', x, y + ((470 - y) * i) / 6);
        await w(16);
      }
      await w(1200);
      const s1 = await p.evaluate(() => scrollY);
      await T('touchEnd');
      await w(150);
      n = await names();
      ok(t('edge scroll reaches end'), s1 > s0 && n.at(-1) == 'Leg press', [s0, s1, n]);
    }
  } catch (e) {
    console.log('FAIL', D, e.message.slice(0, 1500));
    await p.screenshot({ path: S + 'drerr.png' });
  }
});
(async () => {
  const b = await chromium.launch();
  await Promise.all(J.map((f) => f(b)));
  await b.close();
})();
