// Drives harness/pages/layers.html in the Chrome on this machine: screenshots of the Layers view,
// its events, and frame rates through the moment and a drag. Prints a JSON report.
//
//   node harness/layers.mjs [--bundle build/web] [--out harness/out/layers] [--port 4872] [--steps a,b,...]
//
// Steps: shots, reduced, moment, orbit, events, fps (default: all). Headless Chrome runs at 60 Hz with
// no real GPU budget: its frame rates are a floor check, not the owner's screen.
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
const out = resolve(arg('out', join(here, 'out', 'layers')));
const steps = new Set(arg('steps', 'shots,reduced,moment,orbit,events,fps').split(','));
mkdirSync(out, { recursive: true });

const { server, origin } = await startServer({ port: Number(arg('port', 4872)), bundle: arg('bundle', 'build/web') });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const consoleLines = [];
page.on('console', (m) => consoleLines.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => consoleLines.push(`[pageerror] ${e.message}`));
await page.goto(`${origin}/sub/path/harness/layers.html?fonts=0`);
await page.waitForFunction(() => (window.layersLog ?? []).some((l) => l.type === 'aura:parts'), null, { timeout: 60000 });

const report = {};
const host = page.locator('#stage');
const set = (target, name, value) =>
  page.evaluate(
    ([target, name, value]) => {
      const el = target === 'root' ? document.documentElement : document.querySelector('#stage');
      if (value == null) el.removeAttribute(name);
      else el.setAttribute(name, value);
    },
    [target, name, value],
  );
const shot = async (name) => {
  const path = join(out, `${name}.png`);
  await host.screenshot({ path });
  return path;
};
const settle = (ms = 900) => page.waitForTimeout(ms);
const frames = () => page.evaluate(() => window.auraGallery.stats().frames);
const reset = async () => {
  await page.evaluate(() => window.auraGallery.timeDilation(1));
  for (const [n, v] of [['data-theme', 'light'], ['data-palette', 'cool'], ['dir', 'ltr'], ['data-card', 'soft'], ['data-radius', 'soft'], ['data-density', 'comfortable'], ['data-text-scale', '1'], ['data-motion', 'full']]) {
    await set('root', n, v);
  }
  await set('host', 'data-part', null);
};

if (steps.has('shots')) {
  const shots = [];
  for (const variant of ['page', 'sheet', 'dialog', 'toast']) {
    await set('host', 'data-variant', variant);
    await set('host', 'data-layers', 'off');
    await settle();
    shots.push(await shot(`${variant}-assembled-light`));
    await set('host', 'data-layers', 'on');
    await settle();
    shots.push(await shot(`${variant}-exploded-light`));
  }
  await set('host', 'data-variant', 'sheet');
  await settle();
  await set('root', 'data-theme', 'dark');
  await settle(400);
  shots.push(await shot('sheet-exploded-dark'));
  await set('host', 'data-variant', 'dialog');
  await settle();
  shots.push(await shot('dialog-exploded-dark'));
  await set('root', 'data-theme', 'light');
  await set('host', 'data-variant', 'sheet');
  await set('host', 'data-part', 'card');
  await settle();
  shots.push(await shot('sheet-exploded-selected-card'));
  await set('host', 'data-part', null);
  await set('root', 'data-palette', 'black');
  await settle();
  shots.push(await shot('sheet-exploded-black'));
  await set('root', 'data-theme', 'dark');
  await settle(400);
  shots.push(await shot('sheet-exploded-black-dark'));
  await reset();
  await set('root', 'dir', 'rtl');
  await settle();
  shots.push(await shot('sheet-exploded-rtl'));
  await reset();
  await set('root', 'data-text-scale', '2');
  await set('host', 'data-variant', 'toast');
  await settle();
  shots.push(await shot('toast-exploded-text2'));
  await reset();
  await set('host', 'data-variant', 'sheet');
  await settle();
  report.shots = shots;
}

if (steps.has('reduced')) {
  // Under reduced motion the schematic is there on the next frame, and nothing drifts.
  await set('root', 'data-motion', 'reduced');
  await set('host', 'data-layers', 'off');
  await settle();
  const f0 = await frames();
  await set('host', 'data-layers', 'on');
  await page.waitForTimeout(120);
  const opened = await shot('reduced-120ms');
  await page.waitForTimeout(5000); // past the idle wait: a drifting camera would keep drawing
  const f1 = await frames();
  await page.waitForTimeout(1000);
  const f2 = await frames();
  report.reduced = { opened, framesToOpen: f1 - f0, framesInAnIdleSecond: f2 - f1 };
  await set('root', 'data-motion', 'full');
  await settle();
}

