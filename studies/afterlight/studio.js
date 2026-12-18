'use strict';
const catalog = [
  ['Moon jelly', 'A pulse travels through the bell and down the trailing threads.', '#aad4ef', 'jelly'],
  ['Totality', 'For a few seconds, the edge of the sun is all the light there is.', '#f1c398', 'eclipse'],
  ['Silk tide', 'The wind lifts a little light off the crest of each wave.', '#97e4e0', 'water'],
  ['Ember maple', 'The canopy leans into the wind. A few leaves let go.', '#f2ac8f', 'maple'],
  ['Murmuration', 'A flock of starlings folds over the last light in the hills.', '#e5bdd9', 'flight'],
  ['Event horizon', 'A ribbon of dust bends around a dark, perfectly still centre.', '#e8c3a2', 'hole'],
  ['Wish', 'A handful of seeds have caught the air. The rest are waiting.', '#e8d6b4', 'seeds'],
  ['Signature', 'Light settles along the brushstrokes of the Aura name.', '#cec4ff', 'aura'],
  ['Event horizon', 'The far side of the disk bends into view above the shadow.', '#ffbc8a', 'hole'],
  ['Breaker', 'The lip outruns the water beneath it. A veil of spray lifts away.', '#97e4e0', 'water'],
  ['Passage', 'A small flight of cranes crosses the last light over the estuary.', '#f5bd9d', 'flight'],
  ['Willow', 'The longest branches leave little rings on the water.', '#c4dea8', 'willow'],
  ['High country', 'The pines on the ridge have grown in the shape of the wind.', '#b2d9ef', 'pines'],
  ['Shorebreak', 'A swell rises in the shallows and spills across the wet sand.', '#97e4e0', 'water'],
  ['Passage', 'The moon lights a narrow path between the headlands.', '#f7c2a5', 'flight'],
  ['Willow', 'A drop falls from the canopy. Its rings disturb the reflection.', '#c4dea8', 'willow'],
  ['High country', 'The last amber light catches the tips of the spruce.', '#ffa985', 'pines'],
  ['Shorebreak', 'A swell rises in the shallows and spills across the wet sand.', '#97e4e0', 'water'],
  ['Passage', 'The moon lights a narrow path between the headlands.', '#f7c2a5', 'flight'],
  ['Northern Lights', 'A curtain of light rises behind the peaks.', '#88e9c5', 'lights'],
];
const fourth = Boolean(window.model?.fourth);
const third = Boolean(window.model?.third);
const second = Boolean(window.model?.second);
const series = fourth
  ? [17, 18, 15, 19, 8, 0, 1, 6, 7]
  : third
    ? [13, 14, 15, 16, 8, 0, 1, 6, 7]
    : second
      ? [8, 9, 10, 11, 12, 0, 1, 6, 7]
      : [0, 1, 2, 3, 4, 5, 6, 7];
const first = fourth
  ? { 17: 13, 18: 14, 19: 16 }
  : third
    ? { 13: 9, 14: 10, 15: 11, 16: 12 }
    : { 8: 5, 9: 2, 10: 4, 11: 3, 12: 3 };
const works = series.map((id) => catalog[id]);
let previous = false;
const edition = fourth ? 'Afterlight IV' : third ? 'Afterlight III' : second ? 'Afterlight II' : 'Afterlight';
document.querySelector('.brand span').textContent = edition;
const isWave = (id) => id === 13 || id === 17;
const $ = (id) => document.getElementById(id),
  root = $('studio');
