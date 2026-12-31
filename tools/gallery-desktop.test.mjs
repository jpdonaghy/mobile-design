// After the release build, exercise the actual static HTML, including direct entry.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { preview } from 'astro';
import { open } from './shot.mjs';
import { rank } from '../chrome/scripts/rank.ts';
import { print } from './art/prints.mjs';
import sharp from 'sharp';

const html = await readFile('dist/index.html', 'utf8');
const items = JSON.parse(html.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);

test('search resolves design tasks, courses and references while preserving exact names', () => {
  for (const item of items) assert.equal(rank(item.name, items)[0].item, item, item.name);
  for (const [query, path] of [
    ['Schedule requests', 'playground/index.html?feature=schedule&design=requests'],
    ['Design a feature', 'playground/design-feature/index.html'],
    ['Build schedule', 'playground/build-schedule/index.html'],
    ['Expense claims', 'playground/design-feature/index.html'],
    ['dark mode', 'foundations/theming/index.html'],
    ['light mode', 'foundations/theming/index.html'],
    ['button spec', 'components/button/spec/index.html'],
    ['theming specification', 'foundations/theming/spec/index.html'],
  ]) {
    const result = rank(query, items)[0];
    assert.equal(result.specHref ?? result.item.href, '/sub/path/' + path, query);
  }
  assert.deepEqual(rank('tutorials', items).map(m => m.item.name), ['Build Schedule', 'Design a feature']);
});

test('each gallery page has a distinct tab title and each content page has one main heading', async () => {
  const titles = new Map();
  for (const path of await readdir('dist', {recursive:true})) {
    if (!/(^|\/)index\.html$/.test(path) || path.startsWith('flutter/')) continue;
    const doc = await readFile('dist/' + path, 'utf8');
    const title = doc.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title, path);
    assert.ok(!titles.has(title), title + ' shared by ' + path + ' and ' + titles.get(title));
    titles.set(title, path);
    if (path !== 'lab/compose/index.html') assert.equal(doc.match(/<h1[\s>]/g)?.length, 1, path);
  }
});

test('the index covers design questions, component names and token identifiers', async () => {
  for (const [query, id] of [
    ['reduced motion', 'motion'], ['gapList', 'spacing-and-layout'], ['durFast', 'motion'],
    ['tap targets', 'interaction-and-accessibility'], ['padCard', 'spacing-and-layout'], ['northEast','iconography'],
  ]) assert.ok(rank(query, items).some(m => m.item.href.includes('/foundations/' + id + '/')), query);
  for (const item of items) {
    const route = new URL(item.href, 'http://localhost').pathname.replace(/^\/sub\/path\//, '');
    const page = await readFile('dist/' + route, 'utf8');
    if (item.tags.includes('foundation')) {
      const spec = route.replace(/index.html$/, 'spec/index.html');
      assert.ok(page.includes('/' + spec), item.name);
      const doc = await readFile('dist/' + spec,'utf8');
      for (const [, hash] of page.matchAll(/href="[^"#]+\/spec\/index.html#([^"]+)"/g)) {
        assert.ok(doc.includes('id="' + hash + '"'), item.name + '#' + hash);
      }
    }
  }
  for (const style of ['afterlight','draft']) {
    const info = await sharp(await print('unillustrated-gallery-example',style)).metadata();
    assert.deepEqual([info.width,info.height,info.format],[600,360,'webp']);
  }
});

async function session(t) {
  const server = await preview({server:{host:'127.0.0.1',port:0},logLevel:'silent'});
  t.after(()=>server.stop());
  const {page,instance} = await open({w:1440,h:900,dpr:1});
  t.after(()=>instance.close());
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url());});
  page.setDefaultTimeout(9000);
  const root = 'http://127.0.0.1:'+server.port+'/sub/path/';
  return {errors,page,root};
}

test('the home title opens navigation without restarting the page or flashing a second search bar', async t => {
  const {page,root,errors}=await session(t);
  const title = page.locator('.gc-masthead .gc-wordmark');
  const menu = page.locator('#gallery-menu');
  for (const suffix of ['', '?presentation=afterlight']) {
    await page.goto(root+'index.html'+suffix);
    const header = page.locator('.gc-masthead [data-search-trigger]');
    await page.waitForSelector('html[data-search-lead=in]');
    assert.equal(await header.evaluate(el=>getComputedStyle(el).viewTransitionName),'none');
    await page.evaluate(()=>{
      window.navigations = 0;
      document.addEventListener('astro:before-preparation',()=>window.navigations++);
    });
    await title.click();
    await menu.locator('[aria-current=page]:focus').waitFor();
    assert.ok(await menu.evaluate(el=>el.getAnimations().some(a=>a.transitionProperty==='transform')));
    await page.keyboard.press('ArrowUp');
    assert.equal(await menu.locator(':focus').innerText(),'Gallery quality');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await menu.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.navigations),0);
    await title.click();
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
    assert.ok(await title.evaluate(el=>el===document.activeElement));
    await title.click();
    await page.locator('[data-presentation-trigger]').click();
    await menu.waitFor({state:'hidden'});
    await page.locator('#presentation-picker:popover-open').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('main [data-search-trigger]').click();
    await page.locator('dialog[open] [data-field-input]:focus').waitFor();
  }
  assert.deepEqual(errors,[]);
});

test('gallery sections open a filtered field and keep the route and results on a narrow screen', async t => {
  const {page,root,errors} = await session(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:320,height:568});
  const title = page.locator('[popovertarget=gallery-menu]');
  const menu = page.locator('#gallery-menu');
  const input = page.locator('dialog[open] [data-field-input]:focus');
  const current = menu.locator('[aria-current]:focus');
  await page.goto(root+'index.html');
  await page.waitForSelector('html[data-search-lead=in]');
  for (const tag of ['foundation','feature','component']) {
    await title.click();
    await menu.locator('[data-browse="'+tag+'"]').click();
    await input.waitFor();
    assert.equal(await page.locator('[data-field-group][aria-pressed=true]').getAttribute('data-field-group'),tag);
    assert.equal(await page.locator('[data-field-group] .gc-field__group-name').first().evaluate(el=>getComputedStyle(el).opacity),'1');
    if (tag !== 'component') await page.keyboard.press('Escape');
  }
  const tiles = page.locator('[data-field-track] [data-tile]:visible');
  // The track loops. Only measure cards that intersect the viewport.
  const columns = await tiles.evaluateAll(cards=>cards.map(el=>el.getBoundingClientRect())
    .filter(box=>box.right>0 && box.left<innerWidth).map(box=>[box.left,box.right]));
  assert.equal(new Set(columns.map(([left])=>left)).size,2);
  assert.ok(columns.every(([left,right])=>left>=0 && right<=320));
  await input.fill('button');
  await page.locator('[data-tile][aria-selected=true][href$="/button/index.html"]').waitFor();
  await page.keyboard.press('Enter');
  await page.waitForURL(root+'components/button/index.html');
  await page.locator('.gc-masthead[data-has-view] [data-search-return]:visible').waitFor();
  assert.ok(await page.locator('.gc-masthead [data-search-trigger]').isVisible());
  assert.ok(await title.locator('.gc-wordmark__title').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await title.click();
  await current.waitFor();
  assert.equal(await current.innerText(),'Components');
  await page.keyboard.press('Escape');
  await page.locator('[data-search-return]').click();
  await input.waitFor();
  assert.equal(await input.inputValue(),'button');
  assert.equal(await page.locator('[data-field-group][aria-pressed=true]').getAttribute('data-field-group'),'component');
  await page.keyboard.press('Escape');
  await page.locator('main [data-search-trigger]').click();
  await input.waitFor();
  assert.equal(await page.locator('[data-field-group][aria-pressed=true]').count(),0);
  assert.deepEqual(errors,[]);
});

test('Schedule review exposes named callouts and keyboard scrolling on overflowing stills', async t => {
  const { page, root, errors } = await session(t);
  await page.goto(root + 'features/schedule/requests/index.html');
  await page.locator('.bn-still [data-scroll][tabindex="0"]').first().waitFor();
  assert.ok(await page.locator('[data-calls]').evaluateAll(nodes =>
    nodes.length > 0 && nodes.every(node => node.role === 'group' && node.ariaLabel)));
  const scrollers = page.locator('.bn-still [data-scroll]');
  assert.ok(await scrollers.evaluateAll(nodes => nodes.every(node => {
    const wire = node.closest('.wire');
    const covered = wire.querySelector('.wire__dialog') ||
      (node.dataset.scroll !== 'sheet' && wire.querySelector('.wire__sheet'));
    if (covered) return node.closest('[inert]') && !node.hasAttribute('tabindex');
    return node.scrollHeight > node.clientHeight
      ? node.tabIndex === 0 && node.ariaLabel
      : !node.hasAttribute('tabindex');
  })));
  const target = scrollers.and(page.locator('[tabindex="0"]')).first();
  await target.scrollIntoViewIfNeeded();
  const atStart = await target.evaluate(el => el.scrollTop === 0);
  await target.press(atStart ? 'End' : 'Home');
  await page.waitForFunction(start => {
    const el = document.activeElement;
    return el.matches('[data-scroll]') && (start ? el.scrollTop > 0 : el.scrollTop === 0);
  }, atStart);
  assert.deepEqual(errors, []);
});

