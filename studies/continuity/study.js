import { journey, prepareInk } from './flight.js';

const root = document.documentElement;
const $ = (s, from = document) => from.querySelector(s);
const results = $('#results');
const list = $('.subjects');
const input = $('input', results);
const home = $('.gc-wordmark').pathname;
const stage = () => $('[data-room-view="stage"]');
const landing = () => root.dataset.continuity === 'field';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced';
const slug = (url) => url.pathname.match(/\/components\/([^/]+)\/index\.html$/)?.[1];
const featured = ['button', 'switch', 'progress-ring', 'rating', 'avatar', 'range-picker'];
const catalogue = new Map();
const cards = new Map();
const tools = $('#trip-tools').content;
$('.gc-masthead').append($('.trip-tools', tools));
$('.gc-masthead__toggles').prepend($('#speed', tools));

for (const tile of document.querySelectorAll('dialog a[data-tile]')) {
  const id = slug(tile);
  if (!id) continue;
  catalogue.set(id, {
    url: tile.href,
    name: $('[data-tile-label]', tile).textContent,
    note: $('.gc-tile__note', tile)?.textContent ?? '',
  });
}

let slow = new URLSearchParams(location.search).get('speed') === 'slow';
let fromResults = false;
let lastCard;
let pending;
let active;
let position = 0;
let version = 0;

function picture(card) {
  const image = $('img', card);
  const theme = root.dataset.presentation;
  const src = '/sub/path/art/' + theme + '-' + card.dataset.subject + '.webp';
  if (image.getAttribute('src') === src) return;
  image.src = src;
  // Prepare only the selected drawing, never a catalogue of transparent copies.
  if (!calm() && card === lastCard) image.decode().then(() => prepareInk(image)).catch(() => {});
}
function subject(id) {
  if (cards.has(id)) return cards.get(id);
  const item = catalogue.get(id);
  const card = document.createElement('a');
  card.href = item.url;
  card.className = 'subject';
  card.dataset.subject = id;
  card.innerHTML = '<img alt="" draggable="false"><div class="legend"><strong></strong><small></small>' +
    '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9h13M10 4l5 5-5 5"/></svg></div>';
  $('strong', card).textContent = item.name;
  $('small', card).textContent = item.note;
  cards.set(id, card);
  picture(card);
  return card;
}
function filter() {
  const q = input.value.trim().toLowerCase();
  const hits = q ? [...catalogue].filter(([, item]) => item.name.toLowerCase().includes(q))
    .sort((a, b) => a[1].name.toLowerCase().indexOf(q) - b[1].name.toLowerCase().indexOf(q))
    .map(([id]) => id) : featured;
  list.replaceChildren(...hits.map(subject));
  $('.absent').hidden = hits.length > 0;
  results.scrollTop = 0;
}
filter();
input.addEventListener('input', filter);
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) list.firstElementChild?.click();
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    list.firstElementChild?.focus();
  }
});
list.addEventListener('keydown', event => {
  const move = { ArrowUp: -1, ArrowDown: 1, ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!move) return;
  event.preventDefault();
  const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length;
  const i = [...list.children].indexOf(event.target) + move * (['ArrowUp', 'ArrowDown'].includes(event.key) ? columns : 1);
  if (i < 0) input.focus();
  else list.children[i]?.focus();
});

function syncSpeed() {
  $('#speed span').textContent = slow ? '0.4×' : '1×';
  $('#speed').setAttribute('aria-pressed', String(slow));
  $('#speed').disabled = $('#replay').disabled = calm();
}
syncSpeed();
$('#speed').onclick = () => { slow = !slow; syncSpeed(); };
const style = new MutationObserver(records => {
  if (records.some(r => r.attributeName === 'data-presentation')) {
    for (const card of cards.values()) picture(card);
  }
  syncSpeed();
  if (calm()) active?.finish();
});
style.observe(root, { attributes: true, attributeFilter: ['data-presentation', 'data-motion'] });
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
  syncSpeed();
  if (calm()) active?.finish();
});

// No second copy of the results. Astro keeps the actual field, query and links
// through swaps, so a return can restore both the focused card and scroll offset.
function showField() {
  results.inert = false;
  lastCard?.removeAttribute('data-chosen');
  root.dataset.prismScene = 'northern-lights';
  root.removeAttribute('data-prism-muted');
  results.scrollTop = position;
  lastCard?.focus({ preventScroll: true });
}

function back() {
  if (landing()) return;
  if (fromResults) history.back();
  else $('.gc-wordmark').click();
}
$('#return').onclick = back;
$('.gc-wordmark').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (landing() || fromResults) {
    event.preventDefault();
    if (landing()) { input.value = ''; filter(); input.focus(); }
    else back();
  }
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest('input,textarea,select,[contenteditable]') || $('dialog[open], :popover-open')) return;
  if (event.key === 'Escape' && !landing()) back();
  else if (event.key === '/' && landing()) { event.preventDefault(); input.focus(); }
  else if (event.key.toLowerCase() === 's') $('#speed').click();
  else if (event.key.toLowerCase() === 'r' && !landing()) $('#replay').click();
}, true);

