// Run after npm run build. Optionally pass a frozen earlier dist directory
// to interleave measurements on the same machine. Timings are advisory.
import { preview } from 'astro';
import { open } from './shot.mjs';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const designs = ['schedule/requests', 'schedule/cover', 'equipment-reservations/workshop-desk'];
const runs = 5;
const quantile = (values, p) =>
  Number(values.toSorted((a, b) => a - b)[Math.ceil(values.length * p) - 1].toFixed(2));

async function measure(browser, server, design) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const client = await context.newCDPSession(page);
    const heap = async () => {
      await client.send('HeapProfiler.collectGarbage');
      const { usedSize, embedderHeapUsedSize } = await client.send('Runtime.getHeapUsage');
      return { js: usedSize / 1048576, dom: embedderHeapUsedSize / 1048576 };
    };
    // Timestamp the first frame with both the saved design and its Flutter host ready.
    await page.addInitScript(() => {
      const check = () => {
        if (document.querySelector('[data-pg][aria-busy=false] [data-playground][data-aura-ready]'))
          performance.mark('canvas-ready');
        else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
    const [feature, id] = design.split('/');
    const path = '/sub/path/playground/index.html?motion=reduced&feature=' + feature + '&design=' + id;
    await page.goto('http://127.0.0.1:' + server.port + path);
    await page.waitForFunction(() => performance.getEntriesByName('canvas-ready').length);
    await page.locator('[data-file-title]:visible').waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const start = await heap();
    const data = await page.evaluate(async () => {
      const nav = performance.getEntriesByType('navigation')[0];
      const ready = performance.getEntriesByName('canvas-ready')[0].startTime;
      const root = document.querySelector('[data-pg]');
      const duration = [],
        frame = [];
      const next = () => new Promise((resolve) => requestAnimationFrame(() => resolve(performance.now())));
      // Use the actual layer buttons and synchronous editor event handlers.
      // The next animation frame gives a separate rendering opportunity metric.
      const ids = [...root.querySelectorAll('[data-select]')]
        .filter((b) => b.getClientRects().length)
        .map((b) => b.dataset.select)
        .slice(0, 10);
      if (ids.length < 4) throw Error('Too few layers to measure');
      for (let pass = 0; pass < 3; pass++) {
        for (const id of ids) {
          const row = root.querySelector('[data-select="' + CSS.escape(id) + '"]');
          if (row.ariaPressed === 'true') continue;
          await next();
          const begin = performance.now();
          row.click();
          duration.push(performance.now() - begin);
          if (row.ariaPressed !== 'true' || !root.querySelector('[data-form]:not([hidden])'))
            throw Error('Selection failed for ' + id);
          frame.push((await next()) - begin);
        }
      }
      return { load: nav.loadEventEnd, ready, duration, frame, elements: root.querySelectorAll('*').length };
    });
    const end = await heap();
    if (errors.length) throw Error(errors.join('\n'));
    return { ...data, js: start.js, dom: start.dom, jsEnd: end.js, domEnd: end.dom };
  } finally {
    await context.close();
  }
}

const builds = process.argv[2] ? [process.argv[2], 'dist'] : ['dist'];
const results = [];
const servers = [];
const { instance } = await open({ dpr: 1, media: 'reduced-motion' });
try {
  for (const dir of builds) {
    servers.push(
      await preview({ outDir: resolve(dir), server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' }),
    );
    const html = readFileSync(resolve(dir, 'playground/index.html'));
    console.log(dir, 'Playground HTML', html.length, 'bytes,', gzipSync(html).length, 'gzip bytes');
  }
  for (const design of designs) {
    const samples = builds.map(() => []);
    for (let i = 0; i < runs; i++) {
      for (const index of i % 2 ? [...servers.keys()].reverse() : [...servers.keys()]) {
        samples[index].push(await measure(instance, servers[index], design));
      }
    }
    for (const [index, sample] of samples.entries()) {
      const median = (key) =>
        quantile(
          sample.map((row) => row[key]),
          0.5,
        );
      const durations = sample.flatMap((row) => row.duration);
      results.push({
        design,
        build: builds.length === 2 && index === 0 ? 'before' : 'current',
        loadMs: median('load'),
        readyMs: median('ready'),
        selections: durations.length,
        selectMs: quantile(durations, 0.5),
        p95Ms: quantile(durations, 0.95),
        frameMs: quantile(
          sample.flatMap((row) => row.frame),
          0.5,
        ),
        elements: median('elements'),
        jsMiB: median('js'),
        jsEndMiB: median('jsEnd'),
        domMiB: median('dom'),
        domEndMiB: median('domEnd'),
      });
    }
  }
  console.table(results);
} finally {
  await instance.close();
  for (const server of servers) await server.stop();
}