test('the gallery menu tracks parent sections and Lab studies through client navigation', async t => {
  const {page,root,errors} = await session(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  const title = page.locator('[popovertarget=gallery-menu]');
  const menu = page.locator('#gallery-menu');
  await page.goto(root+'features/schedule/requests/index.html');
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:800});
    assert.ok(await page.locator('.bn__lead').evaluate(el=>el.clientWidth>250 && document.documentElement.scrollWidth===innerWidth));
  }
  await title.click();
  assert.equal(await menu.locator('[aria-current=location]').innerText(),'Features');
  await menu.locator('[data-destination=lab]').click();
  await page.waitForURL(root+'lab/index.html');
  const studies = await page.locator('nav[aria-label=Studies] a').evaluateAll(links=>links.map(link=>link.pathname));
  assert.ok(studies.length>0 && studies.every(path=>items.some(item=>item.href===path)));
  await page.locator('nav[aria-label=Studies] a[href$="/lab/scenes/index.html"]').click();
  await page.waitForURL(root+'lab/scenes/index.html');
  await title.click();
  await menu.locator('[aria-current=location]:focus').click();
  await page.waitForURL(root+'lab/index.html');
  await title.click();
  assert.equal(await menu.locator('[aria-current=page]').innerText(),'Lab');
  assert.deepEqual(errors,[]);
});

test('developer controls stay removed and the frame gauge only runs when requested', async t => {
  const {page,root,errors}=await session(t);
  await page.addInitScript(()=>{
    localStorage.setItem('demo-config','1');
    localStorage.setItem('demo-fps','1');
  });
  const controls = page.locator('.demo-config, .demo-controls, [data-demo-config], .demo-fps');
  await page.goto(root+'index.html?config=1');
  await page.waitForSelector('html[data-search-lead=in]');
  assert.equal(await controls.count(),0);
  await page.goto(root+'index.html?fps=1');
  await page.locator('.demo-fps:popover-open').getByText(/fps/).waitFor();
  await page.locator('[popovertarget=gallery-menu]').click();
  await page.locator('#gallery-menu [data-destination="playground/build-schedule"]').click();
  await page.locator('.tutorial-start:visible').waitFor();
  assert.equal(await controls.count(),0);
  assert.deepEqual(errors,[]);
});

test('home opens Playground and the Schedule course without preloading lessons', async t => {
  const {page,root,errors}=await session(t);
  const requests=new Set();
  page.on('request', req=>{ if (req.url().endsWith('.mp4')) requests.add(req.url()); });
  const home=root+'index.html', editor=root+'playground/index.html', course=root+'playground/build-schedule/index.html';
  const title=page.locator('[popovertarget=gallery-menu]');
  const menu=page.locator('#gallery-menu');
  const launch=menu.locator('[data-destination=""],[data-destination="playground"],[data-destination="playground/build-schedule"]');
  for (const [width,style] of [[390,'draft'],[1440,'afterlight']]) {
    await page.setViewportSize({width,height:900});
    await page.goto(home+'?presentation='+style);
    await page.waitForSelector('html[data-search-lead=in]');
    await title.click();
    await menu.locator('img:visible').first().waitFor();
    assert.deepEqual(await launch.evaluateAll(links=>links.map(link=>link.href)),[home,editor,course]);
    assert.deepEqual(await launch.allInnerTexts(),['Home','Playground','Tutorials']);
    assert.equal(await menu.locator('img:visible').count(),10);
    assert.equal(await menu.locator('img:visible').last().getAttribute('data-art-name'),style);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  }
  await launch.last().click();
  await page.waitForURL(course);
  await page.locator('.tutorial-start:visible').waitFor();
  assert.equal(await page.title(),'Build Schedule · Tutorials');
  assert.equal(await page.locator('#course-name').innerText(),'Build Schedule');
  assert.equal(await page.locator('.open-editor').evaluate(a=>a.href),editor+'?example=schedule');
  assert.equal(await page.locator('[data-lesson]').count(),15);
  assert.equal(requests.size,0);
  await page.locator('[data-view]').click();
  assert.equal(await page.locator('.tutorial-table tbody tr').count(),4);
  await page.keyboard.press('Escape');
  await page.locator('[data-lesson]').last().click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
  assert.equal(await page.locator('.tutorial-start, .tutorial-sample').filter({visible:true}).count(),0);
  assert.equal(requests.size,1);
  assert.ok([...requests][0].endsWith('/15-fold-and-verify.mp4'));
  await page.locator('[data-steps] button').nth(5).click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>20);
  await title.click();
  assert.equal(await menu.locator('[aria-current=page]').innerText(),'Tutorials');
  await launch.nth(1).click();
  await page.waitForURL(editor);
  await page.locator('[data-playground][data-aura-ready]').waitFor();
  assert.deepEqual(await page.locator('.pg-tutorial').evaluate(a=>[a.href,a.target]),[course,'_blank']);
  await page.emulateMedia({reducedMotion:'reduce'});
  await title.click();
  assert.deepEqual(await menu.evaluate(el=>el.getAnimations().map(a=>a.transitionProperty)),[]);
  assert.equal(await menu.locator('[aria-current=page]').innerText(),'Playground');
  assert.equal(await launch.last().getAttribute('target'),'_blank');
  const welcome=page.waitForEvent('popup');
  await launch.last().click();
  const lessons=await welcome;
  await lessons.waitForURL(course);
  await lessons.close();
  assert.equal(page.url(),editor);
  await title.click();
  await launch.first().click();
  await page.waitForURL(home);
  await page.waitForSelector('html[data-search-lead=in]');
  assert.equal(await launch.last().getAttribute('target'),null);
  assert.deepEqual(errors,[]);
});

test('Playground courses share playback but keep deep links and completion separate', async t => {
  const { page, root, errors } = await session(t);
  const requests = new Set();
  page.on('request', req => { if (req.url().endsWith('.mp4')) requests.add(req.url()); });
  const course = root + 'playground/design-feature/index.html';
  const courses = page.getByRole('navigation', { name: 'Courses' });
  const completed = page.locator('[data-complete]');
  await page.goto(course + '?lesson=08-review');
  await page.locator('.tutorial-start:visible').waitFor();
  assert.equal(await page.locator('[data-lesson]').count(), 30);
  assert.equal(await page.locator('[data-lesson][aria-current]').getAttribute('data-lesson'), '08-review');
  assert.equal(await page.locator('.open-editor').evaluate(a => a.href), root + 'playground/index.html?workspace=local');
  await completed.check();
  await courses.getByText('Build Schedule').click();
  await page.locator('[data-tutorial="build-schedule"] .tutorial-start:visible').waitFor();
  assert.equal(await completed.isChecked(), false);
  await completed.check();
  await courses.getByText('Design a feature').click();
  await page.locator('[data-tutorial="design-feature"] .tutorial-start:visible').waitFor();
  assert.equal(await completed.isChecked(), false);
  assert.equal(await page.locator('[data-lesson="08-review"]').evaluate(el => el.classList.contains('finished')), true);
  assert.equal(requests.size, 0);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.locator('[data-steps] button').nth(2).click();
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2 && document.querySelectorAll('[data-steps] button')[2].hasAttribute('aria-current'));
  const video = page.locator('video');
  assert.deepEqual(await video.evaluate(v => [v.videoWidth, v.videoHeight]), [2880, 1800]);
  assert.ok(await video.evaluate(v => Math.abs(v.clientHeight - v.clientWidth * v.videoHeight / v.videoWidth) <= 1));
  assert.equal(requests.size, 1);
  await page.locator('[data-next]').click();
  await page.waitForURL(course + '?lesson=02-roles');
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0);
  assert.ok([...requests].some(url => url.endsWith('/feature/02-roles.mp4')));
  assert.deepEqual(errors, []);
});

test('Design a feature media keeps its capture dimensions, chapter bounds and poster framing', async t => {
  const { page, root } = await session(t);
  await page.goto(root + 'playground/design-feature/index.html');
  const lessons = await page.locator('[data-lesson]').evaluateAll(async buttons => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const poster = new Image();
    const results = [];
    for (const { dataset } of buttons) {
      const { id, duration, steps } = JSON.parse(dataset.info);
      poster.src = dataset.media + '.webp';
      await poster.decode();
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = () => reject(new Error(id + ' failed to load'));
        video.src = dataset.media + '.mp4';
      });
      results.push({
        id, duration, steps, actual: video.duration, dimensions: [video.videoWidth, video.videoHeight],
        posterRatio: poster.naturalWidth / poster.naturalHeight,
      });
    }
    return results;
  });
  assert.equal(lessons.length, 30);
  for (const { id, duration, actual, dimensions, steps, posterRatio } of lessons) {
    assert.deepEqual(dimensions, [2880, 1800], id);
    assert.equal(posterRatio, 16 / 10, id);
    assert.ok(Math.abs(actual - duration) < 0.05, id);
    assert.ok(steps.length > 0 && steps.every(({ time }, i) =>
      time >= 0 && time < actual && (!i || time > steps[i - 1].time)), id);
  }
});

