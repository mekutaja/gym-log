// Someone's own exercise: asks how it moves, gets swaps, is offered as one, and an earlier one can be completed in Program.
const { run, w, go, db, seed } = require('./seed.cjs');
const test = async (p, log) => {
  const ok = (n, v, x = '') => log(v ? 'ok  ' : 'FAIL', n, v ? '' : x);
  const form = p.locator('.pick-own');
  const edit = p.locator('.slot-edit');
  const add = () => form.getByRole('button', { name: 'Add', exact: true }).tap();
  const names = () => p.locator('.pick-row b').allInnerTexts();
  const mine = async () => (await db(p)).exercises.find((e) => e.id === 'floor-press');
  const open = async (n) => {
    await p.locator('.slot-main', { hasText: n }).first().tap();
    await w(p);
  };
  await p.locator('.plan-row').nth(2).tap();
  await require('./fill.cjs')(p);
  await go(p, '#/program');
  await p.getByRole('button', { name: 'Add exercise', exact: true }).tap();
  await p.locator('.pick input').fill('Floor press');
  await p.getByRole('button', { name: 'Add “Floor press”' }).tap();
  ok('no movement asked before the muscle', !(await form.getByText('How does it move?').isVisible()));
  await form.locator('select').selectOption('biceps');
  ok('one movement: not asked', !(await form.getByText('How does it move?').isVisible()));
  await form.locator('select').selectOption('chest');
  ok('asked for chest', (await form.getByRole('radio').allInnerTexts()).join() === 'Press,Fly');
  await add();
  ok('needs an answer', await p.getByText('Choose how it moves').isVisible());
  await form.getByRole('radio', { name: 'Press' }).tap();
  ok('says what it is like', await form.getByText('Like bench press').isVisible());
  ok('touch size', (await form.locator('button').evaluateAll((l) => l.filter((x) => x.offsetHeight < 40).length)) === 0);
  await add();
  await w(p, 450);
  ok('saved', (await mine())?.move === 'press' && (await mine()).muscle === 'chest', await mine());
  await p.locator('.pick').getByRole('button', { name: 'Close', exact: true }).tap();

  // As added before the app asked, by an import for example.
  const d = await db(p);
  await seed(p, { exercises: d.exercises.map(({ muscle, move, ...e }) => (e.id === 'floor-press' ? e : { ...e, ...(muscle && { muscle }), ...(move && { move }) })) });
  await p.reload();
  await w(p, 400);
  await p.getByText('Continue in the browser').tap({ timeout: 800 }).catch(() => {});
  await open('Floor press');
  await edit.locator('select').first().selectOption('chest');
  await edit.getByRole('radio', { name: 'Press' }).tap();
  await edit.locator('select').first().focus();
  ok('menus show their arrow, also when in use', await edit.locator('select').evaluateAll((l) => l.length === 4 && l.every((x) => getComputedStyle(x).backgroundImage.includes('gradient'))));
  await edit.evaluate((e) => e.scrollIntoView());
  await p.shot('own_edit');
  ok('fits the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await edit.getByRole('button', { name: 'Save' }).tap();
  await w(p);
  ok('earlier one completed', (await mine())?.move === 'press', await mine());
  await open('Floor press');
  await edit.getByRole('button', { name: 'Replace' }).tap();
  await w(p);
  ok('has similar ones', (await p.locator('.pick-list .section-label').first().innerText()).toLowerCase() === 'similar', await names());
  await p.locator('.pick').getByRole('button', { name: 'Close', exact: true }).tap();
  await edit.getByRole('button', { name: 'Remove' }).tap();
  await w(p, 400);
  // The first exercise of a filled Push day is a press.
  await p.locator('.slot-main').first().tap();
  await w(p);
  ok('built-in ones are not asked', (await edit.getByText('Which muscle does it work most?').count()) === 0);
  await edit.getByRole('button', { name: 'Replace' }).tap();
  await w(p);
  ok('offered as a swap', (await names()).slice(0, 3).includes('Floor press'), await names());
};
run(['i', 'g', 's'].map((d) => ['own exercise', d, test]));