function settle(field) {
  active = null;
  // Keep the returned field above the room until Astro finishes its swap.
  if (field && !landing()) root.dataset.crossing = 'covered';
  else delete root.dataset.crossing;
  results.inert = !field;
  if (field) showField();
}
function play(card, reverse = false) {
  active?.finish();
  if (!stage() || !card?.isConnected || calm()) return Promise.resolve();
  root.dataset.crossing = reverse ? 'return' : 'open';
  results.inert = true;
  results.scrollTop = position;
  const trip = journey({
    card, mark: $('strong', card), host: stage(), phone: $('.room-phone__card'),
    title: $('.room-words__name'), layer: $('#flight'), sky: $('.sky'),
    bars: document.querySelectorAll('.selection .gc-field__bar'),
    info: document.querySelectorAll('.room-words > :not(h1), .room-phone__side, .room-phone__aura, .dock'),
  }, reverse, () => slow ? .4 : 1);
  card.removeAttribute('data-chosen');
  active = trip;
  return trip.done.then(() => {
    if (active === trip) settle(reverse);
  });
}
function returnToCard(card) {
  if (active) {
    const trip = active;
    root.dataset.crossing = 'return';
    trip.reverse();
    return trip.done.then(() => settle(true));
  }
  return play(card, true);
}
$('#replay').onclick = async () => {
  if (root.dataset.crossing || !stage() || !lastCard?.isConnected || calm()) return;
  const ticket = ++version;
  scrollTo({ top: 0, behavior: 'instant' });
  await play(lastCard, true);
  if (version === ticket) await play(lastCard);
};
addEventListener('resize', () => active?.finish(), { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) active?.finish();
});

// On the way back keep the active phone alive until the field covers it.
// Loading the return page and reversing the motion run concurrently.
document.addEventListener('astro:before-preparation', event => {
  version++;
  pending = null;
  if (event.from.pathname === home && catalogue.has(slug(event.to))) {
    const card = cards.get(slug(event.to));
    if (!card?.isConnected) return;
    position = results.scrollTop;
    lastCard = card;
    pending = 'open';
    root.dataset.crossing = 'prepare';
    results.inert = true;
    card.dataset.chosen = '';
    if (!calm()) prepareInk($('img', card));
    event.signal.addEventListener('abort', () => {
      delete card.dataset.chosen;
      if (landing()) settle(true);
    }, { once: true });
  } else if (event.to.pathname === home && stage() && lastCard?.isConnected && fromResults) {
    pending = 'return';
    const load = event.loader;
    const leaving = scrollY > 8 || calm() || root.dataset.crossing === 'prepare'
      ? Promise.resolve() : returnToCard(lastCard);
    event.loader = () => Promise.all([load(), leaving]);
  } else {
    active?.finish();
    fromResults = false;
  }
});
document.addEventListener('astro:before-swap', event => {
  if (!pending) return;
  event.viewTransition.ready.catch(() => {});
  event.viewTransition.skipTransition();
  if (pending === 'open') {
    event.newDocument.documentElement.dataset.crossing = 'prepare';
    // Give the incoming phone the first paint. The gallery's own observer
    // mounts the below-fold variants when the crossing releases their hosts.
    for (const el of event.newDocument.querySelectorAll('[data-room-view="tile"]')) el.dataset.auraLazy = '';
  }
});

// The slot is measured by Flutter, not inferred from a screenshot. A cold
// engine is allowed to finish, but can never trap the user on the field.
function ready(host) {
  if (host.dataset.lit || (!host.dataset.scene && host.hasAttribute('data-aura-ready'))) return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(finish, 680);
    function finish() {
      clearTimeout(timer);
      observer.disconnect();
      resolve();
    }
    const observer = new MutationObserver(() => {
      if (host.dataset.lit || (!host.dataset.scene && host.hasAttribute('data-aura-ready'))) finish();
    });
    observer.observe(host, { attributes: true, attributeFilter: ['data-aura-ready', 'data-lit'] });
  });
}

document.addEventListener('astro:page-load', async () => {
  const ticket = version;
  const arrival = pending;
  pending = null;
  // Wait for the gallery's synchronous page-load listeners to initialize
  // the new act list and Prism before choosing the illustrated variant.
  await Promise.resolve();
  if (version !== ticket) return;
  if (landing()) {
    fromResults = false;
    settle(true);
    return;
  }
  const host = stage();
  if (!host || arrival !== 'open') {
    $('#replay').hidden = true;
    settle(false);
    return;
  }
  fromResults = true;
  $('#replay').hidden = false;
  if (['rating', 'switch'].includes(host.dataset.specimen)) {
    // These two search drawings depict the second variant, Rated and On.
    document.dispatchEvent(new CustomEvent('room:go', { detail: { index: 1 } }));
  }
  if (!calm()) await ready(host);
  if (version !== ticket || !host.isConnected) return;
  if (calm() || scrollY > 8) {
    lastCard?.removeAttribute('data-chosen');
    settle(false);
  }
  else await play(lastCard);
  if (version === ticket && !landing()) $('#return').focus({ preventScroll: true });
});