test('gallery choreography follows the pointer and keyboard without moving the target', async t => {
  const {page,root,errors}=await session(t);
  await page.goto(root+'components/step-indicator/index.html');
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  const next=page.locator('.room-words__pager [data-step="1"]');
  const icon=next.locator('svg');
  const hint=page.locator('.gallery-hint[data-on]');
  const dial=name=>page.locator('[data-dock-dial="'+name+'"] [data-dock-face]');
  await next.hover();
  await hint.waitFor();
  assert.equal(await hint.textContent(),'Next variant');
  const hit=await next.boundingBox();
  await page.mouse.down();
  assert.equal(await icon.evaluate(el=>getComputedStyle(el).scale),'0.97');
  assert.deepEqual(await next.boundingBox(),hit);
  await page.mouse.up();
  assert.equal(await hint.count(),0);
  assert.equal(await page.locator('.room-words__pager [data-act-no]').textContent(),'02');

  await dial('density').hover();
  await hint.waitFor();
  // Reverse direction while the bubble is still travelling.
  await dial('textScale').hover();
  await dial('radius').hover();
  assert.equal(await hint.textContent(),'Corners');
  await hint.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)));
  const bubble=await hint.boundingBox(), face=await dial('radius').boundingBox();
  assert.ok(Math.abs(bubble.x+bubble.width/2-face.x-face.width/2)<1);
  await page.keyboard.press('Escape');
  assert.equal(await hint.count(),0);
  await dial('density').focus();
  await page.keyboard.press('Tab');
  assert.equal(await dial('radius').evaluate(el=>el.matches(':focus-visible')),true);
  assert.equal(await hint.textContent(),'Corners');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.keyboard.press('Tab');
  assert.equal(await hint.textContent(),'Card');
  assert.equal(await hint.evaluate(el=>el.getAnimations({subtree:true}).length),0);
  assert.equal(await page.locator('.gallery-hint').count(),1);
  await next.click();
  assert.equal(await next.evaluate(el=>el.closest('.gc-pager').getAnimations({subtree:true}).length),0);
  assert.deepEqual(errors,[]);
});

test('gallery choreography marks a slow preview once and clears the status on the first frame', async t => {
  const {page,root,errors}=await session(t);
  let release;
  const hold=new Promise(resolve=>{release=resolve;});
  t.after(release);
  await page.route('**/flutter/flutter_bootstrap.js',async route=>{await hold; await route.continue();});
  await page.goto(root+'components/step-indicator/index.html?motion=reduced',{waitUntil:'domcontentloaded'});
  const stage=page.locator('[data-room-view=stage]');
  const status=stage.locator('[role=status]');
  await page.locator('[data-room-view=stage][aria-busy=true]').waitFor();
  assert.equal(await status.count(),0);
  await status.waitFor();
  assert.equal(await page.locator('.preview-wait').count(),1);
  assert.equal(await status.evaluate(el=>el.getAnimations().length),0);
  release();
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  assert.equal(await status.count(),0);
  assert.equal(await stage.getAttribute('aria-busy'),null);
  assert.equal(await stage.locator('[data-aura-surface]').count(),1);
  await page.locator('.room-words__pager [data-step="1"]').click();
  assert.equal(await page.locator('.room-words__pager').evaluate(el=>el.getAnimations({subtree:true}).length),0);
  assert.deepEqual(errors,[]);
});

test('the first glass thumb replaces its fallback once and keeps hover motion', async t => {
  const {page,root,errors} = await session(t);
  await page.addInitScript(() => {
    window.labelTransitions = [];
    document.addEventListener('transitionrun', event => {
      if (event.target.matches('.room-card__state')) window.labelTransitions.push(event.propertyName);
    }, true);
  });
  await page.goto(root+'components/date-picker/index.html');
  const group = page.locator('[data-room-states]');
  await group.locator('[data-segment-thumb]').waitFor();
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.labelTransitions), []);
  await group.locator('button[aria-pressed=false]').first().hover();
  await page.waitForFunction(() => window.labelTransitions.includes('background-color'));
  assert.deepEqual(errors, []);
});

test('segmented controls retarget in flight, follow the keyboard and respect motion preferences', async t => {
  const {page,root,errors} = await session(t);
  const aligned = async selector => page.waitForFunction(selector => {
    const item = document.querySelector(selector);
    const track = item?.closest('aura-segments');
    const thumb = track?.querySelector('[data-segment-thumb]');
    if (!thumb || thumb.hidden || thumb.getAnimations().length) return false;
    const a = item.getBoundingClientRect(), b = thumb.getBoundingClientRect();
    return a.width && ['x','y','width','height'].every(key => Math.abs(a[key]-b[key]) < 1);
  },selector);
  await page.goto(root+'features/schedule/index.html?device=duo');
  await page.evaluate(()=>document.fonts.ready);
  await aligned('[data-device=duo]');
  const picker=page.locator('.device-picker');
  const result=await picker.evaluate(async track=>{
    const thumb=track.querySelector('[data-segment-thumb]');
    const x=()=>thumb.getBoundingClientRect().left;
    const start=x();
    track.querySelector('[data-device=ipad]').click();
    await Promise.resolve();
    const slide=thumb.getAnimations()[0];
    slide.pause();
    slide.currentTime=slide.effect.getTiming().duration/4;
    const mid=x();
    const end=track.querySelector('[data-device=ipad]').getBoundingClientRect().left;
    track.querySelector('[data-device=duo]').click();
    await Promise.resolve();
    return {start,mid,end,restart:x(),count:thumb.getAnimations().length};
  });
  assert.ok(result.start<result.mid && result.mid<result.end,JSON.stringify(result));
  assert.ok(Math.abs(result.restart-result.mid)<1 && result.count===1,JSON.stringify(result));
  await aligned('[data-device=duo]');
  await page.locator('[data-device=duo]').focus();
  await page.keyboard.press('End');
  await aligned('[data-device=ipad]');
  assert.equal(await picker.locator('button[aria-pressed=true]:focus').count(),1);
  assert.equal(await picker.locator('button[tabindex="0"]').count(),1);
  await page.evaluate(()=>document.documentElement.dir='rtl');
  await page.keyboard.press('ArrowRight');
  await aligned('[data-device=duo]');
  await page.setViewportSize({width:1080,height:760});
  await aligned('[data-device=duo]');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.keyboard.press('Home');
  assert.equal(await picker.locator('[data-segment-thumb]').evaluate(el=>el.getAnimations().length),0);
  await aligned('[data-device=iphone]');
  await aligned('.device-views [aria-pressed=true]');
  await page.goto(root+'components/date-picker/index.html');
  await page.locator('[data-look=parts]').click();
  await aligned('[data-look=parts][aria-current]');
  await page.goto(root+'features/schedule/requests/index.html');
  await page.getByText('The server',{exact:true}).click();
  await page.locator('[name=lane][value=old]').check();
  await aligned('label:has([name=lane][value=old]:checked)');
  assert.deepEqual(errors,[]);
});

test('the presentation menu animates in both directions and stays interruptible', async t => {
  const {page,root,errors}=await session(t);
  await page.goto(root+'foundations/motion/index.html?presentation=afterlight');
  const trigger=page.locator('[data-presentation-trigger]');
  const menu=page.locator('#presentation-picker');
  const effects=()=>menu.evaluate(el=>el.getAnimations().map(a=>a.transitionProperty));
  await page.evaluate(()=>document.fonts.ready);
  const before=await trigger.boundingBox();
  await trigger.click();
  assert.ok((await effects()).includes('transform'));
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  await trigger.click();
  await menu.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await page.keyboard.press('Escape');
  assert.ok((await effects()).includes('opacity'));
  assert.ok(await trigger.evaluate(el=>el===document.activeElement));
  await trigger.click();
  await page.locator('[data-presentation-choice=draft]').click();
  await menu.waitFor({state:'hidden'});
  assert.equal(await trigger.getAttribute('aria-label'),'Presentation theme, Draft');
  assert.equal((await trigger.boundingBox()).width,before.width);
  await page.emulateMedia({reducedMotion:'reduce'});
  await trigger.click();
  assert.deepEqual(await effects(),[]);
  await page.mouse.click(12,290);
  await menu.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
});

