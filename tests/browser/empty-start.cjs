const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const U = require('./env.cjs').url;
const fs = require('fs');
const rows = (p) => p.locator('.own-days .slot-name').allInnerTexts();
const tabs = (p) => p.locator('.day-bar [role=tab]').allInnerTexts();
const go = (p, h) => p.evaluate((h) => (location.hash = h), h);
const w = (p, n = 150) => p.waitForTimeout(n);
const tap = (p, t) => p.locator('.pick-row', { hasText: t }).first().tap();
const J = {
  async start(p, ok) {
    await p.locator('.plan-row').nth(2).tap();
    await w(p, 450);
    ok('ppl days', (await rows(p)).join() == 'Push,Pull,Legs');
    await p.getByLabel('Another Push').tap();
    ok('Push A, Push B', (await rows(p)).join() == 'Push A,Pull,Legs,Push B');
    await p.getByLabel('Remove Push B').tap();
    ok('alone again: Push', (await rows(p)).join() == 'Push,Pull,Legs');
    await p.getByLabel('Another Push').tap();
    const g = await p.locator('.own-days .grip').nth(3).boundingBox(),
      q = await p.locator('.own-days .grip').nth(1).boundingBox();
    const c = await p.context().newCDPSession(p);
    const T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
    const x = g.x + 20;
    await T('touchStart', x, g.y + 20);
    for (let y = g.y + 20; y > q.y + 5; y -= 8) {
      await T('touchMove', x, y);
      await w(p, 10);
    }
    await T('touchEnd');
    await w(p, 400);
    ok('dragged up', (await rows(p)).join() == 'Push A,Push B,Pull,Legs', (await rows(p)).join());
    await p.getByLabel('Rename Legs').tap();
    await p.locator('.day-rename input').fill('Leg day');
    await p.keyboard.press('Enter');
    ok('renamed', (await rows(p)).join() == 'Push A,Push B,Pull,Leg day');
    await p.locator('.day-more').tap();
    await p.locator('.day-chip', { hasText: 'Abs' }).tap();
    for (let i = 0; i < 6; i++) await p.getByLabel('Another Pull').first().tap();
    ok('nine at most', (await rows(p)).length == 9);
    await p.getByLabel('Remove Leg day').tap();
    await w(p, 450);
    await p.locator('.day-chip', { hasText: 'Other' }).tap();
    await p.locator('.own-days .day-type input').fill('Test & me');
    await p.keyboard.press('Enter');
    ok('own name', (await rows(p)).at(-1) == 'Test & me');
    for (const k of ['Pull E', 'Pull D', 'Pull C', 'Pull B'])
      if (await p.getByLabel('Remove ' + k).count()) {
        await p.getByLabel('Remove ' + k).tap();
        await w(p, 450);
      }
    ok('Pull alone', (await rows(p)).includes('Pull'), (await rows(p)).join());
    await p.getByRole('button', { name: 'Done' }).tap();
    await w(p);
    ok('tabs', (await tabs(p)).join() == ['Push A', 'Push B', 'Pull', 'Abs', 'Test & me'].join(), (await tabs(p)).join());
    ok('empty text', (await p.locator('.day-sum').innerText()) == 'Push A · no exercises yet', await p.locator('.day-sum').innerText());
    await p.getByRole('button', { name: 'Add exercise' }).tap();
    ok(
      'sections',
      (await p.locator('.pick-list .section-label').allInnerTexts()).join().toLowerCase() == 'chest,shoulders,triceps',
      (await p.locator('.pick-list .section-label').allInnerTexts()).join(),
    );
    await tap(p, 'Bench press');
    await tap(p, 'Dips');
    await p.locator('.kinds button', { hasText: 'Machine' }).tap();
    ok('no push-ups under machine', (await p.locator('.pick-row', { hasText: 'Push-ups' }).count()) == 0);
    await p.getByRole('searchbox').fill('press');
    ok(
      'search keeps filter',
      (await p.locator('.pick-row').allInnerTexts()).every((t) => !/DB|Bench press$/.test(t)),
    );
    await p.getByLabel('Close', { exact: true }).tap();
    await w(p);
    ok('2 added', (await p.locator('.day-sum').innerText()).includes('2 exercises'));
    await p.getByRole('tab', { name: 'Push B' }).tap();
    ok('Push B empty', (await p.locator('.day-sum').innerText()).includes('no exercises'));
    await p.getByText('Fill it for me').tap();
    ok(
      'B is different',
      !(await p.locator('.slot-name').allInnerTexts()).join().startsWith('Bench press') && (await p.locator('.slot-name').count()) == 5,
    );
    await p.getByRole('button', { name: 'Undo' }).tap();
    await w(p);
    ok('undo fill', (await p.locator('.day-sum').innerText()).includes('no exercises'));
    await p.getByLabel('Add or change days').tap();
    p.dlg = 0;
    await p.getByLabel('Remove Push A').tap();
    await p.getByRole('button', { name: 'Done' }).tap();
    await w(p);
    ok('asked before losing exercises', p.dlg == 1);
    ok('a saved name stays', (await tabs(p)).join() == 'Push B,Pull,Abs,Test & me', (await tabs(p)).join());
    await p.getByRole('button', { name: 'Undo' }).tap();
    await w(p);
    ok('undo days', (await tabs(p)).join() == 'Push A,Push B,Pull,Abs,Test & me', (await tabs(p)).join());
    await go(p, '#/');
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await w(p);
    ok('Push A workout', (await p.locator('h1').first().innerText()).includes('Push A'));
    await p.reload();
    await w(p, 400);
    ok(
      'days kept after reload',
      await go(p, '#/program')
        .then(() => w(p))
        .then(() => tabs(p))
        .then((t) => t.length == 5),
    );
  },
  async own(p, ok) {
    await p.locator('.plan-row').nth(3).tap();
    await w(p, 450);
    ok('no days, Done off', await p.getByRole('button', { name: 'Done' }).isDisabled());
    await p.locator('.own-days [aria-label=Back]').tap();
    ok('back to plans', await p.getByText('How do you train?').isVisible());
    await p.locator('.plan-row').nth(3).tap();
    await w(p, 450);
    for (const d of ['Chest', 'Back', 'Chest']) await p.locator('.day-chip', { hasText: d }).tap();
    ok('Chest A..', (await rows(p)).join() == 'Chest A,Back,Chest B');
    await p.getByRole('button', { name: 'Done' }).tap();
    await w(p);
    await p.getByRole('button', { name: 'Add exercise' }).tap();
    ok('one muscle: Chest first', (await p.locator('.chips .on').first().innerText()) == 'Chest');
    await p.getByLabel('Close', { exact: true }).tap();
    await go(p, '#/');
    ok('Today says add', (await p.locator('.hero-cta').innerText()) == 'Add exercises');
    await p.locator('.hero-cta').tap();
    await w(p);
    ok('to Program', await p.getByText('Fill it for me').isVisible());
  },
  async full(p, ok) {
    await p.locator('.plan-row').first().tap();
    await w(p, 450);
    ok('full days', (await rows(p)).join() == 'Full body A,Full body B,Full body C');
    await p.getByLabel('Another Full body').first().tap();
    ok('D', (await rows(p)).at(-1) == 'Full body D');
    await p.getByRole('button', { name: 'Done' }).tap();
    await w(p);
    ok('tabs', (await tabs(p)).join() == 'Day A,Day B,Day C,Full body D', (await tabs(p)).join());
    await p.getByRole('button', { name: 'Add exercise' }).tap();
    ok(
      'all, sorted',
      (await p.locator('.pick-list .section-label').count()) >= 6,
      (await p.locator('.pick-list .section-label').allInnerTexts()).join(),
    );
  },
  async swap(p, ok) {
    await p.locator('.plan-row').nth(2).tap();
    await w(p, 450);
    await require('./fill.cjs')(p);
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await p.getByLabel('Open Bench press big').tap();
    const f = p.locator('.focus:has(.fx-boxes)');
    await f.locator('.kg').fill('60');
    await f.locator('.reps').fill('8');
    await f.locator('.fx-cta').tap();
    await w(p);
    const open = async () => {
      await p.getByText("Can't do this one").tap();
      await p.getByText('Search all exercises').tap();
      await w(p, 300);
    };
    await open();
    ok(
      'at chest, similar first',
      (await p.locator('.chips .on').first().innerText()) == 'Chest' &&
        (await p.locator('.pick-list .section-label').first().innerText()).toLowerCase() == 'similar',
    );
    await p.getByRole('tab', { name: 'All push' }).tap();
    ok('in workout is grey', (await p.locator('.pick-row[disabled]').count()) >= 2);
    await p.getByRole('tab', { name: 'All', exact: true }).tap();
    await tap(p, 'Leg press');
    await w(p, 300);
    ok('swapped, still big', (await f.innerText()).includes('Leg press') && (await p.locator('.sheet').count()) == 0);
    await p.getByRole('button', { name: 'Close', exact: true }).tap();
    await w(p, 300);
    const body = await p.locator('.cards').innerText();
    ok('bench set kept', /Bench press/.test(body) && /Leg press/.test(body), body.slice(0, 200));
    await p.getByLabel('Open Leg press big').tap();
    await p.getByText("Can't do this one").tap();
    ok('way back', await p.getByText('Back to Bench press').isVisible());
    await p.getByText('Search all exercises').tap();
    await p.getByRole('searchbox').fill('bench press');
    await w(p);
    await p
      .locator('.pick-row')
      .filter({ hasText: /^Bench press/ })
      .first()
      .tap();
    await w(p, 300);
    ok('back through the list', (await f.innerText()).includes('Bench press'), (await f.innerText()).slice(0, 80));
    ok('its set too', (await f.locator('.fx-set').first().innerText()).includes('60'));
    await p.getByText("Can't do this one").tap();
    await p.getByRole('radio', { name: 'From now on' }).tap();
    await p.getByText('Search all exercises').tap();
    await p.getByRole('searchbox').fill('Minu press');
    await p.locator('.pick-list .dashed').tap();
    await w(p);
    await p.locator('.pick-own select').selectOption('chest');
    await p.locator('.pick-own').getByRole('radio', { name: 'Press' }).tap();
    await p.locator('.pick-own .primary').tap();
    await w(p, 300);
    ok(
      'own exercise swapped in',
      (await f.innerText()).includes('Minu press'),
      (
        await p
          .locator('.sheet')
          .innerText()
          .catch(() => '')
      ).slice(0, 200),
    );
    await p.getByText("Can't do this one").tap();
    ok('own: no dead end', await p.getByText('Search all exercises').isVisible());
    ok('no hurts', (await p.getByText(/hurt/i).count()) == 0);
    await p.getByText('Cancel').tap();
    await p.getByRole('button', { name: 'Close', exact: true }).tap();
    await w(p, 300);
    await go(p, '#/program');
    await w(p);
    ok('for good in program', (await p.locator('.slots').innerText()).includes('Minu press'));
  },
  async change(p, ok) {
    await p.locator('.plan-row').nth(2).tap();
    await w(p, 450);
    await require('./fill.cjs')(p);
    await go(p, '#/program');
    await p.getByText('Change plan').tap();
    await p.locator('.sheet .plan-row, .sheet button').filter({ hasText: 'Upper / Lower' }).tap();
    await w(p, 450);
    ok('new plan: its days', (await rows(p)).join() == 'Upper,Lower', (await rows(p)).join());
    await p.locator('.own-days [aria-label=Back]').tap();
    await w(p);
    ok('back: nothing changed', (await tabs(p)).join() == 'Push,Pull,Legs');
    await p.getByText('Change plan').tap();
    await p.locator('.sheet button').filter({ hasText: 'Upper / Lower' }).tap();
    await w(p, 450);
    await p.getByRole('button', { name: 'Done' }).tap();
    await w(p);
    ok('empty', (await tabs(p)).join() == 'Upper,Lower' && (await p.getByText('Fill it for me').isVisible()));
    await p.getByText('Change plan').tap();
    await p.locator('.sheet button').filter({ hasText: 'Push / Pull / Legs' }).tap();
    await w(p, 300);
    ok('old one back with exercises', (await tabs(p)).join() == 'Push,Pull,Legs' && !(await p.getByText('Fill it for me').isVisible()));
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
      p.dlg = 0;
      p.on('dialog', (x) => {
        p.dlg++;
        x.accept();
      });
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
