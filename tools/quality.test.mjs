// Run after npm run quality or npm run verify.
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';
import { preview } from 'astro';
import { open } from './shot.mjs';
import { regressions, affectsQuality } from './quality-state.mjs';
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
  await page.route('**/quality/report.json', route => route.fulfill({ json: { ...report, version: 'old' } }));
  await page.reload();
  await page.waitForSelector('[data-check]');
  assert.match(await page.locator('[data-fresh]').textContent(), /out of date/);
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
    assert.equal(await page.locator('.bd-chips a:visible').count(), await matching.count());
  }
  const selected = await page.locator('[data-filter][aria-pressed=true]').getAttribute('data-filter');
  await page.reload();
  await page.locator(`[data-filter="${selected}"][aria-pressed=true]`).waitFor();
  const count = Number(await page.locator('.review-totals a strong').textContent());
  await page.locator('.review-totals a').click();
  await page.waitForURL('**/decide/index.html');
  assert.equal(await page.locator('[data-decision][data-state=open]').count(), count);
});
