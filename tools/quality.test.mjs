// Run after npm run quality or npm run verify.
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { preview } from 'astro';
import { open } from './shot.mjs';
import { regressions, affectsQuality, compareCosts, costKey, readReport, reusableMeasurement } from './quality-state.mjs';
import { staticScripts } from './quality-scripts.mjs';
import { designRoute, printId } from '../site/lib/print-id.ts';
import { printSource } from './art/prints.mjs';

const source = JSON.parse(await readFile('dist/quality/source.json', 'utf8'));
const { rows, version } = source;
const report = JSON.parse(await readFile('dist/quality/report.json', 'utf8'));

test('the dashboard follows search, points to real sections and knows the print fallback', async () => {
  const home = await readFile('dist/index.html', 'utf8');
  const items = JSON.parse(home.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
  assert.deepEqual(rows.map(row => row.href).sort(), items.filter(i => !i.tags.includes('gallery')).map(i => i.href).sort());
  assert.equal(printSource('no-such-page'), 'Generic fallback');
  assert.equal(report.version, version);
  assert.equal(source.wiki, true);
  assert.equal(source.flutter, 'current');
  for (const row of rows) {
    assert.ok(row.files.length, row.id);
    for (const file of row.files) {
      assert.doesNotMatch(file.path, /(^\/|^\.\.|\.local\.json$)/);
      await access(file.path);
    }
    assert.ok(report.results[row.id]?.costs.bytes > 0, row.id);
    for (const finding of [row.anatomy, row.usage, row.guidance]) {
      if (!finding?.link) continue;
      const url = new URL(finding.link, 'http://localhost');
      const html = await readFile('dist' + url.pathname.slice(source.base.length), 'utf8');
      if (url.hash) assert.ok(html.includes('id="' + url.hash.slice(1) + '"'), finding.link);
    }
  }
});

test('cost changes require both minimum and relative growth, and inputs exclude reports', () => {
  const base = { bytes: 50000, nodes: 500, views: 2 };
  assert.deepEqual(regressions({ bytes: 53500, nodes: 556, views: 1 }, base), []);
  assert.equal(regressions({ bytes: 58000, nodes: 590, views: 3 }, base).length, 3);
  assert.deepEqual(regressions({ bytes: 1300, nodes: 60, views: 0 }, { bytes: 1000, nodes: 40, views: 0 }), []);
  assert.equal(affectsQuality('packages/aura_gallery/lib/src/component_types.g.dart'), true);
  assert.equal(affectsQuality('specs/components/new-control.md'), true);
  assert.equal(affectsQuality('features/schedule/catalog.local.json'), false);
  assert.equal(affectsQuality('.quality/latest.json'), false);
  const previous = { key: 'abc', costs: base, violations: [] };
  assert.equal(reusableMeasurement(previous, 'abc'), true);
  assert.equal(reusableMeasurement(previous, 'def'), false);
  assert.equal(reusableMeasurement({ ...previous, error: true }, 'abc'), false);
  assert.equal(reusableMeasurement({ ...previous, costs: { nodes: 0 } }, 'abc'), false);
  assert.equal(reusableMeasurement({ ...previous, violations: undefined }, 'abc'), false);
  assert.deepEqual(readReport(import.meta.filename), {});
  assert.throws(() => readReport(import.meta.filename, { recover: false }), SyntaxError);
});

test('a design keeps one catalog ID and independent bench, editor and document histories', () => {
  const bench = '/sub/path/features/week/requests/index.html';
  const playground = '/sub/path/playground/index.html?design=requests&feature=week';
  const id = printId(bench);
  assert.equal(printId(playground), id);
  const benchKey = costKey({ id, href: bench });
  const documentKey = costKey({ id, href: playground });
  assert.equal(benchKey, 'bench:week/requests');
  assert.equal(documentKey, 'playground:week/requests');
  assert.equal(costKey({ id, href: '/features/week/requests/index.html' }), benchKey);
  assert.equal(costKey({ id: 'week', href: '/features/week/index.html' }), 'week');
  const saved = { [id]: { bytes: 24000, nodes: 400, views: 0 }, tabs: { bytes: 10000, nodes: 200, views: 2 } };
  const baseline = structuredClone(saved);
  const first = { bytes: 32000, nodes: 1000, views: 1, scriptBytes: 80000 };
  assert.deepEqual(compareCosts(baseline, 'playground:editor', first), []);
  assert.deepEqual(compareCosts(baseline, documentKey, { designBytes: 900 }), []);
  assert.deepEqual(compareCosts(baseline, benchKey, { bytes: 35000, nodes: 700, views: 0 }), []);
  assert.deepEqual(baseline[id], saved[id]);
  assert.deepEqual(baseline.tabs, saved.tabs);
  assert.equal(compareCosts(baseline, 'tabs', { ...saved.tabs, views: 3 }).length, 1);
  assert.deepEqual(compareCosts(baseline, documentKey, { designBytes: 2948 }), []);
  assert.match(compareCosts(baseline, documentKey, { designBytes: 3000 })[0], /Design JSON/);
  assert.match(compareCosts(baseline, benchKey, { bytes: 41000, nodes: 700, views: 0 })[0], /HTML/);
  assert.match(compareCosts(baseline, 'playground:editor', { ...first, bytes: 17000, scriptBytes: 94000 })[0], /JavaScript/);
  assert.deepEqual(baseline['playground:editor'], first);
});

test('editor script cost counts static imports and re-exports once and invalidates changed chunks', () => {
  const html = '<script src="/sub/path/app.js"></script><script src="/sub/path/lib/ui.js"></script>';
  const files = {
    '/app.js': 'import "./lib/ui.js"; export * from "./lib/shared.js"; import("./delayed.js");',
    '/lib/ui.js': 'import "./shared.js"; import "../app.js";',
    '/lib/shared.js': 'export const state = "ready";',
  };
  const scan = () => staticScripts(html, '/sub/path', path => files[path]);
  const first = scan();
  assert.equal(first.bytes, Object.values(files).reduce((total, file) => total + gzipSync(file).length, 0));
  assert.deepEqual(scan(), first);
  files['/lib/shared.js'] = 'export const state = "saved";';
  assert.notEqual(scan().key, first.key);
});

test('saved designs share one editor reading and retain each registered bench', async () => {
  const html = await readFile('dist/playground/index.html', 'utf8');
  assert.equal(report.editor.costs.bytes, gzipSync(html).length);
  assert.ok(report.editor.costs.scriptBytes > 0);
  const saved = rows.filter(row => designRoute(row.href));
  assert.ok(saved.some(row => row.bench));
  assert.equal(Object.keys(report.results).length, rows.length);
  for (const row of saved) {
    const file = await readFile('dist/playground/library/' + designRoute(row.href) + '.json');
    const { costs } = report.results[row.id];
    assert.equal(costs.designBytes, gzipSync(file).length);
    assert.equal(costs.nodes, report.editor.costs.nodes);
    assert.equal(costs.views, report.editor.costs.views);
    if (row.bench) {
      const bench = await readFile('dist' + row.bench.slice(source.base.length));
      assert.equal(report.benches[row.id].costs.bytes, gzipSync(bench).length);
      assert.equal(printId(row.bench), row.id);
    } else assert.equal(report.benches[row.id], undefined);
  }
});

test('Chrome filters, inspects, navigates and discards stale measurements', async t => {
  const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const { page, instance } = await open({ w: 1280, h: 800, dpr: 1, media: 'reduced-motion' });
  t.after(() => instance.close());
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = 'http://127.0.0.1:' + server.port + source.base + '/';
  await page.goto(base + 'quality/index.html?presentation=draft');
  await page.waitForSelector('[data-check]');
  assert.equal(await page.locator('[data-map] i').count(), rows.length * 5);
  assert.equal(await page.locator('[data-total]').textContent(), String(rows.length));
  assert.match(await page.locator('[data-print]').getAttribute('src'), /art\/draft-/);
  await page.locator('[data-check=artwork] strong').click();
  await page.locator('[data-mode=all]').click();
  await page.locator('.q-search input').fill('Date picker');
  await page.locator('[data-id=date-picker]').press('Enter');
  assert.equal(await page.locator('[data-title]').textContent(), 'Date picker');
  await page.locator('.q-files summary').click();
  assert.match(await page.locator('[data-files]').innerText(), /lib\/specimens\/date_picker\.dart/);
  assert.match(page.url(), /page=date-picker/);
  assert.match(await page.locator('[data-open]').getAttribute('href'), /components\/date-picker\/index.html$/);
  await page.reload();
  await page.waitForSelector('[data-id=date-picker][aria-pressed=true]');
  assert.equal(await page.locator('.q-search input').inputValue(), 'Date picker');
  await page.locator('.q-search input').fill('');
  await page.locator('.q-tools select').selectOption('feature');
  assert.equal(await page.locator('[data-list] button').count(), rows.filter(r => r.kind === 'feature').length);
  await page.locator('[data-check=artwork] i').last().click();
  assert.equal(await page.locator('[data-title]').textContent(), rows.filter(r => r.kind === 'feature').at(-1).name);
  await page.locator('[data-mode=pending]').click();
  assert.ok(await page.locator('.q-empty').isVisible());
  await page.locator('.q-empty button').click();
  assert.equal(await page.locator('[data-list] button').count(), rows.length);
  await page.addScriptTag({ path: 'tools/node_modules/axe-core/axe.min.js' });
  const findings = await page.evaluate(async () => (await window.axe.run(document.querySelector('main'), {
    runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
  })).violations.map(v => [v.id, v.nodes[0].target]));
  assert.deepEqual(findings, []);
  await page.setViewportSize({ width: 320, height: 760 });
  const queue = page.locator('[data-list] button');
  await queue.first().press('End');
  assert.equal(await queue.last().getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  assert.equal(await queue.nth(1).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('[data-open]:focus').count(), 1);
  assert.equal(await page.locator('[data-title]').innerText(), rows[1].name);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  const review = page.getByRole('navigation', { name: 'Review', exact: true });
  await review.getByRole('link', { name: 'Board' }).click();
  await page.waitForURL('**/board/index.html');
  await review.getByRole('link', { name: 'Gallery quality' }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForSelector('[data-check]');
  const dual = rows.find(row => row.bench);
  const editor = { ...report.editor, changes: ['Static JavaScript grew'] };
  await page.route('**/quality/report.json', route => route.fulfill({ json: { ...report, editor } }));
  await page.goto(base + 'quality/index.html?show=all&page=' + dual.id + '&check=performance');
  await page.waitForSelector('[data-editor-warning]');
  assert.deepEqual(await page.locator('[data-editor-warning]').evaluate(el => {
    const icon = getComputedStyle(el, '::before');
    const box = getComputedStyle(el);
    return [icon.fontFamily, icon.fontSize, box.borderLeftWidth, box.borderRadius, box.backgroundColor];
  }), ['AuraGlyphs', '22px', '0px', '14px', 'rgb(51, 35, 25)']);
  assert.match(await page.locator('[data-editor-warning]').innerText(), /Shared Playground editor.*JavaScript grew/);
  assert.equal(await page.locator('[data-open]').getAttribute('href'), dual.href);
  assert.equal(await page.getByRole('link', { name: 'Open Playground', exact: true }).count(), 1);
  assert.equal(await page.locator('[data-open-bench]').getAttribute('href'), dual.bench);
  assert.equal(await page.locator('[data-bench]').count(), 0);
  assert.match(await page.locator('[data-costs]').innerText(), /Design JSON.*Shared editor.*static JS.*Bench/s);
  assert.doesNotMatch(await page.locator('[data-costs]').innerText(), /JavaScript grew/);
  await page.setViewportSize({ width: 320, height: 760 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.unroute('**/quality/report.json');
  for (const partial of [{ benches: { [dual.id]: { error: true } } }, { editor: undefined }]) {
    await page.route('**/quality/report.json', route => route.fulfill({ json: { ...report, ...partial } }));
    await page.reload();
    await page.waitForSelector('[data-check=performance] [data-state=pending]');
    assert.match(await page.locator('[data-costs]').innerText(), /Awaiting/);
    assert.match(await page.locator('.q-message').first().innerText(), /did not finish/);
    await page.unroute('**/quality/report.json');
  }
  await page.route('**/quality/report.json', route => route.fulfill({ json: { ...report, version: 'old' } }));
  await page.reload();
  await page.waitForSelector('[data-check]');
  assert.match(await page.locator('[data-fresh]').textContent(), /out of date/);
  assert.equal(await page.locator('[data-editor-warning]').isVisible(), false);
  assert.equal(await page.locator('[data-check=performance] [data-state=pending]').count(), rows.length);
  assert.equal(await page.locator('[data-check=accessibility] [data-state=issue]').count(), 0);
  await page.unroute('**/quality/report.json');
  await page.route('**/quality/source.json', route => route.fulfill({ json: { ...source, flutter: 'stale', wiki: false } }));
  await page.reload();
  await page.waitForSelector('[data-check]');
  assert.equal(await page.locator('[data-check=performance] [data-state=pending]').count(), rows.length);
  assert.match(await page.locator('[data-wiki]').innerText(), /gallery:sync/);
  assert.match(await page.locator('.q-message').first().innerText(), /gallery:refresh/);
  assert.deepEqual(errors, []);
});

test('the review pages share the decision count and keep complete chip labels and status filters', async t => {
  const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const { page, instance } = await open({ w: 320, h: 760, dpr: 1, media: 'reduced-motion' });
  t.after(() => instance.close());
  const base = 'http://127.0.0.1:' + server.port + source.base + '/';
  await page.goto(base + 'board/index.html');
  const chips = page.locator('.bd-chips a');
  const expected = rows.filter(row => row.kind !== 'feature').map(row => row.href).sort();
  assert.deepEqual(await chips.evaluateAll(links => links.map(link => link.pathname).sort()), expected);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.ok(await page.locator('.bd-chip__name').evaluateAll(names => names.every(name => name.scrollWidth <= name.clientWidth)));
  }
  for (const filter of await page.locator('[data-filter]').all()) {
    const status = await filter.getAttribute('data-filter');
    const matching = status ? page.locator(`.bd-chips a[data-status="${status}"]`) : chips;
    assert.equal(Number(await filter.locator('span').textContent()), await matching.count());
    if (await filter.isDisabled()) continue;
    await filter.click();
    await filter.hover();
    assert.deepEqual(await filter.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]),
      ['rgb(18, 21, 36)', 'rgb(240, 242, 246)']);
    assert.equal(await page.locator('.bd-chips a:visible').count(), await matching.count());
  }
  const selected = await page.locator('[data-filter][aria-pressed=true]').getAttribute('data-filter');
  await page.reload();
  await page.locator(`[data-filter="${selected}"][aria-pressed=true]`).waitFor();
  const all = page.locator('[data-filter=""]');
  await all.click();
  await all.press('ArrowRight');
  assert.equal(await page.locator('[data-filter][aria-pressed=true]').count(), 1);
  assert.match(await page.locator('[data-results]').innerText(), new RegExp('^' + await page.locator('.bd-chips a:visible').count() + ' results?'));
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  assert.ok(await all.evaluate(el => document.activeElement === el));
  assert.equal(await page.locator('.bd-chips a:visible').count(), await chips.count());
  const count = Number(await page.locator('.review-totals a strong').textContent());
  await page.locator('.review-totals a').click();
  await page.waitForURL('**/decide/index.html');
  assert.equal(await page.locator('[data-decision][data-state=open]').count(), count);
});
