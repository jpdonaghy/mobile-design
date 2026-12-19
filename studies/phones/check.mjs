// Run while the phone study is open on loopback. This is a fresh Chrome profile.
import assert from 'node:assert/strict';
import { open } from '../../tools/shot.mjs';

const origin = 'http://127.0.0.1:' + (process.env.PORT || '4599');
const { instance, page } = await open({ w: 1440, h: 900, dpr: 2 });
const errors = [];
page.setDefaultTimeout(6000);
page.on('pageerror', error => errors.push(error.message));
page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
const layout = async () => page.evaluate(() => {
  const find = selector => document.querySelector(selector);
  const phone = find('.room-variants [data-centre] .gc-tile__stage').getBoundingClientRect();
  const frame = find('.room-variants [data-centre] .phone-shell').getBoundingClientRect();
  const located = find('.room-variants [data-centre] [data-room-view]').dataset.variant;
  const centre = phone.left + phone.width / 2;
  return {
    located, x:Math.round(centre), y:Math.round(phone.top), width:Math.round(phone.width), height:Math.round(phone.height),
    clear: frame.top > find('.gc-masthead').getBoundingClientRect().bottom &&
      frame.bottom < find('.dock').getBoundingClientRect().top,
    views: document.querySelectorAll('[data-aura-surface]').length,
    canvases: document.querySelectorAll('.phone-shell canvas').length,
    filters: getComputedStyle(find('.room-variants [data-centre] .reel-phone'),'::before').display,
  };
});
const checkCentre = async id => {
  await page.waitForFunction(id => {
    const host = document.querySelector('.room-variants [data-centre] [data-aura-ready]');
    if (!host || host.dataset.variant !== id) return false;
    const b = host.getBoundingClientRect();
    return Math.abs(b.left + b.width / 2 - innerWidth / 2) < 1 &&
      Math.abs(document.querySelector('.room-variants .reel__stage').getBoundingClientRect().top) < 1;
  }, id);
};
const press = async style => {
  await page.click('[data-presentation-trigger]');
  await page.click('[data-presentation-choice="' + style + '"]');
  await page.locator('html[data-presentation="' + style + '"]').waitFor();
};
const measure = async finish => {
  const sample = await page.evaluate(async () => {
    const stops = [...document.querySelectorAll('.room-variants .reel__stop')].map(el => el.getBoundingClientRect().top + scrollY);
    const intervals = [];
    let previous;
    await new Promise(resolve => {
      let start;
      function step(time) {
        start ??= time;
        if (previous) intervals.push(time - previous);
        previous = time;
        const p = Math.min(1,(time - start)/2600);
        scrollTo({ top: stops[1] + (stops[3] - stops[1]) * (.5 - .5 * Math.cos(p * 2 * Math.PI)), behavior:'instant' });
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });
    const frames = intervals.sort((a,b) => a-b);
    return { count: frames.length, p95: frames[Math.floor(frames.length * .95)].toFixed(1), long: frames.filter(t=>t>34).length };
  });
  console.log(finish, sample.count, 'callbacks, p95', sample.p95, 'ms,', sample.long, 'over 34 ms');
  await checkCentre('one-day');
};
try {
  await page.goto(origin + '/', { waitUntil:'networkidle' });
  await checkCentre('one-day');
  await page.waitForTimeout(850);
  const first = await layout();
  assert.ok(first.clear);
  assert.equal(first.canvases, 0);
  assert.equal(first.filters, 'none');
  assert.ok(Math.abs(first.width*2-first.height) < 2);
  await measure('Afterlight');
  if (await page.locator('[data-phones=framed]').count()) {
    assert.equal(await page.locator('.phone-view').count(), 1);
    assert.equal(await page.locator('.phone-compare').count(), 0);
    assert.equal(await page.locator('.room-variants [data-centre] .phone-shell').count(), 1);
  } else {
    await page.click('.phone-compare');
    await page.locator('[data-phones=original]').waitFor();
    await checkCentre('one-day');
    assert.equal((await layout()).views,first.views);
    await measure('Original');
    await page.keyboard.press('o');
    await page.locator('[data-phones=study]').waitFor();
  }
  await press('draft');
  await page.waitForTimeout(400);
  assert.deepEqual(await layout(),first);
  await measure('Draft');
  await page.keyboard.press('ArrowRight');
  await checkCentre('several-days');
  await page.click('[data-step-by="-1"]');
  await checkCentre('one-day');
  await page.click('.room-variants [data-centre] [data-phone-zoom]');
  await page.locator('[data-lifted="up"]').waitFor();
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.locator('[data-lifted]').waitFor({ state:'detached' });
  await page.click('[data-look=stage]');
  await page.waitForFunction(() => scrollY === 0);
  assert.equal(await page.locator('[data-room-view=stage]').getAttribute('data-variant'),'one-day');
  await page.click('[data-room-state-set="disabled"]');
  assert.equal(await page.locator('[data-room-view=stage]').getAttribute('data-state'),'disabled');
  await page.click('[data-room-state-set=""]');
  await page.click('[data-look=variants]');
  await checkCentre('one-day');
  for (const [width,height] of [[1024,768],[390,844],[320,568],[1440,900]]) {
    await page.setViewportSize({ width,height });
    await page.waitForTimeout(350);
    await checkCentre('one-day');
    const here = await layout();
    assert.ok(here.clear,'phone must clear dock and header at '+width);
    assert.equal(here.views,first.views);
    assert.ok(Math.abs(here.width*2-here.height)<2,'phone proportions at '+width);
  }
  await page.keyboard.press('/');
  await page.locator('[data-field-input]').fill('switch');
  await page.waitForFunction(() => document.querySelector('[aria-selected=true]')?.getAttribute('href')?.endsWith('/switch/index.html'));
  await page.keyboard.press('Enter');
  await page.locator('html:not([data-field-transit]) [data-specimen=switch][data-room-view=stage][data-lit]').waitFor();
  assert.equal(await page.locator('.room-phone .phone-location').getAttribute('data-edge'),'right');
  assert.equal(await page.locator('.phone-view').count(),1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.click('[data-look=variants]');
  await checkCentre('on');
  await page.click('[data-step-by="1"]');
  const variants = page.locator('[data-look=variants]');
  assert.equal(await variants.evaluate(el => el.matches('[aria-current=location], [aria-pressed=true]')),true);
  await page.waitForFunction(() => document.querySelector('.room-variants [data-centre]').dataset.roomTile !== 'on');
  await page.keyboard.press('Escape');
  await page.locator('[data-field-input]:focus').waitFor();
  assert.equal(await page.inputValue('[data-field-input]'),'switch');
  assert.deepEqual(errors,[]);
  console.log('Passed geometry, view reuse, presentation switching, keyboard, zoom, states, resize, navigation, reduced motion and Back.');
} finally { await instance.close(); }
