// Drives the harness pages in the Chrome on this machine and prints what it proves, as JSON.
//
//   node harness/run.mjs [--bundle build/web] [--query renderer=skwasm] [--tag canvaskit] [--port 4870]
//
// Screenshots go to harness/out/<tag>/. Headless frame timings are indicative only.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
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
const bundle = arg('bundle', 'build/web');
const query = arg('query', '');
const tag = arg('tag', 'canvaskit');
const out = join(here, 'out', tag);
mkdirSync(out, { recursive: true });

const { server, log, origin } = await startServer({ port: Number(arg('port', 4870)), bundle });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = { tag, bundle, query };

// One page per scenario, with the same listeners.
async function open(path, { w = 1440, h = 1100, throttle } = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.addInitScript(() => {
    // Count every WebGL / bitmap context the page creates.
    window.__contexts = [];
    for (const C of [HTMLCanvasElement, OffscreenCanvas]) {
      const get = C.prototype.getContext;
      const seen = new WeakSet();
      C.prototype.getContext = function (type, ...rest) {
        const ctx = get.call(this, type, ...rest);
        if (ctx && !seen.has(ctx)) {
          seen.add(ctx);
          window.__contexts.push(`${C.name}:${type}`);
        }
        return ctx;
      };
    }
  });
  const console_ = [];
  const requests = [];
  page.on('console', (m) => console_.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => console_.push(`[pageerror] ${e.message}`));
  page.on('request', (r) => requests.push(r.url()));
  if (throttle) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...throttle });
  }
  const q = [query, path.includes('?') ? path.split('?')[1] : ''].filter(Boolean).join('&');
  await page.goto(`${origin}/sub/path/harness/${path.split('?')[0]}${q ? '?' + q : ''}`);
  return { context, page, cdp, console: console_, requests };
}

const waitReady = (page, n) =>
  page.waitForFunction((n) => window.harness && window.harness.readyLog.length >= n, n, { timeout: 60000 });

// Pixel statistics for screenshot regions, decoded by the browser itself.
const decoder = await (await browser.newContext()).newPage();
async function pixels(png, rects) {
  return decoder.evaluate(
    async ({ b64, rects }) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const c = new OffscreenCanvas(img.width, img.height);
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      return rects.map(([x, y, w, h]) => {
        const d = g.getImageData(x, y, w, h).data;
        let lum = 0;
        let grad = 0;
        let maxGrad = 0;
        const L = (i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        for (let yy = 0; yy < h; yy++) {
          for (let xx = 0; xx < w; xx++) {
            const i = (yy * w + xx) * 4;
            lum += L(i);
            if (xx > 0) {
              const gx = Math.abs(L(i) - L(i - 4));
              grad += gx;
              maxGrad = Math.max(maxGrad, gx);
            }
          }
        }
        return { lum: +(lum / (w * h)).toFixed(1), meanGrad: +(grad / (w * h)).toFixed(2), maxGrad: +maxGrad.toFixed(1) };
      });
    },
    { b64: png.toString('base64'), rects },
  );
}

const rectOf = (page, sel) =>
  page.evaluate((sel) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, sel);

// Canvas pixel sizes inside each host, through the engine's shadow roots.
const canvasSizes = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('[data-specimen]')].map((host) => {
        const sizes = [];
        const walk = (root) => {
          for (const el of root.querySelectorAll('*')) {
            if (el.localName === 'canvas') sizes.push(`${el.width}x${el.height}`);
            if (el.shadowRoot) walk(el.shadowRoot);
          }
        };
        walk(host);
        return [host.id, sizes.join(',')];
      }),
    ),
  );

async function heap(page, cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  await cdp.send('Performance.enable');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const extra = await page.evaluate(() => ({
    stats: window.auraGallery.stats(),
    flutterViews: document.querySelectorAll('flutter-view').length,
    wasmHeapMB: +((window.flutterCanvasKit?.HEAPU8?.byteLength ?? 0) / 1048576).toFixed(1),
    contexts: window.__contexts.length,
    bodyEngineNodes: [...document.body.children].filter((n) => n.localName.startsWith('flt-') || n.textContent === 'flutter typography measurement').map((n) => n.localName),
  }));
  return { jsHeapMB: +(usedSize / 1048576).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, ...extra };
}

