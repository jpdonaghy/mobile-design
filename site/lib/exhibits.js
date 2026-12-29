// Each exhibit lives only for its page. No ambient animation loop or second Flutter app.
import { reveal } from './choreography.ts';
const one = (el, selector) => el.querySelector(selector);
const all = (el, selector) => [...el.querySelectorAll(selector)];
function select(root, attr, fn) {
  const buttons = all(root, '[' + attr + ']');
  const choose = button => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    fn(button.getAttribute(attr), button);
  };
  for (const b of buttons) b.onclick = () => choose(b);
  if (buttons.length) choose(buttons.find(b => b.ariaPressed === 'true') ?? buttons[0]);
}

function motion(root, signal) {
  const curves = JSON.parse(root.dataset.curves);
  const range = one(root, 'input');
  const tracer = one(root, '[data-tracer]');
  const out = one(root, '[data-timing]');
  let key, duration, speed, frame;
  const bezier = (a,b,t) => 3*(1-t)**2*t*a + 3*(1-t)*t*t*b + t**3;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  function draw(time) {
    const [x1,y1,x2,y2] = curves[key];
    // Invert the time axis of the actual cubic, so the scrubber is linear in time.
    let lo = 0, hi = 1;
    for (let i=0; i<16; i++) {
      const middle = (lo + hi) / 2;
      if (bezier(x1,x2,middle) < time) lo = middle;
      else hi = middle;
    }
    const value = bezier(y1,y2,(lo+hi)/2);
    tracer.setAttribute('transform', 'translate(' + (52+time*500) + ' ' + (328-286*value) + ')');
    range.value = Math.round(time*1000);
    range.style.setProperty('--progress', time * 100 + '%');
    range.setAttribute('aria-valuetext', Math.round(time*duration) + ' milliseconds');
    out.textContent = key + '  ·  ' + Math.round(time*duration) + ' ms  ·  ' + Math.round(value*100) + '%';
  }
  function stop() { cancelAnimationFrame(frame); }
  function replay() {
    stop();
    if (reduced.matches || document.documentElement.dataset.motion === 'reduced') { draw(1); return; }
    const start = performance.now();
    const tick = now => {
      const progress = Math.max(0, Math.min(1, (now - start) * speed / duration));
      draw(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    draw(0);
    frame = requestAnimationFrame(tick);
  }
  select(root, 'data-speed', n => {speed = Number(n);});
  select(root, 'data-curve', (name, b) => {
    const first = !key;
    key = name;
    duration = Number(b.dataset.duration);
    const [x1,y1,x2,y2] = curves[key];
    const coords = [[52+500*x1,328-286*y1],[52+500*x2,328-286*y2]];
    const path = (amount) => 'M52 328 C' + coords.map(([x,y]) =>
      [x, y+(328-(x-52)*.572-y)*amount].join(' ')).join(' ') + ' 552 42';
    one(root,'[data-arc]').setAttribute('d',path(0));
    all(root,'[data-echo] path').forEach((el,i)=> el.setAttribute('d',path((i+1)/17)));
    one(root,'[data-guide]').setAttribute('d','M52 328L'+coords[0].join(' ')+'M552 42L'+coords[1].join(' '));
    all(root,'[data-knots] circle').forEach((el,i)=>el.setAttribute('transform','translate('+coords[i].join(' ')+')'));
    one(root,'[data-endtime]').textContent = duration + ' ms';
    if (first) draw(.375); else replay();
  });
  range.oninput = () => {stop(); draw(Number(range.value)/1000);};
  one(root,'[data-play]').onclick = replay;
  reduced.addEventListener('change',stop,{signal});
  signal.addEventListener('abort',stop);
}

function measure(root) {
  const { ladder, density } = JSON.parse(root.dataset.metrics);
  const composition = root.hasAttribute('data-compose-study');
  const sheet = one(root,'.ex-sheet');
  const rulers = one(root,'.ex-rulers');
  const readout = one(root,'.ex-reading');
  select(root,'data-density-choice', key => {
    const gap = density.gapList[key], row = density.rowH[key], pad = density.padCard[key];
    const related = gap, grouped = gap + ladder.s1, sectioned = gap*2+ladder.s2;
    const sizes = {row,pad,related,gap:composition?grouped:gap,sectioned,bonded:ladder.s1};
    Object.entries(sizes).forEach(([name, value])=>sheet.style.setProperty('--'+name,value+'px'));
    rulers.replaceChildren();
    readout.replaceChildren();
    const note = (name, value, top, start) => {
      const line = document.createElement('div');
      const label = document.createElement('span');
      if (start) line.className = 'start';
      line.style[start?'right':'left'] = 'calc(100% + 8px)';
      line.style.top = top+'px';
      line.style.height = value+'px';
      label.textContent = value + ' px';
      line.append(label);
      rulers.append(line);
      const item = document.createElement('span');
      const number = document.createElement('b');
      number.textContent = value;
      item.append(name + ' ',number);
      readout.append(item);
    };
    const first = pad+1+14+ladder.s1+30+related;
    if (composition) {
      note('Bonded',ladder.s1,pad+1+14,true);
      note('Related',related,first-related,false);
      note('Grouped',grouped,first+row,true);
      note('Sectioned',sectioned,first+row*3+2*grouped,false);
    } else {
      note('Card inset',pad,1,true);
      note('Row height',row,first,false);
      note('List gap',gap,first+row,true);
      note('Switch',one(root,'.ex-track').offsetHeight,first+row+gap+(row-one(root,'.ex-track').offsetHeight)/2,false);
    }
  });
}

function icons(root) {
  const grid = all(root,'[data-glyph]');
  const copy = one(root,'[data-copy]');
  const solid = one(root,'[data-fill=solid]');
  const preview = one(root,'[data-large-glyph]');
  let current, shown, filled = false;
  function render() {
    const {glyph,group,mirror} = current.dataset;
    solid.disabled = !current.dataset.filled;
    if (solid.disabled) filled = false;
    solid.ariaPressed = String(filled);
    one(root,'[data-fill=outline]').ariaPressed = String(!filled);
    const key = glyph + ':' + filled;
    if (shown === key) return;
    const shape = current.firstElementChild.cloneNode(true);
    if (filled) shape.textContent = current.dataset.filled;
    preview.replaceChildren(shape);
    if (shown) reveal(preview);
    shown = key;
    one(root,'[data-icon-name]').textContent = glyph;
    one(root,'[data-icon-group]').textContent = group;
    one(root,'[data-icon-detail]').textContent = '24 × 24  ·  ' + (mirror ? 'Mirrors in RTL' : 'Fixed direction');
    copy.textContent = 'Copy name';
  }
  select(root,'data-glyph', (_,b)=>{current=b;render();});
  select(root,'data-fill',value=>{filled=value==='solid';render();});
  const search = one(root,'input');
  search.oninput = () => {
    const query = search.value.trim().toLowerCase().replace(/[ _-]/g,'');
    let count = 0, first;
    for (const b of grid) {
      b.hidden = !(b.dataset.glyph + b.dataset.group).toLowerCase().replace(/[ _-]/g,'').includes(query);
      if (!b.hidden) { count++; first ??= b; }
    }
    one(root,'output').textContent = count ? count + (count===1?' icon':' icons') : 'No matching icons';
    if (first && current.hidden) first.click();
    one(root,'.ex-icon-grid').scrollTop = 0;
  };
  copy.onclick = async () => {
    try {await navigator.clipboard.writeText(current.dataset.glyph);copy.textContent='Copied';}
    catch {const range = document.createRange();range.selectNodeContents(one(root,'[data-icon-name]'));
      getSelection().removeAllRanges();getSelection().addRange(range);copy.textContent='Name selected';}
  };
}

let controller;
function mount() {
  const root = document.querySelector('[data-exhibit]');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  controller = new AbortController();
  const work = one(root,'.ex-work>div');
  if (!work) return;
  if (work.hasAttribute('data-motion-study')) motion(work,controller.signal);
  if (work.hasAttribute('data-icons')) icons(work);
  if (work.hasAttribute('data-metrics')) measure(work);
  const output = one(work,'output');
  select(work,'data-corner',key=>{
    const r = JSON.parse(work.dataset.radii)[key];
    work.style.setProperty('--corner',r+'px');
    output.textContent = 'Large corner · '+r+' px';
  });
  select(work,'data-plane',(key,b)=>{
    one(work,'[data-aura-view]').dataset.variant = key;
    one(work,'.ex-overlay-note p').textContent = b.dataset.caption;
    for (const el of all(work,'[data-layer]')) {
      const which = el.dataset.layer;
      el.toggleAttribute('data-on',which==='page' || which===key || (which==='scrim' && ['sheet','dialog'].includes(key)));
    }
  });
  const update = () => {
    const choice = one(work,'[data-lens][aria-pressed=true]');
    output.textContent = (work.dataset.pane === 'flat' ? 'Flat surface' : 'Glass pane') + ' · ' + choice.textContent + ' selected';
  };
  select(work,'data-pane-choice',key=>{work.dataset.pane=key;update();});
  select(work,'data-lens',update);
  const save = one(work,'.ex-access-sample button');
  if (save) {
    save.onclick = () => {
      save.ariaPressed = String(save.ariaPressed!=='true');
      one(work,'.ex-access-sample span').textContent = save.ariaPressed==='true'?'Saved':'Save for later';
    };
    select(work,'data-access',key=>{
      one(work,'.ex-access-art').dataset.size=key;
      output.textContent = key==='focus'?'Focus ring · Try Tab and Space':key==='large'?'Text size · 150%':'24 px mark · '+save.offsetHeight+' px target';
    });
  }
}
document.addEventListener('astro:before-swap',()=>controller?.abort());
document.addEventListener('astro:page-load',mount);
mount();

export {};
