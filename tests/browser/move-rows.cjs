const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    ['iPhone 14 Pro', 'Pixel 7'].map(async (D) => {
      const c = await b.newContext({ ...devices[D] });
      const p = await c.newPage();
      p.setDefaultTimeout(5000);
      const d = await c.newCDPSession(p),
        w = (ms) => p.waitForTimeout(ms);
      const T = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
      try {
        await p.goto(require('./env.cjs').url);
        await p.getByText('Continue in the browser').tap();
        await p.locator('.plan-row').nth(2).tap();
        await require('./fill.cjs')(p);
        await p.evaluate(() => (location.hash = '#/program'));
        await w(200);
        const names = () => p.locator('.slots .slot-name').allInnerTexts();
        console.log(D, 'handles in main view:', await p.locator('.slots>li>.slot-row>.grip').count(), 'of', (await names()).length);
        for (const [n, sel, rest, wob, hold, want] of [
          ['handle at once', '.grip', 0, 0, 0, 1],
          ['handle after 0.5 s', '.grip', 500, 0, 0, 1],
          ['row 0.7 s', '.slot-name', 700, 0, 0, 0],
          ['row 1.1 s', '.slot-name', 1100, 0, 0, 1],
          ['row, slips 14 px', '.slot-name', 550, 14, 600, 1],
          ['row, slips 20 px up', '.slot-name', 550, -20, 600, 1],
          ['row, slides 40 px', '.slot-name', 550, 40, 600, 0],
        ]) {
          await p.evaluate(() => scrollTo(0, 250));
          await w(100);
          const a = await names(),
            s0 = await p.evaluate(() => scrollY);
          const r = await p.locator('.slots>li').nth(2).locator(sel).boundingBox();
          const x = r.x + r.width / 2,
            y = r.y + r.height / 2;
          await T('touchStart', x, y);
          await w(rest);
          if (wob) {
            for (let k = 1; k <= 5; k++) {
              await T('touchMove', x + 2, y + (wob * k) / 5);
              await w(16);
            }
            await w(hold);
            if (want) {
              const j = await p
                .locator('.lifted')
                .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42)
                .catch(() => 99);
              console.log(Math.abs(j) < 2 ? 'ok  ' : 'FAIL', D, n + ': no jump at lift', j);
            }
          }
          for (let i = 1; i <= 8; i++) {
            await T('touchMove', x, y + wob + i * 12);
            await w(16);
          }
          await w(150);
          await T('touchEnd');
          await w(300);
          const m = a.join() != (await names()).join();
          console.log(m == !!want ? 'ok  ' : 'FAIL', D, n, 'moved', m);
        }
        {
          await p.evaluate(() => scrollTo(0, 0));
          await w(100);
          const r = await p.locator('.slots>li').nth(2).locator('.slot-name').boundingBox();
          const x = r.x + 20,
            y = r.y + 8;
          await T('touchStart', x, y);
          for (let i = 1; i <= 10; i++) {
            await T('touchMove', x, y - i * 15);
            await w(16);
          }
          await T('touchEnd');
          await w(300);
          const sy = await p.evaluate(() => scrollY);
          console.log(sy > 60 ? 'ok  ' : 'FAIL', D, 'quick swipe up scrolls', sy);
        }
        await p.locator('.slots>li').nth(2).locator('.slot-main').tap();
        await w(100);
        const f = p.locator('.slot-edit input');
        console.log(
          D,
          'tap opens, boxes:',
          await f.count(),
          'enabled:',
          await f.evaluateAll((l) => l.filter((e) => !e.disabled && !e.readOnly).length),
          'buttons:',
          (await p.locator('.slot-edit button').allInnerTexts()).join('/'),
        );
        const sets = p.locator('.slot-edit input[type=number],.slot-edit input[inputmode=numeric]').first();
        await sets.fill('5');
        await p.locator('.slot-edit').getByRole('button', { name: 'Save' }).tap();
        await w(400);
        await p.reload();
        await w(200);
        console.log((await p.locator('.slots>li').nth(2).innerText()).includes('5 ×') ? 'ok  ' : 'FAIL', D, 'saved 5 sets');
      } catch (e) {
        console.log('ERR', D, e.message.slice(0, 300));
      }
    }),
  );
  await b.close();
})();
