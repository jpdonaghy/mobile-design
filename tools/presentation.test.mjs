// Run after npm run build. The browser lives in its own profile.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { preview } from 'astro';
import sharp from 'sharp';
import { open } from './shot.mjs';
import { printId } from '../site/lib/print-id.ts';
import { print } from './art/prints.mjs';
import { names } from '../site/lib/afterlight/catalog.ts';

test('the full gallery index has a unique pair of static prints per page', async () => {
  const html = await readFile('dist/index.html', 'utf8');
  const items = JSON.parse(html.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
  const ids = items.map((item) => printId(item.href));
  assert.equal(new Set(ids).size, items.length);
  for (const item of items) {
    if (item.specHref) assert.equal(printId(item.specHref), printId(item.href), item.name);
  }
  for (const id of ids) {
    assert.ok(items[ids.indexOf(id)].note?.trim(), id);
    for (const style of ['afterlight', 'draft']) {
      const { width, height, format } = await sharp('dist/art/' + style + '-' + id + '.webp').metadata();
      assert.deepEqual([width, height, format], [600, 360, 'webp'], id);
    }
  }
  for (const name of names) {
    const drawing = await readFile('dist/art/scene-' + name + '.svg', 'utf8');
    assert.match(drawing, /^<svg/);
    assert.doesNotMatch(drawing, /NaN|Infinity|undefined|<animate|<script/);
  }
});

test('the picker switches renderers, pauses for search and survives navigation', async (t) => {
  const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const base = 'http://127.0.0.1:' + server.port + '/sub/path/';
  const { instance, page } = await open({ w: 1280, h: 810, dpr: 1 });
  t.after(() => instance.close());
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().includes('/art/')) errors.push(res.url());
  });
  const trigger = page.locator('[data-presentation-trigger]');
  const choose = async (style) => {
    await trigger.click();
    await page.locator('[data-presentation-choice="' + style + '"]').click();
    await page.locator('html[data-presentation="' + style + '"]').waitFor();
  };
  const word = page.locator('[data-draft] img[data-scene="signature"]');
  const reflectionStates = () => page.locator('main [data-search-trigger][data-size="lg"]').evaluate(el =>
    el.getAnimations({ subtree: true })
      .filter(a => a.effect?.pseudoElement === '::before' && a.effect.getTiming().duration > 1000)
      .map(a => a.playState),
  );
  await page.goto(base + 'index.html?theme=dark');
  await word.waitFor();
  assert.equal(await trigger.getAttribute('aria-label'), 'Presentation theme, Draft');
  assert.equal(await page.evaluate(() => localStorage.getItem('aura.presentation')), null);
  await choose('afterlight');
  await page.locator('canvas[data-scene]').first().waitFor();
  assert.equal(await page.locator('[data-tile-host] img').count(), 0);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await word.waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await page.locator('canvas[data-afterlight]:visible,canvas[data-afterlight-still]:visible').count(), 0);
  await page.waitForFunction(() => document.querySelector('[data-draft] img')?.getAnimations().length === 1);
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.querySelector('[data-draft] img')?.getAnimations()[0]?.playState === 'paused');
  assert.deepEqual(await reflectionStates(), ['paused']);
  await page.locator('[data-field-input]').fill('switch');
  await page.waitForFunction(() => document.querySelector('img[src$="/art/draft-switch.webp"]')?.naturalWidth > 0);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/components/switch/index.html');
  await page.locator('[data-draft] img:not([data-scene="signature"])').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  const subject = () => page.locator('main').getAttribute('data-demo-backdrop');
  const firstSubject = await subject();
  assert.ok(names.includes(firstSubject) && firstSubject !== 'signature');
  await page.reload();
  await word.waitFor();
  const nextSubject = await subject();
  assert.ok(names.includes(nextSubject) && nextSubject !== 'signature');
  assert.notEqual(nextSubject, firstSubject);
  await choose('afterlight');
  await page.locator('canvas[data-scene]').first().waitFor();
  assert.equal(await subject(), nextSubject);
  assert.equal(await page.locator('html').getAttribute('data-prism-scene'), nextSubject);
  assert.equal(await page.locator('[data-draft] img').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('aura.presentation')), 'afterlight');
  await page.reload();
  await page.locator('canvas[data-scene]').first().waitFor();
  assert.equal(await trigger.getAttribute('aria-label'), 'Presentation theme, Afterlight');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + 'index.html?presentation=draft');
  await word.waitFor();
  assert.equal(await word.evaluate((e) => e.getAnimations().length), 0);
  assert.deepEqual(await reflectionStates(), []);
  assert.equal(await page.locator('[data-draft] img').count(), 1);
  assert.equal(await page.evaluate(() => localStorage.getItem('aura.presentation')), 'afterlight');
  await choose('afterlight');
  await page.locator('canvas[data-scene="signature"]').first().waitFor();
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.querySelector('img[src$="/art/afterlight-color.webp"]')?.naturalWidth > 0);
  assert.deepEqual(errors, []);
});

