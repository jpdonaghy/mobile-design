/** Only load and count frames on pages explicitly opened with ?fps=1. */
const SPAN = 3000;
const EVERY = 100;
const WINDOW = 500;

export function mount(): void {
  // The page may have changed while importing this module.
  if (new URLSearchParams(location.search).get('fps') !== '1' || document.querySelector('.demo-fps')) return;
  const box = document.createElement('div');
  box.className = 'demo-fps';
  box.popover = 'manual';
  box.setAttribute('aria-hidden', 'true');
  const chart = document.createElement('canvas');
  chart.width = 180;
  chart.height = 24;
  const text = document.createElement('span');
  box.append(chart, text);
  document.body.append(box);

  const stamps: number[] = [];
  const rates: number[] = [];
  let drawn = 0;
  let request = 0;

  function draw(now: number): void {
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
    text.textContent = `${String(rate).padStart(3)} fps   low ${String(low).padStart(3)}   worst ${worst.toFixed(0).padStart(3)} ms`;

    // One bar a frame, newest at the right, as tall as the frame was long. A frame that
    // took more than twice the quickest is one the eye can catch.
    const context = chart.getContext('2d');
    if (!context) return;
    const { width, height } = chart;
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

  // Keep the readout above an open search dialog.
  function raise(): void {
    if (!box.isConnected || !box.showPopover) return;
    if (box.matches(':popover-open')) box.hidePopover();
    box.showPopover();
  }
  const observer = new MutationObserver(raise);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true });
  raise();
  request = requestAnimationFrame(tick);
  document.addEventListener('astro:before-swap', () => {
    cancelAnimationFrame(request);
    observer.disconnect();
    box.remove();
  }, { once: true });
}
