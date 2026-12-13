/**
 * Demo only: a frame-rate gauge. Off until it is switched on from the strip (or with
 * ?fps=1), because a gauge that counts frames keeps the page drawing them. It belongs to
 * the strip: while the strip is shut it is neither shown nor counting.
 *
 * It shows the rate now, the lowest it has been in the last three seconds, the longest
 * single frame in that time, and a strip of the frames themselves. It sits in the top
 * layer, so it stays readable over search.
 */
import { configOpen, onConfig } from './config.ts';

const KEY = 'demo-fps';
/** How much of the past the low and the worst look back over, and how often the readout changes. */
const SPAN = 3000;
const EVERY = 100;
const WINDOW = 500;

let on = false;
let request = 0;
let stamps: number[] = [];
let rates: number[] = [];
let drawn = 0;

function parts(): { box: HTMLElement; text: HTMLElement; chart: HTMLCanvasElement; button: HTMLElement } | undefined {
  const box = document.querySelector<HTMLElement>('[data-demo-fps-readout]');
  const text = box?.querySelector<HTMLElement>('[data-demo-fps-text]');
  const chart = box?.querySelector<HTMLCanvasElement>('canvas');
  const button = document.querySelector<HTMLElement>('[data-demo-fps]');
  return box && text && chart && button ? { box, text, chart, button } : undefined;
}

/** Bring the readout to the top of the top layer: a dialog opened after it would cover it. */
function raise(): void {
  const p = parts();
  if (!p || !on || !configOpen() || !p.box.isConnected) return;
  try {
    if (p.box.matches(':popover-open')) p.box.hidePopover();
    p.box.showPopover();
  } catch {
    // No popover here: it stays where the strip is.
  }
}

function draw(now: number): void {
  const p = parts();
  if (!p) return;
  const since = now - SPAN;
  while (stamps.length && (stamps[0] ?? 0) < since) stamps.shift();
  let recent = 0;
  let worst = 0;
  let quickest = Infinity;
  for (let n = 1; n < stamps.length; n++) {
    const took = (stamps[n] ?? 0) - (stamps[n - 1] ?? 0);
    worst = Math.max(worst, took);
    quickest = Math.min(quickest, took);
    if ((stamps[n] ?? 0) > now - WINDOW) recent++;
  }
  const rate = Math.round(recent * (1000 / WINDOW));
  rates.push(rate);
  if (rates.length > SPAN / EVERY) rates.shift();
  const low = Math.min(...rates);
  p.text.textContent = `${String(rate).padStart(3)} fps   low ${String(low).padStart(3)}   worst ${worst.toFixed(0).padStart(3)} ms`;

  // One bar a frame, newest at the right, as tall as the frame was long. A frame that
  // took more than twice the quickest is one the eye can catch.
  const context = p.chart.getContext('2d');
  if (!context) return;
  const { width, height } = p.chart;
  context.clearRect(0, 0, width, height);
  const full = 50;
  for (let n = stamps.length - 1, x = width - 1; n > 0 && x >= 0; n--, x--) {
    const took = (stamps[n] ?? 0) - (stamps[n - 1] ?? 0);
    const tall = Math.max(1, Math.min(height, Math.round((took / full) * height)));
    context.fillStyle = took > quickest * 2.5 ? '#ff7a59' : took > quickest * 1.5 ? '#ffd166' : '#8be28b';
    context.fillRect(x, height - tall, 1, tall);
  }
}

function tick(now: number): void {
  stamps.push(now);
  if (now - drawn >= EVERY) {
    drawn = now;
    draw(now);
  }
  request = requestAnimationFrame(tick);
}

/** Start or stop counting, to match the switch and the strip. */
function sync(): void {
  const p = parts();
  cancelAnimationFrame(request);
  request = 0;
  stamps = [];
  rates = [];
  if (!p) return;
  p.button.setAttribute('aria-pressed', String(on));
  if (on && configOpen()) {
    raise();
    request = requestAnimationFrame(tick);
  } else {
    try {
      if (p.box.matches(':popover-open')) p.box.hidePopover();
    } catch {
      // Nothing to hide.
    }
  }
}

function set(next: boolean): void {
  on = next;
  try {
    if (next) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: it lasts until the page is left.
  }
  sync();
}

onConfig(sync);

document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('[data-demo-fps]')) set(!on);
});
// A dialog that opens goes on top of everything already in the top layer.
new MutationObserver(raise).observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true });
document.addEventListener('astro:page-load', raise);

let wanted = new URLSearchParams(location.search).get('fps');
try {
  wanted ??= localStorage.getItem(KEY);
} catch {
  // No storage.
}
if (wanted && wanted !== '0' && wanted !== 'off') set(true);