const icons = {
  prev: 'M19 12H5m6 6-6-6 6-6',
  next: 'M5 12h14m-6-6 6 6-6 6',
  pause: 'M9 5.5v13M15 5.5v13',
  play: 'M7 5l11 7-11 7z',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  restore: 'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  replay: 'M4 10a8 8 0 1 1 .8 6 M4 4v6h6 M10.4 9l4.9 3-4.9 3z',
  shuffle: 'M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c2-3 3-3 5-3h2m-3-3 3 3-3 3',
  adjust: 'M3 7h5m4 0h9M3 17h11m4 0h3M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  close: 'M6 6l12 12M18 6 6 18',
};
function icon(id) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
    (id === 'pause' ? 2.5 : 1.65) +
    '" aria-hidden="true"><path d="' +
    icons[id] +
    '"/></svg>'
  );
}
for (const k of ['prev', 'next', 'expand', 'restore', 'adjust', 'close']) $(k).innerHTML = icon(k);
$('proofSettings').innerHTML = icon('adjust');
$('back').innerHTML = icon('prev');
$('intro').firstElementChild.innerHTML = $('proofIntro').innerHTML = icon('replay');
$('shuffle').firstChild.innerHTML = icon('shuffle');
for (let i = 0; i < 5; i++)
  for (const [j, d] of [7.3, 14.8, 24].entries()) {
    const t = (Math.PI * i) / 8;
    $('fan').innerHTML +=
      '<circle cx="' +
      (28 - d * Math.cos(t)) +
      '" cy="' +
      (28 - d * Math.sin(t)) +
      '" r="' +
      [1.12, 1.98, 3.05][j] +
      '" fill="' +
      ['#759bff', '#fc776a', '#f4bc5a', '#67c89f', '#bec5d9'][i] +
      '"/>';
  }
const pref = matchMedia('(prefers-reduced-motion:reduce)');
const canProof = !!window.model?.galleryReady;
if (!window.model?.wordmark) works.pop();
if (!canProof) document.querySelector('.switch').hidden = true;
const engine = new Afterlight($('drawing'), ready, window.model?.wordmark);
engine.transitions = second;
const hasIntro = second && Boolean(engine.gl);
if (second) {
  root.classList.add('second');
  $('shuffle').setAttribute('aria-label', 'Shuffle');
  $('shuffle').lastChild.remove();
}
$('automatic').hidden = !hasIntro;
let playNext = hasIntro && !pref.matches;
let index = 0,
  paused = pref.matches || !engine.gl,
  clean = false,
  proving = false,
  original = false;
let page = 'motion',
  timer,
  statsTimer,
  fadeTimer,
  scrollTop = 0,
  pickQueue = [];
let level = 100,
  inPage = 30,
  pagePicked = false;
const urlKey = () =>
  Math.max(
    0,
    works.findIndex((w) => w[3] === location.hash.slice(1)),
  );
