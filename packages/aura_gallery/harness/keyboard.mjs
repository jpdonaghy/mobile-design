// Drives harness/pages/keyboard.html and fit.html in the Chrome on this machine: Tab, Shift+Tab,
// Enter and Space through three views between two plain buttons, a press in a view and then Tab,
// and screenshots of specimens centred in fixed and content-sized views. Prints a JSON report.
//
//   node harness/keyboard.mjs [--bundle build/web] [--out harness/out/keyboard] [--port 4874]
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../..');
const { chromium } = await import(join(repo, 'tools/node_modules/playwright-core/index.mjs'));

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};
const out = resolve(arg('out', join(here, 'out', 'keyboard')));
mkdirSync(out, { recursive: true });

const { server, origin } = await startServer({ port: Number(arg('port', 4874)), bundle: arg('bundle', 'build/web') });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 });
const report = {};
const consoleLines = [];

async function open(name) {
  const page = await context.newPage();
  page.on('console', (m) => consoleLines.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => consoleLines.push(`[pageerror] ${e.message}`));
  await page.goto(`${origin}/sub/path/harness/${name}?fonts=0`);
  await page.waitForFunction(() => window.harness && window.harness.readyLog.length >= window.harness.views.size, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  return page;
}

// Keyboard: start on the plain button before the views, Tab forward to the one after (pressing
// Enter and Space in each view on the way), then Shift+Tab all the way back.
{
  const page = await open('keyboard.html');
  await page.evaluate(() => document.querySelector('#before').focus());
  const press = async (key) => {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  };
  for (let i = 0; i < 3; i++) {
    await press('Tab');
    if (i === 2) await page.screenshot({ path: join(out, 'button-focused.png'), clip: { x: 0, y: 0, width: 1000, height: 360 } });
    await press('Enter');
    await press('Space');
  }
  await press('Tab');
  for (let i = 0; i < 4; i++) await press('Shift+Tab');
  report.keyboard = await page.evaluate(() => window.keyLog.map((l) => `${l.key === ' ' ? 'Space' : l.key}: ${l.from} -> ${l.to}${l.taken ? ' (taken)' : ''}`));
  report.scrolledBySpace = await page.evaluate(() => Math.round(scrollY));
  await page.close();
}

// A press, then Tab: a press on nothing in a view puts the keyboard in it, on no control, and the
// next Tab goes to its first control (taken), where the one after leaves for the page.
{
  const page = await open('keyboard.html');
  const box = await page.locator('#button').boundingBox();
  await page.mouse.click(box.x + 8, box.y + 8);
  await page.waitForTimeout(400);
  for (const key of ['Tab', 'Tab']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  }
  report.pressThenTab = await page.evaluate(() => window.keyLog.map((l) => `${l.key}: ${l.from} -> ${l.to}${l.taken ? ' (taken)' : ''}`));
  await page.close();
}

// Fit: every view outlined, so a clipped or off-centre specimen shows.
{
  const page = await open('fit.html');
  await page.screenshot({ path: join(out, 'fit.png'), fullPage: true });
  report.fit = join(out, 'fit.png');
  await page.close();
}

report.console = consoleLines.filter((l) => !l.startsWith('[debug]'));
console.log(JSON.stringify(report, null, 1));
await browser.close();
server.close();
