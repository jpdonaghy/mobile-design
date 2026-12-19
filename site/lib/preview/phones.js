// The real gallery owns focus, Flutter, Prism, zoom, the pager and scroll.
// This layer only supplies the finishes and controls for navigating the component sections.
const root = document.documentElement;
const find = (selector, host = document) => host.querySelector(selector);
const all = (selector, host = document) => [...host.querySelectorAll(selector)];
const view = find('.phone-view');

const masthead = find('.gc-masthead');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => reduced.matches || root.dataset.motion === 'reduced';

const query = new URLSearchParams(location.search);
let controller;
let entering = true;
const number = n => String(n).padStart(2, '0');
const topOf = el => scrollY + el.getBoundingClientRect().top;

const shell = document.createElement('template');
shell.innerHTML = `<div class="phone-shell" aria-hidden="true">
  <i class="phone-return"></i>
  <i class="phone-rail"><i></i><i></i><i></i><i></i></i>
  <i class="phone-location"><i></i></i>
  <div class="phone-plan">
    <i class="phone-axis"></i><i class="phone-width"></i><i class="phone-height"></i>
    <i class="phone-register"></i><i class="phone-register"></i>
    <i class="phone-register"></i><i class="phone-register"></i>
  </div>
</div>`;

function fit(card) {
  if (find('.phone-shell', card)) return;
  const metal = shell.content.firstElementChild.cloneNode(true);
  // Flutter reports a logical screen size, independent of its current zoom.
  const host = find('[data-aura-view]', card);
  const size = host?.dataset.screen?.match(/^(\d+)x(\d+)/);
  if (size) {
    find('.phone-width', metal).textContent = size[1];
    find('.phone-height', metal).textContent = size[2];
  }
  card.prepend(metal);
  if (host?.dataset.lit) {
    const [top, bottom, left, right] = host.dataset.lit.split(' ').map(Number);
    light(host, {top, bottom, left, right});
  }
}

// A single reflection on the nearest edge locates the component the phone
// is demonstrating. The host reports the box again when its content changes.
function light(host, box) {
  const line = host.closest('.reel-phone')?.querySelector('.phone-location');
  if (!line) return;
  const usable = box && box.bottom > box.top && box.bottom > 0 && box.top < 1 && box.bottom - box.top < .75;
  if (!usable) {
    delete line.dataset.edge;
    return;
  }
  line.dataset.edge = box.left + box.right < .95 ? 'left' : 'right';
  line.style.setProperty('--begin', Math.max(0,box.top)*100 + '%');
  line.style.setProperty('--end', Math.min(1,box.bottom)*100 + '%');
}

function go(target, instant = false) {
  if (!target) return;
  scrollTo({ top: Math.max(0, topOf(target)), behavior: instant || calm() ? 'instant' : 'smooth' });
}

// The masthead survives gallery navigation. Build its route from the stops
// that this page actually has. Measuring the stops never runs during a scroll.
function chapters(stage, signal) {
  const progress = find('.room-progress', view);
  const links = all('[data-look]', view).filter(link => {
    link.removeAttribute('aria-current');
    const target = stage && document.getElementById(link.dataset.look);
    link.hidden = !target;
    if (target) link.href = '#' + target.id;
    else link.removeAttribute('href');
    return target;
  });
  view.hidden = !links.length;
  masthead.toggleAttribute('data-has-view', !view.hidden);
  if (!links.length) return;
  view.addEventListener('click', event => {
    const link = event.target.closest('a[data-look]');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    // Keep Back and Escape a single hop to search or the parent feature.
    // Crossing several reels in a smooth scroll would also wake every view.
    event.preventDefault();
    history.replaceState(history.state, '', link.hash);
    go(target, Math.abs(target.getBoundingClientRect().top) > innerHeight * 1.25);
  }, { signal });
  const targets = links.map(link => document.getElementById(link.dataset.look));
  let current, boundaries, end, frame = 0;
  function update() {
    frame = 0;
    const y = Math.max(0, scrollY);
    const active = links[boundaries.findLastIndex(from => y >= from)];
    if (active !== current) {
      current?.removeAttribute('aria-current');
      active?.setAttribute('aria-current', 'location');
      current = active;
    }
    progress.style.setProperty('--progress', Math.min(1, y / end).toFixed(4));
  }
  function measure() {
    end = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    boundaries = targets.map((target, i) => {
      if (!i) return 0;
      // The two usage lists share a reel. Change section halfway between
      // its last positive example and its first alternative.
      const prev = target.previousElementSibling;
      const at = topOf(target);
      if (target.id === 'avoid' && prev?.matches('.reel__stop')) return (at + topOf(prev)) / 2;
      return Math.min(end - 1, at - innerHeight / 2);
    });
    update();
  }
  const size = new ResizeObserver(measure);
  size.observe(document.body);
  // ResizeObserver runs after the reel has restored its selected stop on resize.
  window.addEventListener('scroll', () => { frame ||= requestAnimationFrame(update); }, { signal, passive:true });
  signal.addEventListener('abort', () => { size.disconnect(); cancelAnimationFrame(frame); });
  measure();
}

