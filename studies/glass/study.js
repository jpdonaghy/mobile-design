import { startLens } from './lens.ts';

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const root = document.documentElement;
const gallery = $('#gallery');
const panes = $('.panes');
const subjects = {
  'moon-jelly': ['Moon Jelly', 78, 73],
  'event-horizon': ['Event Horizon', 77, 74],
  'northern-lights': ['Northern Lights', 50, 50],
  totality: ['Totality', 77, 73],
  wish: ['Wish', 75, 72],
  shorebreak: ['Shorebreak', 73, 50],
  passage: ['Passage', 54, 62],
  willow: ['Willow', 50, 68],
  signature: ['Signature', 50, 50],
};
const finishes = {
  first: ['First Prism', 'A soft reflection across the glass.'],
  prism: ['Refined Prism', 'A clearer center and light that follows the scene.'],
};
const query = new URLSearchParams(location.search);
const choice = (name, values, fallback) => values.includes(query.get(name)) ? query.get(name) : fallback;
const pages = [...$('#page').options].map(o => o.value);
let scene = choice('scene', Object.keys(subjects), 'moon-jelly');
let theme = choice('theme', ['afterlight', 'draft'], 'afterlight');
let finish = choice('finish', Object.keys(finishes), 'prism');
let surface = choice('page', pages, 'home');
let view = choice('view', ['compare', 'live'], 'compare');
let original = query.get('original') === '1', comparing = false;
let frame, observer;
let cycling = view === 'live' && ['home','search'].includes(surface) && query.get('cycle') === '1';
let position = 54;

for (const [id, [name]] of Object.entries(subjects)) $('#scene').add(new Option(name, id));
for (const [id, [name, detail]] of Object.entries(finishes)) {
  const pane = $('#pane').content.firstElementChild.cloneNode(true);
  pane.dataset.finish = id;
  pane.setAttribute('aria-label', name);
  pane.querySelector('.name').textContent = name;
  pane.querySelector('.description').textContent = detail;
  const open = pane.querySelector('.top [data-open]');
  open.title = 'Try ' + name + ' in Aura';
  open.setAttribute('aria-label', open.title);
  pane.querySelector('[data-home]').title = 'Open Aura home in ' + name;
  pane.querySelector('[data-search]').setAttribute('aria-label', 'Open search in ' + name + '. Use up and down arrows to move the bars.');
  panes.append(pane);
  const button = document.createElement('button');
  button.textContent = name;
  button.dataset.material = id;
  $('.finishes').append(button);
}