const step = async (name, fn) => {
  try {
    results[name] = await fn();
  } catch (error) {
    results[name] = { error: String(error?.stack ?? error).split('\n').slice(0, 4).join(' | ') };
  }
};

// ---------------------------------------------------------------------------------------------
const main = await open('views.html');
const { page, cdp } = main;

await step('a_eightViews', async () => {
  await waitReady(page, 8);
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => ({
    firstReadyMs: Math.round(window.harness.readyLog[0].t),
    allReadyMs: Math.round(window.harness.readyLog.at(-1).t),
    appMs: Math.round(window.harness.tApp),
    ready: window.harness.readyLog.map((e) => `${e.viewId}:${e.specimen}/${e.variant}${e.found ? '' : ' (unknown)'}`),
    stats: window.auraGallery.stats(),
    contexts: window.__contexts.reduce((a, c) => ((a[c] = (a[c] ?? 0) + 1), a), {}),
  }));
  r.canvases = await canvasSizes(page);
  r.hostAttrs = await page.evaluate(() => [...document.querySelector('#phone').attributes].map((a) => `${a.name}=${a.value}`));
  await page.screenshot({ path: join(out, 'a-eight-views-light.png') });
  // Transparency: the top strip of the bars tile is empty in the specimen, so the page's
  // stripes must show through. A transparent view has the stripes' contrast there.
  const t2 = await rectOf(page, '#t2');
  const png = await page.screenshot();
  const [strip] = await pixels(png, [[Math.round(t2.x * 2), Math.round(t2.y * 2), 200, 30]]);
  r.transparentStrip = strip;
  return r;
});

await step('b_flip', async () => {
  const before = await page.evaluate(() => ({ s: window.auraGallery.stats(), ready: window.harness.readyLog.length, ids: [...window.harness.views.values()] }));
  const phone = await rectOf(page, '#phone');
  const card = [Math.round((phone.x + 30) * 2), Math.round((phone.y + 120) * 2), 40, 40];
  const [lumBefore] = await pixels(await page.screenshot(), [card]);
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.dir = 'rtl';
    document.documentElement.dataset.radius = 'pill';
    document.querySelector('#phone').dataset.variant = 'accent';
    document.querySelector('#t3').dataset.state = 'pressed';
  });
  await page.waitForTimeout(500);
  const png = await page.screenshot({ path: join(out, 'b-dark-rtl-flipped.png') });
  const [lumAfter] = await pixels(png, [card]);
  const after = await page.evaluate(() => ({ s: window.auraGallery.stats(), ready: window.harness.readyLog.length, ids: [...window.harness.views.values()] }));
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.dir = 'ltr';
    document.documentElement.dataset.radius = 'soft';
    document.querySelector('#phone').dataset.variant = 'default';
  });
  await page.waitForTimeout(300);
  return {
    sameViewIds: JSON.stringify(before.ids) === JSON.stringify(after.ids),
    newReadyEvents: after.ready - before.ready,
    buildsDelta: after.s.builds - before.s.builds,
    phoneCardLum: [lumBefore.lum, lumAfter.lum],
  };
});

await step('d_resize', async () => {
  const sizeOf = () =>
    page.evaluate(() => {
      const host = document.querySelector('#loupe');
      const view = host.querySelector('flutter-view');
      return `${host.clientWidth}x${host.clientHeight} -> view ${view.style.width}x${view.style.height}`;
    });
  const before = await sizeOf();
  await page.evaluate(() => Object.assign(document.querySelector('#loupe').style, { width: '420px', height: '300px' }));
  await page.waitForTimeout(400);
  const shrunk = await sizeOf();
  const canvases = (await canvasSizes(page)).loupe;
  await page.evaluate(() => Object.assign(document.querySelector('#loupe').style, { width: '', height: '' }));
  await page.waitForTimeout(400);
  return { before, shrunk, canvasWhileShrunk: canvases, restored: await sizeOf() };
});