// Both reels have the same keyboard and pointer controls. Their stop marks
// are also the targets of the section links and the wheel's snap points.
function controls(reel, signal) {
  const stops = all('.reel__stop', reel);
  const items = all('[data-reel-item]', reel);
  const viewport = find('.reel__stage', reel);
  const variants = reel.matches('.room-variants');
  const name = variants ? 'variant' : 'example';
  let index = 0;
  const move = step => go(stops[index + step]);
  const arrows = [-1, 1].map(step => {
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'phone-nav gc-toggle glass glass--capsule';
    arrow.dataset.stepBy = step;
    arrow.setAttribute('aria-label', (step < 0 ? 'Previous ' : 'Next ') + name);
    arrow.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="m9 5 6 6-6 6"/></svg>';
    arrow.addEventListener('click', () => move(step), { signal });
    viewport.append(arrow);
    return arrow;
  });
  const live = document.createElement('span');
  live.className = 'demo-unseen';
  live.setAttribute('aria-live', 'polite');
  viewport.append(live);
  for (const [i, item] of items.entries()) {
    const rank = document.createElement('span');
    rank.className = 'phone-rank';
    rank.ariaHidden = 'true';
    rank.textContent = number(i+1) + ' / ' + number(items.length);
    find('.reel-phone__words', item)?.append(rank);
  }
  function select() {
    index = Math.max(0, items.findIndex(item => item.hasAttribute('data-centre')));
    arrows[0].disabled = index === 0;
    arrows[1].disabled = index === items.length - 1;
    live.textContent = find('.gc-tile__label', items[index]).textContent.trim() + ', ' + (index+1) + ' of ' + items.length;
  }
  const chosen = new MutationObserver(select);
  chosen.observe(reel, { attributes:true, subtree:true, attributeFilter:['data-centre'] });
  select();
  const active = () => variants ? view.querySelector('[data-look=variants][aria-current]') :
    view.querySelector(':is([data-look=use],[data-look=avoid])[aria-current]');
  if (variants) {
    view.addEventListener('click', event => {
      if (event.button || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
      if (active() && event.target.closest('[data-look=stage]')) {
        document.dispatchEvent(new CustomEvent('room:go', { detail: { index } }));
      }
    }, { signal });
    // Keep the link useful for opening the chosen variant in another tab too.
    const sync = () => {
      const i = Math.max(0, items.findIndex(item => item.hasAttribute('data-on-stage')));
      find('[data-look=variants]',view).href = '#' + (i ? stops[i].id : reel.id);
    };
    const onStage = new MutationObserver(sync);
    onStage.observe(reel, { attributes:true, subtree:true, attributeFilter:['data-on-stage'] });
    signal.addEventListener('abort', () => onStage.disconnect());
    sync();
    if (entering && !location.hash && query.get('view') === 'variants') {
      go(stops[Math.max(0, Math.min(stops.length-1,(Number(query.get('phone')) || 1)-1))],true);
    }
  }
  let width = innerWidth;
  window.addEventListener('resize', () => {
    if (width === innerWidth) return;
    width = innerWidth;
    if (active() && !find('[data-lifted]')) go(stops[index], true);
  }, { signal, passive:true });
  document.addEventListener('keydown', event => {
    if (!active() || !['ArrowLeft','ArrowRight'].includes(event.key) || event.defaultPrevented ||
      event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
      event.target.closest('input, textarea, select, [contenteditable], [data-aura-view], [data-reel-item]') ||
      find('dialog[open], :popover-open')) return;
    event.preventDefault();
    move((event.key === 'ArrowRight') !== (root.dir === 'rtl') ? 1 : -1);
  }, { signal });
  signal.addEventListener('abort', () => chosen.disconnect());
}

function mount() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const stage = find('[data-room] .room-stage');
  all('.reel-phone:not(.device-body)').forEach(fit);
  chapters(stage, signal);
  if (stage) for (const reel of all('.room-variants, .use-reel')) controls(reel, signal);

  entering = false;
}

if (masthead && view) {
  find('[data-search-trigger]', masthead)?.setAttribute('aria-label', 'Search');
  document.addEventListener('aura:lit', event => light(event.target, event.detail));
  document.addEventListener('astro:before-swap', () => controller?.abort());
  document.addEventListener('astro:page-load', mount);
}

export {};
