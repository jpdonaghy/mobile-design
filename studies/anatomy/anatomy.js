import { depart, restorePart } from './passage.js';

const icons = {
  'top-nav':'M3 6h18M3 18h18M4 12h2m4 0h5m4 0h1',
  avatar:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 18c1-5 11-5 12 0',
  'sequence-rail':'M3 9v6m18-6v6M9 6h6q2 0 2 2v8q0 2-2 2H9q-2 0-2-2V8q0-2 2-2Z',
  'week-picker':'M3 6h18v14H3zM8 3v5m8-5v5M3 11h18M7 15h1m3 0h1m3 0h1',
  'section-header':'M4 6h9M4 11h16M4 16h12',
  'sheet-header':'M3 18V8q0-4 4-4h10q4 0 4 4v10M10 7h4M6 13h7m3 0h1',
  'segmented-control':'M7 7h10a5 5 0 0 1 0 10H7A5 5 0 0 1 7 7ZM11 7v10',
  'nav-pill':'M7 8h10a5 5 0 0 1 0 10H7A5 5 0 1 1 7 8ZM7 13h.1m5 0h.1m5 0h.1',
  'step-indicator':'M8 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm0 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6 7v10m6-12h8m-8 7h5m-5 7h8',
  timeline:'M5 4v16M10 6h10m-10 6h7m-7 6h10M3 6h4m-4 6h4m-4 6h4',
  badge:'M7 8h10a4 4 0 1 1 0 8H7a4 4 0 1 1 0-8ZM7 12h.1m4 0h5',
  card:'M6 5h12q3 0 3 3v8q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM7 10h7M7 14h4',
  'definition-row':'M3 8h7m6 0h5M3 16h5m5 0h8',
};
const glyph = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id] || 'M3 5h18v14H3zM8 5v14M8 12h13'}"/></svg>`;
const htmlSlots = [
  ['top-nav','.sc-heading'], ['avatar','.sc-avatar'], ['sequence-rail','.sc-range'],
  ['timeline','.sc-list'], ['week-picker','.sc-grid'], ['sheet-header','.sc-date'],
  ['badge','.sc-date small'], ['card','.sc-shift'], ['step-indicator','.sc-timeline li'],
  ['definition-row','.sc-labor div'],
];
const labels = {avatar:'Avatar', badge:'Badge', 'week-picker':'Week picker'};
const $ = (s, parent=document) => parent.querySelector(s);
const box = el => el.getBoundingClientRect();
let catalog, stop;

