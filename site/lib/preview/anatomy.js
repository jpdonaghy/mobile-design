import { indicator } from './indicator.js';
import { reveal } from '../choreography.ts';
import { depart, fromWild, restorePart } from './passage.js';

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
const $ = (s, parent=document) => parent.querySelector(s);
const box = el => el.getBoundingClientRect();
let stop;

function mount() {
  const root = $('.devices');
  if (!root || root.dataset.anatomy) return;
  root.dataset.anatomy = 'true';
  const ft = root.closest('.ft');
  const screen = $('.device-screen',root);
  const sample = $('.device-example',screen);
  const host = $('[data-inspectable]',screen);
  const nav = $('#ft-made')?.parentElement;
  if (!nav) return;
  const catalog = JSON.parse(root.dataset.scenes);
  const parts = $('.ft__parts',nav);
  const links = new Map([...parts.querySelectorAll('a')].map(a=>[a.pathname.split('/').at(-2),a]));
  const distinct = keys => [...new Set(keys.filter(key=>links.has(key)))];
  const sceneRows = Math.max(0,...Object.values(catalog).map(scene=>distinct(scene.slots.map(s=>s.component)).length));
  const section = document.createElement('div');
  section.className = 'ana-list';
  const controls = document.createElement('aura-segments');
  controls.className = 'ana-mode glass glass--capsule';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Device interaction');
  controls.innerHTML = `<button data-inspect="off">Live</button><button data-inspect="on">
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7V3h5m6 0h5v4m0 6v4h-5m-6 0H2v-4"/><circle cx="10" cy="10" r="3"/></svg>Inspect</button>`;
  nav.classList.add('ana-nav');
  nav.append(controls,section);
  const { point: draw, focus } = indicator(ft,screen,section);
  const abort = new AbortController();
  const listen = (el,type,fn,options={}) => el.addEventListener(type,fn,{...options,signal:abort.signal});
  const initial = restorePart();
  let id = initial || new URLSearchParams(location.search).get('part') || 'step-indicator';
  let lanes = [], geometry = [], signature, frame, activeTransform, live = false, hover, pinned = id, initialized = false;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const rowFor = key => $('a[data-part="'+key+'"]',section);
  const keysOf = entries => distinct(entries.map(g=>g.key));
  const selection = keys => keys.includes(pinned) ? pinned : keys.includes('step-indicator') ? 'step-indicator' : keys[0];
  function rows(keys, preview=false) {
    const lit = preview && !live && selection(keys);
    return keys.map((key,i)=>{
      const row = document.createElement(preview ? 'div' : 'a');
      row.className='ana-row';
      if (key===lit) row.dataset.litPart='';
      if (!preview) {
        row.dataset.part=key;
        row.href=links.get(key).href;
      }
      row.innerHTML=glyph(key)+`<span></span><i aria-hidden="true">${String(i+1).padStart(2,'0')}</i>`;
      row.querySelector('span').textContent = links.get(key).textContent;
      return row;
    });
  }
  function positions() {
    // Only measure when the layout changes.
    lanes = root.dataset.profile==='duo' && !sample.hidden
      ? sample.preview?.lanes?.() ?? [] : [];
    const unit=sample.hidden ? 1 : box(sample).width/sample.offsetWidth;
    if (!sample.hidden) return (sample.preview?.slots ?? []).flatMap(([key,sel,padding]) => {
      if (!links.has(key)) return [];
      const nodes = [...sample.querySelectorAll(sel)].map(box);
      if (!nodes.length || !nodes[0].width || !nodes[0].height) return [];
      const first = nodes[0], last = nodes.at(-1);
      const pad = unit * (padding ?? 4);
      return [{key, pad, x:first.left-pad, y:first.top-pad, w:first.width+pad*2, h:last.bottom-first.top+pad*2}];
    });
    if (!host.dataset.partBoxes) return null;
    const {scene,boxes} = JSON.parse(host.dataset.partBoxes);
    if (scene !== host.dataset.scene) return null;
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

  // A moving screen has no valid hit targets. Keep the committed list until
  // the real screen is back, even if an observer fires during a reversal.
  function suspend() {
    geometry=[];
    hover=null;
    id=pinned;
    section.inert=true;
    screen.style.cursor='';
    delete ft.dataset.pointing;
  }
  let preview;
  listen(root,'device-turn',({detail:crossfade})=>{
    suspend();
    // The destination example is already laid out behind the moving glass.
    // Only print a second, non-interactive face when its rows differ.
    if (!signature || sample.hidden) return;
    const keys=keysOf(positions());
    if (!keys.length || keys.join(',')===signature) return;
    preview=document.createElement('div');
    preview.className='ana-next';
    preview.inert=true;
    preview.setAttribute('aria-hidden','true');
    preview.append(...rows(keys,true));
    nav.append(preview);
    crossfade(section,preview);
  });
  listen(root,'device-settled',()=>{
    preview?.remove();
    preview=null;
    cancelAnimationFrame(frame);
    measure();
  });

  let rendered;
  function measure() {
    frame = 0;
    if ($('.device-motion',root)) return;
    const transform = screen.parentElement.getAnimations().find(a=>a.playState==='running');
    if (transform && activeTransform!==transform) {
      activeTransform=transform;
      transform.finished.then(()=>{ if (!abort.signal.aborted) schedule(); },()=>{});
    }
    const measured = positions();
    if (!measured) return suspend();
    const scene = sample.hidden && host.dataset.scene;
    if (scene && rendered && rendered !== scene) reveal(host, 'screen');
    rendered = scene;
    geometry = measured;
    section.inert=!geometry.length;
    if (!geometry.length) {
      hide();
      delete ft.dataset.hasParts;
      signature=undefined;
      section.replaceChildren();
      return;
    }
    ft.dataset.hasParts='true';
    const capacity = root.dataset.family==='iphone' ? 0 :
      sample.hidden ? sceneRows : distinct(sample.preview.slots.map(([key])=>key)).length;
    section.style.setProperty('--ana-rows',capacity);
    const keys = keysOf(geometry);
    const next = keys.join(',');
    if (next !== signature) {
      signature = next;
      const previous = document.activeElement?.dataset.part;
      section.replaceChildren(...rows(keys));
      if (previous) rowFor(previous)?.focus({preventScroll:true});
    }
    pinned=selection(keys);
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
    id=key;
    const scale = sample.hidden ? box(host).width/parseFloat(host.dataset.screen) : box(screen).width/sample.offsetWidth;
    draw(row, g, scale, lanes, animate);
  }
  function mode(on) {
    live=!on;
    sample.inert=on;
    screen.style.cursor='';
    ft.dataset.inspect=on?'on':'off';
    for(const el of controls.querySelectorAll('button')) el.setAttribute('aria-pressed',el.dataset.inspect===ft.dataset.inspect);
    hover=null;
    if (live) {
      delete host.dataset.slot;
      hide();
    }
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
    if (e.key==='Escape' && !live && !fromWild() && !$('dialog[open], :popover-open')) {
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

  stop=()=>{stop=null;abort.abort(); resize.disconnect(); changes.disconnect(); cancelAnimationFrame(frame);};
}
document.addEventListener('astro:before-swap',()=>stop?.());
document.addEventListener('astro:page-load',mount);
mount();
