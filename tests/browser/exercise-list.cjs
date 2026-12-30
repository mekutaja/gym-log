const OUT = require('./env.cjs').out;
const { chromium, devices } = require('playwright');
const S = OUT;
const U = require('./env.cjs').url;
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x));
const J = ['iPhone 14 Pro', 'Pixel 7', 'Galaxy S8'].map((D) => async (b) => {
  const c = await b.newContext({ ...devices[D], colorScheme: 'dark' });
  const p = await c.newPage();
  p.setDefaultTimeout(5000);
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => console.log('FAIL pageerror', D, e.message));
  const shot = (n) => (D == 'iPhone 14 Pro' ? p.screenshot({ path: S + n + '.png' }) : 0);
  const t = (n) => D + ' ' + n;
  const chips = () => p.locator('.chips:not(.kinds) button').allInnerTexts(),
    rows = () => p.locator('.pick-row b').allInnerTexts(),
    add = () => p.getByRole('button', { name: 'Add exercise', exact: true }),
    X = () => p.locator('.pick').getByRole('button', { name: 'Close', exact: true });
  try {
    await p.goto(U);
    await p.getByText('Continue in the browser').tap();
    await p.locator('.plan-row').nth(2).tap();
    await require('./fill.cjs')(p);
    await p.evaluate(() => (location.hash = '#/settings'));
    await p.locator('input[type=file]').setInputFiles(require('path').join(__dirname, 'made-up-workouts.csv'));
    await p.getByText('Import done').waitFor();
    await p.waitForTimeout(3500);
    await p.evaluate(() => (location.hash = '#/program'));
    await p.getByRole('tab', { name: 'Pull' }).tap();
    await add().tap();
    await p.waitForTimeout(400);
    await shot('pk1');
    ok(t('pull groups'), (await chips()).join() == 'All pull,Back,Biceps,Rear delts,Forearms,All', await chips());
    await p.getByRole('tab', { name: 'Back' }).tap();
    let r = await rows();
    ok(
      t('done before first'),
      r.slice(0, 4).sort().join() == ['Barbell row', 'Barbell shrug', 'Chin-up', 'One-arm cable row'].sort().join(),
      r,
    );
    ok(t('last weight'), await p.getByText('Last 42.5 kg × 9').isVisible());
    ok(t('in day disabled'), (await p.locator('.pick-row:disabled').count()) == 2);
    ok(
      t('no sideways scroll'),
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.pick').scrollWidth <= document.querySelector('.pick').clientWidth + 1,
      ),
    );
    ok(t('touch size'), (await p.locator('.pick button').evaluateAll((e) => e.filter((x) => x.offsetHeight < 44).length)) == 0);
    await p.locator('.pick-row', { hasText: 'T-bar row' }).tap();
    ok(t('stays open, marked'), await p.getByRole('button', { name: 'T-bar row, already in Pull' }).isVisible());
    await p.locator('.pick-row', { hasText: 'Pull-ups' }).tap();
    await p.locator('.pick input').fill('one hand cur');
    await p.waitForTimeout(100);
    ok(t('search one hand'), (await rows()).includes('One-arm cable curl'), await rows());
    await shot('pk2');
    await p.locator('.pick input').fill('bench');
    ok(t('search everywhere'), (await rows()).slice(0, 2).join() == 'Decline bench press,Bench press', await rows());
    await p.getByRole('tab', { name: 'Biceps' }).tap();
    ok(t('group clears search'), (await p.locator('.pick input').first().inputValue()) == '' && (await rows()).includes('Hammer curl'));
    await p.getByRole('tab', { name: 'All', exact: true }).tap();
    ok(t('all 120'), (await rows()).length == 120, (await rows()).length);
    await p.locator('.pick-list').evaluate((e) => (e.scrollTop = 1e6));
    await p.waitForTimeout(100);
    ok(
      t('end reachable'),
      (await p.getByRole('button', { name: 'Add your own' }).isVisible()) &&
        (await p.getByRole('button', { name: 'Add your own' }).evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight)),
    );
    await p.locator('.pick input').fill('Meadows row');
    await p.getByRole('button', { name: 'Add “Meadows row”' }).tap();
    await p.waitForTimeout(150);
    await shot('pk3');
    await p.locator('.pick-own').getByRole('button', { name: 'Add', exact: true }).tap();
    ok(t('asks muscle'), await p.getByText('Choose the muscle it works most').isVisible());
    await p.locator('.pick-own select').selectOption('upperBack');
    await p.locator('.pick-own').getByRole('radio', { name: 'Row' }).tap();
    await p.locator('.pick-own').getByRole('button', { name: 'Add', exact: true }).tap();
    await p.getByRole('tab', { name: 'Back' }).tap();
    ok(t('own under Back'), (await rows()).includes('Meadows row'), await rows());
    if (D != 'iPhone 14 Pro') {
      await p.locator('.pick-list').evaluate((e) => (e.scrollTop = 1e6));
      await p.getByRole('button', { name: 'Add your own' }).tap();
      await p.waitForTimeout(200);
      await p.goBack();
      await p.waitForTimeout(300);
      ok(t('Back: form -> list'), (await p.locator('.pick-row').count()) > 5);
      await p.goBack();
      await p.waitForTimeout(300);
      ok(
        t('Back: list closed, app open'),
        (await p.locator('.pick').count()) == 0 && (await p.getByRole('heading', { name: 'Program' }).isVisible()),
      );
    } else await X().tap();
    const sl = await p.locator('.slots').innerText();
    ok(
      t('in program'),
      ['T-bar row', 'Pull-ups', 'Meadows row'].every((n) => sl.includes(n)),
      sl,
    );
    await p.reload();
    ok(t('saved'), (await (await p.getByRole('tab', { name: 'Pull' }).tap(), p.locator('.slots')).innerText()).includes('Meadows row'));
    await p.evaluate(() => (location.hash = '#/'));
    await p.getByRole('button', { name: 'Start workout' }).tap();
    await add().scrollIntoViewIfNeeded();
    await add().tap();
    ok(t('workout: title'), await p.getByText('Add to Pull').isVisible());
    await p.getByRole('tab', { name: 'Forearms' }).tap();
    await p.locator('.pick-row', { hasText: 'Reverse curl' }).tap();
    await p.waitForTimeout(200);
    ok(
      t('workout: closes, added'),
      (await p.locator('.pick').count()) == 0 && (await p.locator('main').innerText()).includes('Reverse curl'),
    );
    await p.reload();
    ok(t('workout: saved'), (await p.locator('main').innerText()).includes('Reverse curl'));
    const leg = await p.evaluate(() => (location.hash = '#/program'));
    await p.getByRole('tab', { name: 'Legs' }).tap();
    await add().tap();
    ok(t('legs groups'), (await chips()).join() == 'All legs,Quads,Hamstrings,Glutes,Calves,Inner thigh,Outer thigh,Abs,All', await chips());
    await p.getByRole('tab', { name: 'Inner thigh' }).tap();
    ok(t('inner thigh'), (await rows()).join() == 'Hip adduction (knees in)', await rows());
    await p.getByRole('tab', { name: 'Outer thigh' }).tap();
    ok(t('outer thigh'), (await rows()).join() == 'Hip abduction (knees out)', await rows());
    await p.locator('.pick input').fill('adductor');
    ok(t('adductor'), (await rows())[0] == 'Hip adduction (knees in)', await rows());
    await X().tap();
    await p.getByRole('tab', { name: 'Push' }).tap();
    await add().tap();
    await p.getByRole('tab', { name: 'Delts' }).tap();
    await p.waitForTimeout(300);
    await shot('pk4');
    const tag = (n) => p.locator('.pick-row', { hasText: n }).locator('em').innerText();
    ok(t('delt tags'), (await tag('Overhead press')) + (await tag('Leaning DB')) + (await tag('Face pulls')) == 'FrontSideRear');
    ok(t('tag on every row'), (await p.locator('.pick-row em').count()) == (await rows()).length);
    ok(t('tags fit'), await p.locator('.pick-row').evaluateAll((e) => e.every((x) => x.scrollWidth <= x.clientWidth + 1)));
    await p.getByRole('tab', { name: 'Chest' }).tap();
    ok(t('no tags on chest'), (await p.locator('.pick-row em').count()) == 0);
  } catch (e) {
    console.log('FAIL', D, e.message.slice(0, 400));
    await p.screenshot({ path: S + 'pkerr.png' });
  }
});
(async () => {
  const b = await chromium.launch();
  await Promise.all(J.map((f) => f(b)));
  await b.close();
})();
