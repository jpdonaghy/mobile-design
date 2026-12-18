// Run after npm run gallery && npm run build. Use a fresh Chrome process so
// forced collection affects only the local test page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { preview } from 'astro';
import { open } from './shot.mjs';

test('gallery navigation reuses Flutter surfaces and releases the page hosts', async (t) => {
  const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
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
    await page.waitForFunction(() => !!document.querySelector('[data-aura-lazy][data-aura-ready]'));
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
