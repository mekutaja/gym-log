// Renders the PNG app icons from public/icons/favicon.svg. Run: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
// Uses whichever Playwright is installed (it is not a project dependency).
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icons/favicon.svg', import.meta.url), 'utf8');
const out = (name) => new URL(`../public/icons/${name}`, import.meta.url).pathname;

// iOS and maskable icons must be full-bleed squares: the OS applies its own rounding.
const square = svg.replace('rx="112" ', '');
// Maskable: keep the glyph inside the 80% safe zone.
const maskable = square.replace('<g fill', '<g transform="translate(51.2 51.2) scale(0.8)" fill');

const jobs = [
  ['icon-192.png', svg, 192],
  ['icon-512.png', svg, 512],
  ['icon-maskable-512.png', maskable, 512],
  ['apple-touch-icon.png', square, 180],
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [name, markup, size] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`,
  );
  await page.screenshot({ path: out(name), omitBackground: true });
}
await browser.close();