test('feature screens survive direct loads, a component visit, history and refresh', async t => {
  const {page,root,errors} = await session(t);
  const check = async () => {
    await page.waitForFunction(()=>{
      const h=document.querySelector('[data-inspectable]');
      return h?.dataset.partBoxes && JSON.parse(h.dataset.partBoxes).scene === h.dataset.scene;
    });
    const bounds = await page.locator('.device-screen').boundingBox();
    assert.ok(bounds.height > 200 && bounds.width > 120, JSON.stringify(bounds));
    assert.equal(await page.locator('.device-screen [data-aura-view]').count(),1);
  };
  for (const item of items.filter(i=>/\/features\/[^/]+\/index.html$/.test(i.href))) {
    await page.goto(new URL(item.href,root).href);
    await check();
    for (const b of await page.locator('.device-views [data-view]').all()) {
      if (await b.isVisible()) {await b.click();await check();}
    }
  }
  await page.goto(root+'features/schedule/index.html');
  await check();
  await page.locator('.ana-row[data-part=timeline]').click();
  await page.waitForURL('**/components/timeline/index.html');
  await page.locator('[data-room-view=stage]').waitFor();
  await page.goBack();
  await check();
  await page.reload();
  await check();
  await page.setViewportSize({width:1280,height:800});
  await check();
  await page.locator('[data-device=duo]').click();
  await page.locator('.sc-timeline').waitFor();
  await page.locator('.device-pose').click();
  await page.locator('.device-motion').waitFor({state:'detached'});
  await page.locator('.devices[data-profile=cover]').waitFor();
  await page.locator('[data-device=ipad]').click();
  await page.locator('.device-pose').click();
  await page.locator('.device-motion').waitFor({state:'detached'});
  await page.locator('.devices[data-profile=portrait]').waitFor();
  assert.deepEqual(errors,[]);
});

test('feature screens keep Made of steady through folding, reversal and interrupted turns', async t => {
  const {page,root,errors} = await session(t);
  await page.goto(root+'features/schedule/index.html?device=duo');
  const pose = page.locator('.device-pose');
  const settled = async (profile, part) => {
    await page.waitForFunction(([profile,part])=>{
      const list=document.querySelector('.ana-list');
      return document.querySelector('.devices').dataset.profile===profile &&
        !document.querySelector('.device-motion, .ana-next') && list && !list.inert &&
        list.querySelector('[data-part="'+part+'"]');
    },[profile,part]);
    return page.locator('.ana-list a').evaluateAll(rows=>rows.map(row=>row.dataset.part));
  };
  const startTurn = async () => {
    await pose.click();
    await page.waitForFunction(()=>document.querySelector('.duo-hinge')?.getAnimations()[0]?.currentTime>200);
  };
  const open = await settled('duo','step-indicator');
  await page.evaluate(async ()=>{
    await document.fonts.ready;
    const q=s=>document.querySelector(s);
    const markers=['.ft__title','#ft-made','.ana-list','#ft-flows','.device-pose'].map(q);
    const top=el=>el.getBoundingClientRect().top;
    const starts=markers.map(top);
    const trace=window.foldTrace={frames:0,shift:0,badges:false,stale:false};
    function record() {
      trace.shift=Math.max(trace.shift,...markers.map((el,i)=>Math.abs(top(el)-starts[i])));
      trace.badges ||= !!q('.ana-nav .ft__parts').getClientRects().length;
      if (q('.device-motion')) {
        trace.frames++;
        trace.stale ||= !!q('.ft[data-pointing]') || !q('.ana-list').inert;
      }
      window.foldFrame=requestAnimationFrame(record);
    }
    record();
  });
  await pose.click();
  const day = await settled('cover','step-indicator');
  assert.ok(day.length < open.length && !day.includes('timeline'));
  await pose.click();
  assert.deepEqual(await settled('duo','timeline'),open);
  await startTurn();
  await pose.click();
  assert.deepEqual(await settled('duo','timeline'),open);
  await pose.click();
  assert.deepEqual(await settled('cover','step-indicator'),day);
  await page.locator('[data-inspect=off]').click();
  await page.locator('.device-example [data-action=back]').click();
  const week=await settled('cover','timeline');
  await startTurn();
  await pose.click();
  assert.deepEqual(await settled('cover','timeline'),week);
  assert.equal(await page.locator('.sc-detail').count(),0);
  const trace=await page.evaluate(()=>{cancelAnimationFrame(window.foldFrame);return window.foldTrace;});
  assert.ok(trace.frames>0 && trace.shift<1 && !trace.badges && !trace.stale, JSON.stringify(trace));

  await startTurn();
  await page.locator('[data-device=ipad]').click();
  await settled('ipad','week-picker');
  await page.locator('[data-device=duo]').click();
  await startTurn();
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.deepEqual(await settled('cover','step-indicator'),day);
  await pose.click();
  assert.equal(await page.locator('.device-motion').count(),0);
  assert.deepEqual(await settled('duo','timeline'),open);
  assert.deepEqual(errors,[]);
});

test('foundation controls use the live catalog and release resources across navigation',async t=>{
  const {page,root,errors}=await session(t);
  const go=async name=>{
    await page.goto(root+'foundations/'+name+'/index.html?theme=dark');
    await page.locator('[data-exhibit][data-initialized]').waitFor();
  };
  const click=s=>page.locator(s).click();
  await go('motion');
  assert.equal(await page.locator('[data-field-track] a').count(),0);
  await click('[data-curve=settle]');
  await click('[data-speed="\.25"]');
  await click('[data-play]');
  await page.waitForFunction(()=>document.querySelector('[data-timing]').textContent.includes('100%'));
  await page.keyboard.press('/');
  await page.locator('[data-field-input]').fill('gapList');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/foundations/spacing-and-layout/index.html');
  await click('[data-density-choice=compact]');
  assert.equal(await page.locator('.ex-setting').first().evaluate(el=>el.offsetHeight),48);
  await click('[data-density-choice=spacious]');
  assert.equal(await page.locator('.ex-setting').first().evaluate(el=>el.offsetHeight),64);
  await go('iconography');
  await page.locator('.ex-icon-find input').fill('home');
  await click('[data-glyph=home]');
  await click('[data-fill=solid]');
  assert.ok(await page.locator('[data-large-glyph]').evaluate(el=>el.textContent===document.querySelector('[data-glyph=home]').dataset.filled));
  await go('overlays');
  await click('[data-plane=dialog]');
  await page.locator('[data-aura-ready][data-variant=dialog]').waitFor();
  await go('theming');
  await click('[data-demo-set="palette:black"]');
  await click('[data-demo-set="theme:light"]');
  await page.locator('html[data-palette=black][data-theme=light] [data-aura-ready]').first().waitFor();
  await go('interaction-and-accessibility');
  await click('[data-access=focus]');
  await click('.ex-access-sample button');
  assert.equal(await page.locator('.ex-access-sample button').getAttribute('aria-pressed'),'true');
  await go('glass-material');
  await click('[data-pane-choice=flat]');
  await click('[data-lens="0"]');
  assert.match(await page.locator('.ex-material output').textContent(),/Flat surface · Day/);
  await go('radii-elevation-surfaces');
  await click('[data-corner=pill]');
  assert.match(await page.locator('.ex-surfaces output').textContent(),/28 px/);
  assert.deepEqual(errors,[]);
});

test('Typography compares real tokens and keeps its controls steady at 200%',async t=>{
  const {page,root,errors}=await session(t);
  const tokens=JSON.parse(await readFile('tokens/aura.tokens.json','utf8')).type;
  await page.goto(root+'foundations/typography/index.html?theme=dark&presentation=draft&face=open');
  const find=selector=>page.locator(selector);
  await find('[data-type-ready]').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await find('[data-pair=Qy]').click();
  await find('[data-weight="700"]').click();
  assert.equal(await find('.type-pair').textContent(),'Qy');
  assert.equal(await find('.type-pair').evaluate(el=>getComputedStyle(el).fontWeight),'700');
  await find('[data-toggle=redlines]').click();
  await page.waitForFunction(()=>document.querySelector('.type-measurement').textContent.includes('em'));
  await find('.type-jump').click();
  await find('[data-type-input]').fill('11:08 AM');
  for (const [i,group] of [tokens.roles,tokens.slots].entries()) {
    await find('[data-type-group="'+i+'"]').click();
    const rows=await find('[data-type-list="'+i+'"] [data-role]').evaluateAll(nodes=>nodes.map(el=>{
      const text=el.querySelector('.type-set');
      const css=getComputedStyle(text);
      return [el.dataset.role,text.textContent,parseFloat(css.fontSize),parseFloat(css.lineHeight),Number(css.fontWeight),text.querySelectorAll('.type-digits').length];
    }));
    assert.deepEqual(rows,Object.entries(group).map(([id,r])=>[id,'11:08 AM',r.size,r.lineHeight,r.weight,r.figures==='tabular'?2:0]));
  }
  await find('[data-role=tabSelected]').click();
  assert.equal(await find('[data-role-name]').textContent(),'tabSelected');
  await find('[data-type-reset]').click();
  assert.equal(await find('[data-role=tabSelected] .type-set').textContent(),'Upcoming');
  const slider=find('[data-type-scale-input]');
  await slider.focus();
  const y=()=>slider.evaluate(el=>el.getBoundingClientRect().top+scrollY);
  const start=await y();
  await page.keyboard.press('End');
  await find('[data-type-row][data-stacked]').waitFor();
  assert.equal(await find('[data-type-scale-out]').textContent(),'200%');
  assert.ok(Math.abs(await y()-start)<1);
  const widths=()=>find('[data-amount]').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().width));
  const before=await widths();
  await find('[data-number-change]').click();
  const after=await widths();
  assert.notEqual(before[0],after[0]);
  assert.equal(before[1],after[1]);
  assert.deepEqual(errors,[]);
});

