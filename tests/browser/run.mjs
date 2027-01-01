// npm run test:browser            builds the app and runs every script here
// npm run test:browser -- days    only scripts with "days" in the name
// Needs Playwright with Chromium. Cloud sessions have it; elsewhere: npm i --no-save playwright && npx playwright install chromium
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../..', import.meta.url));
const PORT = process.env.PORT || '4179';
const HELPERS = ['env.cjs', 'fill.cjs', 'seed.cjs'];
const TOGETHER = 2;
/** Passed checks each script had when it was last changed. Fewer means it stopped half way. */
const CHECKS = {
  'android-back': 24, 'body-3d': 38, 'days-qa': 46, 'double-tap-qa': 23, 'drag-and-swipe': 72, 'empty-start': 94, 'exercise-list': 85,
  'hold-line': 24, keyboard: 22, 'list-details': 63, 'move-rows': 22, 'own-exercise': 48, progress: 55, rotation: 36, 'short-on-time': 12,
};

const vite = (...args) => [fileURLToPath(new URL('../../node_modules/vite/bin/vite.js', import.meta.url)), ...args];
const node = (args, opts = {}) => spawn(process.execPath, args, { cwd: root, env: { ...process.env, PORT }, ...opts });

const built = await new Promise((done) => node(vite('build'), { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', done));
if (built !== 0) process.exit(1);
const server = node(vite('preview', '--port', PORT, '--strictPort'), { stdio: ['ignore', 'ignore', 'inherit'] });
let bad = 0;
try {
  const up = async () => (await fetch(`http://localhost:${PORT}/gym-log/`).catch(() => null))?.ok;
  for (let i = 0; !(await up()); i++) {
    if (i > 50 || server.exitCode !== null) throw new Error(`The app did not start on port ${PORT}`);
    await wait(200);
  }
  const only = process.argv[2] ?? '';
  const names = readdirSync(here).filter((f) => f.endsWith('.cjs') && !HELPERS.includes(f) && f.includes(only)).map((f) => f.slice(0, -4));
  if (!names.length) throw new Error(`No script has "${only}" in its name`);
  const script = (name) => new Promise((done) => {
    let text = '';
    const run = node([`${here}${name}.cjs`], { stdio: 'pipe', timeout: 150_000 });
    run.stdout.on('data', (d) => { text += d; });
    run.stderr.on('data', (d) => { text += d; });
    run.on('exit', (code) => {
      const passed = (text.match(/^ok\b/gim) ?? []).length;
      const wrong = /^(FAIL|ERR|EXC|PAGEERROR)\b/m.test(text) || code !== 0 || passed < (CHECKS[name] ?? 1);
      if (wrong) bad++;
      console.log(`${wrong ? 'FAIL' : 'ok  '} ${name}: ${passed} checks passed${passed < (CHECKS[name] ?? 1) ? ` of ${CHECKS[name] ?? 1}` : ''}`);
      if (wrong) console.log(text.split('\n').filter((l) => !/^ok\b/i.test(l)).join('\n'));
      done();
    });
  });
  const worker = async () => { while (names.length) await script(names.shift()); };
  await Promise.all(Array.from({ length: TOGETHER }, worker));
} catch (e) {
  console.log(e.message);
  bad++;
} finally {
  server.kill();
}
process.exit(bad ? 1 : 0);