test('Prism follows the artwork while protecting search, phone content and opaque modes', async (t) => {
  const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const base = 'http://127.0.0.1:' + server.port + '/sub/path/';
  const { instance, page } = await open({ w: 1280, h: 810, dpr: 2 });
  t.after(() => instance.close());
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const search = page.locator('.gc-search-trigger--lg');
  const rim = (locator) => locator.evaluate(el => getComputedStyle(el, '::before').backgroundImage);
  await page.goto(base + 'index.html?presentation=afterlight&backdrop=moon-jelly');
  await page.locator('canvas[data-scene="moon-jelly"]').first().waitFor();
  const first = await rim(search);
  assert.match(first, /radial-gradient/);
  await page.locator('[data-presentation-trigger]').click();
  await page.locator('[data-presentation-choice="draft"]').click();
  await page.locator('[data-draft] img[data-scene="moon-jelly"]').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-prism-scene'), 'moon-jelly');
  assert.match(await rim(search), /linear-gradient/);
  await search.click();
  await page.locator('[data-field-input]').fill('time off');
  const umbrella = page.locator('img[src$="/art/draft-time-off.webp"]');
  await umbrella.waitFor();
  await umbrella.evaluate(img => img.decode());
  const tile = umbrella.locator('xpath=ancestor::a[1]');
  assert.equal(await rim(tile), 'none');
  assert.equal(await tile.evaluate(el => getComputedStyle(el, '::before').backdropFilter), 'none');
  await tile.click();
  await page.waitForURL('**/features/time-off/index.html');
  const phone = page.locator('.device-body').first();
  await phone.waitFor({ state: 'attached' });
  assert.equal(await phone.evaluate(el => getComputedStyle(el).backdropFilter), 'none');
  assert.match(await rim(page.locator('.device-picker')), /gradient/);
  assert.ok((await page.locator('.device-screen').boundingBox()).height > 200);
  await page.goto(base + 'components/switch/index.html?presentation=afterlight&backdrop=northern-lights');
  await page.locator('html[data-prism-muted] canvas[data-scene="northern-lights"]').first().waitFor();
  assert.match(await rim(page.locator('.dock')), /gradient/);
  await page.evaluate(() => window.scrollTo(0, innerHeight));
  await page.locator('html[data-prism-scene="northern-lights"]:not([data-prism-muted])').waitFor();
  await page.goto(base + 'index.html?backdrop=event-horizon&presentation=afterlight');
  await page.locator('canvas[data-scene="event-horizon"]').first().waitFor();
  assert.notEqual(await rim(search), first);
  await page.emulateMedia({ contrast: 'more' });
  assert.equal(await rim(search), 'none');
  await page.emulateMedia({ contrast: 'no-preference' });
  await page.goto(base + 'index.html?glass=solid');
  assert.equal(await rim(search), 'none');
  assert.equal(await search.evaluate(el => getComputedStyle(el).backdropFilter), 'none');
  assert.deepEqual(errors, []);
});
