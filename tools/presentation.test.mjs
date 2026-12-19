// Run after npm run build. The browser lives in its own profile.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { preview } from 'astro';
import sharp from 'sharp';
import { open } from './shot.mjs';
import { printId } from '../site/lib/print-id.ts';
import { captions } from '../site/lib/search-captions.ts';
import { names } from '../site/lib/afterlight/catalog.ts';

test('the full gallery index has a unique pair of static prints per page', async () => {
  const html = await readFile('dist/index.html', 'utf8');
  const items = JSON.parse(html.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
  const ids = items.map((item) => printId(item.href));
  assert.equal(new Set(ids).size, items.length);
  for (const id of ids) {
    assert.ok(captions[id], id);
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
  await page.goto(base + 'index.html?theme=dark');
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
  await page.locator('[data-field-input]').fill('switch');
  await page.waitForFunction(() => document.querySelector('img[src$="/art/draft-switch.webp"]')?.naturalWidth > 0);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/components/switch/index.html');
  await page.locator('[data-draft] img:not([data-scene="signature"])').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.reload();
  await word.waitFor();
  await choose('afterlight');
  await page.locator('canvas[data-scene]').first().waitFor();
  assert.equal(await page.locator('[data-draft] img').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('aura.presentation')), 'afterlight');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + 'index.html?presentation=draft');
  await word.waitFor();
  assert.equal(await word.evaluate((e) => e.getAnimations().length), 0);
  assert.equal(await page.locator('[data-draft] img').count(), 1);
  assert.equal(await page.evaluate(() => localStorage.getItem('aura.presentation')), 'afterlight');
  await choose('afterlight');
  await page.locator('canvas[data-scene="signature"]').first().waitFor();
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.querySelector('img[src$="/art/afterlight-color.webp"]')?.naturalWidth > 0);
  assert.deepEqual(errors, []);
});