test('Draft Event Horizon tapers on both sides and clears desktop search',async t=>{
  const {page,root,errors}=await session(t);
  const {data,info:{width,height}}=await sharp('dist/art/scene-event-horizon.svg')
    .flatten({background:'#121524'}).greyscale().raw().toBuffer({resolveWithObject:true});
  // Scan inwards from each edge. An abrupt, constant-width strip fails this check.
  for (const side of [-1,1]) {
    const ink=fraction=>{
      const x=Math.round(width*(side<0?fraction:1-fraction));
      let sum=0;
      for(let y=0;y<height;y++) sum+=Math.max(0,data[width*y+x]-25);
      return sum;
    };
    assert.equal(ink(.01),0);
    assert.ok(ink(.07)>0 && ink(.07)<ink(.15) && ink(.15)<ink(.25));
  }
  await page.goto(root+'index.html?presentation=draft&backdrop=event-horizon');
  const image=page.locator('[data-draft] img[data-scene="event-horizon"]');
  await image.evaluate(el=>el.decode());
  for (const [w,h] of [[1010,1000],[1280,800],[1440,900],[1920,850]]) {
    await page.setViewportSize({width:w,height:h});
    const {x,y,r}=await image.evaluate(el=>{
      const b=el.getBoundingClientRect();
      const scale=Math.min(b.width/2160,b.height/900);
      const py=parseFloat(getComputedStyle(el).objectPosition.split(' ')[1])/100;
      return {x:b.x+b.width/2,y:b.y+(b.height-900*scale)*py+450*scale,r:158*scale};
    });
    const bar=await page.locator('main .gc-search-trigger--lg').boundingBox();
    const distance=Math.hypot(Math.max(0,x-bar.x-bar.width),Math.max(0,bar.y-y,y-bar.y-bar.height));
    assert.ok(distance>r && x+r<w && y-r>0 && y+r<h,'shadow at '+w+' × '+h);
  }
  assert.deepEqual(errors,[]);
});

test('Draft review plays Signature through Event Horizon and back before Moon Jelly', async t => {
  const {page,root,errors}=await session(t);
  await page.goto(root+'index.html?presentation=draft&startScene=event-horizon');
  const ready=scene=>page.waitForFunction(id=>
    document.querySelector('[data-draft] img[data-scene="'+id+'"]')?.getAnimations().length===1,scene);
  await ready('event-horizon');
  const opacity=async ms=>page.evaluate(time=>{
    const images=[...document.querySelectorAll('[data-draft] img')];
    for(const image of images) {
      const animation=image.getAnimations()[0];
      animation.pause();
      animation.currentTime=time;
    }
    return images.map(el=>Number(getComputedStyle(el).opacity));
  },ms);
  assert.deepEqual(await opacity(5000),[.95,0]);
  const mid=await opacity(6875);
  assert.ok(mid[0]>0 && mid[0]<.95 && mid[1]>0 && mid[1]<.65);
  assert.deepEqual(await opacity(8750),[0,.65]);
  assert.deepEqual(await opacity(15750),[0,.65]);
  assert.deepEqual(await opacity(17625),mid);
  await page.evaluate(()=>{
    for(const image of document.querySelectorAll('[data-draft] img')) image.getAnimations()[0].finish();
  });
  await ready('moon-jelly');
  assert.deepEqual(await opacity(0),[.95,0]);
  assert.deepEqual(errors,[]);
});

test('Draft holds Signature and the Prism rim while the next scene loads, and skips a failed SVG',async t=>{
  const {page,root,errors}=await session(t);
  const pending=Promise.withResolvers();
  const release=Promise.withResolvers();
  await page.route('**/scene-event-horizon.svg',async route=>{
    pending.resolve();
    await release.promise;
    await route.continue();
  });
  await page.route('**/scene-moon-jelly.svg',route=>route.abort());
  await page.goto(root+'index.html?presentation=draft&startScene=northern-lights');
  const playing=id=>page.waitForFunction(scene=>{
    const image=document.querySelector('[data-draft] img[data-scene="'+scene+'"]');
    return image?.getAnimations()[0]?.playState==='running' && image.complete;
  },id);
  const finish=()=>page.evaluate(()=>{
    for(const a of document.getAnimations()) if(a.effect.getTiming().duration===19500) a.finish();
  });
  const state=()=>page.evaluate(()=>{
    const images=[...document.querySelectorAll('[data-draft] img')];
    const rim=getComputedStyle(document.querySelector('main .gc-search-trigger--lg'),'::before');
    return [...images.map(e=>Number(getComputedStyle(e).opacity)),Number(rim.opacity)];
  });
  await playing('northern-lights');
  const resting=await state();
  assert.deepEqual(resting,[.95,0,.23]);
  await finish();
  try {
    await Promise.race([pending.promise,page.waitForSelector('[data-draft] img[data-scene=event-horizon]')]);
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    assert.deepEqual(await state(),resting);
    await page.keyboard.press('/');
    await page.locator('dialog[data-search-field][open]').waitFor();
  } finally {release.resolve();}
  await page.waitForFunction(()=>document.querySelector('[data-draft] img[data-scene=event-horizon]')?.getAnimations()[0]?.playState==='paused');
  await page.keyboard.press('Escape');
  await playing('event-horizon');
  assert.deepEqual(await state(),resting);
  await finish();
  await playing('totality');
  assert.deepEqual(await state(),resting);
  assert.deepEqual(errors,[]);
});

test('every In the wild link reveals its registered component, including conditional controls', async t => {
  const {page,root,errors} = await session(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  for (const item of items.filter(i => i.tags.includes('component'))) {
    const html = await readFile('dist/' + item.href.slice('/sub/path/'.length), 'utf8');
    if (!html.includes('id="in-the-wild"')) continue;
    await page.goto(new URL(item.href + '#in-the-wild', root).href);
    for (const row of await page.locator('.wild-list a').all()) {
      await row.focus();
      const scene = await row.getAttribute('data-wild-scene');
      const slot = await row.getAttribute('data-wild-slot');
      await page.locator(`.wild[data-pointing] [data-scene="${scene}"][data-slot="${slot}"][data-lit]`).waitFor();
      const box = await page.locator('.wild .ana-focus').boundingBox();
      assert.ok(box?.width > 0 && box.height > 0, item.name + ' in ' + scene + '/' + slot);
    }
  }
  assert.deepEqual(errors, []);
});

test('component previews share one lazy phone and return from the selected feature screen', async t => {
  const {page,root,errors} = await session(t);
  const path = root + 'components/step-indicator/index.html';
  await page.goto(path);
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  const surface = page.locator('.wild [data-aura-surface]');
  assert.equal(await surface.count(), 0);
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('room:go', {detail:{id:'list'}})));
  await page.locator('[data-look=in-the-wild]').click();
  const preview = scene => page.locator('.wild[data-pointing=step-indicator] [data-scene="' + scene + '"][data-part-boxes]');
  // Different features can reuse a scene, and a new one can sort ahead of Clock.
  const row = (feature, scene) => page.locator(`.wild-list a[href*="/features/${feature}/"][data-wild-scene="${scene}"]`);
  await page.locator('.wild[data-pointing=step-indicator]').waitFor();
  const first = await surface.elementHandle();
  await row('timecard', 'timecard-fix').hover();
  await row('time-off', 'time-off-request').hover();
  await preview('time-off-request').waitFor();
  const schedule = row('schedule', 'schedule-day');
  await schedule.focus();
  await preview('schedule-day').waitFor();
  await page.waitForFunction(() => {
    const list = document.querySelector('.wild-list');
    const row = list.querySelector('[data-preview]');
    const light = getComputedStyle(list,'::before');
    return row.matches(':focus') && Math.abs(parseFloat(light.translate.split(' ')[1])-row.offsetTop)<1 &&
      Math.abs(parseFloat(light.height)-row.offsetHeight)<1;
  });
  assert.equal(await surface.count(), 1);
  assert.ok(await first.evaluate(el => el === document.querySelector('.wild [data-aura-surface]')));
  const position = () => page.locator('.wild').evaluate(el => el.getBoundingClientRect().top);
  const before = await position();
  await page.keyboard.press('Enter');
  await page.locator('.ft[data-pointing=step-indicator] [data-scene=schedule-day]').waitFor();
  await page.locator('.ana-back').waitFor();
  assert.equal(page.url(),root+'features/schedule/index.html?scene=schedule-day&part=step-indicator');
  await page.keyboard.press('Escape');
  await preview('schedule-day').waitFor();
  await page.locator('[data-room-view=stage][data-variant=list]').waitFor();
  assert.equal(await page.locator('.wild-list [data-preview]').count(), 1);
  assert.ok(await schedule.evaluate(el => el === document.activeElement));
  assert.ok(Math.abs(await position() - before) < 2);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(root+'components/list-row/index.html?presentation=draft#in-the-wild');
  await row('clock', 'clock-shift').focus();
  await page.locator('.wild[data-pointing=list-row] [data-scene=clock-shift]').waitFor();
  await page.locator('.wild-phone').click();
  await page.locator('.ft[data-pointing=list-row] [data-slot=punches]').waitFor();
  assert.equal(await page.locator('[data-wild-trip]').count(), 0);
  await page.getByRole('button',{name:'Live',exact:true}).click();
  await page.locator('.ft [data-scene=clock-shift]:not([data-slot])').waitFor();
  await page.goBack();
  await page.locator('.wild[data-pointing=list-row]').waitFor();
  assert.deepEqual(errors, []);
});