function mount() {
  const root = $('.devices');
  if (!root || root.dataset.anatomy) return;
  root.dataset.anatomy = 'true';
  const ft = root.closest('.ft');
  const screen = $('.device-screen',root);
  const sample = $('.device-example',screen);
  const host = $('[data-inspectable]',screen);
  const nav = $('#ft-made').parentElement;
  const parts = $('.ft__parts',nav);
  const links = new Map([...parts.querySelectorAll('a')].map(a=>[a.pathname.split('/').at(-2),a]));
  const section = document.createElement('div');
  section.className = 'ana-list';
  const controls = document.createElement('div');
  controls.className = 'ana-mode glass glass--capsule';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Device interaction');
  controls.innerHTML = `<button data-inspect="off">Live</button><button data-inspect="on">
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7V3h5m6 0h5v4m0 6v4h-5m-6 0H2v-4"/><circle cx="10" cy="10" r="3"/></svg>Inspect</button>`;
  nav.classList.add('ana-nav');
  nav.append(controls,section);
  const lens = document.createElement('div');
  lens.className = 'ana-lens';
  lens.innerHTML = `<div class="ana-focus"><i></i><i></i><i></i><i></i><span></span></div>`;
  screen.append(lens);
  const focus = $('.ana-focus',lens);
  const line = document.createElementNS('http://www.w3.org/2000/svg','svg');
  line.classList.add('ana-wire');
  line.setAttribute('aria-hidden','true');
  line.innerHTML = `<defs><linearGradient id="beam-light" gradientUnits="userSpaceOnUse" x1="0%" x2="100%">
    <stop stop-color="var(--prism-secondary)"/><stop offset=".55" stop-color="var(--beam)"/>
    <stop offset="1" stop-color="var(--prism-source)"/></linearGradient></defs><path class="ana-under"/><path class="ana-stroke" pathLength="1"/>
    <path class="ana-trace" pathLength="1"/><circle class="ana-source" r="2.6"/>
    <circle class="ana-end" r="5"/><circle class="ana-dot" r="1.9"/>`;
  ft.append(line);
  const abort = new AbortController();
  const listen = (el,type,fn,options={}) => el.addEventListener(type,fn,{...options,signal:abort.signal});
  const initial = restorePart();
  let id = initial || new URLSearchParams(location.search).get('part') || 'step-indicator';
  let lanes = [], geometry = [], signature, frame, activeTransform, live = false, hover, pinned = id, initialized = false;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const rowFor = key => $('a[data-part="'+key+'"]',section);
  const px = n => n.toFixed(2)+'px';
  const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion==='reduced';

  function positions() {
    if ($('.device-motion',root)) return [];
    // Only measure when the layout changes. Leave a route through the gaps
    // in the week's list for a leader reaching the other side of the fold.
    lanes = root.dataset.profile==='duo' && !sample.hidden
      ? [...sample.querySelectorAll('.sc-range,.sc-list button')].map(el=>box(el).top) : [];
    const unit=sample.hidden ? 1 : box(sample).width/sample.offsetWidth;
    if (!sample.hidden) return htmlSlots.flatMap(([key,sel]) => {
      const nodes = [...sample.querySelectorAll(sel)].map(box);
      if (!nodes.length) return [];
      const first = nodes[0], last = nodes.at(-1);
      const pad = unit * (['avatar','badge','card','timeline','week-picker'].includes(key) ? 0 : key==='step-indicator' ? 8 : 4);
      return [{key, pad, x:first.left-pad, y:first.top-pad, w:first.width+pad*2, h:last.bottom-first.top+pad*2}];
    });
    if (!catalog || !host.dataset.partBoxes) return [];
    const {scene,boxes} = JSON.parse(host.dataset.partBoxes);
    if (scene !== host.dataset.scene) return [];
    const b = box(host);
    const entries = catalog[scene].slots.flatMap(({id,component:key}) => {
      if (!key || !links.has(key) || !boxes[id]) return [];
      const [x,y,w,h] = boxes[id];
      if (h*b.height < 7 || w*b.width < 7) return [];
      return [{key, x:b.x+x*b.width, y:b.y+y*b.height, w:w*b.width, h:h*b.height}];
    });
    const dock = entries.find(entry => entry.key === 'nav-pill');
    for (const item of entries) {
      if (dock && item.y < dock.y && item.y+item.h > dock.y) item.h = dock.y-item.y;
    }
    return entries.filter(item=>item.h>7);
  }

  function measure() {
    frame = 0;
    const transform = screen.parentElement.getAnimations().find(a=>a.playState==='running');
    if (transform && activeTransform!==transform) {
      activeTransform=transform;
      transform.finished.then(()=>{ if (!abort.signal.aborted) schedule(); },()=>{});
    }
    geometry = positions();
    section.inert=!geometry.length;
    if (!geometry.length) { hide(); return; }
    const keys = [...new Set(geometry.map(g=>g.key))];
    const next = keys.join(',');
    if (next !== signature) {
      signature = next;
      const previous = document.activeElement?.dataset.part;
      section.replaceChildren(...keys.map((key,i)=>{
        const a = document.createElement('a');
        a.className='ana-row';
        a.dataset.part=key;
        a.href=links.get(key)?.href || '/sub/path/components/'+key+'/index.html';
        const title=links.get(key)?.textContent || labels[key];
        a.innerHTML=glyph(key)+`<span>${title}</span><i aria-hidden="true">${String(i+1).padStart(2,'0')}</i>`;
        return a;
      }));
      if (previous) rowFor(previous)?.focus({preventScroll:true});
      ft.dataset.hasParts='true';
    }
    if (!keys.includes(pinned)) pinned = keys.includes('step-indicator') ? 'step-indicator' : keys[0];
    if (!keys.includes(id)) id = pinned;
    if (!live || hover) point(id, false);
    else hide();
    if (!initialized) {
      initialized=true;
      if (initial) rowFor(id)?.focus({preventScroll:true});
    }
  }

  function hide() {
    delete ft.dataset.pointing;
    section.querySelector('[data-lit-part]')?.removeAttribute('data-lit-part');
  }
  function point(key, animate=true, match) {
    const g = match || geometry.find(item=>item.key === key);
    const row = rowFor(key);
    if (!row || !g || $('.device-motion',root)) return hide();
    const changed = key!==id || !ft.dataset.pointing;
    id=key;
    const a=box(screen), b=box(ft);
    const old=section.querySelector('[data-lit-part]');
    if (old!==row) { old?.removeAttribute('data-lit-part'); row.dataset.litPart=''; }
    const origin=box(row);
    const clip=box(section);
    line.style.visibility = origin.top+origin.height/2 < clip.top || origin.top+origin.height/2 > clip.bottom ? 'hidden' : 'visible';
    const x=Math.max(2,g.x-a.x), y=Math.max(2,g.y-a.y);
    const w=Math.min(a.width-2-x,g.w), h=Math.min(a.height-2-y,g.h);
    const round = key==='avatar' || key==='badge' ? h/2 : Math.min(17,h*.24,Math.max(7,w*.055));
    Object.assign(focus.style,{left:px(x),top:px(y),width:px(w),height:px(h),borderRadius:px(round)});
    const scale = sample.hidden ? box(host).width/360 : a.width/sample.offsetWidth;
    const label=$('span',focus);
    const padding=(g.pad || 0)*2;
    label.textContent=Math.round((g.w-padding)/scale)+' × '+Math.round((g.h-padding)/scale);
    label.style.top = y>25 ? '-20px' : 'calc(100% + 4px)';
    label.style.right = w<80 && x<90 ? 'auto' : '0';
    const startX=origin.right-b.x-10, startY=origin.y-b.y+origin.height/2;
    const endX=a.left-b.x+x, endY=a.top-b.y+y+h/2;
    const gap=Math.max(20,endX-startX);
    const glow=$('linearGradient',line);
    glow.setAttribute('x1',startX);
    glow.setAttribute('x2',endX);
    const draft=document.documentElement.dataset.presentation==='draft';
    const bend=Math.min(74,Math.abs(endY-startY),gap*.48);
    const elbow=startX+Math.min(gap*.28,36);
    let path=draft
      ? `M${startX} ${startY} H${elbow} L${elbow+bend} ${endY} H${endX}`
      : `M${startX} ${startY} C${startX+gap*.39} ${startY} ${endX-gap*.4} ${endY} ${endX} ${endY}`;
    if(lanes.length && x>a.width*.49) {
      const lane=lanes.reduce((best,n)=>Math.abs(n-g.y-g.h/2)<Math.abs(best-g.y-g.h/2)?n:best)-b.y;
      const near=a.left-b.left+12, far=a.left-b.left+a.width*.48;
      const run=near-startX;
      const turn=Math.max(4,Math.min(35,Math.abs(lane-endY),endX-far-6));
      path=draft
        ? `M${startX} ${startY} h${run*.2} L${near-run*.28} ${lane} H${far} l${turn} ${endY-lane} H${endX}`
        : `M${startX} ${startY} C${startX+run*.52} ${startY} ${near-run*.48} ${lane} ${near} ${lane} H${far} C${far+21} ${lane} ${endX-21} ${endY} ${endX} ${endY}`;
    }
    line.querySelectorAll('path').forEach(el=>el.setAttribute('d',path));
    for(const el of line.querySelectorAll('circle')) {
      const source=el.classList.contains('ana-source');
      el.setAttribute('cx',source?startX:endX);
      el.setAttribute('cy',source?startY:endY);
    }
    ft.dataset.pointing=key;
    if(changed && animate && !quiet()) {
      $('.ana-trace',line).animate([{strokeDashoffset:1.13,opacity:0},{opacity:1,offset:.19},{strokeDashoffset:0,opacity:0}],{duration:475,easing:'ease-out'});
      focus.animate([{opacity:.62},{opacity:1}],{duration:180});
    }
  }
  function mode(on) {
    live=!on;
    sample.inert=on;
    screen.style.cursor='';
    ft.dataset.inspect=on?'on':'off';
    for(const el of controls.children) el.setAttribute('aria-pressed',el.dataset.inspect===ft.dataset.inspect);
    hover=null;
    if (live) hide();
    else point(pinned);
  }
  function enter(event) {
    const row=event.target.closest('a[data-part]');
    if (!row) return;
    hover=row.dataset.part;
    point(hover);
  }
  function leave() {
    hover=null;
    live?hide():point(pinned);
  }
  const hit = e => geometry.filter(g=>e.clientX>=g.x && e.clientX<=g.x+g.w && e.clientY>=g.y && e.clientY<=g.y+g.h)
    .sort((a,b)=>a.w*a.h-b.w*b.h)[0];
  listen(controls,'click',e=>{
    const button=e.target.closest('button');
    if (button) mode(button.dataset.inspect==='on');
  });
  listen(section,'pointerover',e=>{if(e.pointerType!=='touch') enter(e);});
  listen(section,'focusin',enter);
  listen(section,'pointerleave',leave);
  listen(section,'focusout',e=>{ if (!section.contains(e.relatedTarget)) leave(); });
  // Inspection catches clicks on the way down. Real wheel events still
  // reach the engine, so scrolling also updates the reported geometry.
  for (const type of ['pointerdown','pointerup']) {
    listen(screen,type,e=>{if(!live) e.stopPropagation();},{capture:true});
  }
  listen(screen,'pointermove',e=>{
    if(live || e.pointerType==='touch') return;
    const match=hit(e);
    if(match && hover!==match) {
      hover=match;
      const row=rowFor(match.key);
      if (section.scrollHeight>section.clientHeight && row) {
        const rect=box(row), clip=box(section);
        if(rect.top<clip.top || rect.bottom>clip.bottom) section.scrollTop+=rect.top-clip.top-8;
      }
      point(match.key,true,match);
    }
    screen.style.cursor=match?'pointer':'default';
  },{capture:true});
  listen(screen,'pointerleave',()=>{ if(!live) leave(); });
  listen(screen,'click',e=>{
    // Programmatic selection restores Schedule after a history traversal.
    if(live || !e.isTrusted) return;
    e.preventDefault();
    e.stopPropagation();
    const match=hit(e);
    if(!match) return;
    const previous=pinned;
    pinned=match.key;
    point(pinned,true,match);
    if (e.pointerType!=='touch' || previous===pinned) rowFor(pinned).click();
  },{capture:true});
  listen(section,'click',e=>{
    const link=e.target.closest('a[data-part]');
    if(!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button!==0) return;
    if(e.pointerType==='touch' && pinned!==link.dataset.part && !live) {
      e.preventDefault(); pinned=link.dataset.part; point(pinned); return;
    }
    pinned=link.dataset.part;
    point(pinned);
    depart(link,focus,$('span',link),root);
  });
  listen(document,'keydown',e=>{
    if (e.key==='Escape' && !live && !$('dialog[open], :popover-open')) {
      e.preventDefault(); mode(false);
    }
    if (e.target.closest?.('.ana-list') && ['ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
      const rows=[...section.children], i=rows.indexOf(e.target);
      e.preventDefault();
      rows[e.key==='Home'?0:e.key==='End'?rows.length-1:(i+rows.length+(e.key==='ArrowDown'?1:-1))%rows.length].focus();
    }
  },{capture:true});
  const resize=new ResizeObserver(schedule);
  for(const el of [screen,ft,section,host]) resize.observe(el);
  const changes=new MutationObserver(schedule);
  changes.observe(root,{attributes:true,attributeFilter:['data-profile']});
  changes.observe(host,{attributes:true,attributeFilter:['data-part-boxes','data-scene','hidden']});
  changes.observe(sample,{childList:true,attributes:true,attributeFilter:['hidden','style']});
  changes.observe($('.device-canvas',root),{childList:true});
  changes.observe(document.documentElement,{attributes:true,attributeFilter:['data-presentation']});
  listen(section,'scroll',schedule,{passive:true});
  listen(window,'scroll',schedule,{passive:true});
  listen(window,'resize',schedule,{passive:true});
  mode(new URLSearchParams(location.search).get('inspect') !== 'off');
  schedule();
  if (!catalog) fetch('/scenes.json').then(r=>r.json()).then(data=>{catalog=data;if(!abort.signal.aborted)schedule();});
  stop=()=>{abort.abort(); resize.disconnect(); changes.disconnect(); cancelAnimationFrame(frame);};
}
document.addEventListener('astro:before-swap',()=>stop?.());
document.addEventListener('astro:page-load',mount);
mount();
