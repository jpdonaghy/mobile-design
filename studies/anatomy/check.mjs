import assert from 'node:assert/strict';
import {open} from '../../tools/shot.mjs';

const base='http://127.0.0.1:'+(process.env.PORT || 4601);
const {page,instance,context}=await open({w:1440,h:900,dpr:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
page.on('console',m=>{if(m.type()==='error'||m.text().includes('Continuity unavailable'))errors.push(m.text());});
page.setDefaultTimeout(6500);
const one=s=>page.locator(s);
const click=s=>one(s).click();
const wait=s=>one(s).first().waitFor();
const lit=id=>wait(`.ft[data-pointing="${id}"] [data-part="${id}"][data-lit-part]`);
const atRest=async()=>{
  await one('.device-motion').waitFor({state:'detached'});
  await page.waitForFunction(()=>!document.querySelector('.device-body').getAnimations().some(a=>a.playState==='running'));
  await wait('.ana-row[data-lit-part]');
};
const check=async()=>{
  const g=await page.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const a=rect('.ana-focus'),b=rect('.device-screen'),c=rect('.ana-end'),d=rect('.ana-source'),e=rect('[data-lit-part]');
    return [a.width>2 && a.height>2, a.left>=b.left-1 && a.right<=b.right+1 && a.top>=b.top-1 && a.bottom<=b.bottom+1,
      Math.abs(c.left+c.width/2-a.left)<1.5,Math.abs(c.top+c.height/2-(a.top+a.height/2))<1.5,
      Math.abs(d.top+d.height/2-(e.top+e.height/2))<1.5];
  });
  assert.ok(g.every(Boolean),JSON.stringify(g));
};
try {
  await page.goto(base+'/?device=duo');
  await lit('step-indicator');
  await check();
  await one('[data-part=avatar]').hover();
  await lit('avatar');
  await check();
  const location = await one('.sc-timeline li').nth(2).boundingBox();
  const x=location.x+23, y=location.y+location.height/2;
  await page.mouse.move(x,y);
  await lit('step-indicator');
  await check();
  await page.mouse.click(x,y);
  await wait('.ana-trip canvas');
  await wait('[data-room-view=stage][data-variant=list]');
  await one('.ana-trip').waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await lit('step-indicator');
  await click('.ana-mode [data-inspect=off]');
  await click('[data-day="10"]');
  assert.match(await one('.sc-date').innerText(),/Dec 10/);
  await click('.ana-mode [data-inspect=on]');
  await click('[data-presentation-trigger]');
  await click('[data-presentation-choice=draft]');
  await wait('html[data-presentation=draft] .ana-focus span');
  await one('[data-part=step-indicator]').focus();
  await page.keyboard.press('ArrowDown');
  await lit('definition-row');
  await page.keyboard.press('Enter');
  await wait('.ana-trip canvas');
  await wait('[data-room-view=stage][data-specimen=definition-row]');
  await click('.ana-back');
  await lit('definition-row');
  await wait('[data-day="10"][aria-pressed=true]');
  for(const id of ['ipad','duo']){
    await click('[data-device='+id+']'); await atRest(); await check();
    await click('.device-pose'); await atRest(); await check();
    await click('.device-pose'); await atRest(); await check();
  }
  await click('[data-device=iphone]');
  await wait('[data-part=sequence-rail]');
  await atRest();
  await check();
  const timeline = () => one('[data-part-boxes]').evaluate(el=>JSON.parse(el.dataset.partBoxes).boxes.days[1]);
  const oldTop=await timeline();
  const phoneBox=await one('.device-screen').boundingBox();
  await page.mouse.move(phoneBox.x+phoneBox.width/2,phoneBox.y+phoneBox.height*.6);
  await page.mouse.wheel(0,150);
  await page.waitForFunction(y=>JSON.parse(document.querySelector('[data-part-boxes]').dataset.partBoxes).boxes.days[1]<y,oldTop);
  await click('[data-view=schedule-day]');
  await lit('step-indicator'); await check();
  await page.emulateMedia({reducedMotion:'reduce'});
  await click('[data-part=card]');
  await wait('[data-room-view=stage][data-specimen=card]');
  assert.equal(await one('.ana-trip').count(),0);
  await page.goBack();
  await lit('card');
  for (const feature of ['clock','timecard','time-off','schedule']) {
    await page.goto(base+'/sub/path/features/'+feature+'/index.html?device=iphone&theme=dark');
    await wait('[data-part-boxes]');
    for(const button of await one('[data-view]').all()) {
      await button.click();
      await page.waitForFunction(()=>{
        const host=document.querySelector('[data-inspectable]');
        return host.dataset.partBoxes && host.dataset.scene===JSON.parse(host.dataset.partBoxes).scene;
      });
      await page.waitForTimeout(110);
      await atRest();
      const rows=await one('.ana-row').all();
      assert.ok(rows.length);
      for (const row of rows) {await row.hover();await check();}
    }
    console.log(feature, 'Flutter scenes passed');
  }
  const phone=await context.browser().newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await phone.goto(base);
  await phone.locator('[data-part=card]').tap();
  await phone.locator('[data-part=card][data-lit-part]').waitFor({timeout:5000});
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await phone.locator('[data-part=card]').tap();
  await phone.waitForURL('**/components/card/index.html',{timeout:6000});
  assert.deepEqual(errors,[]);
  console.log('Passed bidirectional inspection, component journeys, restoration, device changes, both presentations, reduced motion and touch.');
} finally { await instance.close(); }