const pad = (x) => String(x).padStart(2, '0');
$('total').textContent = pad(works.length);
works.forEach(([name, , , key], i) => {
  const button = document.createElement('button');
  button.setAttribute('aria-label', name);
  const print = window.prints?.[series[i]] || 'prints/' + series[i] + '.webp';
  button.innerHTML = '<img alt="" draggable="false" src="' + print + '"><span>' + name + '</span>';
  button.onclick = () => select(i);
  $('reel').append(button);
  $('choice').add(new Option(name, String(i)));
});
function currentPlate() {
  return previous ? first[series[index]] : series[index];
}
function ready(id) {
  if (id !== currentPlate()) return;
  const loaded = !root.hasAttribute('data-ready');
  root.dataset.ready = String(id);
  $('waveControl').hidden = !engine.gl || !isWave(id);
  $('intro').hidden = $('proofIntro').hidden = !hasIntro || id === 7;
  $('intro').disabled = $('proofIntro').disabled = original;
  if (scrollView) syncScroll();
  else if (loaded && playNext && !paused && id !== 7) engine.replay();
  playNext = false;
  $('drawing').style.opacity = String(Math.min(1, opacity()));
  if (!clean && !proving) {
    const b = $('reel').children[index];
    const v = b.getBoundingClientRect();
    if (v.left < 16 || v.right > innerWidth - 16)
      $('reel').scrollTo({
        left: b.offsetLeft + b.offsetWidth / 2 - innerWidth / 2,
        behavior: pref.matches ? 'instant' : 'smooth',
      });
  }
}
function opacity() {
  return (original ? 0 : proving ? inPage : level) / 100;
}
function applyLight() {
  const value = proving ? inPage : level;
  $('light').value = value;
  $('lightValue').value = value + '%';
  engine.exposure = Math.max(1, value / 100);
  $('drawing').style.opacity = String(Math.min(1, opacity()));
}
function select(n, shuffle = false, compareFirst = false) {
  autoScroll = false;
  engine.finishIntro();
  playNext =
    hasIntro &&
    (engine.id === 7 || $('always').checked || (engine.id === -1 && !pref.matches)) &&
    !compareFirst &&
    !previous;
  previous = compareFirst;
  index = (n + works.length) % works.length;
  if (!shuffle) pickQueue = [];
  const id = currentPlate();
  const [name, line, accent] = catalog[id],
    key = works[index][3];
  $('earlier').hidden = !(series[index] in first);
  $('earlier').textContent = fourth
    ? previous
      ? 'Round IV'
      : 'Round III'
    : third
      ? previous
        ? 'Round III'
        : 'Round II'
      : previous
        ? 'New study'
        : 'First study';
  $('earlier').title = fourth
    ? 'Compare rounds III and IV (V)'
    : third
      ? 'Compare rounds II and III (V)'
      : 'Compare with the first study (V)';
  $('earlier').setAttribute('aria-pressed', previous);
  $('number').textContent = pad(index + 1);
  $('title').textContent = name;
  $('desc').textContent = line;
  $('drawing').setAttribute('aria-label', name + '. ' + line);
  $('choice').value = String(index);
  root.style.setProperty('--accent', accent);
  root.dataset.piece = String(id);
  document.title = name + ' · ' + edition + ' · Aura';
  for (const [i, b] of Array.from($('reel').children).entries()) {
    if (i === index) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  }
  if (location.hash !== '#' + key) history.replaceState(null, '', '#' + key);
  if (original) {
    original = false;
    showPage();
  }
  clearTimeout(fadeTimer);
  const transition = !pref.matches && !paused && engine.id !== -1 && engine.id !== id;
  if (transition) $('drawing').style.opacity = '.03';
  delete root.dataset.ready;
  const paint = () => engine.select(id);
  if (transition) fadeTimer = setTimeout(paint, 240);
  else paint();
}
function shuffle() {
  if (!pickQueue.length) {
    pickQueue = works.map((_, i) => i).filter((i) => i !== index);
    for (let k = pickQueue.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [pickQueue[j], pickQueue[k]] = [pickQueue[k], pickQueue[j]];
    }
  }
  select(pickQueue.pop(), true);
}
function play() {
  const off = paused || engine.speed === 0 || !engine.gl;
  $('run').innerHTML = icon(off ? 'play' : 'pause');
  $('run').title = (off ? 'Play' : 'Pause') + ' (Space)';
  $('run').setAttribute('aria-label', off ? 'Play' : 'Pause');
  $('playback').textContent = off ? 'Play motion' : 'Pause motion';
  $('run').disabled = $('playback').disabled = $('pace').disabled = !engine.gl;
  engine.running = !off;
  engine.started = performance.now();
  engine.frames = 0;
  engine.stats.fps = 0;
  engine.update();
  updateStats();
}
function togglePlay() {
  if (!engine.gl) return;
  if (engine.speed === 0) {
    setPace(1);
    paused = false;
  } else paused = !paused;
  play();
}
function setPace(n) {
  engine.speed = n;
  $('paceValue').value = n + '×';
  $('pace').value = n;
}
function resize() {
  engine.resize(innerWidth, innerHeight);
}
function updateStats() {
  if ($('settings').hidden) return;
  const s = engine.stats,
    running = engine.running && !engine.covered;
  if (isWave(engine.id)) {
    const elapsed = (((engine.time + 4) % 22) + 22) % 22;
    $('wave').value = elapsed;
    $('waveTime').value = elapsed.toFixed(1) + ' s';
  }
  $('renderer').textContent = engine.gl ? 'WebGL 2' : 'Still image';
  $('count').textContent = s.count.toLocaleString('en-US');
  $('cost').textContent = s.build.toFixed(1) + ' ms';
  $('rate').textContent = running ? (s.fps ? s.fps + ' fps' : 'Measuring') : 'Still';
  $('cpu').textContent = running ? s.js.toFixed(2) + ' ms' : '—';
  $('gpu').textContent = !running
    ? '—'
    : !engine.ext
      ? 'Unavailable'
      : s.gpu === null
        ? 'Measuring'
        : s.gpu.toFixed(2) + ' ms';
  $('info').textContent = !engine.gl
    ? 'This device is showing a static drawing.'
    : 'Per-frame times cover the study only. The drawing rests when this tab is hidden.';
}
function settings(display) {
  if (original) return;
  $('settings').hidden = !display;
  $('adjust').setAttribute('aria-expanded', display);
  $('proofSettings').setAttribute('aria-expanded', display);
  engine.measure = display;
  clearInterval(statsTimer);
  if (display) {
    updateStats();
    statsTimer = setInterval(updateStats, 600);
  }
}
function notice(msg) {
  clearTimeout(timer);
  $('notice').textContent = msg;
  $('notice').hidden = false;
  timer = setTimeout(() => ($('notice').hidden = true), 3500);
}
function toggleClean() {
  if (proving) return;
  settings(false);
  clean = !clean;
  root.classList.toggle('clean', clean);
  $('restore').hidden = !clean;
  engine.clean = clean;
  engine.update();
  if (clean) wake();
  else ready(currentPlate());
}
let idle;
function wake() {
  if (!clean) return;
  root.classList.add('awake');
  clearTimeout(idle);
  idle = setTimeout(() => root.classList.remove('awake'), 1700);
}
const paths = {
  motion: 'foundations/motion/',
  theming: 'foundations/theming/',
  home: '',
  button: 'components/button/',
};
let scrollView = null,
  autoScroll = false,
  travel = 1;
