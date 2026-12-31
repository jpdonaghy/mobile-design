// Run after npm run gallery && npm run build. Use a fresh Chrome process so
// forced collection affects only the local test page.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { preview } from 'astro';
import { open } from './shot.mjs';
import { isolateGallery } from './gallery-headers.mjs';

test('gallery navigation reuses Flutter surfaces and releases the page hosts', async (t) => {
  const server = await preview({ outDir: process.env.PLAYGROUND_BUILD ?? './dist', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const base = `http://127.0.0.1:${server.port}/sub/path/`;
  const { instance, context, page } = await open({ w: 1160, h: 768, dpr: 1, media: 'reduced-motion' });
  t.after(() => instance.close());
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    window.visits = 0;
    window.hosts = [];
    window.mismatches = [];
    document.addEventListener('astro:page-load', () => window.visits++);
    document.addEventListener('aura:ready', ({ target, detail }) => {
      window.hosts.push(new WeakRef(target));
      const slot = target.dataset;
      if (!target.matches('[data-aura-view]') || (slot.specimen && slot.specimen !== detail.specimen)
        || (slot.scene && slot.scene !== detail.scene) || (slot.variant && slot.variant !== detail.variant)) {
        window.mismatches.push([slot.specimen, slot.variant, slot.scene, detail]);
      }
    });
  });
  await page.goto(base + 'index.html');
  await page.waitForFunction(() => window.visits > 0);
  assert.equal(await page.evaluate(() => !!window.auraGallery), false, 'Home does not start Flutter');

  async function visit(path) {
    // Exercise the same document and engine, including Astro's swap events.
    const previous = await page.evaluate((href) => {
      const link = document.createElement('a');
      link.href = href;
      document.body.append(link);
      link.click();
      return window.visits;
    }, base + path + 'index.html');
    await page.waitForFunction((n) => window.visits > n, previous);
    if (!path) return;
    await page.waitForFunction(() => {
      const slots = document.querySelectorAll('[data-aura-view]:not([data-aura-lazy])');
      return slots.length && [...slots].every((slot) => slot.hasAttribute('data-aura-ready'));
    });
  }

  const stats = () => page.evaluate(() => window.auraGallery.stats());
  await visit('components/button/');
  const first = await stats();
  assert.ok(first.views > 0);
  // Newly visible rows also borrow surfaces. Once warmed up, the same
  // screens should never allocate another engine view.
  async function revealRow() {
    await page.evaluate(() => document.querySelector('[data-aura-lazy]').scrollIntoView());
    await page.waitForFunction(() => {
      const row = [...document.querySelectorAll('#variants [data-aura-view]')].filter(host => {
        const box = host.getBoundingClientRect();
        return box.right > 0 && box.left < innerWidth;
      });
      return row.length && row.every(host => host.hasAttribute('data-aura-ready'));
    });
  }
  await revealRow();
  await visit('components/switch/');
  await visit('');
  const peak = (await stats()).views;
  assert.ok(peak > first.views);
  for (let i = 0; i < 5; i++) {
    await visit('components/button/');
    await revealRow();
    await visit('components/switch/');
    await visit('');
    assert.equal((await stats()).views, peak);
    assert.equal(await page.locator('flutter-view').count(), 0);
  }
  // A page with no specimens must leave no live widget work behind.
  await page.waitForTimeout(400);
  const idle = await stats();
  await page.waitForTimeout(300);
  assert.deepEqual(await stats(), idle);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const result = await page.evaluate(() => ({
    mounted: window.hosts.length,
    retained: window.hosts.filter((ref) => ref.deref()).length,
    mismatches: window.mismatches,
  }));
  t.diagnostic(`${result.mounted} mounts, ${peak} engine views, ${result.retained} retained page hosts`);
  assert.ok(result.mounted > peak * 5);
  assert.equal(result.retained, 0);
  assert.deepEqual(result.mismatches, []);
  assert.deepEqual(errors, []);
});

