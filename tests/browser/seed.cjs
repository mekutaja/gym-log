const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const U = require('./env.cjs').url;
const DEV = {
  i: { ...devices['iPhone 14 Pro'] },
  p: { ...devices['Pixel 7'] },
  g: { ...devices['Galaxy S8'] },
  s: { ...devices['Pixel 7'], viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 } },
};
const w = (p, n = 200) => p.waitForTimeout(n);
const rows = (p) =>
  p
    .locator('.own-days .slots>li')
    .evaluateAll((l) =>
      l.map((x) => (x.querySelector('input') ? '[' + x.querySelector('input').value + ']' : x.querySelector('.slot-name').textContent)),
    );
const tabs = (p) => p.locator('.day-bar [role=tab]').allInnerTexts();
const toast = (p) => p.locator('.toast').allInnerTexts();
const go = async (p, h) => {
  await p.evaluate((h) => (location.hash = h), h);
  await w(p);
};
const db = (p) =>
  p.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open('gym-log', 1);
        r.onsuccess = () => {
          const d = r.result,
            t = d.transaction(['sessions', 'meta']);
          const o = {};
          t.objectStore('sessions').getAll().onsuccess = (e) => (o.sessions = e.target.result);
          for (const k of ['exercises', 'program', 'settings']) t.objectStore('meta').get(k).onsuccess = (e) => (o[k] = e.target.result);
          t.oncomplete = () => {
            d.close();
            res(o);
          };
        };
      }),
  );
const seed = (p, data) =>
  p.evaluate(
    (data) =>
      new Promise((res, rej) => {
        const r = indexedDB.open('gym-log', 1);
        r.onsuccess = () => {
          const d = r.result,
            t = d.transaction(['sessions', 'meta'], 'readwrite');
          for (const s of data.sessions || []) t.objectStore('sessions').put(s);
          for (const k of ['exercises', 'program', 'settings']) if (data[k]) t.objectStore('meta').put(data[k], k);
          t.oncomplete = () => {
            d.close();
            res();
          };
          t.onerror = rej;
        };
      }),
    data,
  );
// Without a graphics card 3D eats the processor and makes timed taps late, so only body-3d.cjs draws it.
async function run(jobs, args = ['--disable-3d-apis']) {
  const b = await chromium.launch({ args });
  const q = jobs.slice();
  await Promise.all(
    [1, 2, 3, 4].map(async () => {
      for (let j; (j = q.shift());) {
        const [n, d, f] = j;
        const c = await b.newContext({ ...DEV[d], colorScheme: 'dark', acceptDownloads: true });
        const p = await c.newPage();
        p.setDefaultTimeout(3500);
        const out = [];
        const log = (...a) => out.push(a.map((x) => (typeof x == 'string' ? x : JSON.stringify(x))).join(' '));
        p.dlg = [];
        p.answer = true;
        p.on('dialog', (x) => {
          p.dlg.push(x.message());
          p.answer ? x.accept() : x.dismiss();
        });
        p.on('pageerror', (e) => log('PAGEERROR', e.message));
        p.shot = (s) => p.screenshot({ path: OUT + s + '.png' });
        p.cdp = await c.newCDPSession(p);
        p.back = async () => {
          const h = await p.cdp.send('Page.getNavigationHistory');
          if (h.currentIndex < 1 || h.entries[h.currentIndex - 1].url == 'about:blank') {
            log('(back leaves app)');
            return false;
          }
          await p.cdp.send('Page.navigateToHistoryEntry', { entryId: h.entries[h.currentIndex - 1].id });
          await w(p, 350);
          return true;
        };
        p.touch = (type, x, y) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
        try {
          await p.goto(U);
          await p
            .getByText('Continue in the browser')
            .tap({ timeout: 2500 })
            .catch(() => log('no continue'));
          await f(p, log, c);
        } catch (e) {
          log('EXC', e.message.slice(0, 500));
          await p.shot('exc_' + n + '_' + d);
        }
        console.log('## ' + n + ' ' + d + '\n' + out.join('\n'));
        await c.close();
      }
    }),
  );
  await b.close();
}
module.exports = { run, w, rows, tabs, toast, go, db, seed, U, DEV };