if (hasIntro) {
  const option = new Option('Scroll', 'scroll');
  $('page').add(option, 0);
  paths.scroll = 'field/';
}
function syncScroll() {
  if (!scrollView || original || autoScroll || !engine.from) return;
  const k = Math.min(1, Math.max(0, scrollView.scrollY / travel));
  engine.scrub(pref.matches ? (k < 0.48 ? 0 : 1) : k);
}
function showPage() {
  settings(false);
  scrollView = null;
  autoScroll = false;
  engine.finishIntro();
  engine.proof = proving;
  engine.covered = original;
  root.classList.remove('lettering', 'unfolding');
  root.classList.toggle('proving', proving);
  root.dataset.page = page;
  $('proof').hidden = !proving;
  document.querySelector('.proof-tools').hidden = !proving;
  $('proofSettings').disabled = $('proofIntro').disabled = original;
  $('compare').setAttribute('aria-pressed', original);
  $('compare').textContent = original ? 'Study' : 'Original';
  $('compare').title = original ? 'Show this study' : 'Show the existing artwork';
  $('page').value = page;
  const old = $('proof').firstElementChild;
  scrollTop = old?.contentWindow?.scrollY || 0;
  $('proof').replaceChildren();
  if (proving) {
    const frame = document.createElement('iframe');
    frame.title = 'Aura gallery preview';
    const path = '/sub/path/' + paths[page] + 'index.html';
    frame.src = path + (original ? '' : '?proof=1&t=0');
    const target = old?.dataset.page === page ? scrollTop : 0;
    frame.dataset.page = page;
    frame.onload = () => {
      const win = frame.contentWindow;
      // Keep gallery links inside the proof, even after an Astro page swap.
      win.document.addEventListener(
        'click',
        (e) => {
          const link = e.target.closest('a[href]');
          if (!link || original || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          const dest = new URL(link.href, win.location.href);
          if (dest.origin !== location.origin || dest.pathname === win.location.pathname) return;
          e.preventDefault();
          e.stopPropagation();
          dest.searchParams.set('proof', '1');
          dest.searchParams.set('t', '0');
          frame.src = dest.href;
        },
        true,
      );
      win.addEventListener('keydown', keys);
      win.addEventListener('pointerdown', () => settings(false));
      if (target) win.scrollTo({ top: target, behavior: 'instant' });
      if (page === 'scroll' && !original && win.document.querySelector('.demo-hero')) {
        scrollView = win;
        const measure = () => {
          travel = Math.max(1, win.document.documentElement.scrollHeight - win.innerHeight);
          syncScroll();
        };
        const interrupt = () => {
          autoScroll = false;
          syncScroll();
        };
        win.addEventListener('scroll', syncScroll, { passive: true });
        win.addEventListener('wheel', interrupt, { passive: true });
        win.addEventListener('touchstart', interrupt, { passive: true });
        win.addEventListener('pointerdown', interrupt);
        win.addEventListener('resize', measure);
        measure();
      }
    };
    $('proof').appendChild(frame);
  }
  applyLight();
  engine.update();
  if (!proving) ready(currentPlate());
}
function enterProof() {
  if (!canProof) {
    notice('The live gallery is available through the local study server.');
    return;
  }
  if (!pagePicked) page = currentPlate() === 7 ? 'home' : hasIntro ? 'scroll' : 'motion';
  proving = true;
  original = false;
  showPage();
}
function leaveProof() {
  proving = false;
  original = false;
  showPage();
  $('context').focus();
}
engine.onIntro = (k) => {
  if (autoScroll && scrollView) {
    scrollView.scrollTo({ top: k * travel, behavior: 'instant' });
    if (k >= 1) autoScroll = false;
  }
  if (!proving) {
    root.classList.toggle('unfolding', k < 0.82);
    root.classList.toggle('lettering', k < 0.55);
  }
};
function replay() {
  if (!hasIntro || original || !engine.from || engine.id !== currentPlate()) return;
  if (engine.speed === 0) setPace(1);
  paused = false;
  autoScroll = Boolean(scrollView);
  engine.replay();
  play();
}
$('intro').onclick = $('proofIntro').onclick = replay;
function version() {
  if (series[index] in first && !original) select(index, true, !previous);
}
$('earlier').onclick = version;
function keys(e) {
  if (
    e.defaultPrevented ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) ||
    e.target.isContentEditable
  )
    return;
  if (e.key === 'Escape') {
    if (!$('settings').hidden) settings(false);
    else if (proving) leaveProof();
    else if (clean) toggleClean();
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    select(index + (e.key === 'ArrowRight' ? 1 : -1));
  } else if (e.code === 'Space' && !e.target.closest('button') && !original) {
    e.preventDefault();
    togglePlay();
  } else if (e.key.toLowerCase() === 'h') toggleClean();
  else if (e.key.toLowerCase() === 's') shuffle();
  else if (e.key.toLowerCase() === 'v') version();
  else if (e.key.toLowerCase() === 't') replay();
  else if (+e.key >= 1 && +e.key <= works.length) select(+e.key - 1);
}
$('prev').onclick = () => select(index - 1);
$('next').onclick = () => select(index + 1);
$('shuffle').onclick = shuffle;
$('run').onclick = $('playback').onclick = togglePlay;
$('expand').onclick = $('restore').onclick = toggleClean;
$('adjust').onclick = $('proofSettings').onclick = () => settings($('settings').hidden);
$('close').onclick = () => {
  settings(false);
  $(proving ? 'proofSettings' : 'adjust').focus();
};
$('reset').onclick = () => {
  if (proving) inPage = 30;
  else level = 100;
  paused = pref.matches || !engine.gl;
  if (isWave(engine.id)) engine.time = 0;
  setPace(1);
  applyLight();
  play();
};
$('wave').oninput = () => {
  if (!isWave(engine.id)) return;
  autoScroll = false;
  if (scrollView) scrollView.scrollTo({ top: travel, behavior: 'instant' });
  engine.finishIntro();
  engine.time = Number($('wave').value) - 4;
  paused = true;
  play();
};
$('pace').oninput = () => {
  setPace(+$('pace').value);
  paused = false;
  play();
};
$('light').oninput = () => {
  if (proving) inPage = +$('light').value;
  else level = +$('light').value;
  applyLight();
  engine.update();
};
$('study').onclick = () => {
  if (proving) leaveProof();
  else settings(false);
};
$('context').onclick = enterProof;
$('back').onclick = leaveProof;
$('compare').onclick = () => {
  settings(false);
  original = !original;
  showPage();
};
$('page').onchange = () => {
  pagePicked = true;
  page = $('page').value;
  showPage();
};
$('choice').onchange = () => select(+$('choice').value);
document.addEventListener('keydown', keys);
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#settings,#adjust,#proofSettings')) settings(false);
});
let x0, y0;
$('drawing').addEventListener('pointerdown', (e) => {
  x0 = e.clientX;
  y0 = e.clientY;
});
$('drawing').addEventListener('pointerup', (e) => {
  if (x0 === undefined) return;
  const dx = e.clientX - x0;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.5) select(index - Math.sign(dx));
  else if (clean) toggleClean();
  x0 = undefined;
});
document.addEventListener('pointermove', wake);
window.addEventListener('hashchange', () => select(urlKey()));
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 90);
});
document.addEventListener('visibilitychange', () => engine.update());
pref.addEventListener('change', () => {
  paused = pref.matches;
  if (paused) engine.finishIntro();
  syncScroll();
  play();
});
resize();
applyLight();
select(urlKey());
play();
