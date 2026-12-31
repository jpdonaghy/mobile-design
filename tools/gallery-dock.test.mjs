// Exercise the release CSS (whose time tokens may be in seconds) and real input.
import assert from 'node:assert/strict';
import test from 'node:test';
import { preview } from 'astro';
import sharp from 'sharp';
import { open } from './shot.mjs';

test('component dock on the built Gallery', async t => {
  const server = await preview({
    outDir: process.env.PLAYGROUND_BUILD ?? './dist',
    server: {host: '127.0.0.1', port: 0}, logLevel: 'silent',
  });
  t.after(() => server.stop());
  const { page, instance } = await open({w: 1280, h: 800, dpr: 1});
  t.after(() => instance.close());
  const errors = [];
  async function visit(p) {
    p.setDefaultTimeout(8000);
    p.on('pageerror', error => errors.push(error.message));
    await p.goto('http://127.0.0.1:' + server.port + '/sub/path/components/switch/index.html?theme=light');
    await p.locator('[data-room-view=stage][data-aura-ready]').first().waitFor();
  }
  await visit(page);
  const dock = page.locator('[data-dock]');
  const face = key => dock.locator('[data-dock-dial="' + key + '"] [data-dock-face]');
  const toggle = p => p.locator('[data-dock] [data-toggle=theme]');
  const wipe = p => p.waitForFunction(() => document.getAnimations().some(a =>
    a.effect.pseudoElement === '::view-transition-new(root)' &&
    a.effect.getTiming().duration === 620 && a.effect.getKeyframes()[0].clipPath?.startsWith('circle(')));
  const settled = p => p.waitForSelector('html:not(.is-theming) [data-dock]:not([data-dock-moving])');

  await t.test('one layout size throughout the morph, with square controls and live keyboard input', async () => {
    const measurements = await dock.evaluate(d => {
      const initial = d.offsetWidth;
      d.querySelector('[data-dock-dial=textScale] [data-dock-face]').click();
      const animations = d.getAnimations({subtree: true}).filter(a => a.constructor === Animation);
      const samples = [0, 60, 240].map(time => {
        for (const a of animations) { a.pause(); a.currentTime = time; }
        const button = d.querySelector('[data-toggle=theme]').getBoundingClientRect();
        return [d.offsetWidth, d.getBoundingClientRect().width, button.width, button.height];
      });
      return { initial, samples, durations: animations.map(a => a.effect.getTiming().duration) };
    });
    const { initial, samples, durations } = measurements;
    assert.ok(durations.length && durations.every(ms => ms === 512));
    assert.ok(Math.abs(samples[0][1] - initial) < 0.1);
    assert.ok(samples[0][1] < samples[1][1] && samples[1][1] < samples[2][1]);
    for (const [width, , w, h] of samples) {
      assert.equal(width, samples[0][0]);
      assert.ok(Math.abs(w - h) < 0.1);
    }
    await page.keyboard.press('Escape');
    assert.ok(await face('textScale').evaluate(el => el === document.activeElement));
    await face('material').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await settled(page);
    assert.equal(await page.locator('html').getAttribute('data-material'), 'glass');
    assert.equal(await dock.locator('[data-open], [data-dock-leaving], [role=radio][aria-pressed]').count(), 0);
    assert.ok(await face('material').evaluate(el => el === document.activeElement && parseFloat(getComputedStyle(el).outlineOffset) < 0));
  });

  await t.test('reduced motion settles active dials and bypasses the wipe', async () => {
    await face('density').click();
    await page.emulateMedia({reducedMotion: 'reduce'});
    await settled(page);
    await page.keyboard.press('Escape');
    await toggle(page).click();
    assert.equal(await toggle(page).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('html.is-theming, [data-dock-moving]').count(), 0);
    await toggle(page).click();
    await page.emulateMedia({reducedMotion: 'no-preference'});
  });

  await t.test('the Stage follows the last material choice even before the dock paints', async () => {
    const box = await page.locator('[data-room-view=stage]').first().boundingBox();
    // Exclude the moving reflections at the edge of the device.
    const clip = { x: box.x + 24, y: box.y + 24, width: box.width - 48, height: box.height - 48 };
    const pixels = async () => sharp(await page.screenshot({clip})).removeAlpha().raw().toBuffer();
    const changed = (a, b) => a.reduce((count, value, i) => count + Number(Math.abs(value - b[i]) > 4), 0);
    const choose = async (...choices) => {
      await dock.evaluate(async (el, choices) => {
        for (const choice of choices) {
          el.querySelector('[data-dock-dial=material] [data-dock-face]').click();
          el.querySelector('[data-demo-set="material:' + choice + '"]').click();
          // Let the environment observer process each choice within the same frame.
          await Promise.resolve();
        }
      }, choices);
      await settled(page);
      assert.equal(await page.locator('html').getAttribute('data-material'), choices.at(-1));
      assert.equal(await face('material').getAttribute('aria-expanded'), 'false');
      return pixels();
    };
    const flat = await choose('flat');
    const glass = await choose('glass');
    assert.ok(changed(flat, glass) > 100, 'the live material must actually change');
    assert.equal(changed(glass, await choose('flat', 'glass')), 0);
    assert.equal(changed(flat, await choose('flat', 'glass', 'flat')), 0);
    await choose('glass');
  });

  await t.test('the phone glow follows its actual colours while chrome stays dark', async () => {
    const result = await page.locator('[data-edge-aura]').evaluate(async canvas => {
      const gl = canvas.getContext('webgl2');
      const upload = gl.texImage2D;
      const textures = [];
      gl.texImage2D = function (...args) {
        textures.push(args.at(-1).slice());
        return upload.apply(this, args);
      };
      const root = document.documentElement;
      const {theme, dotPicked} = root.dataset;
      const frame = () => new Promise(requestAnimationFrame);
      try {
        root.dataset.theme = 'dark';
        await frame();
        root.dataset.theme = theme;
        await frame();
        const same = textures.length;
        root.style.setProperty('--test-glow', '#ff0000');
        root.dataset.dotPicked = Array(5).fill('--test-glow').join(' ');
        await frame();
        root.dataset.dotPicked = dotPicked;
        await frame();
        return {same, total: textures.length, changed: textures.at(-1).some((v, i) => v !== textures[0][i])};
      } finally {
        gl.texImage2D = upload;
        root.style.removeProperty('--test-glow');
        root.dataset.theme = theme;
        root.dataset.dotPicked = dotPicked;
      }
    });
    assert.deepEqual(result, {same: 0, total: 2, changed: true});
  });

  await t.test('a second press during a wipe is native, including dragging away', async () => {
    const b = await toggle(page).boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.click(x, y);
    await wipe(page);
    await page.mouse.down();
    await page.mouse.move(x, y - 100);
    await page.mouse.up();
    await settled(page);
    assert.equal(await toggle(page).getAttribute('aria-pressed'), 'true');
    await page.mouse.click(x, y);
    await wipe(page);
    await page.mouse.click(x, y);
    await settled(page);
    assert.equal(await toggle(page).getAttribute('aria-pressed'), 'true');
    // Two presses can also land before the first update callback.
    await toggle(page).evaluate(el => { el.click(); el.click(); });
    await settled(page);
    assert.equal(await toggle(page).getAttribute('aria-pressed'), 'true');
  });

  await t.test('touch retargeting and narrow rows in both reading directions', async () => {
    const mobile = await instance.newPage({hasTouch: true, viewport: {width: 320, height: 740}});
    await visit(mobile);
    const b = await toggle(mobile).boundingBox();
    const tap = () => mobile.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await tap();
    await wipe(mobile);
    await tap();
    await settled(mobile);
    assert.equal(await toggle(mobile).getAttribute('aria-pressed'), 'false');
    for (const dir of ['ltr', 'rtl']) {
      await mobile.evaluate(dir => document.documentElement.dir = dir, dir);
      await mobile.locator('[data-dock-dial=textScale] [data-dock-face]').tap();
      await settled(mobile);
      assert.ok(await mobile.locator('[data-dock-track]').evaluate(track => {
        const b = track.getBoundingClientRect();
        const open = track.querySelector('[data-open]').getBoundingClientRect();
        return open.left >= b.left && open.right <= b.right;
      }));
      await mobile.keyboard.press('Escape');
      await settled(mobile);
    }
    await mobile.close();
  });

  await t.test('an Astro swap before the first theme snapshot keeps the intended mode', async () => {
    await toggle(page).click();
    await settled(page);
    assert.equal(await toggle(page).getAttribute('aria-pressed'), 'false');
    await page.evaluate(() => {
      document.querySelector('[data-dock] [data-toggle=theme]').click();
      document.querySelector('a.cp-spec').click();
    });
    await page.waitForURL('**/components/switch/spec/index.html');
    await page.waitForSelector('html[data-theme=dark]:not(.is-theming)');
  });
  assert.deepEqual(errors, []);
});
