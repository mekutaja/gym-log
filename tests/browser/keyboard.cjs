const OUT = require('./env.cjs').out;
// The keyboard is stood in for by a fake visualViewport, as iOS reports it: shorter, and pushed down the page.
const { chromium, devices } = require('playwright');
const S = OUT;
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x));
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    ['iPhone 14 Pro', 'Pixel 7'].map(async (D) => {
      const c = await b.newContext({ ...devices[D], colorScheme: 'dark' });
      const p = await c.newPage();
      p.setDefaultTimeout(5000);
      p.on('pageerror', (e) => console.log('FAIL', e.message));
      const cdp = await c.newCDPSession(p);
      await p.addInitScript(() => {
        const t = new EventTarget();
        let H = null;
        Object.assign(t, { scale: 1, offsetTop: 0 });
        Object.defineProperty(t, 'height', {
          get: () => H ?? innerHeight,
          set: (v) => {
            H = v;
          },
        });
        Object.defineProperty(window, 'visualViewport', { value: t });
        window.kb = (h, o) => {
          t.height = h;
          t.offsetTop = o;
          t.dispatchEvent(new Event('resize'));
          t.dispatchEvent(new Event('scroll'));
        };
      });
      const pull = async (x, y, dy) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let i = 1; i <= 8; i++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (dy * i) / 8 }] });
          await p.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(400);
      };
      const sy = () => p.evaluate(() => scrollY),
        t = (n) => D + ' ' + n;
      try {
        await p.goto(require('./env.cjs').url);
        await p.getByText('Continue in the browser').tap();
        await p.locator('.plan-row').nth(2).tap();
        await require('./fill.cjs')(p);
        await p.evaluate(() => (location.hash = '#/program'));
        await p.waitForTimeout(150);
        await pull(200, 500, -150);
        ok(t('page scrolls without a sheet'), (await sy()) > 50, await sy());
        const s0 = await sy();
        await p.locator('.slots>li', { hasText: 'Incline DB' }).locator('.slot-main').tap();
        await p.getByRole('button', { name: 'Replace' }).tap();
        const s1 = await sy();
        await p.waitForTimeout(150);
        await pull(200, 120, -100);
        await pull(200, 600, -200);
        await pull(200, 600, 200);
        ok(t('page stays under Replace'), (await sy()) == s1, [s1, await sy()]);
        await p.locator('.sheet input').first().tap();
        await p.evaluate(() => kb(420, 60));
        await p.waitForTimeout(100);
        const r = await p.locator('.sheet').boundingBox(),
          i = await p.locator('.sheet input').first().boundingBox();
        ok(t('sheet ends at the keyboard'), Math.abs(r.y + r.height - 480) < 2 && r.y >= 60, r);
        ok(t('box in view'), i.y >= 60 && i.y + i.height <= 480, i);
        ok(
          t('no page between sheet and keyboard'),
          await p.evaluate(() => document.elementFromPoint(100, 520).closest('.sheet-back') !== null),
        );
        const s2 = await sy();
        await pull(200, 300, -150);
        await pull(200, 300, 200);
        ok(t('page stays with keyboard'), (await sy()) == s2);
        await p.evaluate(() => kb(innerHeight, 0));
        await p.locator('.pick').getByRole('button', { name: 'Close', exact: true }).tap();
        ok(t('tab bar without keyboard'), await p.locator('.tabbar').isVisible());
        await p.locator('.slot-edit input').first().tap();
        await p.evaluate(() => kb(420, 60));
        ok(t('no tab bar with keyboard'), !(await p.locator('.tabbar').isVisible()));
        await p.evaluate(() => kb(innerHeight, 0));
        ok(t('tab bar back'), await p.locator('.tabbar').isVisible());
        await p.getByRole('button', { name: 'Add exercise', exact: true }).tap();
        await p.waitForTimeout(100);
        const s3 = await sy();
        await pull(200, 500, -200);
        const l = await p.locator('.pick-list').evaluate((e) => e.scrollTop);
        ok(t('list itself scrolls'), l > 50 && (await sy()) == s3, l);
        await pull(200, 430, 250);
        await pull(200, 430, 250);
        ok(t('list top, page stays'), (await p.locator('.pick-list').evaluate((e) => e.scrollTop)) == 0 && (await sy()) == s3);
      } catch (e) {
        console.log('FAIL', D, e.message.slice(0, 1600));
      }
    }),
  );
  await b.close();
})();
