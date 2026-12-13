/**
 * The Color page's tiles: the contrast pair, the chart's ring, the days and the pieces that
 * come up once as they arrive. The hero is the wheel's (lib/color-fan.ts). A theme change works
 * every number again, at once. Every colour is read from the page's own custom properties,
 * never written here. Bound on astro:page-load, torn down on astro:before-swap.
 */
import { over, parseColour, ratio, ratioText, type RGBA } from '../pages/foundations/color/_color.ts';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let controller: AbortController | null = null;

/* ------------------------------------------------------------------ reading */

/** A custom property's value on an element, as the stylesheet resolves it there. */
function read(el: Element, prop: string): string {
  return getComputedStyle(el).getPropertyValue(prop).replace(/\s+/g, ' ').trim();
}

/** The page's own ground, which colours with alpha are seen over. */
function ground(): RGBA | null {
  return parseColour(read(root, '--chrome-surface'));
}

/** A colour as it is seen on an element: laid over `under`, where it lets any through. */
function seen(el: Element, prop: string, under: RGBA | null): RGBA | null {
  const c = parseColour(read(el, prop));
  if (!c) return null;
  return under ? over(c, under) : c;
}

/* -------------------------------------------------------------------- tiles */

/** Waits for the element to come into view, then lets it move in. Still for anyone who asked for less motion. */
function onArrival(el: Element, signal: AbortSignal): void {
  if (calm.matches) return;
  el.setAttribute('data-color-wait', '');
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      requestAnimationFrame(() => el.removeAttribute('data-color-wait'));
    },
    { threshold: 0.35 },
  );
  seen.observe(el);
  signal.addEventListener('abort', () => {
    seen.disconnect();
    el.removeAttribute('data-color-wait');
  });
}

/** Contrast: the ink and the ground the reader picks, and the ratio between them. */
function contrast(signal: AbortSignal): (() => void) | null {
  const tile = document.querySelector<HTMLElement>('[data-color-contrast]');
  if (!tile) return null;
  const inks = [...tile.querySelectorAll<HTMLButtonElement>('[data-color-ink]')];
  const grounds = [...tile.querySelectorAll<HTMLButtonElement>('[data-color-ground]')];
  const nameOut = tile.querySelector('[data-color-pick-name]');
  const ratioOut = tile.querySelector('[data-color-pick-ratio]');
  const mark = tile.querySelector<HTMLElement>('[data-color-pick-mark]');
  const word = tile.querySelector('[data-color-pick-word]');
  const picked = (list: HTMLButtonElement[]): HTMLButtonElement | undefined => list.find((b) => b.getAttribute('aria-pressed') === 'true');

  const update = (): void => {
    const ink = picked(inks);
    const bed = picked(grounds);
    if (!ink || !bed) return;
    tile.style.setProperty('--pick-ink', `var(${ink.dataset.colorInk})`);
    tile.style.setProperty('--pick-ground', `var(${bed.dataset.colorGround})`);
    if (nameOut) nameOut.textContent = ink.dataset.name ?? '';
    const g = seen(tile, '--pick-ground', ground());
    const f = seen(tile, '--pick-ink', g);
    if (!g || !f) return;
    const r = ratio(f, g);
    // "6.6 to 1": the number large, the rest small beside it.
    const [whole = '', ...rest] = ratioText(r).split(' ');
    const small = document.createElement('small');
    small.textContent = rest.join(' ');
    ratioOut?.replaceChildren(`${whole} `, small);
    const pass = r >= 4.5;
    if (mark) mark.dataset.pass = String(pass);
    if (word) word.textContent = pass ? 'Pass' : 'Fail';
  };

  for (const [list, others] of [
    [inks, inks],
    [grounds, grounds],
  ] as const) {
    for (const button of list) {
      button.addEventListener(
        'click',
        () => {
          for (const other of others) other.setAttribute('aria-pressed', String(other === button));
          update();
        },
        { signal },
      );
    }
  }
  update();
  return update;
}

