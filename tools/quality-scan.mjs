// Run against the built pages. The gallery itself never ships axe or starts a browser.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { build, preview } from 'astro';
import { designRoute } from '../site/lib/print-id.ts';
import { open } from './shot.mjs';
import { rendererId } from './renderer.ts';
import { compareCosts, costKey, readReport, reusableMeasurement, sourceVersion } from './quality-state.mjs';
import { staticScripts } from './quality-scripts.mjs';

const dev = process.argv.includes('--dev');
const outDir = dev ? './.quality/preview' : './dist';
const start = sourceVersion();
if (dev) await build({ outDir, logLevel: 'error' });
const output = outDir + '/quality/';
const { version, rows, base, flutter } = JSON.parse(readFileSync(output + 'source.json', 'utf8'));
const previous = readReport();
const baselinePath = '.quality/baseline.json';
const reset = process.argv.includes('--baseline');
const baseline = reset ? {} : readReport(baselinePath, { recover: false });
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
  const report = { version, results: {}, benches: {} };
  const pages = rows.flatMap(row => [
    { id: row.id, href: row.href, group: 'results' },
    ...(row.bench ? [{ id: row.id, href: row.bench, group: 'benches' }] : []),
  ]);
  const pending = [];
  let scripts;
  const shared = createHash('sha256').update(axe).update(readFileSync(import.meta.filename))
    .update(rendererId(outDir + '/flutter')).digest('hex');
  for (const row of pages) {
    if (!row.href.startsWith(base + '/')) throw Error('Outside the gallery base: ' + row.href);
    const html = readFileSync(outDir + row.href.split('?')[0].slice(base.length), 'utf8');
    const design = designRoute(row.href);
    const file = design ? readFileSync(outDir + '/playground/library/' + design + '.json') : '';
    if (design) scripts ??= staticScripts(html, base, path => readFileSync(outDir + path, 'utf8'));
    // Every page embeds the global search catalog. A new search entry changes transfer
    // size everywhere but doesn't change the rendered content under audit.
    const key = createHash('sha256').update(shared).update(row.href).update(file).update(design ? scripts.key : '')
      .update(html.replace(/<script [^>]*data-search-items[^>]*>[\s\S]*?<\/script>/, '')).digest('hex').slice(0, 20);
    const old = previous[row.group]?.[row.id];
    const bytes = gzipSync(html).length;
    const sizes = design ? { bytes, designBytes: gzipSync(file).length } : { bytes };
    if (!reset && reusableMeasurement(old, key)) {
      report[row.group][row.id] = { ...old, costs: { ...old.costs, ...sizes } };
    } else pending.push({ row, html, key, sizes });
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
          const { row, html, key, sizes } = pending.shift();
          try {
            const result = await measure(page, origin, row, html);
            report[row.group][row.id] = { key, ...result, costs: { ...result.costs, ...sizes } };
          }
          catch (error) {
            report[row.group][row.id] = { error: true };
            console.error(row.href + ' · ' + error.message.split('\n')[0]);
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
  const readings = [...Object.values(report.results), ...Object.values(report.benches)];
  const failures = readings.filter(result => result.error);
  if (reset && failures.length) throw Error('Incomplete scan. Kept the existing baseline.');
  for (const row of pages) {
    const result = report[row.group][row.id];
    if (!result.costs) continue;
    const { designBytes, ...pageCosts } = result.costs;
    if (designBytes !== undefined && !report.editor) {
      const costs = { ...pageCosts, scriptBytes: scripts.bytes };
      report.editor = { costs, changes: compareCosts(baseline, 'playground:editor', costs) };
    }
    result.changes = compareCosts(baseline, costKey(row), designBytes === undefined ? pageCosts : { designBytes });
  }
  report.checked = measured ? new Date().toISOString() : previous.checked;
  write(baselinePath, baseline);
  write('.quality/latest.json', report);
  write(output + 'report.json', report);
  const editorIncrease = report.editor?.changes.length ? 1 : 0;
  if (editorIncrease) console.log('Shared Playground editor · ' + report.editor.changes.join(' · '));
  console.log('Quality · ' + (pages.length - failures.length) + '/' + pages.length + ' pages measured · ' + measured + ' rescanned · ' +
    readings.filter(r => r.violations?.length).length + ' with accessibility findings · ' +
    (readings.filter(r => r.changes?.length).length + editorIncrease) + ' cost increases');
  if (failures.length) process.exitCode = 1;
}

function changed() {
  if (!dev) throw Error('Sources changed during the audit. Run npm run quality to rebuild.');
  process.exitCode = 2;
}

await scan();