test('a direct Stage visit starts one engine and leaves page styles behind on navigation', t => directStage(t));
test('an isolated Stage visit keeps the raster worker across navigation', t => directStage(t, { isolated: true }));
test('a direct Stage visit with CanvasKit loads the JavaScript entry point once', t => directStage(t, { fallback: true }));

async function directStage(t, { fallback = false, isolated = false } = {}) {
  const server = await preview({ outDir: process.env.PLAYGROUND_BUILD ?? './dist', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  if (isolated) server.server.prependListener('request', isolateGallery);
  const { instance, page } = await open({ browser: process.env.GALLERY_BROWSER, media: 'reduced-motion' });
  t.after(() => instance.close());
  page.setDefaultTimeout(12000);
  const base = 'http://127.0.0.1:' + server.port + '/sub/path/';
  const stage = base + 'components/switch/index.html?material=glass&face=open' + (isolated ? '&presentation=afterlight' : '');
  if (isolated) await page.addInitScript(() => {
    // Observe the actual bitmap independently of the engine's ready events.
    const bitmap = ImageBitmapRenderingContext.prototype;
    const transfer = bitmap.transferFromImageBitmap;
    let painted = false;
    bitmap.transferFromImageBitmap = function (image) {
      const result = transfer.call(this, image);
      let host = this.canvas;
      while (host && !host.closest('[data-room-view=stage]')) host = host.getRootNode().host;
      if (host) painted = true;
      return result;
    };
    document.addEventListener('aura:ready', ({ target }) => {
      if (target.dataset.roomView === 'stage') window.paintedAtReady ??= painted;
    });
  });
  if (fallback) await page.route('**/flutter_bootstrap.js', async route => {
    // Exercise the engine's renderer override with the real release bundle.
    await page.evaluate(() => { window.auraGalleryConfig.renderer = 'canvaskit'; });
    await route.continue();
  });
  const requests = [];
  page.on('request', request => {
    if (/\/(flutter_bootstrap|main\.dart)\.js$/.test(request.url())) requests.push(request.url());
  });
  // A slow shader must leave the real view interactive in its flat form.
  let release;
  const held = new Promise(resolve => { release = resolve; });
  t.after(release);
  await page.route('**/liquid_lens.frag', async route => {
    await held;
    await route.continue();
  });
  const ready = page.locator('[data-room-view=stage][data-aura-ready]');
  await page.goto(stage, { waitUntil: 'domcontentloaded' });
  await ready.waitFor();
  assert.equal(await page.evaluate(() => crossOriginIsolated), isolated);
  assert.equal(await page.evaluate(() => window.auraGallery.config.forceSingleThreadedSkwasm), !isolated);
  const raster = isolated && page.workers().find(worker => worker.url().startsWith('blob:'));
  if (isolated) {
    assert.ok(raster, 'Skwasm started a worker');
    assert.equal(await page.evaluate(() => window.paintedAtReady), true, 'Stage has pixels before announcing ready');
    const artwork = page.workers().find(worker => worker.url().startsWith(base));
    assert.ok(artwork, 'Afterlight started its worker');
    const first = await fetch(artwork.url());
    assert.equal(first.status, 200);
    const etag = first.headers.get('etag');
    assert.ok(etag);
    await first.arrayBuffer();
    const cached = await fetch(artwork.url(), { headers: { 'If-None-Match': etag } });
    assert.equal(cached.status, 304);
    for (const response of [first, cached]) {
      assert.equal(response.headers.get('cross-origin-embedder-policy'), 'require-corp');
    }
  }
  const surface = await ready.locator('[data-aura-surface]').elementHandle();
  const lens = page.waitForResponse('**/liquid_lens.frag');
  const frames = await page.evaluate(() => window.auraGallery.stats().frames);
  release();
  assert.ok((await lens).ok());
  await page.waitForFunction(previous => window.auraGallery.stats().frames > previous, frames);
  assert.ok(await surface.evaluate(node => node.isConnected), 'shader arrival keeps the same surface');
  assert.equal(await page.evaluate(() => window.auraGalleryConfig.fonts), undefined);
  const engine = await page.evaluateHandle(() => window.auraGallery);
  const styles = () => page.locator('link[rel=stylesheet]').evaluateAll(links => links.map(link => link.href));
  const stageStyles = await styles();
  const visit = async href => {
    await page.evaluate(url => {
      window.arrived = false;
      document.addEventListener('astro:page-load', () => { window.arrived = true; }, { once: true });
      const link = document.createElement('a');
      link.href = url;
      document.body.append(link);
      link.click();
    }, href);
    await page.waitForFunction(() => window.arrived);
  };
  await visit(base + 'index.html');
  const homeStyles = await styles();
  const room = stageStyles.find(url => url.includes('/Room.'));
  assert.ok(room && !homeStyles.includes(room), 'component styles leave with their page');
  await visit(stage);
  await ready.waitFor();
  assert.equal(await page.evaluate(prior => window.auraGallery === prior, engine), true);
  if (isolated) assert.ok(page.workers().includes(raster), 'same worker after returning to Stage');
  const expected = [base + 'flutter/flutter_bootstrap.js'];
  if (fallback) expected.push(base + 'flutter/main.dart.js');
  assert.deepEqual(requests, expected);
}

test('Stage keeps a changed switch and adopts the latest appearance on return', async t => {
  const server = await preview({ outDir: process.env.PLAYGROUND_BUILD ?? './dist', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const { instance, page } = await open({ browser: process.env.GALLERY_BROWSER, media: 'reduced-motion' });
  t.after(() => instance.close());
  page.setDefaultTimeout(10000);
  await page.goto('http://127.0.0.1:' + server.port + '/sub/path/components/switch/index.html?theme=light&material=flat');
  const stage = page.locator('[data-room-view=stage]');
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
    .some(entry => entry.name.endsWith('/liquid_lens.frag'))), false, 'Flat skips the lens asset');
  assert.equal(await page.locator('[data-aura-surface]').count(), 1);
  const surface = await stage.locator('[data-aura-surface]').elementHandle();
  const box = await stage.boundingBox();
  // Sample the switch itself so a changing status bar or backdrop cannot pass this check.
  const track = async () => {
    const png = await stage.screenshot({ scale: 'css' });
    return sharp(png).extract({
      left: Math.round(box.width * .81), top: Math.round(box.height * .28),
      width: Math.round(box.width * .15), height: Math.round(box.height * .055),
    }).removeAlpha().raw().toBuffer();
  };
  const before = await track();
  await page.mouse.move(box.x + box.width * .882, box.y + box.height * .309);
  await page.mouse.down();
  await page.waitForTimeout(1150);
  assert.equal(await page.locator('[data-aura-surface]').count(), 1, 'no idle work during a held press');
  await page.mouse.up();
  await page.mouse.move(0, 0);
  const switched = await track();
  const difference = (a, b) => a.reduce((sum, channel, i) => sum + Math.abs(channel - b[i]), 0) / a.length;
  assert.ok(difference(before, switched) > 10, 'real Stage input changed the control');
  const go = async id => {
    await page.locator('[data-look=' + id + ']').click();
    await page.locator('[data-look=' + id + '][aria-current]').waitFor();
    await page.locator(id === 'stage' ? '[data-room-view=stage]:not([data-aura-paused])' :
      '[data-room-view=stage][data-aura-paused]').waitFor({ state: 'attached' });
  };
  await go('use');
  await page.locator('.use-reel [data-centre] [data-aura-ready]').waitFor();
  assert.equal(await page.locator('#variants [data-aura-surface]').count(), 0);
  await page.locator('[data-dock] [data-toggle=theme]').click();
  await go('stage');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.ok(difference(switched, await track()) > 20, 'resumed with the current theme');
  assert.ok(await surface.evaluate(el => el === document.querySelector('[data-room-view=stage] [data-aura-surface]')));
  await page.locator('[data-dock] [data-toggle=theme]').click();
  assert.ok(difference(switched, await track()) < 2, 'same selection after round trip');
});