test('section navigation animates only the endpoints and honours the latest input', async t => {
  const {page,root,errors}=await session(t);
  await page.goto(root+'components/step-indicator/index.html');
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  const link = id => page.locator('[data-look="'+id+'"]');
  const settled = id => page.waitForFunction(id => {
    const nav = document.querySelector('.phone-view');
    return !nav.hasAttribute('data-travel') && nav.querySelector('[aria-current]')?.dataset.look === id &&
      Math.abs(document.getElementById(id).getBoundingClientRect().top) < 1;
  },id);
  const initial = await page.evaluate(()=>history.length);
  const leaving = await link('in-the-wild').evaluate(el=>{
    el.click();
    return [el.parentElement.dataset.travel,scrollY,document.querySelector('#stage').getAnimations().length];
  });
  assert.deepEqual(leaving,['out',0,1]);
  await page.waitForFunction(()=>document.querySelector('.phone-view[data-travel=in]') &&
    document.querySelector('.wild').getAnimations().some(a=>a.effect.getKeyframes()[0].opacity==='0'));
  await settled('in-the-wild');
  await page.locator('.wild [data-aura-ready]').waitFor();
  assert.equal(await page.locator('.use-reel [data-aura-surface], .xv__plane').count(),0);

  // A different destination requested during departure wins without visiting the first.
  await page.evaluate(()=>{
    document.querySelector('[data-look=parts]').click();
    document.querySelector('[data-look=stage]').click();
  });
  await settled('stage');
  assert.equal(await page.locator('.xv__plane').count(),0);
  await link('variants').click();
  await page.waitForFunction(()=>scrollY>0 && scrollY<innerHeight);
  await link('related').click();
  await settled('related');
  assert.equal(await page.evaluate(()=>location.hash),'#related');
  await link('stage').evaluate(el=>{
    el.click();
    window.dispatchEvent(new WheelEvent('wheel',{deltaY:0}));
  });
  assert.equal(await page.locator('.phone-view[data-travel]').count(),0);
  assert.equal(await page.evaluate(()=>location.hash),'#related');
  await page.emulateMedia({reducedMotion:'reduce'});
  await link('stage').click();
  await settled('stage');
  assert.equal(await page.locator('.phone-view[data-travel]').count(),0);
  assert.equal(await page.evaluate(()=>history.length),initial);
  await link('avoid').click();
  await page.locator('.use-reel [data-kind=not][data-centre] [data-aura-ready]').waitFor();
  assert.deepEqual(errors,[]);
});

function luminance([r,g,b]) {
  const linear = v => (v /= 255) <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  return .2126*linear(r) + .7152*linear(g) + .0722*linear(b);
}

// Hide only the foreground. The pixels underneath include the actual glass,
// selection thumb and backdrop, which a computed background colour misses.
async function checkGlassContrast(page, selector, mode) {
  const sheet = await page.addStyleTag({content: selector+' { visibility: hidden !important; }'});
  const shot = await page.screenshot({animations:'disabled',scale:'css'});
  const samples = await page.locator(selector).evaluateAll(elements => {
    // Resolve both rgb() and translucent color-mix() through the browser.
    const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
    return elements.filter(el=>el.getClientRects().length).map(el=>{
      const rect = el.getBoundingClientRect();
      ctx.clearRect(0,0,1,1);
      ctx.fillStyle = getComputedStyle(el).color;
      ctx.fillRect(0,0,1,1);
      return {
        name: el.closest('a,button').textContent.trim(), icon: el.matches('svg'),
        x: Math.floor(rect.x+rect.width/2), y: Math.floor(rect.y+rect.height/2),
        ink: Array.from(ctx.getImageData(0,0,1,1).data),
      };
    });
  });
  await sheet.evaluate(el=>el.remove());
  const {data,info} = await sharp(shot).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.ok(samples.length, mode);
  for (const {name,icon,x,y,ink} of samples) {
    const offset = (y*info.width+x)*3;
    const bg = Array.from(data.subarray(offset,offset+3));
    const fg = bg.map((v,i)=>v+(ink[i]-v)*ink[3]/255);
    const [hi,lo] = [luminance(bg),luminance(fg)].sort((a,b)=>b-a);
    const ratio = (hi+.05)/(lo+.05);
    assert.ok(ratio >= (icon ? 3 : 4.5), mode+' '+name+' '+(icon?'icon':'label')+' '+ratio.toFixed(2));
  }
}

