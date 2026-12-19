// Run against serve.mjs in a clean, headless Chrome profile.
import assert from 'node:assert/strict';
import { open } from '../../tools/shot.mjs';
import { profiles } from './profiles.js';

const base = 'http://127.0.0.1:' + (process.env.PORT || 4600);
const { page, instance } = await open({ w:1440, h:900, dpr:1 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
page.setDefaultTimeout(6000);
const one = selector => page.locator(selector);
const click = selector => one(selector).click();
const profile = name => click(`[data-device="${name}"]`);
const pose = () => click('.device-pose');
const detail = async date => assert.equal(await one('.sc-date h3').textContent(), date);
const checkFrame = async name => {
  await one('.device-motion').waitFor({state:'detached'});
  await one(`[data-profile=${name}]`).waitFor();
  await page.waitForFunction(({width,height}) => {
    const canvas = document.querySelector('.device-canvas').getBoundingClientRect();
    const glass = document.querySelector('.device-screen').getBoundingClientRect();
    return Math.abs(glass.width - glass.height * width / height) < 1 &&
      glass.width > 100 && glass.width <= canvas.width + 1 && glass.height <= canvas.height + 1 &&
      document.documentElement.scrollWidth <= innerWidth + 1;
  },profiles[name]).catch(async error => {
    console.log(name, await page.evaluate(() => ({
      w: innerWidth, page:document.documentElement.scrollWidth,
      canvas:document.querySelector('.device-canvas').getBoundingClientRect().toJSON(),
      screen:document.querySelector('.device-screen').getBoundingClientRect().toJSON(),
      overflow:[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>el.className).slice(0,10),
    })));
    throw error;
  });
  const overlaps = await page.evaluate(() => [...document.querySelectorAll('.sc-detail,.sc-date,.sc-week,.sc-list button,.sc-timeline,.sc-route,.sc-grid button')]
    .filter(el => el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+1)
    .map(el => el.className || el.getAttribute('aria-label')));
  assert.deepEqual(overlaps,[]);
};
const reverseTurn = async (kind, original) => {
  await pose();
  await one('.' + kind + '-motion').waitFor();
  await page.waitForFunction(() => document.querySelector('.device-motion')?.getAnimations({subtree:true})[0]?.currentTime > 200);
  await pose();
  await checkFrame(original);
  assert.equal(await one('.device-body').count(), 1);
  assert.equal(await one('.device-body').evaluate(el => el.inert), false);
};
try {
  // Exercise the live Schedule controls. Anatomy covers selection in Inspect.
  await page.goto(base+'/?inspect=off');
  await checkFrame('duo');
  assert.equal(await one('.device-screen').evaluate(el => getComputedStyle(el, '::after').content), 'none');
  await detail('Friday, Dec 11');
  await click('[data-day="10"]');
  await reverseTurn('duo', 'duo');
  await detail('Thursday, Dec 10');
  await pose();
  await checkFrame('cover');
  await detail('Thursday, Dec 10');
  await click('[data-action=back]');
  await click('[data-day="7"]');
  assert.match(await one('.sc-free').textContent(), /approved/);
  await pose();
  await checkFrame('duo');
  await detail('Monday, Dec 7');
  await profile('ipad');
  await checkFrame('ipad');
  assert.equal(await one('.sc-event').first().evaluate(el => getComputedStyle(el).borderLeftWidth), '0px');
  await detail('Monday, Dec 7');
  await reverseTurn('tablet', 'ipad');
  await detail('Monday, Dec 7');
  await click('[data-day="11"]');
  await click('[data-action=next]');
  await detail('Friday, Dec 18');
  await click('[data-action=today]');
  await click('[data-action=prev]');
  await detail('Friday, Dec 4');
  await click('[data-day="-1"]');
  await detail('Sunday, Nov 29');
  await click('[data-action=today]');
  await pose();
  await checkFrame('portrait');
  await detail('Friday, Dec 11');
  await page.reload();
  await checkFrame('portrait');
  await profile('iphone');
  await checkFrame('iphone');
  await one('[data-aura-ready]').waitFor();
  await click('[data-view=schedule-day]');
  await one('[data-aura-ready][data-scene=schedule-day]').waitFor();
  await profile('duo');
  await profile('iphone');
  await one('[data-aura-ready][data-scene=schedule-day]').waitFor();
  await click('[data-view=schedule]');
  await one('[data-aura-ready][data-scene=schedule]').waitFor();
  await profile('duo');
  await click('[data-presentation-trigger]');
  await click('[data-presentation-choice=draft]');
  await one('html[data-presentation=draft] .phone-width').waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  await pose();
  assert.equal(await one('.device-motion').count(), 0);
  await pose();
  for (const [width,height] of [[1280,720],[1024,768],[768,1024],[390,844],[320,640]]) {
    await page.setViewportSize({width,height});
    await checkFrame('duo');
    await pose();
    await checkFrame('cover');
    await profile('ipad');
    await checkFrame('ipad');
    await pose();
    await checkFrame('portrait');
    await profile('iphone');
    await checkFrame('iphone');
    await profile('duo');
  }
  await page.setViewportSize({width:1440,height:900});
  for (const id of ['clock','timecard','time-off']) {
    await page.goto(base+'/sub/path/features/'+id+'/index.html?device=ipad&theme=dark');
    await checkFrame('ipad');
    await one('[data-fallback] [data-aura-ready]').waitFor();
    const screens = await one('[data-view]').all();
    assert.ok(screens.length >= 2);
    for (const button of screens) {
      await button.click();
      assert.equal(await one('[data-aura-view]').getAttribute('data-scene'), await button.getAttribute('data-view'));
    }
    await profile('duo');
    await checkFrame('duo');
    await profile('iphone');
    await checkFrame('iphone');
    assert.equal(await one('[data-aura-surface]').count(), 1);
  }
  assert.deepEqual(errors, []);
  console.log('Passed: Schedule interactions, device ratios, five viewport sizes, Draft, and live phone scenes on all four features.');
} finally { await instance.close(); }
