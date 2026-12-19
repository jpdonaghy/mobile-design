// The real gallery owns focus, Flutter, Prism, zoom, the pager and scroll.
// This layer only supplies the finishes and a few shortcuts for comparing them.
const root = document.documentElement;
const find = (selector, host = document) => host.querySelector(selector);
const all = (selector, host = document) => [...host.querySelectorAll(selector)];
const view = find('.phone-view');
const compare = find('.phone-compare');
const masthead = find('.gc-masthead');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => reduced.matches || root.dataset.motion === 'reduced';
const original = () => root.dataset.phones === 'original';
const query = new URLSearchParams(location.search);
let controller;
let entering = true;
let reel;
let stops = [];
let index = 0;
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

function mode(old) {
  root.dataset.phones = old ? 'original' : 'study';
  compare.setAttribute('aria-pressed', String(old));
  compare.title = old ? 'Show study (O)' : 'Show original (O)';
  // The reel measures its pitch on resize. Changing the housing can change
  // the pitch without changing the viewport or the height of the document.
  if (reel) {
    window.dispatchEvent(new Event('resize'));
    if (find('[data-look="variants"]').ariaPressed === 'true') go(stops[index], true);
  }
}

function go(target, instant = false) {
  if (!target) return;
  scrollTo({ top: Math.max(0, topOf(target)), behavior: instant || calm() ? 'instant' : 'smooth' });
}

function move(delta) {
  if (stops.length) go(stops[Math.min(stops.length - 1, Math.max(0, index + delta))]);
}

function mount() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const room = find('[data-room]');
  const stage = find('.room-stage');
  reel = find('.room-variants');
  stops = reel ? all('.reel__stop', reel) : [];
  const cards = all('.reel-phone');
  compare.hidden = !cards.length;
  view.hidden = !stage || !stops.length;
  masthead.toggleAttribute('data-has-view', !view.hidden);
  cards.forEach(fit);
  if (!reel || !room || !stops.length) return;

  const items = all('[data-reel-item]', reel);
  const viewport = find('.reel__stage', reel);
  const arrows = [-1, 1].map(step => {
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'phone-nav gc-toggle glass glass--capsule';
    arrow.dataset.stepBy = step;
    arrow.setAttribute('aria-label', step < 0 ? 'Previous variant' : 'Next variant');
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
    const label = find('.reel-phone__words', item);
    const rank = document.createElement('span');
    rank.className = 'phone-rank';
    rank.ariaHidden = 'true';
    rank.textContent = number(i+1) + ' / ' + number(items.length);
    label?.append(rank);
  }
  function select() {
    index = Math.max(0, items.findIndex(item => item.hasAttribute('data-centre')));
    arrows[0].disabled = index === 0;
    arrows[1].disabled = index === items.length - 1;
    live.textContent = find('[data-room-go]', items[index])?.textContent + ', ' + (index+1) + ' of ' + items.length;
  }
  const chosen = new MutationObserver(select);
  chosen.observe(reel, { attributes: true, subtree: true, attributeFilter: ['data-centre'] });
  select();

  function showView(which) {
    for (const el of view.children) el.setAttribute('aria-pressed', String(el.dataset.look === which));
  }
  const inView = new IntersectionObserver(([entry]) => {
    showView(entry.intersectionRatio >= .5 ? 'variants' : 'stage');
  }, { threshold: .5 });
  inView.observe(viewport);
  // The gallery measures its scroll steps in viewport heights. Anchor the
  // selected variant while crossing between portrait and desktop layouts.
  let width = innerWidth;
  window.addEventListener('resize', () => {
    if (width === innerWidth) return;
    width = innerWidth;
    if (find('[data-look="variants"]').ariaPressed === 'true' && !find('[data-lifted]')) go(stops[index], true);
  }, { signal, passive: true });
  signal.addEventListener('abort', () => { chosen.disconnect(); inView.disconnect(); });
  if (entering && query.get('view') === 'variants') {
    const start = Math.max(0, Math.min(stops.length - 1, (Number(query.get('phone')) || 1) - 1));
    go(stops[start], true);
    showView('variants');
  }
  entering = false;
}

if (masthead && compare && view) {
  find('.gc-masthead__toggles').prepend(compare);
  find('[data-search-trigger]', masthead)?.setAttribute('aria-label', 'Search');
  mode(query.get('original') === '1');
  document.addEventListener('aura:lit', event => light(event.target, event.detail));
  compare.addEventListener('click', () => mode(!original()));
  view.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.ariaPressed === 'true') return;
    if (button.dataset.look === 'stage') {
      if (index >= 0) document.dispatchEvent(new CustomEvent('room:go', { detail: { index } }));
      go(find('.room-stage'));
    } else {
      const selected = all('[data-reel-item]', reel).findIndex(el => el.hasAttribute('data-on-stage'));
      go(stops[Math.max(0, selected)]);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest('input, textarea, select, [contenteditable], [data-aura-view]') ||
        find('dialog[open], :popover-open')) return;
    if (event.key.toLowerCase() === 'o' && !event.repeat && !compare.hidden) mode(!original());
    if (!['ArrowLeft','ArrowRight'].includes(event.key) || !reel || event.target.closest('[data-reel-item]')) return;
    if (find('[data-look="variants"]').ariaPressed !== 'true') return;
    event.preventDefault();
    move((event.key === 'ArrowRight') !== (root.dir === 'rtl') ? 1 : -1);
  });
  document.addEventListener('astro:before-swap', event => {
    controller?.abort();
    event.newDocument.documentElement.dataset.phones = root.dataset.phones;
  });
  document.addEventListener('astro:page-load', mount);
}