const tapTest = (sel) => tapTestOn(page, sel);
async function tapTestOn(page, sel) {
  const r = await rectOf(page, sel);
  // The probe's tap band is its bottom 48 pixels; the view keeps a margin round the probe
  // (16 in a tile, 24 on a stage), so 48 up from the view's bottom is inside the band in both.
  const at = { x: r.x + r.w * 0.3, y: r.y + r.h - 48 };
  const n = await page.evaluate(() => window.harness.tapLog.length);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(250);
  const tap = await page.evaluate((n) => window.harness.tapLog[n], n);
  return {
    host: sel,
    expected: [+(r.w * 0.3).toFixed(1), +(r.h - 48).toFixed(1)],
    got: tap ? [+tap.x.toFixed(1), +tap.y.toFixed(1)] : null,
    taps: tap?.taps ?? 0,
  };
}

await step('e_pointer', async () => {
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(300);
  const translated = await tapTest('#t5');
  const phone = await tapTest('#phone');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  return { scrollY: 600, translated, phone };
});

await step('f_glassAndMotion', async () => {
  // Hold the pulse still so two screenshots see the same canvas.
  const f0 = await page.evaluate(() => window.auraGallery.stats().frames);
  await page.waitForTimeout(1000);
  const f1 = await page.evaluate(() => window.auraGallery.stats().frames);
  await page.evaluate(() => (document.documentElement.dataset.motion = 'reduced'));
  await page.waitForTimeout(300);
  const f2 = await page.evaluate(() => window.auraGallery.stats().frames);
  await page.waitForTimeout(1000);
  const f3 = await page.evaluate(() => window.auraGallery.stats().frames);
  const g = await rectOf(page, '#glass');
  const region = [Math.round(g.x * 2) + 20, Math.round(g.y * 2) + 20, Math.round(g.w * 2) - 40, Math.round(g.h * 2) - 40];
  const withGlass = await page.screenshot({ path: join(out, 'f-glass-over-view.png') });
  await page.evaluate(() => (document.querySelector('#glass').style.visibility = 'hidden'));
  await page.waitForTimeout(150);
  const without = await page.screenshot();
  await page.evaluate(() => (document.querySelector('#glass').style.visibility = ''));
  const [a] = await pixels(withGlass, [region]);
  const [b] = await pixels(without, [region]);
  await page.evaluate(() => (document.documentElement.dataset.motion = 'full'));
  await page.waitForTimeout(1000);
  const f4 = await page.evaluate(() => window.auraGallery.stats().frames);
  return {
    framesPerSecondMoving: f1 - f0,
    framesPerSecondReduced: f3 - f2,
    framesPerSecondResumed: f4 - f3 - 0,
    underGlass: a,
    sameRegionNoGlass: b,
    blurSamplesCanvas: a.maxGrad < b.maxGrad / 3,
  };
});

// Resident memory of this run's Chrome processes (renderer and GPU hold the canvases).
function chromeRssMB() {
  const lines = execSync('ps -axo rss,command').toString().split('\n').filter((l) => l.includes('playwright_chromiumdev_profile'));
  const sum = (f) => Math.round(lines.filter(f).reduce((a, l) => a + Number(l.trim().split(/\s+/)[0]), 0) / 1024);
  return { totalMB: sum(() => true), gpuMB: sum((l) => l.includes('--type=gpu-process')), rendererMB: sum((l) => l.includes('--type=renderer')) };
}

async function churn(options) {
  const p = await open('views.html');
  await waitReady(p.page, 8);
  await p.page.waitForTimeout(500);
  const before = { ...(await heap(p.page, p.cdp)), process: chromeRssMB() };
  const consoleBefore = p.console.length;
  for (let i = 0; i < 20; i++) {
    const n = await p.page.evaluate(() => window.harness.readyLog.length);
    await p.page.evaluate((o) => window.harness.swap(o), options);
    await waitReady(p.page, n + 8);
  }
  await p.page.waitForTimeout(1000);
  const after = { ...(await heap(p.page, p.cdp)), process: chromeRssMB() };
  const tapAfterChurn = await tapTestOn(p.page, '#t3');
  await p.context.close();
  return { options, before, after, consoleDuring: p.console.slice(consoleBefore), tapAfterChurn };
}

