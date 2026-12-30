const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x));
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    [
      ['iPhone', devices['iPhone 14 Pro']],
      ['S8', devices['Galaxy S8']],
      ['320', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
    ].map(async ([D, dev]) => {
      const c = await b.newContext({ ...dev, colorScheme: 'dark' });
      const p = await c.newPage();
      p.setDefaultTimeout(5000);
      p.on('pageerror', (e) => console.log('FAIL', e.message));
      const d = await c.newCDPSession(p),
        w = (ms) => p.waitForTimeout(ms),
        t = (n) => D + ' ' + n;
      const T = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
      const start = async (plan) => {
        await p.goto(require('./env.cjs').url);
        await p.locator('.plan-pick').waitFor();
        if (await p.getByText('Continue in the browser').count()) await p.getByText('Continue in the browser').tap();
        await p.locator('.plan-row').nth(plan).tap();
        await require('./fill.cjs')(p);
        await p.evaluate(() => (location.hash = '#/program'));
        await w(200);
      };
      const li = (n) => p.locator('.slots>li', { hasText: n }).first(),
        names = () => p.locator('.slots .slot-name').allInnerTexts(),
        X = () => p.locator('.pick').getByRole('button', { name: 'Close', exact: true }).tap();
      const mid = async (l) => {
        await l.evaluate((e) => scrollTo(0, scrollY + e.getBoundingClientRect().top - 220));
        await w(80);
      };
      const swipe = async (n) => {
        await mid(li(n));
        const r = await li(n).locator('.slot-main').boundingBox();
        const y = r.y + r.height / 2;
        await T('touchStart', r.x + 180, y);
        for (let i = 1; i <= 6; i++) {
          await T('touchMove', r.x + 180 - i * 22, y);
          await w(16);
        }
        await T('touchEnd');
        await w(250);
        await p.locator('.bin').tap();
        await w(100);
      };
      const twice = async () => {
        const a = await p.evaluate(
          () =>
            new Promise((r) => {
              const q = indexedDB.open('gym-log');
              q.onsuccess = () => {
                const db = q.result,
                  n = [...db.objectStoreNames],
                  out = [];
                const tx = db.transaction(n);
                n.forEach((s) => {
                  tx.objectStore(s).getAll().onsuccess = (e) => out.push(...e.target.result);
                });
                tx.oncomplete = () => r(JSON.stringify(out));
              };
            }),
        );
        const prog = JSON.parse(a).flatMap((x) => (x?.days ? [x] : x?.value?.days ? [x.value] : x?.program?.days ? [x.program] : []));
        return prog.length
          ? prog
              .flatMap((q) => Object.values(q.days))
              .some((s) => {
                const i = s.flatMap((z) => z.options.map((o) => o.exerciseId));
                return new Set(i).size != i.length;
              })
          : 'no program found';
      };
      try {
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
        await start(2);
        await p.getByRole('tab', { name: 'Legs' }).tap();
        await w(100);
        const leg = (await names())[1]
          .split('\n')
          .pop()
          .split(' / ')[0]
          .replace(/^(KEEP|ROTATE|MAIN)\s*/i, '');
        await swipe(leg);
        ok(t('undo there'), (await p.locator('.toast.undo').count()) == 1);
        await p.getByRole('button', { name: 'Add exercise' }).tap();
        await w(80);
        ok(t('no undo over the list'), (await p.locator('.toast.undo').count()) == 0);
        await p.locator('.pick input').first().fill(leg);
        await w(100);
        await p.getByRole('button', { name: 'Add ' + leg, exact: true }).tap();
        await X();
        await w(300);
        ok(t('back once'), (await names()).filter((n) => n.includes(leg)).length == 1, await names());
        ok(t('nothing twice in database'), (await twice()) === false, await twice());
        let n0 = (await names()).length;
        await p.getByRole('button', { name: 'Add exercise' }).tap();
        await w(80);
        await p.locator('.pick input').first().fill('curl');
        await w(100);
        const r = await p.locator('.pick-row:enabled').first().boundingBox();
        for (let k = 0; k < 2; k++) {
          await p.touchscreen.tap(r.x + 80, r.y + r.height / 2);
          await w(90);
        }
        await w(450);
        await X();
        ok(t('double tap adds one'), (await names()).length == n0 + 1, await names());
        await p.getByRole('tab', { name: 'Push' }).tap();
        await p.getByRole('button', { name: 'Add exercise' }).tap();
        await p.locator('.pick input').first().fill('hanging leg');
        await w(100);
        await p.locator('.pick-row').first().tap();
        await X();
        await mid(li('Hanging leg raise'));
        await li('Hanging leg raise').locator('.slot-main').tap();
        await w(80);
        await p.getByRole('button', { name: 'Replace' }).tap();
        await w(150);
        ok(t('abs on Push opens All'), (await p.locator('.chips:not(.kinds) .on').innerText()) == 'All');
        ok(t('similar first'), /similar/i.test(await p.locator('.pick-list .section-label').first().innerText()));
        await X();
        await li('Hanging leg raise').locator('.slot-main').tap();
        const m = li('Machine shoulder press');
        for (const ms of [600, 1200, 1800]) {
          await mid(m);
          const q = await m.locator('.slot-main').boundingBox();
          await T('touchStart', q.x + 80, q.y + 20);
          await w(ms);
          await T('touchEnd');
          await w(150);
          ok(t(ms + ' ms opens nothing'), (await p.locator('.editing').count()) == 0);
        }
        await m.locator('.slot-main').tap();
        ok(t('tap opens'), (await p.locator('.editing').count()) == 1);
        await p.getByRole('button', { name: 'Replace' }).tap();
        await w(150);
        const x = await p.locator('.pick-head .round').boundingBox();
        ok(t('X 44 wide'), x.width >= 44 && x.x + x.width <= dev.viewport.width, x);
        await X();
        await m.locator('.slot-main').tap();
        await p.getByRole('button', { name: 'Add exercise' }).tap();
        const long = 'Superlongexercisename'.repeat(3).slice(0, 60);
        await p.locator('.pick input').first().fill(long);
        await p.locator('.pick-list .dashed').tap();
        await p.locator('.pick-own select').selectOption('chest');
        await p.locator('.pick-own').getByRole('radio', { name: 'Press' }).tap();
        await p.locator('.pick-own .primary').tap();
        await w(450);
        await X();
        await mid(li(long));
        const gr = await li(long).locator('.grip').boundingBox();
        ok(t('long name keeps handle'), gr.x + gr.width <= dev.viewport.width, gr);
        await li(long).locator('.slot-main').tap();
        await p.getByRole('button', { name: 'Replace' }).tap();
        await w(150);
        const y = await p.locator('.pick-head .round').boundingBox();
        ok(t('long name keeps X'), y.width >= 44 && y.x + y.width <= dev.viewport.width, y);
        if (D == '320') await p.screenshot({ path: OUT + 'q2.png' });
        await X();
        const V = dev.viewport,
          bar = () => p.locator('.tabbar').isVisible(),
          size = async (w0, h0) => {
            await p.setViewportSize({ width: w0, height: h0 });
            await p.evaluate(() => kb(null, 0));
            await w(150);
          };
        await p.locator('.slot-edit input').first().focus();
        await p.evaluate(() => kb(innerHeight * 0.55, 40));
        ok(t('keyboard hides bar'), !(await bar()));
        await p.evaluate(() => kb(null, 0));
        ok(t('closed, still in box: bar back'), await bar());
        await size(V.height, V.width);
        ok(t('turned, still in box: bar'), await bar());
        await size(V.width, Math.round(V.height * 0.55));
        ok(t('split, still in box: bar'), await bar());
        await size(V.width, V.height);
        await li(long).locator('.slot-main').tap();
        await w(100);
        await swipe(long);
        const u = await p.getByRole('button', { name: 'Undo' }).boundingBox();
        ok(t('Undo on screen'), u.x + u.width <= V.width && u.width >= 44, u);
        if (D == '320') await p.screenshot({ path: OUT + 'q3.png' });
        await p.getByRole('button', { name: 'Undo' }).tap();
        await w(100);
        ok(t('Undo works'), (await li(long).count()) == 1);
        await p.getByRole('button', { name: 'Add exercise' }).tap();
        await p.locator('.pick input').first().fill('barbell bench press');
        await w(100);
        ok(
          t('barbell bench press'),
          (await p.locator('.pick-row').allInnerTexts()).some((x) => x.startsWith('Bench press')),
        );
      } catch (e) {
        console.log('FAIL', D, e.message.slice(0, 500));
        await p.screenshot({ path: OUT + 'q2err.png' });
      }
    }),
  );
  await b.close();
})();
