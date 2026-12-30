const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const S = OUT;
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x));
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    ['iPhone 14 Pro', 'Galaxy S8'].map(async (D) => {
      const c = await b.newContext({ ...devices[D], colorScheme: 'dark' });
      const p = await c.newPage();
      p.setDefaultTimeout(5000);
      p.on('pageerror', (e) => console.log('FAIL', e.message));
      const d = await c.newCDPSession(p);
      const w = (ms) => p.waitForTimeout(ms),
        t = (n) => D + ' ' + n;
      const T = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
      const go = async (x, y, X, Y, hold, mid) => {
        await T('touchStart', x, y);
        await w(hold);
        for (let i = 1; i <= 8; i++) {
          await T('touchMove', x + ((X - x) * i) / 8, y + ((Y - y) * i) / 8);
          await w(16);
        }
        await w(200);
        if (mid) await mid();
        await T('touchEnd');
        await w(300);
      };
      const at = async (n, s = '.slot-name') => {
        const r = await p.locator('.opts>li', { hasText: n }).locator(s).boundingBox();
        return [r.x + r.width / 2, r.y + r.height / 2];
      };
      const names = () => p.locator('.opts .slot-name').allInnerTexts();
      const outer = () => p.locator('.slots>li>.slot-row .slot-name').allInnerTexts();
      const shot = (n) => (D[0] == 'i' ? p.screenshot({ path: S + n + '.png' }) : 0);
      try {
        await p.goto(require('./env.cjs').url);
        await p.getByText('Continue in the browser').tap();
        await p.locator('.plan-row').first().tap();
        await require('./fill.cjs')(p);
        await p.evaluate(() => (location.hash = '#/program'));
        await w(200);
        const row = p.locator('.slots>li', { hasText: 'Leg press' }).first();
        await row.locator('.slot-main').tap();
        await p.locator('.opts').evaluate((e) => scrollTo(0, scrollY + e.getBoundingClientRect().top - 250));
        await w(200);
        const s = await names(),
          o = await outer();
        ok(t('three in rotation'), s.length == 3, s);
        await shot('ro1');
        ok(t('no handles in a rotation'), (await p.locator('.opts .grip').count()) == 0);
        let [x, y] = await at(s[2]);
        const Y = (await at(s[0]))[1];
        await go(x, y, x, Y - 10, 2100);
        let n = await names();
        ok(t('cannot be dragged'), n.join() == s.join() && (await p.locator('.lifted').count()) == 0, n);
        await p.locator('.opts').evaluate((e) => scrollTo(0, scrollY + e.getBoundingClientRect().top - 250));
        await w(200);
        [x, y] = await at(s[1]);
        await go(x + 50, y, x - 70, y, 0);
        ok(t('one bin'), (await p.locator('.bin').count()) == 1 && (await p.locator('.opts .bin').isVisible()));
        await shot('ro3');
        await p.locator('.bin').tap();
        n = await names();
        ok(t('removed'), n.join() == [s[0], s[2]].join(), n);
        await p.getByRole('button', { name: 'Undo' }).tap();
        await w(100);
        await row.locator('.slot-main').tap();
        n = await names();
        ok(t('undo in place'), n.join() == s.join(), n);
        await p.locator('.opts').evaluate((e) => scrollTo(0, scrollY + e.getBoundingClientRect().top - 250));
        await w(200);
        [x, y] = await at(s[0]);
        await go(x, y, x, y, 2300);
        await p.evaluate(
          ([x, y]) =>
            document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })),
          [x, y],
        );
        await w(100);
        ok(t('long hold does not open'), (await p.locator('.opts form').count()) == 0);
        await p.locator('.opts .opt-row').first().tap();
        ok(t('tap opens'), (await p.locator('.opts form').count()) == 1);
        await p.locator('.opts .opt-row').first().tap();
        const chips = () => p.locator('.chips:not(.kinds) .on').innerText(),
          rows = () => p.locator('.pick-row b').allInnerTexts(),
          X = () => p.locator('.pick').getByRole('button', { name: 'Close', exact: true }).tap();
        await p.getByRole('button', { name: 'Add to this rotation' }).tap();
        await w(150);
        ok(t('rotation list on Legs'), (await chips()) == 'Legs', await chips());
        ok(t('similar first'), (await p.locator('.pick-list .section-label').first().innerText()).toLowerCase() == 'similar');
        await shot('ro2');
        await p.locator('.pick input').first().fill('smtih squat');
        await w(100);
        ok(t('typo help'), (await rows())[0] == 'Smith machine squat', await rows());
        await p.getByRole('button', { name: 'Add Smith machine squat' }).tap();
        await X();
        n = await names();
        ok(t('added to rotation, still open'), n.length == 4 && n[3] == 'Smith machine squat', n);
        await row.locator('.slot-main').tap();
        const k = p.locator('.slots>li', { hasText: 'DB Romanian' });
        await k.locator('.slot-main').tap();
        await k.getByRole('button', { name: 'Replace' }).tap();
        await w(150);
        ok(t('replace title'), await p.getByRole('heading', { name: 'Replace DB Romanian deadlift' }).isVisible());
        await shot('ro4');
        const sim = (await rows()).slice(0, 3);
        await p.locator('.pick input').first().fill('db rom');
        await w(100);
        ok(t('itself is not offered'), await p.locator('.pick-row').first().isDisabled());
        await p.locator('.pick input').first().fill('');
        await w(100);
        await p.locator('.pick-row').first().tap();
        await w(150);
        let o2 = (await outer()).join('|');
        ok(t('replaced, closed'), (await p.locator('.pick').count()) == 0 && o2.includes(sim[0]) && !o2.includes('DB Romanian'), [sim, o2]);
        const k2 = p.locator('.slots>li', { hasText: sim[0] }).first();
        if (!(await k2.locator('form').count())) await k2.locator('.slot-main').tap();
        await k2.getByRole('button', { name: 'Replace' }).tap();
        ok(
          t('way back first'),
          (await p.locator('.pick-row').first().innerText()).includes('What you had before'),
          await p.locator('.pick-row').first().innerText(),
        );
        await p
          .getByRole('button', { name: 'Add your own' })
          .count()
          .then((c) => c && p.getByRole('button', { name: 'Add your own' }).tap());
        const own = p.locator('.pick-own');
        if (!(await own.count())) await p.locator('.pick-list .dashed').tap();
        await own.locator('input').fill('My hinge');
        await own.locator('select').selectOption('hamstrings');
        await own.getByRole('radio', { name: 'Hip hinge' }).tap();
        await own.getByRole('button', { name: 'Use', exact: true }).tap();
        await w(150);
        ok(t('own exercise replaces'), (await outer()).join('|').includes('My hinge'));
        await p.reload();
        ok(t('saved'), (await outer()).join('|').includes('My hinge'));
      } catch (e) {
        console.log('FAIL', D, e.message.slice(0, 600));
        await p.screenshot({ path: S + 'roerr.png' });
      }
    }),
  );
  await b.close();
})();
