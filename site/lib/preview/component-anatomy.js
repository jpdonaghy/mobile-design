import { indicator } from './indicator.js';
import { depart, restoreComponent } from './passage.js';

let stop;

function mount() {
  stop?.();
  const stage = document.querySelector('.room-stage');
  const panel = stage?.querySelector('.room-inspect');
  if (!panel) return;
  const host = stage.querySelector('[data-room-view=stage]');
  const screen = host.closest('.gc-tile__stage');
  const toggle = panel.querySelector('button');
  const list = panel.querySelector('.ana-list');
  const rows = new Map([...list.children].map(row => [row.dataset.part, row]));
  const abort = new AbortController();
  const { signal } = abort;
  let frame = 0, active = false, boxes = [], choice, overlay;
  const previous = restoreComponent();
  const params = new URLSearchParams(location.search);
  let initial = previous?.id ?? params.get('part');
  let wanted = !!previous || params.get('inspect') === 'on';
  if (previous) queueMicrotask(() => {
    if (!signal.aborted) document.dispatchEvent(new CustomEvent('room:go', { detail: { id: previous.variant } }));
  });
  const measure = () => host.dispatchEvent(new Event('aura:inspect-component'));

  function point(item, animate = true) {
    if (!active || !item) return;
    choice = item;
    const [key, x, y, w, h] = item;
    const b = host.getBoundingClientRect();
    const row = rows.get(key);
    const scale = b.width / (parseFloat(host.dataset.screen) || 360);
    overlay.point(row, {
      key, x:b.left + x*b.width, y:b.top + y*b.height, w:w*b.width, h:h*b.height,
    }, scale, [], animate);
  }

  function schedule() {
    if (!active || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; point(choice, false); });
  }

  function mode(on) {
    if (on && !overlay) {
      overlay = indicator(stage, screen, list);
      overlay.lens.setAttribute('aria-hidden', 'true');
    }
    active = on;
    toggle.setAttribute('aria-expanded', String(on));
    toggle.querySelector('span').textContent = on ? 'Back to live' : 'Inspect anatomy';
    list.hidden = !on;
    host.inert = on;
    if (!on) {
      screen.style.cursor = '';
      delete stage.dataset.pointing;
      list.querySelector('[data-lit-part]')?.removeAttribute('data-lit-part');
      return;
    }
    measure();
    schedule();
  }

  function refresh() {
    boxes = JSON.parse(host.dataset.childBoxes || '[]')
      .filter(([id]) => rows.has(id))
      .sort((a,b) => a[2]-b[2] || a[1]-b[1]);
    // One link per component. Pointing on the phone can select any instance.
    const visible = [...new Set(boxes.map(box => box[0]))];
    for (const [key,row] of rows) row.hidden = !visible.includes(key);
    // Keep sequential focus in the same order as the highlights.
    const sorted = visible.map(id => rows.get(id));
    if (sorted.some((row,i) => row !== list.children[i])) list.prepend(...sorted);
    panel.hidden = !boxes.length;
    choice = boxes.find(box => box[0] === (initial || choice?.[0])) ?? boxes[0];
    if (!choice && active) mode(false);
    if (choice && wanted && !active) mode(true);
    if (choice && initial === choice[0]) {
      if (previous) rows.get(initial).focus({ preventScroll:true });
      initial = null;
    }
    schedule();
  }

  function hit(event) {
    const b = host.getBoundingClientRect();
    const x = (event.clientX - b.left) / b.width, y = (event.clientY - b.top) / b.height;
    let best;
    for (const item of boxes) {
      const [,l,t,w,h] = item;
      if (x >= l && x <= l+w && y >= t && y <= t+h && (!best || w*h < best[3]*best[4])) best = item;
    }
    return best;
  }

  toggle.addEventListener('click', () => { wanted = !active; mode(wanted); }, {signal});
  list.addEventListener('click', event => {
    const link = event.target.closest('a[data-part]');
    if (!link || !active || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (choice?.[0] !== link.dataset.part) point(boxes.find(box => box[0] === link.dataset.part));
    depart(link, overlay.focus, link.querySelector('span'), stage);
  }, {signal});
  for (const type of ['focusin','pointerover']) {
    list.addEventListener(type, event => {
      const id = event.target.closest('a')?.dataset.part;
      if (id && id !== choice?.[0]) point(boxes.find(box => box[0] === id));
    }, {signal});
  }
  screen.addEventListener('pointermove', event => {
    if (!active || event.pointerType === 'touch') return;
    const item = hit(event);
    screen.style.cursor = item ? 'pointer' : '';
    if (item && item !== choice) point(item);
  }, {signal});
  screen.addEventListener('click', event => {
    if (!active) return;
    const item = hit(event);
    if (!item) return;
    if (event.pointerType === 'touch' && item !== choice) point(item);
    else rows.get(item[0]).click();
  }, {signal});
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active || !stage.hasAttribute('data-pointing') ||
        document.querySelector('dialog[open], :popover-open, [data-lifted]') ||
        stage.getBoundingClientRect().bottom < innerHeight / 2) return;
    event.preventDefault();
    event.stopPropagation();
    wanted = false;
    mode(false);
    toggle.focus({preventScroll:true});
  }, {signal, capture:true});
  const changes = new MutationObserver(refresh);
  changes.observe(host, {attributes:true, attributeFilter:['data-child-boxes']});
  const presentation = new MutationObserver(schedule);
  presentation.observe(document.documentElement, {attributes:true, attributeFilter:['data-presentation','dir']});
  const size = new ResizeObserver(schedule);
  for (const el of [stage, list, screen]) size.observe(el);
  list.addEventListener('scroll', schedule, {signal, passive:true});
  host.addEventListener('aura:lit', measure, {signal});
  refresh();
  stop = () => {
    stop = null;
    abort.abort();
    changes.disconnect();
    presentation.disconnect();
    size.disconnect();
    cancelAnimationFrame(frame);
  };
}

document.addEventListener('astro:before-swap', () => stop?.());
document.addEventListener('astro:page-load', mount);