test('exploded header and search filters keep contrast as the glass changes scheme', async t => {
  const {page,root,errors} = await session(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  for (const [width,mode] of [[1440,'theme=light'],[1440,'theme=dark'],[1440,'theme=light&glass=solid'],
    [1440,'theme=light&presentation=afterlight'],[390,'theme=light']]) {
    await page.setViewportSize({width,height:900});
    await page.goto(root+'components/segmented-control/index.html?'+mode+'#parts');
    await page.locator('.xv__names:not([inert])').waitFor();
    await page.locator('.phone-view [data-look=parts][aria-current]').waitFor();
    if (mode === 'theme=light') await page.locator('.phone-view[data-glass-scheme=light]').waitFor();
    await checkGlassContrast(page,'.phone-view a :is(span,svg)',mode+' '+width);
    // Solid glass keeps light ink even above a white drawing. Keep its
    // keyboard outline inside the surface that supplies the contrast.
    await page.locator('.phone-view [data-look=parts]').focus();
    await page.keyboard.press('Tab');
    const focused = page.locator('.phone-view:has(:focus-visible)');
    await focused.waitFor();
    assert.ok(await focused.evaluate(el=>{
      const style = getComputedStyle(el);
      return style.outlineStyle === 'solid' && parseFloat(style.outlineOffset) <= -parseFloat(style.outlineWidth);
    }),mode);
    if (width === 390) {
      await page.locator('.gc-masthead [data-search-trigger]').click();
      await page.locator('[data-field-group=foundation]').click();
      await checkGlassContrast(page,'.gc-field__group :is(.gc-field__group-name,svg)','mobile search');
    }
  }
  assert.deepEqual(errors,[]);
});

test('exploded state labels contrast with their moving glass selection across themes', async t => {
  const {page,root,errors} = await session(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  const active = page.locator('[data-xv-state][aria-pressed=true]');
  for (const mode of ['theme=light', 'theme=light&presentation=afterlight', 'theme=dark&presentation=draft', 'theme=light&glass=solid']) {
    await page.goto(root+'components/segmented-control/index.html?'+mode+'#parts');
    await page.locator('[data-xv-held] .xv__names:not([inert])').waitFor();
    await active.press('ArrowRight');
    assert.equal(await active.innerText(),'Second');
    assert.equal(await page.locator('[data-xv-state]:focus').count(),1);
    // Sample the actual backplate above the type. A CSS background alone
    // misses the backdrop filter, the moving thumb and the drawing below.
    const surface = await active.screenshot();
    const pixel = await sharp(surface).extract({left:15,top:5,width:1,height:1}).removeAlpha().raw().toBuffer();
    const ink = await active.evaluate(el => getComputedStyle(el).color.match(/\d+/g).map(Number));
    const [hi,lo] = [luminance(pixel),luminance(ink)].sort((a,b)=>b-a);
    assert.ok((hi+.05)/(lo+.05) >= 4.5,mode+' '+ink+' over '+pixel.toString('hex'));
    assert.equal(await page.locator('.xv__states [data-segment-thumb]').count(),1);
    if (mode === 'theme=light') {
      // The new ink has to be present in the first frame of the new theme.
      const inks = await page.evaluate(async () => {
        const read = () => getComputedStyle(document.querySelector('[data-xv-state][aria-pressed=true]')).color;
        const toggle = document.querySelector('.dock__theme');
        const result = [read()];
        for (let i=0; i<2; i++) {
          toggle.click();
          await new Promise(resolve=>requestAnimationFrame(resolve));
          result.push(read());
        }
        return result;
      });
      assert.notEqual(inks[0],inks[1]);
      assert.equal(inks[0],inks[2]);
    }
  }
  assert.deepEqual(errors,[]);
});

test('exploded inspection tracks the chosen layer, pins dimensions and reassembles cleanly', async t => {
  const {page,root,errors} = await session(t);
  await page.setViewportSize({width:1280,height:720});
  await page.emulateMedia({reducedMotion:'reduce'});
  const landed = page.locator('[data-xv].is-landed');
  const names = page.locator('[data-xv-names]:not([inert])');
  const tag = page.locator('[data-xv-tag=indicator]');
  await page.goto(root+'components/checkbox/index.html#parts');
  await names.waitFor();
  await tag.hover();
  await tag.hover({position:{x:12,y:12}});
  assert.equal(await page.locator('.xv__leader.is-hot').count(),1);
  await tag.press('Space');
  await landed.waitFor();
  const border = page.locator('.xv__row[data-dim="indicator.border"]');
  await border.press('Space');
  await page.mouse.move(8,95);
  assert.equal(await border.getAttribute('aria-pressed'),'true');
  await page.locator('.xv__dim.is-hot[data-dim="indicator.border"]').waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await tag.evaluate(el=>el===document.activeElement));
  await page.locator('[data-xv-apart="0"]').click();
  await page.locator('[data-xv-names][inert]').waitFor({state:'attached'});
  assert.equal(await page.locator('[data-xv-pull]').getAttribute('aria-valuetext'),'Assembled');
  assert.equal(await page.locator('.xv__space--flight .xv__plane').count(),0);
  assert.equal(await page.locator('[data-xv-lines]').evaluate(el=>getComputedStyle(el).opacity),'0');
  await page.locator('[data-xv-apart="1"]').click();
  await names.waitFor();
  for (const [id,piece] of [['checkbox','indicator'],['multi-select-sheet','surface'],['sheet-header','kicker'],['date-picker-panel','weekday-band']]) {
    if (id !== 'checkbox') await page.goto(root+'components/'+id+'/index.html?presentation=draft#parts');
    await names.waitFor();
    await page.locator('[data-xv-tag="'+piece+'"]').click();
    await landed.waitFor();
    const rects = await page.locator('.xv__red text').evaluateAll(texts=>texts.map(el=>el.getBoundingClientRect().toJSON()));
    const well = await page.locator('[data-xv-well]').boundingBox();
    assert.ok(rects.length>=2);
    for (const a of rects) {
      assert.ok(a.left>=well.x && a.right<=well.x+well.width && a.top>=well.y && a.bottom<=well.y+well.height,id);
      assert.ok(rects.every(b=>a===b || a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top),id);
    }
    await page.locator('[data-xv-close]').click();
    await landed.waitFor({state:'detached'});
  }
  assert.deepEqual(errors,[]);
});

test('component section links keep the full track clickable and their targets still', async t => {
  const {page, root, errors} = await session(t);
  await page.goto(root + 'index.html', {waitUntil:'networkidle'});
  await page.keyboard.press('/');
  await page.locator('[data-field-input]').fill('segmented control');
  await page.locator('a[data-tile][aria-selected=true][href$="/segmented-control/index.html"]').click();
  await page.locator('html:not([data-field-transit]) [data-search-return]:visible').waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  const current = key => page.locator('[data-look="' + key + '"][aria-current=location]').waitFor();
  await current('stage');
  await page.evaluate(() => document.fonts.ready);
  const targets = () => page.locator('.phone-view').evaluate(nav => {
    const track = nav.getBoundingClientRect();
    return [...nav.querySelectorAll('a:not([hidden])')].map(a => {
      const box = a.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const hits = [x, box.left + 1, box.right - 1].every(px =>
        [y, y - 23, y + 23].every(py => document.elementFromPoint(px, py)?.closest('a') === a));
      return {key:a.dataset.look, x, top:track.top, bottom:track.bottom, width:box.width, hits};
    });
  });
  for (const width of [320, 390, 740, 900, 1000, 1024, 1320, 1440]) {
    await page.setViewportSize({width, height:844});
    const links = await targets();
    for (const link of links) assert.ok(link.width >= 44 && link.hits, width + ' ' + link.key);
    const parts = links.find(a => a.key === 'parts');
    await page.mouse.click(parts.x, parts.top + 1);
    await current('parts');
    assert.deepEqual((await targets()).map(a => a.x), links.map(a => a.x), 'moving targets at ' + width);
    const stage = links.find(a => a.key === 'stage');
    await page.mouse.click(stage.x, stage.bottom - 2);
    await current('stage');
  }
  assert.deepEqual(errors, []);
});

test('gallery select panels preserve form changes, keyboard cancellation and modal focus', async t => {
  const {page, root, errors} = await session(t);
  await page.goto(root + 'quality/index.html');
  const kind = page.locator('.q-tools select');
  const panel = page.locator('.gallery-options:popover-open');
  const closed = () => panel.waitFor({state:'hidden'});
  await kind.click();
  await panel.waitFor();
  await kind.click();
  await closed();
  await kind.press('Space');
  await panel.waitFor();
  await page.keyboard.press('End');
  await page.keyboard.press('Escape');
  assert.equal(await kind.inputValue(), '');
  assert.equal(await kind.evaluate(el => el.matches(':focus')), true);
  await kind.press('ArrowDown');
  await page.keyboard.type('fea');
  await page.keyboard.press('Enter');
  await closed();
  assert.equal(await kind.inputValue(), 'feature');
  assert.equal(new URL(page.url()).searchParams.get('kind'), 'feature');
  await kind.click();
  await page.keyboard.press('Shift+Tab');
  await closed();
  assert.equal(await page.locator('.q-tools input:focus').count(), 1);

  await page.goto(root + 'playground/index.html');
  await page.locator('[data-playground][data-aura-ready]').waitFor();
  // State studio creates these fields after the page has mounted.
  await page.locator('[data-do=studio]').click();
  const state = page.locator('[data-inspect=requests]');
  await state.click();
  await panel.waitFor();
  await state.evaluate(el => el.closest('.pg-studio-content').scrollBy({top:24, behavior:'instant'}));
  await panel.getByRole('option', {name:'Empty', exact:true}).click();
  assert.equal(await state.locator('option:checked').textContent(), 'Empty');
  await page.locator('[data-do=studio-close]').click();
  await page.locator('[data-study]').click();
  await panel.getByRole('group', {name:'Exercises'}).getByRole('option', {name:'Expense report'}).click();
  await page.locator('[data-select=send]').waitFor();
  await page.setViewportSize({width:320, height:570});
  await page.locator('[data-open-library]').click();
  const feature = page.locator('dialog[open] [data-feature-picker]');
  await feature.click();
  await panel.waitFor();
  assert.ok(await panel.evaluate(el => el.closest('dialog[open]') && el.scrollWidth === el.clientWidth &&
    el.getBoundingClientRect().right <= innerWidth && el.getBoundingClientRect().bottom <= innerHeight));
  await page.keyboard.press('Escape');
  await closed();
  assert.equal(await feature.evaluate(el => el.matches(':focus')), true);
  assert.deepEqual(errors, []);
});

test('component sections skip unused views and preserve an exploded selection', async t => {
  const {page, root, errors} = await session(t);
  const path = root + 'components/date-picker/index.html';
  await page.goto(path + '?theme=light');
  const current = key => page.locator('[data-look="' + key + '"][aria-current=location]').waitFor();
  const jump = async key => {
    await page.locator('[data-look="' + key + '"]').click();
    await current(key);
  };
  await current('stage');
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  const progress = () => page.locator('.room-progress').evaluate(el => Number(el.style.getPropertyValue('--progress')));
  assert.equal(await progress(), 0);
  const initial = await page.evaluate(() => history.length);
  const model = page.locator('[data-xv-space] .xv__plane');
  assert.equal(await model.count(), 0);
  await jump('avoid');
  await page.locator('.use-reel [data-kind=not][data-centre] [data-aura-ready]').waitFor();
  const atAvoid = await progress();
  assert.ok(atAvoid > 0 && atAvoid < 1);
  // As the reel releases, the light must be able to fade below the sticky stage.
  assert.equal(await page.locator('.use-reel .reel__stage').evaluate(el => getComputedStyle(el).overflowY), 'visible');
  assert.equal(await model.count(), 0);
  await page.getByRole('button', {name:'Previous example'}).click();
  await current('use');
  await jump('related');
  assert.ok(await progress() > atAvoid);
  await page.locator('#related a[href$="/button/index.html"]').hover();
  await page.locator('.cp-preview img[src$="draft-button.webp"]').waitFor();
  assert.equal(await page.locator('.cp-preview strong').innerText(), 'Button');
  await jump('parts');
  await page.locator('[data-xv-held] .xv__names:not([inert])').waitFor();
  await page.locator('[data-xv-tag=primary]').click();
  await page.locator('[data-xv].is-landed').waitFor();
  await jump('stage');
  await page.locator('[data-xv-away]').waitFor({state:'attached'});
  await jump('parts');
  await page.locator('[data-xv-held]:not([data-xv-away]) [data-xv-tag=primary][aria-pressed=true]').waitFor();
  assert.equal(await page.evaluate(() => history.length), initial);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(path + '?theme=dark#parts');
  await page.locator('[data-xv-held] .xv__names:not([inert])').waitFor();
  await current('parts');
  assert.equal(await page.locator('.use-reel [data-aura-surface]').count(), 0);
  await page.goto(root + 'components/switch/index.html');
  await current('stage');
  assert.equal(await page.locator('[data-look=parts]:visible').count(), 0);
  assert.deepEqual(errors, []);
});

test('component inspection uses rendered children, with live controls and keyboard links', async t => {
  const {page, root, errors} = await session(t);
  await page.goto(root + 'components/date-picker/index.html?presentation=draft');
  const host = page.locator('[data-room-view=stage]');
  await page.getByRole('button',{name:'Inspect anatomy'}).click();
  const link = page.locator('#room-children [data-part=button]');
  await link.focus();
  await page.locator('[data-pointing=button] .ana-focus').waitFor();
  assert.equal(await host.evaluate(el => el.inert), true);
  assert.equal(await page.locator('#room-children [data-part=field]').isVisible(), false);
  const target = await page.locator('.ana-focus').boundingBox();
  assert.ok(target.width > 140 && target.height > 20);
  await page.locator('#room-children [data-part=text-button]').hover();
  await page.locator('[data-pointing=text-button]').waitFor();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await page.locator('[data-pointing=button]').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await host.evaluate(el => el.inert), false);
  await page.locator('.room-words__pager [data-step="1"]').click();
  await page.locator('[data-room-view=stage][data-variant=one-day][data-child-boxes]').waitFor();
  await page.getByRole('button',{name:'Inspect anatomy'}).click();
  await link.click();
  await page.waitForURL('**/components/button/index.html');
  await page.locator('[data-room-view=stage][data-aura-ready]').waitFor();
  assert.equal(await page.locator('[data-pointing]').count(), 0);
  await page.getByRole('button',{name:'Back to Date picker'}).click();
  await page.locator('[data-room-view=stage][data-variant=one-day][data-child-boxes]').waitFor();
  await page.locator('[data-pointing=button] .ana-focus').waitFor();
  assert.deepEqual(errors, []);
});

