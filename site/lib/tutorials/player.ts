import type { Lesson } from './courses.ts';

const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

function mount(root: HTMLElement) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const viewer = get('.tutorial-viewer');
  const video = get<HTMLVideoElement>('video');
  const start = get<HTMLButtonElement>('.tutorial-start');
  const play = get<HTMLButtonElement>('[data-play]');
  const seek = get<HTMLInputElement>('[data-seek]');
  const expand = get<HTMLButtonElement>('[data-expand]');
  const speed = get<HTMLButtonElement>('[data-speed]');
  const error = get('[data-video-error]');
  const list = [...root.querySelectorAll<HTMLButtonElement>('[data-lesson]')];
  const lessons: Lesson[] = list.map(button => JSON.parse(button.dataset.info!));
  const progressKey = 'aura.' + root.dataset.tutorial + '.completed';
  const steps = get('[data-steps]');
  const complete = get<HTMLInputElement>('[data-complete]');
  const dialog = get<HTMLDialogElement>('dialog');
  const samples = get('.tutorial-sample');
  const next = get<HTMLButtonElement>('[data-next]');
  const url = new URL(location.href);
  let index = Math.max(0, list.findIndex(b => b.dataset.lesson === url.searchParams.get('lesson')));
  let activeStep = -1;
  let rate = 1;
  let completed = new Set<string>();
  try {
    completed = new Set(JSON.parse(localStorage.getItem(progressKey) || '[]'));
  } catch { /* The lesson still works without browser storage. */ }

  function progress() {
    list.forEach((button, i) => {
      const done = completed.has(lessons[i]!.id);
      button.classList.toggle('finished', done);
      button.querySelector('span')!.textContent = done ? '✓' : String(i + 1).padStart(2, '0');
    });
    complete.checked = completed.has(lessons[index]!.id);
  }

  function mark(done: boolean) {
    const id = lessons[index]!.id;
    if (done) completed.add(id);
    else completed.delete(id);
    progress();
    try { localStorage.setItem(progressKey, JSON.stringify([...completed])); } catch { /* Session only. */ }
  }

  function update() {
    const lesson = lessons[index]!;
    const t = video.currentTime;
    const duration = Number.isFinite(video.duration) ? video.duration : lesson.duration;
    get('[data-elapsed]').textContent = clock(t);
    get('[data-length]').textContent = clock(Math.round(duration));
    seek.max = String(duration);
    seek.value = String(t);
    seek.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(Math.round(duration)));
    seek.style.setProperty('--played', 100 * t / duration + '%');
    play.ariaLabel = video.paused ? 'Play' : 'Pause';
    viewer.toggleAttribute('data-playing', !video.paused);
    const current = lesson.steps.findLastIndex(step => t >= step.time);
    if (current !== activeStep) {
      steps.children[activeStep]?.removeAttribute('aria-current');
      steps.children[current]?.setAttribute('aria-current', 'step');
      activeStep = current;
    }
  }

  async function playAt(seconds?: number) {
    start.hidden = true;
    get('.tutorial-controls').hidden = false;
    error.hidden = true;
    if (seconds !== undefined) video.currentTime = seconds;
    video.playbackRate = rate;
    try { await video.play(); } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      error.hidden = false;
    }
  }

  function revealViewer() {
    const box = viewer.getBoundingClientRect();
    if (!document.fullscreenElement && (box.top < parseFloat(getComputedStyle(viewer).scrollMarginBlockStart) || box.bottom > innerHeight)) {
      viewer.scrollIntoView({ block: 'center' });
    }
  }

  function select(i: number, autoplay = true) {
    index = i;
    const lesson = lessons[i]!;
    const media = list[i]!.dataset.media!;
    video.pause();
    video.poster = media + '.webp';
    video.src = media + '.mp4';
    video.ariaLabel = lesson.title;
    get<HTMLAnchorElement>('[data-video-file]').href = video.src;
    get('[data-title]').textContent = lesson.title;
    get('[data-summary]').textContent = lesson.summary;
    list.forEach((button, j) => {
      if (j === i) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    next.textContent = i === lessons.length - 1 ? 'Back to lesson 01' : 'Next lesson →';
    samples.hidden = !lesson.sample;
    if (lesson.sample) {
      get('[data-table-title]').textContent = lesson.sample.name + ' data';
      get('[data-paste]').textContent = 'Enter row 1 by hand. Paste the rest into ' + lesson.sample.fields[0]!.name + ' on row 2.';
      get('[data-copy]').textContent = 'Copy rows 2–' + lesson.sample.rows.length;
    }
    activeStep = -1;
    steps.replaceChildren(...lesson.steps.map(({ time, text }) => {
      const button = document.createElement('button');
      const stamp = document.createElement('time');
      stamp.textContent = clock(time);
      button.append(stamp, text);
      button.onclick = () => { revealViewer(); void playAt(time); };
      return button;
    }));
    progress();
    update();
    if (autoplay) {
      const link = new URL(location.href);
      link.searchParams.set('lesson', lesson.id);
      history.replaceState(history.state, '', link);
      revealViewer();
      void playAt(0);
    }
  }

  let tableIndex = 0;
  function viewData(i: number) {
    video.pause();
    tableIndex = i;
    const sample = lessons[i]!.sample!;
    get('#tutorial-data-name').textContent = sample.name + ' data';
    get('[data-instructions]').textContent = 'Create these fields in order. Enter the first row, then paste the remaining rows into the first cell of row 2. Headers are excluded.';
    const table = get<HTMLTableElement>('table');
    table.replaceChildren();
    const head = table.createTHead().insertRow();
    for (const { name, type } of [{name: 'Row', type: ''}, ...sample.fields]) {
      const th = document.createElement('th');
      const kind = document.createElement('small');
      kind.textContent = type;
      th.append(name, kind);
      head.append(th);
    }
    const body = table.createTBody();
    sample.rows.forEach((values, j) => {
      const row = body.insertRow();
      [String(j + 1), ...values].forEach(value => { row.insertCell().textContent = value; });
    });
    get('textarea').hidden = true;
    get('[data-status]').textContent = '';
    get('dialog [data-copy]').textContent = 'Copy rows 2–' + sample.rows.length;
    if (!dialog.open) dialog.showModal();
    get('.tutorial-table').scrollTop = 0;
  }

  async function copy(button: HTMLElement) {
    const i = dialog.open ? tableIndex : index;
    const rows = lessons[i]!.sample!.rows.slice(1);
    const text = rows.map(row => row.join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied ✓';
      setTimeout(() => {
        if (button.textContent === 'Copied ✓') button.textContent = 'Copy rows 2–' + (rows.length + 1);
      }, 1800);
    } catch {
      viewData(i);
      const manual = get<HTMLTextAreaElement>('textarea');
      manual.hidden = false;
      manual.value = text;
      manual.select();
      get('[data-status]').textContent = 'Press ⌘C or Ctrl+C to copy the selected rows.';
    }
  }

  video.controls = false;
  start.hidden = false;
  start.onclick = play.onclick = video.onclick = () => video.paused ? void playAt() : video.pause();
  video.onplay = video.onpause = video.ontimeupdate = video.onloadedmetadata = update;
  video.onended = () => mark(true);
  video.onerror = () => { error.hidden = false; };
  seek.oninput = () => { video.currentTime = seek.valueAsNumber; };
  const speeds = [1, 1.25, 1.5, 0.75];
  speed.onclick = () => {
    rate = speeds[(speeds.indexOf(rate) + 1) % speeds.length]!;
    video.playbackRate = rate;
    speed.textContent = rate + '×';
    speed.ariaLabel = 'Playback speed ' + rate + ' times';
  };
  expand.hidden = !document.fullscreenEnabled;
  expand.onclick = () => document.fullscreenElement ? document.exitFullscreen() : viewer.requestFullscreen();
  viewer.onfullscreenchange = () => { expand.ariaLabel = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; };
  complete.onchange = () => mark(complete.checked);
  next.onclick = () => select((index + 1) % lessons.length);
  list.forEach((button, i) => { button.onclick = () => select(i); });
  get('[data-view]').onclick = () => viewData(index);
  root.querySelectorAll<HTMLElement>('[data-sample]').forEach(b => { b.onclick = () => viewData(Number(b.dataset.sample)); });
  root.querySelectorAll<HTMLElement>('[data-copy]').forEach(b => { b.onclick = () => void copy(b); });
  select(index, false);

  const controller = new AbortController();
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey ||
        (e.target as Element).closest('button, a, input, textarea, dialog, [contenteditable]') ||
        document.querySelector('dialog[open], :popover-open')) return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      if (video.paused) void playAt(); else video.pause();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      video.currentTime = Math.max(0, video.currentTime + (e.key === 'ArrowRight' ? 5 : -5));
    }
  }, {signal: controller.signal});
  document.addEventListener('astro:before-swap', () => {
    controller.abort();
    video.pause();
    video.onerror = null;
    video.removeAttribute('src');
    video.load();
  }, {once: true});
}

document.addEventListener('astro:page-load', () => {
  const root = document.querySelector<HTMLElement>('[data-tutorial]');
  if (root) mount(root);
});
