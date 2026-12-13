// Drives harness/pages/measures.html in the Chrome on this machine and checks what `aura:measures`
// says: every piece's width and height plus the specimen's own measures, each with its piece,
// left out where a variant lacks the pieces, sent again when a value changes and only then, and
// never stale across a change of variant or reading direction. Prints a JSON report.
//
//   node harness/measures.mjs [--bundle build/web] [--out harness/out/measures] [--port 4873]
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
const out = resolve(arg('out', join(here, 'out', 'measures')));
mkdirSync(out, { recursive: true });

const { server, origin } = await startServer({ port: Number(arg('port', 4873)), bundle: arg('bundle', 'build/web') });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1100, height: 1400 }, deviceScaleFactor: 2 });
const report = {};
const consoleLines = [];

async function open(query) {
  const page = await context.newPage();
  page.on('console', (m) => consoleLines.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => consoleLines.push(`[pageerror] ${e.message}`));
  await page.goto(`${origin}/sub/path/harness/measures.html?fonts=0&${query}`);
  await page.waitForFunction(() => (window.measuresLog ?? []).some((l) => l.type === 'aura:measures'), null, { timeout: 60000 });
  await page.waitForTimeout(400);
  return page;
}
const set = (page, target, name, value) =>
  page.evaluate(
    ([target, name, value]) => {
      const el = target === 'root' ? document.documentElement : document.querySelector('#stage');
      if (value == null) el.removeAttribute(name);
      else el.setAttribute(name, value);
    },
    [target, name, value],
  );
const sent = (page) => page.evaluate(() => window.measuresLog.filter((l) => l.type === 'aura:measures').map((l) => l.measures));
// One line per measurement: `part id=value [token]`.
const lines = (measures) => measures.map((m) => `${m.part} ${m.id}=${m.value}${m.token ? ` [${m.token}]` : ''}`);

// Each variant on its own page, as the site mounts it.
report.lists = {};
for (const [specimen, variants] of [['button', ['with-icon', 'ghost', 'icon-only']], ['foundation-surfaces', ['sheet']], ['icon', ['size-24']]]) {
  for (const variant of variants) {
    const page = await open(`specimen=${specimen}&variant=${variant}`);
    report.lists[`${specimen}/${variant}`] = lines((await sent(page)).at(-1));
    if (variant === 'with-icon') await page.screenshot({ path: join(out, 'button-with-icon-list.png'), fullPage: true });
    await page.close();
  }
}

// Changes on one page: each event after the first, as the lines that differ.
{
  const page = await open('specimen=button&variant=with-icon');
  const steps = [
    ['host', 'data-variant', 'icon-only'],
    ['host', 'data-variant', 'with-icon'],
    ['root', 'dir', 'rtl'],
    ['root', 'dir', 'ltr'],
    ['root', 'data-density', 'compact'],
    ['root', 'data-text-scale', '2'],
    ['root', 'data-radius', 'sharp'],
    ['root', 'data-palette', 'black'],
    ['root', 'data-theme', 'dark'],
    ['host', 'data-layers', 'on'],
  ];
  report.changes = [];
  for (const [target, name, value] of steps) {
    const before = (await sent(page)).length;
    await set(page, target, name, value);
    await page.waitForTimeout(700);
    const all = await sent(page);
    const fresh = all.slice(before);
    const prev = lines(all[before - 1]);
    report.changes.push({
      set: `${name}=${value}`,
      events: fresh.length,
      differs: fresh.map((m) => lines(m).filter((l) => !prev.includes(l))),
    });
  }
  await page.close();
}

report.console = consoleLines.filter((l) => !l.startsWith('[debug]'));
console.log(JSON.stringify(report, null, 1));
await browser.close();
server.close();