test('the Color foundation keeps both pagers independent and continues to the next exhibit', async t => {
  const { page, root, errors } = await session(t);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(root + 'foundations/color/index.html?presentation=draft');
  const wheel = page.getByRole('group', { name: 'Groups', exact: true });
  const rules = page.getByRole('group', { name: 'Rules', exact: true });
  await wheel.getByRole('button', { name: 'Next group' }).click();
  assert.equal(await wheel.locator('[data-act-no]').textContent(), '02');
  assert.equal(await rules.locator('[data-act-no]').textContent(), '01');
  const next = rules.getByRole('button', { name: 'Next rule' });
  await next.click();
  await rules.getByText('02', { exact: true }).waitFor();
  await page.keyboard.press('End');
  await rules.locator('[aria-label="Previous rule"]:focus').waitFor();
  assert.ok(await next.isDisabled());
  await page.keyboard.press('Home');
  await rules.locator('[aria-label="Next rule"]:focus').waitFor();
  assert.equal(await rules.locator('[data-act-no]').textContent(), '01');
  assert.equal(await wheel.locator('[data-act-no]').textContent(), '02');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await page.getByRole('link', { name: 'Full specification' }).click();
  await page.waitForURL('**/foundations/color/spec/index.html');
  await page.locator('.doc-meta__back').click();
  await page.waitForURL('**/foundations/color/index.html');
  const foundations = items.filter(item => item.tags.includes('foundation'));
  const index = foundations.findIndex(item => item.href.endsWith('/foundations/color/index.html'));
  const nextFoundation = foundations[(index + 1) % foundations.length];
  await page.getByRole('link', { name: /Next foundation/ }).click();
  await page.waitForURL(new URL(nextFoundation.href, root).href);
  await page.locator('[data-exhibit][data-initialized]').waitFor();
  assert.deepEqual(errors, []);
});

test('device actions share the track profile and keep names when labels collapse', async t => {
  const {page, root, errors} = await session(t);
  for (const path of ['features/schedule', 'playground']) {
    await page.goto(root + path + '/index.html?motion=reduced&device=duo');
    const tools = page.locator(path === 'playground' ? '.pg-tools' : '.device-tools');
    const pose = tools.locator('.device-pose');
    await pose.waitFor({timeout: 20000});
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1280, 1024, 871, 390, 320]) {
      await page.setViewportSize({width, height: 720});
      await tools.scrollIntoViewIfNeeded();
      const aligned = await tools.evaluate(bar => {
        const controls = bar.querySelectorAll('aura-segments, .device-action:not([hidden])');
        const bounds = bar.parentElement.getBoundingClientRect();
        return [...controls].every(control => {
          const box = control.getBoundingClientRect();
          return control.classList.contains('glass') && box.height === 44 &&
            getComputedStyle(control).borderTopLeftRadius === '999px' &&
            box.left >= bounds.left - 1 && box.right <= bounds.right + 1 &&
            control.scrollWidth <= control.clientWidth + 1;
        });
      });
      assert.ok(aligned, path + ' at ' + width);
      assert.equal(await tools.getByRole('button', {name: 'Fold', exact: true}).count(), 1);
    }
    await pose.click();
    await tools.getByRole('button', {name: 'Unfold', exact: true}).waitFor();
    await tools.locator('[data-device=ipad]').click();
    await tools.getByRole('button', {name: 'Rotate', exact: true}).waitFor();
    if (path === 'playground') {
      const sizes = tools.getByRole('group', {name: 'Text size'});
      await sizes.locator('[aria-pressed=true]').press('ArrowRight');
      assert.equal(await sizes.locator('[aria-pressed=true]').textContent(), '125%');
      const compact = tools.getByRole('button', {name: 'Compact', exact: true});
      await compact.press('Space');
      assert.equal(await compact.getAttribute('aria-pressed'), 'true');
    }
  }
  assert.deepEqual(errors, []);
});

test('Gallery controls follow Aura while the specimen keeps its own theme', async t => {
  const {page, root, errors} = await session(t);
  const visit = path => page.goto(root + path + '/index.html?theme=light&motion=reduced');
  const dimensions = loc => loc.evaluate(el => {
    const style = getComputedStyle(el);
    return [el.offsetHeight, style.borderTopLeftRadius, style.paddingInlineStart];
  });

  await visit('quality');
  assert.deepEqual(await dimensions(page.locator('.q-tools select').first()), [48, '14px', '16px']);
  assert.deepEqual(await dimensions(page.locator('.q-search')), [48, '14px', '16px']);

  await visit('features/schedule/requests');
  const toggle = page.locator('input[data-callouts]');
  assert.equal(await toggle.getAttribute('role'), 'switch');
  const switchSize = () => toggle.evaluate(el => {
    const thumb = getComputedStyle(el, '::before');
    return [el.offsetWidth, el.offsetHeight, thumb.width, thumb.translate];
  });
  assert.deepEqual(await switchSize(), [42, 25, '19px', '19px']);
  await toggle.press('Space');
  assert.deepEqual(await switchSize(), [42, 25, '19px', 'none']);
  await toggle.press('Enter');
  assert.ok(await toggle.isChecked());

  await visit('playground');
  await page.locator('[data-playground][data-aura-ready]').waitFor({timeout: 20000});
  await page.locator('[data-study]').selectOption('expenses');
  await page.locator('[data-select=send]').click();
  const mode = page.locator('.pg-mode');
  assert.deepEqual(await dimensions(mode), [44, '999px', '3px']);
  const widths = await mode.locator('button').evaluateAll(nodes => nodes.map(el => el.offsetWidth));
  assert.ok(Math.max(...widths) - Math.min(...widths) <= 1);
  const thumb = mode.locator('[data-segment-thumb]');
  assert.deepEqual(await dimensions(thumb), [38, '999px', '0px']);
  const glass = await thumb.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.backgroundColor, style.backgroundImage, style.boxShadow];
  });
  assert.equal(glass[0], 'rgba(0, 0, 0, 0)');
  assert.match(glass[1], /linear-gradient.*rgba/);
  assert.match(glass[2], /inset/);
  const field = page.locator('[data-form] [data-prop=label] input');
  assert.deepEqual(await dimensions(field), [40, '14px', '16px']);
  await field.focus();
  assert.match(await field.evaluate(el => getComputedStyle(el).boxShadow), /rgb\(240, 242, 246\)/);

  await page.locator('[data-do=journey]').click();
  const flow = page.locator('[data-journey]');
  await flow.locator('[name=task]').selectOption('list');
  const apply = flow.locator('button[type=submit]');
  assert.deepEqual(await dimensions(apply), [36, '14px', '12px']);
  assert.equal(await apply.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(240, 242, 246)');
  const mark = flow.locator('input[type=checkbox]:enabled:visible').first();
  assert.deepEqual(await dimensions(mark), [22, '6px', '0px']);
  const rows = flow.locator('.pg-flow-fields label:visible');
  const rowMetrics = () => rows.evaluateAll(labels => {
    const first = labels[0].getBoundingClientRect();
    const next = labels.map(label => label.getBoundingClientRect()).find(rect => rect.top > first.top);
    return [first.height, next.top - first.bottom];
  });
  assert.deepEqual(await rowMetrics(), [48, 0]);
  await page.setViewportSize({width: 390, height: 844});
  assert.deepEqual(await rowMetrics(), [48, 0]);
  await mark.press('Space');
  assert.ok(await mark.isChecked());
  assert.deepEqual(await mark.evaluate(el => [
    getComputedStyle(el).borderWidth, getComputedStyle(el,'::before').width,
    getComputedStyle(el.closest('label')).outlineWidth,
  ]), ['2px', '12px', '2px']);
  await page.emulateMedia({forcedColors:'active'});
  assert.equal(await mark.evaluate(el => getComputedStyle(el).appearance), 'auto');
  await mark.press('Space');
  assert.ok(!(await mark.isChecked()));
  assert.deepEqual(errors, []);
});