function publish() {
  const url = new URL(location.href);
  url.search = new URLSearchParams({ view, theme, scene, finish, page: surface });
  if (cycling) url.searchParams.set('cycle', '1');
  if (original) url.searchParams.set('original', '1');
  history.replaceState(null, '', url);
}
function selection() {
  root.dataset.view = view;
  root.dataset.presentation = theme;
  root.dataset.scene = scene;
  root.dataset.prismScene = scene;
  $('#subject-name').textContent = cycling ? 'Rotation' : subjects[scene][0];
  $('#cycle').setAttribute('aria-pressed', cycling);
  $('#cycle').title = cycling ? 'Stop on this subject' : 'Play Signature transitions';
  $('#cycle').setAttribute('aria-label', $('#cycle').title);
  $('#scene').value = scene;
  $('#page').value = surface;
  $('#page-name').textContent = $('#page').selectedOptions[0].label;
  for (const button of all('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === view);
  for (const button of all('[data-theme-choice]')) button.setAttribute('aria-pressed', button.dataset.themeChoice === theme);
  for (const button of all('[data-material]')) button.setAttribute('aria-pressed', button.dataset.material === finish);
  baseline();
  publish();
}
function baseline() {
  const active = original || comparing;
  root.toggleAttribute('data-original', active);
  $('[data-finish="prism"]').toggleAttribute('data-prism', !active);
  const html = frame?.contentDocument?.documentElement;
  html?.toggleAttribute('data-original', active);
  html?.toggleAttribute('data-prism', finish === 'prism' && !active);
  $('.baseline').setAttribute('aria-pressed', active);
  $('.baseline').title = active ? 'Return to Prism' : 'Show pre-Prism glass, or hold Space to compare';
  $('.hint').hidden = active;
  $('.original-hint').hidden = !active;
}
function compare() {
  observer?.disconnect();
  frame?.remove();
  frame = undefined;
  const [, crop, print] = subjects[scene];
  panes.style.setProperty('--crop', '-' + crop + '%');
  panes.style.setProperty('--print-crop', '-' + print + '%');
  const src = theme === 'draft' ? '/sub/path/art/scene-' + scene + '.svg' : '/plate/' + scene + '.webp';
  for (const image of all('.paper img')) if (image.getAttribute('src') !== src) image.src = src;
}
function setFinish() {
  const html = frame?.contentDocument?.documentElement;
  if (!html) return;
  html.dataset.finish = finish;
  html.dataset.scene = html.dataset.prismScene || scene;
  html.toggleAttribute('data-prism', finish === 'prism' && !original && !comparing);
  html.toggleAttribute('data-original', original || comparing);
}
function mount() {
  observer?.disconnect();
  const target = document.createElement('iframe');
  target.title = 'Live Aura gallery';
  const path = ['home', 'search', 'time-off'].includes(surface) ? '' : 'components/' + surface + '/';
  const params = new URLSearchParams({ presentation: theme, backdrop: scene });
  if (cycling) params.delete('backdrop');
  target.src = '/sub/path/' + path + 'index.html?' + params;
  target.addEventListener('load', () => {
    if (target !== frame) return;
    observer?.disconnect();
    const doc = target.contentDocument;
    setFinish();
    // The built gallery owns the reflections. Only mirror the current
    // scene into the study's artwork selector and first-version palette.
    function sync() {
      const light = doc.documentElement.dataset.prismScene;
      if (light && Object.hasOwn(subjects, light)) {
        doc.documentElement.dataset.scene = light;
        if (cycling && scene !== light) {
          scene = light;
          selection();
        }
      }
      const current = doc.documentElement.dataset.presentation;
      if (current && current !== theme) {
        theme = current;
        selection();
      }
      const route = doc.location.pathname.split('/').at(-2);
      const dialog = doc.querySelector('dialog[open][data-search-field]');
      const currentPage = route === 'path' ? (dialog ? (surface === 'time-off' ? 'time-off' : 'search') : 'home') : route;
      if (pages.includes(currentPage) && currentPage !== surface) {
        surface = currentPage;
        selection();
      }
    }
    doc.addEventListener('astro:after-swap', () => {
      cycling = !!doc.querySelector('[data-demo-cycle]') && !doc.location.search.includes('backdrop=');
      setFinish();
      sync();
      selection();
    });
    doc.addEventListener('keydown', keyboard);
    doc.addEventListener('keyup', release);
    target.contentWindow.addEventListener('blur', stopComparing);
    observer = new MutationObserver(sync);
    observer.observe(doc.documentElement, { attributeFilter: ['data-presentation', 'data-prism-scene'] });
    const search = doc.querySelector('dialog[data-search-field]');
    if (search) observer.observe(search, { attributeFilter: ['open'] });
    if (cycling) sync();
    if (['search', 'time-off'].includes(surface) && !search?.open) {
      doc.querySelector('.gc-search-trigger--lg')?.click();
      if (surface === 'time-off') {
        const input = doc.querySelector('[data-field-input]');
        input.value = 'time off';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  });
  frame = target;
  gallery.replaceChildren(target);
}
function render() {
  selection();
  if (view === 'live') mount();
  else compare();
}
function step(delta) {
  cycling = false;
  const list = Object.keys(subjects);
  scene = list[(list.indexOf(scene) + delta + list.length) % list.length];
  render();
}
function move(value) {
  position = Math.min(75, Math.max(25, value));
  for (const bar of all('[data-search]')) bar.style.setProperty('--position', position + '%');
}
let drag, skipClick = false;
for (const bar of all('[data-search]')) {
  bar.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    skipClick = false;
    bar.setPointerCapture(event.pointerId);
    drag = { y: event.clientY, origin: position, height: bar.parentElement.clientHeight };
  });
  bar.addEventListener('pointermove', event => {
    if (!drag || !bar.hasPointerCapture(event.pointerId)) return;
    const offset = event.clientY - drag.y;
    if (!skipClick && Math.abs(offset) < 4) return;
    skipClick = true;
    move(drag.origin + offset * 100 / drag.height);
  });
  bar.addEventListener('lostpointercapture', () => { drag = null; });
  bar.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      move(position + (event.key === 'ArrowDown' ? 4 : -4));
    }
  });
}
$('#scene').addEventListener('change', event => { cycling = false; scene = event.target.value; render(); });
$('#page').addEventListener('change', event => { cycling = false; surface = event.target.value; render(); });
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (button.matches('.baseline')) { original = !original; baseline(); publish(); return; }
  if (button.id === 'cycle') {
    cycling = !cycling;
    view = 'live';
    surface = 'home';
    render();
    return;
  }
  if (data.step) return step(Number(data.step));
  if ('reset' in data) return move(54);
  if (data.mode && data.mode !== view) {
    if (data.mode === 'compare') cycling = false;
    view = data.mode;
    render();
  }
  if (data.material) {
    finish = data.material;
    original = false;
    selection();
    setFinish();
  }
  if (data.themeChoice && data.themeChoice !== theme) {
    theme = data.themeChoice;
    const choice = frame?.contentDocument?.querySelector('[data-presentation-choice="' + theme + '"]');
    if (choice) { choice.click(); selection(); }
    else render();
  }
  if ('home' in data || 'open' in data || 'search' in data) {
    if ('search' in data && event.detail && skipClick) { skipClick = false; return; }
    finish = button.closest('article').dataset.finish;
    surface = 'search' in data ? 'search' : 'home';
    original = false;
    view = 'live';
    render();
  }
});
function keyboard(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
    event.target.closest('input,select,textarea,[contenteditable]')) return;
  if (event.code === 'Space' && !event.target.closest('button,a')) {
    event.preventDefault();
    if (!event.repeat) { comparing = true; baseline(); }
  } else if (event.currentTarget === document && view === 'compare') {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
    if (event.key === '/') {
      event.preventDefault();
      $('[data-finish="' + finish + '"] [data-search]').click();
    }
  }
}
function release(event) { if (event.code === 'Space') stopComparing(); }
function stopComparing() { if (comparing) { comparing = false; baseline(); } }
document.addEventListener('keydown', keyboard);
document.addEventListener('keyup', release);
window.addEventListener('blur', stopComparing);
render();
startLens();
