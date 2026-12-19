// Run against the local study. The gallery's tools use installed Chrome.
import { open } from '../../tools/shot.mjs';
import assert from 'node:assert/strict';

const url = 'http://127.0.0.1:' + (process.env.PORT || 4598) + '/';
const { page, instance } = await open({ w: 1440, h: 900, dpr: 2 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
page.setDefaultTimeout(5000);
const field = () => page.waitForSelector('html[data-continuity="field"]:not([data-crossing]) #results:not([inert])');
const room = () => page.waitForSelector('html[data-continuity="room"]:not([data-crossing]) [data-room-view="stage"][data-aura-ready]');
const tile = id => page.locator('[data-subject="' + id + '"]');
const cleanup = async () => {
  assert.equal(await page.locator('#flight canvas').count(), 0);
  assert.equal(await page.locator('#continuity').count(), 1);
  assert.deepEqual(errors, []);
};

try {
  await page.addInitScript(() => {
    window.passes = [];
    window.start = 0;
    document.addEventListener('astro:before-preparation', () => { window.start = performance.now(); });
    addEventListener('DOMContentLoaded', () => {
      let frame, log;
      const tick = time => { log.frames.push(time); frame = requestAnimationFrame(tick); };
      new MutationObserver(() => {
        const state = document.documentElement.dataset.crossing;
        if (!frame && ['open', 'return'].includes(state)) {
          log = { state, delay: Math.round(performance.now() - window.start), frames: [] };
          frame = requestAnimationFrame(tick);
        } else if (frame && !['open', 'return'].includes(state)) {
          cancelAnimationFrame(frame);
          frame = 0;
          window.passes.push(log);
        }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-crossing'] });
    });
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await field();
  assert.equal(await page.locator('.subject').count(), 6);
  for (const id of ['button', 'switch', 'avatar', 'progress-ring', 'rating', 'range-picker']) {
    if (id === 'progress-ring') {
      await page.click('[data-presentation-trigger]');
      await page.click('[data-presentation-choice="draft"]');
      await page.waitForFunction(() => [...document.querySelectorAll('.subject img')].every(img => img.complete && img.src.includes('draft-')));
    }
    await tile(id).click();
    await room();
    const host = page.locator('[data-room-view="stage"]');
    assert.equal(await host.getAttribute('data-specimen'), id);
    assert.ok(await host.getAttribute('data-lit'));
    if (id === 'switch') assert.equal(await host.getAttribute('data-variant'), 'on');
    if (id === 'rating') assert.equal(await host.getAttribute('data-variant'), 'rated');
    await cleanup();
    await page.keyboard.press('Escape');
    await field();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.subject), id);
    await cleanup();
  }
  const passes = await page.evaluate(() => window.passes);
  const gaps = passes.flatMap(a => a.frames.slice(1).map((v, i) => v - a.frames[i])).sort((a,b) => a-b);
  console.log('Completed', passes.length, 'trips. Animation frame interval p95', gaps[Math.floor(.95 * gaps.length)]?.toFixed(1),
    'ms. Click to flight in ms', passes.filter(p => p.state === 'open').map(p => p.delay));
  assert.equal(passes.length, 12);

  await page.click('#speed');
  await tile('switch').click();
  await page.waitForSelector('#flight canvas');
  await page.waitForTimeout(310);
  await page.goBack();
  await field();
  await cleanup();
  await page.click('#speed');
  await page.goForward();
  await room();
  await page.click('#replay');
  await page.waitForSelector('[data-crossing="return"] #flight canvas');
  await page.waitForSelector('[data-crossing="open"] #flight canvas');
  await room();
  await cleanup();
  await page.click('#return');
  await field();

  await page.setViewportSize({ width: 390, height: 844 });
  const input = page.locator('#results input');
  await input.fill('button');
  await input.press('Enter');
  await room();
  const title = await page.locator('.room-words__name').boundingBox();
  assert.ok(title.y + title.height < (await page.locator('.dock').boundingBox()).y);
  await page.click('#return');
  await field();
  assert.equal(await input.inputValue(), 'button');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.subject), 'button');
  await input.fill('a');
  const last = page.locator('.subject').last();
  await last.scrollIntoViewIfNeeded();
  const scroll = await page.locator('#results').evaluate(el => el.scrollTop);
  assert.ok(scroll > 0);
  await last.click();
  await room();
  await page.click('#return');
  await field();
  assert.equal(await page.locator('#results').evaluate(el => el.scrollTop), scroll);
  await cleanup();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await input.fill('');
  const before = await page.evaluate(() => window.passes.length);
  await tile('rating').click();
  await room();
  await page.click('#return');
  await field();
  assert.equal(await page.evaluate(() => window.passes.length), before);
  await cleanup();
  console.log('Passed interruption, history, replay, phone layout, query, scroll, focus and reduced motion.');
} finally {
  await instance.close();
}
