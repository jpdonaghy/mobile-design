// Run against the built pages. The gallery itself never ships axe or starts a browser.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { build, preview } from 'astro';
import { designRoute } from '../site/lib/print-id.ts';
import { open } from './shot.mjs';
import { readReport, regressions, sourceVersion } from './quality-state.mjs';

const dev = process.argv.includes('--dev');
const outDir = dev ? './.quality/preview' : './dist';
const start = sourceVersion();
if (dev) await build({ outDir, logLevel: 'error' });
const output = outDir + '/quality/';
const { version, rows, base, flutter } = JSON.parse(readFileSync(output + 'source.json', 'utf8'));
const previous = readReport();
const baselinePath = '.quality/baseline.json';
const reset = process.argv.includes('--baseline');
const baseline = reset ? {} : readReport(baselinePath);
const write = (file, data) => {
  const temp = file + '.' + process.pid + '.tmp';
  writeFileSync(temp, JSON.stringify(data) + '\n');
  renameSync(temp, file);
};
const axe = readFileSync(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

async function measure(page, root, row, html) {
  const url = new URL(row.href, root);
  for (const [key, value] of Object.entries({presentation:'afterlight', theme:'light', backdrop:'signature'}))
    url.searchParams.set(key, value);
  const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
  if (!response?.ok()) throw Error('Page returned ' + response?.status());
  await page.locator('main').waitFor({ state: 'attached', timeout: 5000 });
  if (designRoute(row.href)) await page.locator('[data-pg][aria-busy=false] [data-file-title]:visible').waitFor({ timeout: 12000 });
  const stage = page.locator('[data-room-view=stage]');
  if (await stage.count()) {
    await page.locator('[data-room-view=stage][data-aura-ready]').waitFor({ state: 'attached', timeout: 7000 });
  }
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const costs = await page.evaluate(markup => {
    // Count authored markup. Exclude transient animation nodes and Flutter internals.
    const main = new DOMParser().parseFromString(markup, 'text/html').querySelector('main');
    return { nodes: main.querySelectorAll('*').length, views: main.querySelectorAll('[data-aura-view]:not([data-aura-lazy])').length };
  }, html);
  await page.addScriptTag({ content: axe });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document.querySelector('main'), {
      runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
      resultTypes: ['violations'],
    });
    return result.violations.map(({ id, help, nodes }) => ({
      id, help, count: nodes.length, target: nodes[0].target.join(' ').slice(0, 150),
    }));
  });
  return { costs, violations };
}

async function scan() {
  if (flutter !== 'current') throw Error('Flutter preview is ' + flutter + '. Run npm run gallery:refresh before checking the built gallery.');
  if (start !== version || sourceVersion() !== version) return changed();
  mkdirSync('.quality', { recursive: true });
  const results = {};
  const pending = [];
  const shared = createHash('sha256').update(axe).update(readFileSync(import.meta.filename))
    .update(readFileSync(outDir + '/flutter/main.dart.js')).digest('hex');
  for (const row of rows) {
    if (!row.href.startsWith(base + '/')) throw Error('Outside the gallery base: ' + row.href);
    const html = readFileSync(outDir + row.href.split('?')[0].slice(base.length), 'utf8');
    const design = designRoute(row.href);
    const file = design ? readFileSync(outDir + '/playground/library/' + design + '.json') : '';
    // Every page embeds the global search catalog. A new search entry changes transfer
    // size everywhere but doesn't change the rendered content under audit.
    const key = createHash('sha256').update(shared).update(file)
      .update(html.replace(/<script [^>]*data-search-items[^>]*>[\s\S]*?<\/script>/, '')).digest('hex').slice(0, 20);
    const old = previous.results?.[row.id];
    const bytes = gzipSync(html).length + (file ? gzipSync(file).length : 0);
    if (old?.costs && old.key === key && !reset) {
      results[row.id] = old;
      old.costs.bytes = bytes;
    } else pending.push({ row, html, key, bytes });
  }
  const measured = pending.length;
  if (pending.length) {
    const server = await preview({ outDir, server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
    let browser;
    try {
      browser = await open({ w: 1440, h: 900, dpr: 1, media: 'reduced-motion' });
      const origin = 'http://127.0.0.1:' + server.port;
      async function worker(page) {
        while (pending.length) {
          const { row, html, key, bytes } = pending.shift();
          try {
            const result = await measure(page, origin, row, html);
            result.costs.bytes = bytes;
            results[row.id] = { key, ...result };
          }
          catch (error) {
            results[row.id] = { error: true };
            console.error(row.id + ' · ' + error.message.split('\n')[0]);
          }
        }
      }
      await Promise.all([worker(browser.page), worker(await browser.context.newPage())]);
    } finally {
      await browser?.instance.close();
      await server.stop();
    }
  }
  if (sourceVersion() !== version) return changed();
  const failures = rows.filter(row => results[row.id].error);
  if (reset && failures.length) throw Error('Incomplete scan. Kept the existing baseline.');
  for (const row of rows) {
    const result = results[row.id];
    if (!result.costs) continue;
    baseline[row.id] ??= result.costs;
    result.changes = regressions(result.costs, baseline[row.id]);
  }
  const checked = measured ? new Date().toISOString() : previous.checked;
  const report = { version, checked, results };
  write(baselinePath, baseline);
  write('.quality/latest.json', report);
  write(output + 'report.json', report);
  console.log('Quality · ' + (rows.length - failures.length) + '/' + rows.length + ' pages measured · ' + measured + ' rescanned · ' +
    Object.values(results).filter(r => r.violations?.length).length + ' with accessibility findings · ' +
    Object.values(results).filter(r => r.changes?.length).length + ' cost increases');
  if (failures.length) process.exitCode = 1;
}

function changed() {
  if (!dev) throw Error('Sources changed during the audit. Run npm run quality to rebuild.');
  process.exitCode = 2;
}

await scan();