await step('c_churn', () => churn({}));
await step('c_churnMitigated', () => churn({ keepEngineNodes: true, detachHosts: true }));

await step('q1_coldStartThrottled', async () => {
  // 40 Mbit/s down, 40 ms round trip, nothing cached, files served uncompressed.
  const p = await open('views.html', { throttle: { latency: 40, downloadThroughput: 5e6, uploadThroughput: 2.5e6 } });
  await waitReady(p.page, 8);
  const r = await p.page.evaluate(() => ({ appMs: Math.round(window.harness.tApp), firstReadyMs: Math.round(window.harness.readyLog[0].t) }));
  await p.context.close();
  return r;
});

await step('q5_axe', async () => {
  const axe = readFileSync(join(repo, 'tools/node_modules/axe-core/axe.min.js'), 'utf8');
  const scan = async (p) => {
    await p.addScriptTag({ content: axe });
    return p.evaluate(async () => {
      const r = await window.axe.run(document, { resultTypes: ['violations'] });
      return r.violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0]?.target}`);
    });
  };
  const fresh = await open('views.html');
  await waitReady(fresh.page, 8);
  const placeholder = await scan(fresh.page);
  const semanticsNodesOff = await fresh.page.evaluate(() => document.querySelectorAll('flt-semantics').length);
  await fresh.context.close();
  const sem = await open('views.html?semantics=1');
  await waitReady(sem.page, 8);
  await sem.page.waitForTimeout(500);
  const on = await scan(sem.page);
  const semanticsNodesOn = await sem.page.evaluate(() => {
    let n = 0;
    const walk = (root) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.localName === 'flt-semantics') n++;
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(document);
    return n;
  });
  const roles = await sem.page.evaluate(() => [...new Set([...document.querySelectorAll('[role]')].map((e) => e.getAttribute('role')))]);
  await sem.context.close();
  return { placeholder, semanticsNodesOff, on, semanticsNodesOn, roles };
});

await step('q3_inline', async () => {
  const p = await open('inline.html', { w: 800, h: 900 });
  await waitReady(p.page, 2);
  await p.page.waitForTimeout(400);
  const h = () => p.page.evaluate(() => [...document.querySelectorAll('[data-fit]')].map((e) => `${e.id} ${e.clientWidth}x${e.clientHeight}`));
  const first = await h();
  await p.page.evaluate(() => (document.documentElement.dataset.textScale = '1.6'));
  await p.page.waitForTimeout(500);
  const scaled = await h();
  await p.page.evaluate(() => (document.documentElement.dataset.textScale = '1'));
  await p.page.waitForTimeout(500);
  const back = await h();
  await p.page.evaluate(() => (document.querySelector('#i1').style.width = '420px'));
  await p.page.waitForTimeout(500);
  const narrower = await h();
  await p.context.close();
  return { first, textScale16: scaled, textScale1: back, i1At420: narrower, console: p.console.filter((l) => !l.startsWith('[debug]')) };
});

results.console = main.console;
results.crossOriginRequests = main.requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'));
results.serverNon200 = log.filter((l) => l.status !== 200).map((l) => `${l.status} ${l.path}`);
results.firstLoad = log
  .filter((l) => l.status === 200)
  .reduce((acc, l) => (acc.some((x) => x.path === l.path) ? acc : [...acc, l]), [])
  .filter((l) => l.path.startsWith('/sub/path/aura_gallery/') || l.path.startsWith('/sub/path/fonts/'))
  .map((l) => `${l.path.replace('/sub/path/', '')} ${l.bytes}`);

console.log(JSON.stringify(results, null, 1));
await browser.close();
server.close();
