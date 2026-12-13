// Take screenshots of the demo. Usage:
//   node tools/shot.mjs <out.png> <path?query> [--w 1440] [--h 900] [--dpr 2] [--scroll 0|selector]
//                       [--clip x,y,w,h] [--media reduced-transparency|contrast|reduced-motion]
//                       [--browser chrome|webkit|firefox] [--wait ms] [--eval "js"]
// Uses the installed Google Chrome by default; nothing is downloaded.
import { chromium, webkit, firefox } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ORIGIN = process.env.DEMO_ORIGIN ?? 'http://localhost:4321/sub/path';

export async function open({ browser = 'chrome', w = 1440, h = 900, dpr = 2, media } = {}) {
  const launcher = browser === 'webkit' ? webkit : browser === 'firefox' ? firefox : chromium;
  const instance = await launcher.launch(browser === 'chrome' ? { channel: 'chrome', headless: true } : { headless: true });
  const context = await instance.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: dpr,
    reducedMotion: media === 'reduced-motion' ? 'reduce' : 'no-preference',
    contrast: media === 'contrast' ? 'more' : 'no-preference',
  });
  const page = await context.newPage();
  if (media === 'reduced-transparency') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  }
  return { instance, context, page };
}

export async function goto(page, path) {
  await page.goto(ORIGIN + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
}

export async function scrollTo(page, target) {
  if (target === undefined) return;
  // A pixel offset, a selector, "selector+pixels" (that far past the element's top), or
  // "selector+center" (the element's middle in the middle of the window).
  if (/^\d+$/.test(String(target))) await page.evaluate((y) => scrollTo(0, y), Number(target));
  else await page.evaluate((spec) => {
    const [, sel, extra = '0'] = /^(.*?)(?:\+(\d+|center))?$/.exec(spec);
    const el = document.querySelector(sel);
    if (!el) return;
    const box = el.getBoundingClientRect();
    const by = extra === 'center' ? (box.height - innerHeight) / 2 : Number(extra);
    scrollTo({ top: box.top + scrollY + by, behavior: 'instant' });
  }, target);
  await page.waitForTimeout(250);
}

async function main() {
  const [out, path = '/index.html', ...rest] = process.argv.slice(2);
  const opt = {};
  for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
  const { instance, page } = await open({ browser: opt.browser, w: Number(opt.w ?? 1440), h: Number(opt.h ?? 900), dpr: Number(opt.dpr ?? 2), media: opt.media });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await goto(page, path);
  await scrollTo(page, opt.scroll);
  if (opt.eval) console.log(JSON.stringify(await page.evaluate(opt.eval)));
  if (opt.wait) await page.waitForTimeout(Number(opt.wait));
  const file = resolve(out);
  mkdirSync(dirname(file), { recursive: true });
  const clip = opt.clip ? Object.fromEntries(opt.clip.split(',').map((n, i) => [['x', 'y', 'width', 'height'][i], Number(n)])) : undefined;
  await page.screenshot({ path: file, clip });
  if (errors.length) console.log(errors.join('\n'));
  await instance.close();
  console.log(file);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