if (steps.has('moment')) {
  // Slow the engine's clock eightfold and photograph the opening three times along the way.
  await set('host', 'data-layers', 'off');
  await settle();
  await page.evaluate(() => window.auraGallery.timeDilation(8));
  await set('host', 'data-layers', 'on');
  const t0 = Date.now();
  const frames_ = [];
  for (const at of [900, 1900, 2900]) {
    await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    frames_.push(await shot(`moment-${at}`));
  }
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.auraGallery.timeDilation(1));
  report.moment = frames_;
}

if (steps.has('orbit')) {
  await set('host', 'data-layers', 'on');
  await settle();
  const box = await host.boundingBox();
  const cx = box.x + box.width * 0.6, cy = box.y + box.height * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(cx + i * 9, cy + i * 3);
  await page.waitForTimeout(100);
  report.orbit = await shot('orbit-mid-drag');
  await page.mouse.up();
  await page.waitForTimeout(200);
  await page.mouse.dblclick(cx, cy);
  await settle();
  report.orbitRested = await shot('orbit-after-double-tap');
}

if (steps.has('events')) {
  await set('host', 'data-layers', 'on');
  await set('host', 'data-part', null);
  await settle();
  await page.evaluate(() => window.setAnswer(false));
  const before = await page.evaluate(() => window.layersLog.length);
  const box = await host.boundingBox();
  // Taps on pieces, on a label (each label is a target too) and on empty space.
  const hits = [];
  for (const [x, y] of [[0.5, 0.5], [0.6, 0.75], [0.195, 0.41], [0.6, 0.25], [0.98, 0.04]]) {
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    await page.waitForTimeout(400); // past the double-tap window
    hits.push({ at: [x, y], event: await page.evaluate((n) => window.layersLog.slice(n).filter((l) => l.type === 'aura:part').at(-1) ?? null, before) });
  }
  const partAttr = await page.evaluate(() => document.querySelector('#stage').getAttribute('data-part'));
  const unchanged = await shot('events-tap-unanswered');
  await page.evaluate(() => window.setAnswer(true));
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await settle();
  const answered = await page.evaluate(() => document.querySelector('#stage').getAttribute('data-part'));
  const selectedShot = await shot('events-tap-answered');
  report.events = { hits, partAttrWhileUnanswered: partAttr, partAttrAnswered: answered, unchanged, selectedShot };
  await set('host', 'data-part', null);
}

if (steps.has('fps')) {
  // rAF deltas in the page while the engine draws: the moment opening, then a one-second drag.
  const measure = async (fn, ms) => {
    await page.evaluate(() => {
      window.__d = [];
      let last = performance.now();
      const tick = (t) => {
        window.__d.push(t - last);
        last = t;
        if (window.__run) requestAnimationFrame(tick);
      };
      window.__run = true;
      requestAnimationFrame(tick);
    });
    const f0 = await frames();
    const t0 = Date.now();
    await fn();
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    const f1 = await frames();
    const d = await page.evaluate(() => {
      window.__run = false;
      return window.__d.slice(1);
    });
    const secs = (Date.now() - t0) / 1000;
    const sorted = [...d].sort((a, b) => a - b);
    return {
      flutterFramesPerSecond: +((f1 - f0) / secs).toFixed(1),
      rafFramesPerSecond: +(d.length / secs).toFixed(1),
      worstFrameMs: +sorted.at(-1)?.toFixed(1),
      p95FrameMs: +sorted[Math.floor(sorted.length * 0.95)]?.toFixed(1),
      over20ms: d.filter((x) => x > 20).length,
    };
  };
  await set('host', 'data-layers', 'off');
  await settle();
  const opening = await measure(() => set('host', 'data-layers', 'on'), 600);
  await settle();
  const closing = await measure(() => set('host', 'data-layers', 'off'), 600);
  await set('host', 'data-layers', 'on');
  await settle();
  const box = await host.boundingBox();
  // Moves go in faster than the display draws, so the count is the engine's, not the input's.
  const drag = await measure(async () => {
    const cx = box.x + box.width * 0.6, cy = box.y + box.height * 0.5;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    const t0 = Date.now();
    for (let i = 1; Date.now() - t0 < 1000; i++) {
      await page.mouse.move(cx + Math.sin(i / 25) * 160, cy + Math.cos(i / 31) * 60);
    }
    await page.mouse.up();
  }, 1000);
  report.fps = { opening, closing, drag };
}

report.console = consoleLines.filter((l) => !l.startsWith('[debug]'));
report.log = await page.evaluate(() => window.layersLog.slice(0, 6));
console.log(JSON.stringify(report, null, 1));
await browser.close();
server.close();
