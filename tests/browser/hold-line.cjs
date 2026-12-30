const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x));
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    ['iPhone 14 Pro', 'Galaxy S8'].map(async (D) => {
      const c = await b.newContext({ ...devices[D], colorScheme: 'dark' });
      const p = await c.newPage();
      p.setDefaultTimeout(5000);
      p.on('pageerror', (e) => console.log('FAIL', e.message));
      const d = await c.newCDPSession(p),
        w = (ms) => p.waitForTimeout(ms),
        t = (n) => D + ' ' + n;
      const T = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
      try {
        await p.goto(require('./env.cjs').url);
        await p.getByText('Continue in the browser').tap();
        await p.locator('.plan-row').first().tap();
        await require('./fill.cjs')(p);
        await p.evaluate(() => {
          location.hash = '#/program';
          document.querySelectorAll('.toast').forEach((e) => e.remove());
        });
        await w(200);
        const L = () => p.locator('.hold-line').count(),
          row = (i) => p.locator('.slots>li').nth(i),
          off = () =>
            p
              .locator('.hold-line path')
              .first()
              .evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset));
        const top = () => p.locator('.slots').evaluate((e) => scrollTo(0, scrollY + e.getBoundingClientRect().top - 20));
        await top();
        const at = async (i, s = '.slot-name') => {
          const r = await row(i).locator(s).first().boundingBox();
          return [r.x + 30, r.y + 10];
        };
        const shot = (n) => (D[0] == 'i' ? p.screenshot({ path: OUT + `ln${n}.png`, clip: { x: 0, y: 0, width: 393, height: 330 } }) : 0);
        const tops = () =>
          p.evaluate(() =>
            [...document.querySelectorAll('.slots>li .slot-name')]
              .map((e) => {
                const r = e.getBoundingClientRect();
                return Math.round(r.top * 10) / 10 + ',' + Math.round(r.left * 10) / 10;
              })
              .join('|'),
          );
        await p.evaluate(() => {
          window.seen = 0;
          new MutationObserver((m) =>
            m.forEach((x) =>
              x.addedNodes.forEach((n) => {
                if (n.classList?.contains('hold-line')) seen++;
              }),
            ),
          ).observe(document.body, { subtree: true, childList: true });
        });
        const seen = () => p.evaluate(() => seen);
        let [x, y] = await at(1);
        await T('touchStart', x, y);
        await T('touchEnd');
        await w(250);
        ok(t('tap: no line'), (await seen()) == 0);
        await row(1).locator('.slot-main').tap();
        await w(80);
        await top();
        await w(80);
        const before = await tops();
        [x, y] = await at(1);
        await T('touchStart', x, y);
        await w(450);
        ok(t('line drawing'), (await L()) == 1 && (await off()) > 25 && (await off()) < 90, (await L()) && (await off()));
        ok(t('no jump while holding'), (await tops()) == before);
        await shot(1);
        await w(300);
        await shot(2);
        await w(450);
        ok(t('lifted, line gone'), (await L()) == 0 && (await p.locator('.lifted').count()) == 1);
        ok(t('no jump at lift'), (await tops()) == before, [before, await tops()]);
        await shot(3);
        await T('touchEnd');
        await w(250);
        ok(t('classes cleaned'), (await p.locator('.held,.holding,.lifted,.dragging').count()) == 0);
        await T('touchStart', x, y);
        await w(600);
        await T('touchEnd');
        await w(60);
        ok(t('fading after early let-go'), (await p.locator('.hold-line.fading').count()) == 1);
        await w(300);
        ok(t('gone, nothing opened'), (await L()) == 0 && (await p.locator('.held,.holding,.editing').count()) == 0);
        let n = await seen();
        [x, y] = await at(0);
        await T('touchStart', x, y);
        await w(500);
        await T('touchEnd');
        await w(50);
        ok(t('Main: no line'), (await seen()) == n);
        [x, y] = await at(2);
        await T('touchStart', x, y);
        for (let i = 1; i <= 6; i++) {
          await T('touchMove', x, y - i * 12);
          await w(16);
        }
        await w(200);
        await T('touchEnd');
        await w(200);
        ok(t('scroll: no line'), (await seen()) == n);
        await top();
        await w(100);
        [x, y] = await at(2);
        await T('touchStart', x + 90, y);
        for (let i = 1; i <= 6; i++) {
          await T('touchMove', x + 90 - i * 20, y);
          await w(16);
        }
        await T('touchEnd');
        await w(300);
        ok(t('swipe: no line, bin'), (await seen()) == n && (await p.locator('.bin').count()) == 1);
        await p.touchscreen.tap(200, 8);
        await w(300);
        await p.locator('.slots>li', { hasText: 'Leg press' }).first().locator('.slot-main').tap();
        await w(100);
        const o = await p.locator('.opts .slot-name').first().boundingBox();
        await T('touchStart', o.x + 20, o.y + 8);
        await w(500);
        await T('touchEnd');
        await w(100);
        ok(t('rotation: no line'), (await seen()) == n);
      } catch (e) {
        console.log('FAIL', D, e.message.slice(0, 400));
      }
    }),
  );
  await b.close();
})();