/** Charts: the ring draws itself round when it comes into view; the part in front is named in its middle. */
function chart(signal: AbortSignal): void {
  const ring = document.querySelector<SVGSVGElement>('[data-color-ring]');
  const name = document.querySelector('[data-color-ring-name]');
  if (!ring) return;
  onArrival(ring, signal);
  const say = (): void => {
    const front = ring.querySelector<SVGElement>('.color-ring__part:hover, .color-ring__part:focus-visible');
    if (name) name.textContent = front?.dataset.name ?? '';
  };
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout'] as const) {
    ring.addEventListener(type, () => requestAnimationFrame(say), { signal });
  }
}

/** Selection: press and drag across the days. From the keyboard, one press picks a day and the next the other end. */
function days(signal: AbortSignal): void {
  const row = document.querySelector<HTMLElement>('[data-color-days]');
  if (!row) return;
  const cells = [...row.querySelectorAll<HTMLButtonElement>('[data-day]')];
  const start = cells.findIndex((c) => c.dataset.part === 'start');
  const end = cells.findIndex((c) => c.dataset.part === 'end');
  let from = Math.max(0, start);
  let to = Math.max(from, end);
  let anchor = -1;
  let pending = -1;

  const paint = (): void => {
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    cells.forEach((cell, i) => {
      const part = lo === hi ? (i === lo ? 'only' : '') : i === lo ? 'start' : i === hi ? 'end' : i > lo && i < hi ? 'mid' : '';
      if (part) cell.dataset.part = part;
      else delete cell.dataset.part;
      cell.setAttribute('aria-pressed', String(Boolean(part)));
    });
  };

  /** The day under a point across the row; past either end, that end. */
  const at = (x: number): number => {
    const boxes = cells.map((c) => c.getBoundingClientRect());
    const rtl = getComputedStyle(row).direction === 'rtl';
    const i = boxes.findIndex((b) => x >= b.left && x < b.right);
    if (i >= 0) return i;
    const first = boxes[0];
    if (!first) return -1;
    const before = x < first.left;
    return before !== rtl ? 0 : cells.length - 1;
  };

  row.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return;
      const i = at(event.clientX);
      if (i < 0) return;
      anchor = i;
      pending = -1;
      from = to = i;
      paint();
      row.setPointerCapture(event.pointerId);
    },
    { signal },
  );
  row.addEventListener(
    'pointermove',
    (event) => {
      if (anchor < 0) return;
      const i = at(event.clientX);
      if (i < 0 || i === to) return;
      from = anchor;
      to = i;
      paint();
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel'] as const) row.addEventListener(type, () => (anchor = -1), { signal });

  cells.forEach((cell, i) => {
    cell.addEventListener(
      'click',
      (event) => {
        // The pointer has done its picking on the way down; this is the keyboard's.
        if (event.detail !== 0) return;
        if (pending < 0) {
          pending = i;
          from = to = i;
        } else {
          from = pending;
          to = i;
          pending = -1;
        }
        paint();
      },
      { signal },
    );
  });
}

/* -------------------------------------------------------------------- setup */

function setup(): void {
  controller?.abort();
  controller = null;
  if (!document.querySelector('[data-color-stage]')) return;
  controller = new AbortController();
  const { signal } = controller;
  const recontrast = contrast(signal);
  chart(signal);
  days(signal);
  for (const el of document.querySelectorAll('[data-color-reveal]')) onArrival(el, signal);

  // A theme change: every colour switches at once, and every number is worked again.
  let snap = 0;
  const changed = new MutationObserver(() => {
    root.setAttribute('data-color-snap', '');
    cancelAnimationFrame(snap);
    snap = requestAnimationFrame(() => {
      snap = requestAnimationFrame(() => root.removeAttribute('data-color-snap'));
    });
    recontrast?.();
  });
  changed.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  signal.addEventListener('abort', () => {
    changed.disconnect();
    cancelAnimationFrame(snap);
    root.removeAttribute('data-color-snap');
  });
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});
