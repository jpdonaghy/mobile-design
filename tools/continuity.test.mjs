// Run against a fresh gallery build with the local Flutter bundle.
import assert from 'node:assert/strict';
import test from 'node:test';
import { preview } from 'astro';
import { open } from './shot.mjs';

async function session(t) {
  const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const base = 'http://127.0.0.1:' + server.port + '/sub/path/';
  const { instance, page } = await open({ w: 1440, h: 900, dpr: 2 });
  t.after(() => instance.close());
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.text().includes('Skipping the search')) errors.push(msg.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  return {base, page, errors};
}

test('Continuity uses the real search field, phone and browser history', async t => {
  const {base, page, errors} = await session(t);
  await page.addInitScript(() => {
    window.crossings = [];
    addEventListener('DOMContentLoaded', () => {
      let frame, entry;
      function sample(time) {
        entry.times.push(time);
        frame = requestAnimationFrame(sample);
      }
      new MutationObserver(() => {
        const state = document.documentElement.dataset.fieldTransit;
        if (frame && state !== entry.state) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
        if (!frame && (state === 'open' || state === 'return')) {
          entry = { state, times: [] };
          window.crossings.push(entry);
          frame = requestAnimationFrame(sample);
        }
      }).observe(document.documentElement, { attributeFilter: ['data-field-transit'] });
    });
  });
  const input = page.locator('[data-field-input]');
  const back = page.locator('[data-search-return]');
  const card = id => page.locator('a[data-tile][href$="/' + id + '/index.html"]');
  const ready = async (id, text = id.replaceAll('-', ' ')) => {
    await input.fill(text);
    await page.waitForFunction(id => {
      const tile = document.querySelector('a[data-tile][href$="/' + id + '/index.html"]');
      return tile?.ariaSelected === 'true' && tile.querySelector('img')?.naturalWidth > 0;
    }, id);
  };
  const flight = state => page.locator('html[data-field-transit="' + state + '"] [data-field-flight] canvas').waitFor();
  const landed = async id => {
    await page.waitForURL('**/' + id + '/index.html');
    await page.locator('html:not([data-field-transit]) [data-search-return]:visible').waitFor();
    assert.equal(await page.locator('[data-field-flight] canvas').count(), 0);
    assert.deepEqual(errors, []);
  };
  const returned = async text => {
    await page.locator('html:not([data-field-transit]) dialog[open] [data-field-input]:focus').waitFor();
    assert.equal(await input.inputValue(), text);
    assert.equal(await page.locator('[data-field-flight] canvas, [data-gallery-field][inert], [data-field-lift]').count(), 0);
    assert.equal(await page.locator('dialog[data-search-field]').count(), 1);
    assert.deepEqual(errors, []);
  };
  await page.goto(base + 'index.html?presentation=afterlight', { waitUntil: 'networkidle' });
  await back.waitFor({ state: 'hidden' });
  await page.keyboard.press('/');
  const placeholder = await input.getAttribute('placeholder');
  const components = page.locator('[data-field-group="component"]');
  await components.click();
  for (const id of ['button', 'switch', 'avatar', 'progress-ring', 'rating', 'range-picker']) {
    if (id === 'progress-ring') {
      await page.keyboard.press('Escape');
      await input.waitFor({ state: 'hidden' });
      await page.click('[data-presentation-trigger]');
      await page.click('[data-presentation-choice="draft"]');
      await page.keyboard.press('/');
      await components.click();
    }
    await ready(id);
    const tile = card(id);
    await tile.click({ trial: true });
    const x = (await tile.boundingBox()).x;
    if (id === 'switch') await page.keyboard.press('Enter');
    else await tile.click();
    await flight('open');
    await landed(id);
    const host = page.locator('[data-room-view="stage"][data-aura-ready]');
    assert.equal(await host.getAttribute('data-specimen'), id);
    assert.ok(await host.getAttribute('data-lit'));
    if (id === 'switch') assert.equal(await host.getAttribute('data-variant'), 'on');
    if (id === 'rating') assert.equal(await host.getAttribute('data-variant'), 'rated');
    if (id === 'button') await back.click();
    else if (id === 'avatar') await page.goBack();
    else await page.keyboard.press('Escape');
    await returned(id.replaceAll('-', ' '));
    assert.equal(await components.getAttribute('aria-pressed'), 'true');
    assert.equal(await tile.getAttribute('aria-selected'), 'true');
    assert.ok(Math.abs((await tile.boundingBox()).x - x) < 2, 'restored ' + id);
  }
  const trips = await page.evaluate(() => window.crossings);
  assert.deepEqual(trips.map(t => t.state), Array(6).fill(['open', 'return']).flat());
  const gaps = trips.flatMap(({ times }) => times.slice(1).map((time, i) => time - times[i])).sort((a,b) => a-b);
  t.diagnostic('12 crossings at 1440 × 900, 2×. Frame callback interval p95 ' + gaps[Math.floor(gaps.length * .95)]?.toFixed(1) + ' ms.');
  for (const state of ['open', 'return']) {
    const spans = trips.filter(trip => trip.state === state).map(({times}) => times.at(-1) - times[0]);
    // Allow for dropped frames on loaded machines. A one-frame cut or a
    // return to the study's one-second clock would both be regressions.
    const median = spans.sort((a,b) => a-b)[Math.floor(spans.length / 2)];
    assert.ok(median > 100 && median < 450, state + ' animation span ' + median);
  }

  // An immediate reversal uses the same canvas and puts the carousel back.
  await ready('switch');
  await card('switch').click();
  await flight('open');
  await page.goBack();
  await returned('switch');
  // An explicit search shortcut during an entry should release the
  // moving card and let the new dialog take focus immediately.
  await ready('button');
  await page.keyboard.press('Enter');
  await flight('open');
  await page.keyboard.press('Control+k');
  await returned('');
  await page.keyboard.press('Escape');
  await input.waitFor({state:'hidden'});
  await page.goBack();
  await returned('button');
  await components.click();
  assert.equal(await input.getAttribute('placeholder'), placeholder);
  await ready('time-off');
  await card('time-off').click();
  await flight('open');
  await landed('time-off');
  await back.click();
  await returned('time off');
  // A foundation has a heading in place of a live phone. A fast Enter can
  // select the result before the image observer runs.
  await input.fill('color');
  await page.keyboard.press('Enter');
  await flight('open');
  await landed('color');
  await back.click();
  await returned('color');

  await page.setViewportSize({ width: 390, height: 844 });
  await ready('button');
  await card('button').click();
  await flight('open');
  await landed('button');
  for (const [width, height] of [[320, 568], [375, 667], [430, 932], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const title = await page.locator('.room-words__name').boundingBox();
    const dock = await page.locator('.dock').boundingBox();
    assert.ok(title.y + title.height <= dock.y, 'title clears the dock at ' + width);
    const status = await page.locator('.room-words__head').boundingBox();
    assert.ok(status.y >= dock.y + dock.height || status.y + status.height <= dock.y, 'status clears the dock at ' + width);
  }
  await back.click();
  await returned('button');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const count = () => page.evaluate(() => window.crossings.length);
  const before = await count();
  await ready('rating');
  await page.keyboard.press('Enter');
  await landed('rating');
  await page.keyboard.press('Escape');
  await returned('rating');
  assert.equal(await count(), before);
  await page.keyboard.press('Escape');
  await input.waitFor({ state: 'hidden' });
  await page.goto(base + 'components/rating/index.html', { waitUntil: 'networkidle' });
  assert.equal(await back.isVisible(), false);
  assert.deepEqual(errors, []);
});

test('search remembers the exact spec, course or design across Back and Forward', async t => {
  const {base, page, errors} = await session(t);
  const input = page.locator('[data-field-input]');
  const selected = page.locator('a[data-tile][aria-selected=true]');
  const back = page.locator('[data-search-return]');
  const returned = async (text, suffix) => {
    await page.locator('dialog[open] [data-field-input]:focus').waitFor();
    assert.equal(await input.inputValue(), text);
    assert.equal(await selected.evaluate(a => a.href), base + suffix);
    assert.equal(await page.locator('[data-field-flight] canvas, [data-gallery-field][inert], [data-field-lift]').count(), 0);
  };
  const opened = async path => {
    await page.waitForURL(base + path);
    await page.locator('html:not([data-field-transit]) [data-search-return]:visible').waitFor();
  };
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(base + 'index.html', {waitUntil:'networkidle'});
  await page.keyboard.press('/');
  const button = 'components/button/index.html', spec = 'components/button/spec/index.html';
  await input.fill('button');
  await page.locator('[aria-selected=true][href$="/components/button/index.html"]').waitFor();
  // Press the existing tile before the pending input debounce fires.
  const center = await selected.boundingBox();
  await input.fill('button spec');
  await page.mouse.click(center.x + center.width / 2, center.y + center.height / 2);
  await opened(spec);
  assert.equal(await page.title(), 'Button · Spec');
  await page.goBack();
  await returned('button spec', spec);
  await selected.locator('img[src$="-button.webp"]').waitFor();
  assert.match(await selected.innerText(), /Written spec/);
  await input.fill('button');
  await page.keyboard.press('Enter');
  await opened(button);
  await back.click();
  await returned('button', button);
  assert.doesNotMatch(await selected.innerText(), /Written spec/);

  const course = 'playground/design-feature/index.html';
  await input.fill('Design a feature');
  await page.keyboard.press('Enter');
  await opened(course);
  assert.equal(await page.title(), 'Design a feature · Tutorials');
  await back.click();
  await returned('Design a feature', course);

  const requests = 'playground/index.html?feature=schedule&design=requests';
  await input.fill('schedule requests');
  await page.keyboard.press('Enter');
  await opened(requests);
  await page.locator('[data-file-title]:visible').waitFor();
  assert.match(await page.locator('[data-file-title]').innerText(), /Swap and cover/);
  await back.click();
  await returned('schedule requests', requests);
  await page.goForward();
  await opened(requests);
  await page.goBack();
  await returned('schedule requests', requests);
  assert.equal(page.url(), base + 'index.html');

  // Two saved designs have the same pathname. Each entry owns its query.
  await page.keyboard.press('Enter');
  await opened(requests);
  await page.locator('[data-file-title]:visible').waitFor();
  await page.keyboard.press('Control+k');
  await input.fill('workshop desk');
  await page.keyboard.press('Enter');
  const workshop = 'playground/index.html?feature=equipment-reservations&design=workshop-desk';
  await opened(workshop);
  await page.locator('[data-file-title]:visible').waitFor();
  await back.click();
  await returned('workshop desk', workshop);
  assert.equal(page.url(), base + requests);
  await page.locator('[data-field-close]').press('Enter');
  await input.waitFor({state:'hidden'});
  assert.equal(page.url(), base + requests);
  assert.deepEqual(errors, []);
});
