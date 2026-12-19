/**
 * A phone lifted off the page.
 *
 * The owner asked for a zoom on the scenes, so a phone lifts off the page and is
 * easier to see. Every phone card has a zoom at the end of its name's line
 * (components/PhoneZoom.astro). It lifts the card off the page: the words under the screen fold
 * away, the phone alone comes to the middle of the window and grows to fill its height, and the
 * page behind is dimmed. A zoom out rides with the phone. That button, a press on the page,
 * Escape, or the page moving puts the phone back where it was.
 *
 * How:
 *  - The card goes to the browser's top layer (a popover) without leaving its place in the
 *    document, so the live view in it is never made again and nothing on the page can cut or
 *    cover it. A box of the card's size keeps its room on the page.
 *  - It moves by transform, on one clock, and the words fold on the same clock
 *    (styles/reel.css). Under reduced motion it jumps.
 *  - It stays sharp. The view's host is laid out at the lifted size from the start and scaled
 *    back by the same factor, so the render has every pixel the lifted phone needs. The engine
 *    redraws a frame or two after its host changes size, so the scale follows the canvas the
 *    engine has really drawn (fitTo), and no frame shows a picture at the wrong size.
 *  - The lifted view is a whole number of px wide, as the engine's canvas is, and lands on a device
 *    pixel, so the render is not resampled.
 *
 * Bound once; a page that leaves puts its phone back first.
 */

const html = document.documentElement;

/** How far the lifted phone keeps from the window's edges, in px. */
const MARGIN = 16;
/** The most a screen is drawn over its own size. */
const MOST = 2;
/** The zoom out: its size and how far it stands from the phone, in px. */
const OUT = 36;
const OUT_GAP = 12;

const OUT_ICON =
  '<svg class="reel-zoom__icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M11.25 7a4.25 4.25 0 1 1-8.5 0 4.25 4.25 0 0 1 8.5 0ZM10.2 10.2l3.3 3.3M5.25 7h3.5"></path></svg>';

const can = typeof HTMLElement.prototype.showPopover === 'function';
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || html.dataset.motion === 'reduced';

/** Keeps a view's picture the size of its screen while its host is laid out larger or smaller than the picture drawn. */
interface Fit {
  /** The host is back at its own size: let go once the engine has drawn it so. */
  settle(): void;
  stop(): void;
}

const fits = new WeakMap<HTMLElement, Fit>();

/**
 * `base` is the host's own width on the card, in px. The engine's canvas is as wide as the host
 * was when it last drew. The host is scaled so that the canvas is always `base` wide on the card.
 */
function fitTo(host: HTMLElement, base: number): Fit {
  fits.get(host)?.stop();
  let pane: ShadowRoot | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let ending = false;
  let last = 0;
  // A change the engine makes to its canvas is seen before the frame it is made in is painted.
  const nodes = new MutationObserver(() => look());
  const sizes = new ResizeObserver(() => look());

  function look(): void {
    const root = host.querySelector('flt-glass-pane')?.shadowRoot ?? null;
    if (root !== pane) {
      pane = root;
      if (pane) nodes.observe(pane, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    }
    const now = pane?.querySelector('canvas') ?? null;
    if (now !== canvas) {
      if (canvas) sizes.unobserve(canvas);
      canvas = now;
      if (canvas) sizes.observe(canvas);
    }
    const drawn = canvas ? parseFloat(canvas.style.width) || canvas.offsetWidth : 0;
    const scale = drawn > 0 && Math.abs(drawn - base) >= 1 ? base / drawn : 1;
    host.style.transform = scale === 1 ? '' : `scale(${scale})`;
    if (ending && scale === 1) stop();
  }

  function stop(): void {
    clearTimeout(last);
    nodes.disconnect();
    sizes.disconnect();
    host.style.transform = '';
    host.style.transformOrigin = '';
    delete host.dataset.liftFit;
    if (fits.get(host) === fit) fits.delete(host);
  }

  const fit: Fit = {
    settle() {
      ending = true;
      // A view that never draws again is let go all the same.
      last = window.setTimeout(stop, 1200);
      look();
    },
    stop,
  };
  fits.set(host, fit);
  host.dataset.liftFit = '';
  host.style.transformOrigin = '0 0';
  // The engine's own nodes may come late: a view far down a page is added as the reader nears it.
  nodes.observe(host, { childList: true, subtree: true });
  look();
  return fit;
}

interface Lift {
  card: HTMLElement;
  place: HTMLElement;
  host: HTMLElement | null;
  words: HTMLElement | null;
  trigger: HTMLElement;
  out: HTMLButtonElement;
  fit: Fit | null;
  listening: AbortController;
  closing: boolean;
  timer: number;
}

let lift: Lift | null = null;

const VARS = ['--lift-x', '--lift-y', '--lift-w', '--lift-dx', '--lift-dy', '--lift-k', '--lift-words'];

function open(trigger: HTMLElement): void {
  if (lift || !can) return;
  const card = trigger.closest<HTMLElement>('.reel-phone');
  if (!card?.parentElement) return;
  const words = card.querySelector<HTMLElement>(':scope > .reel-phone__words');
  const well = card.querySelector<HTMLElement>(':scope > .gc-tile__stage');
  const host = well?.querySelector<HTMLElement>(':scope > .reel-phone__view') ?? null;

  const rest = card.getBoundingClientRect();
  const [roomW, roomH] = [html.clientWidth, html.clientHeight];
  const dpr = devicePixelRatio || 1;
  const snap = (n: number): number => Math.round(n * dpr) / dpr;

  // The phone alone: the card less the words and the gap over them.
  const wordsH = words?.getBoundingClientRect().height ?? 0;
  const tall = rest.height - (words ? wordsH + (parseFloat(getComputedStyle(card).rowGap) || 0) : 0);
  const high = roomH - 2 * MARGIN;
  const fill = (room: number): number => Math.max(1, Math.min(room / tall, (roomW - 2 * MARGIN) / rest.width));
  let k = fill(high);
  // The zoom out stands beside the phone's top corner. A window with no room there has it over
  // the corner, and the phone leaves it the room.
  const beside = (roomW - rest.width * k) / 2 >= OUT + OUT_GAP + MARGIN / 2;
  const over = beside ? 0 : OUT + OUT_GAP;
  if (!beside) k = fill(high - over);

  // The view's own box on the card, as laid out: it may be scaled just now, so no rectangle of its own is read.
  let view: { w: number; h: number; x: number; y: number } | null = null;
  if (host && well) {
    const style = getComputedStyle(host);
    const at = well.getBoundingClientRect();
    view = { w: parseFloat(style.width) || 0, h: parseFloat(style.height) || 0, x: at.left - rest.left + host.offsetLeft, y: at.top - rest.top + host.offsetTop };
    if (!view.w || !view.h) view = null;
  }
  if (view) {
    const drawn = Number((host!.dataset.screen ?? '').split(/[x\s]/)[1]);
    if (drawn > 0) k = Math.max(1, Math.min(k, (MOST * drawn) / view.h));
    // A whole number of px wide: the engine's canvas is, so the lifted render is exactly its own size.
    k = Math.max(1, Math.round(view.w * k) / view.w);
  }

  // Where the phone comes to rest: the middle of the window, its view on a device pixel.
  let x = (roomW - rest.width * k) / 2;
  let y = MARGIN + over + (high - over - tall * k) / 2;
  if (view) {
    x += snap(x + k * view.x) - (x + k * view.x);
    y += snap(y + k * view.y) - (y + k * view.y);
  }

  // A box keeps the card's room on the page.
  const place = document.createElement('div');
  place.className = 'reel-phone__place';
  place.setAttribute('aria-hidden', 'true');
  place.style.inlineSize = `${rest.width}px`;
  place.style.blockSize = `${rest.height}px`;
  card.before(place);

  const set: Record<string, string> = {
    '--lift-x': `${rest.left}px`,
    '--lift-y': `${rest.top}px`,
    '--lift-w': `${rest.width}px`,
    '--lift-dx': `${x - rest.left}px`,
    '--lift-dy': `${y - rest.top}px`,
    '--lift-k': String(k),
    '--lift-words': `${wordsH}px`,
  };
  for (const [name, value] of Object.entries(set)) card.style.setProperty(name, value);

  // The zoom out rides with the phone.
  const out = document.createElement('button');
  out.type = 'button';
  out.className = 'reel-zoom-out glass glass--capsule';
  out.setAttribute('aria-label', 'Zoom out');
  out.dataset.hint = 'Zoom out';
  out.innerHTML = OUT_ICON;
  out.dataset.side = beside ? 'end' : 'top';
  card.append(out);

  let fit: Fit | null = null;
  if (host && view) {
    fit = fitTo(host, view.w);
    host.style.inset = `${host.offsetTop}px auto auto ${host.offsetLeft}px`;
    host.style.inlineSize = `${snap(view.w * k)}px`;
    host.style.blockSize = `${snap(view.h * k)}px`;
  }

  card.setAttribute('popover', 'manual');
  card.dataset.lifted = 'on';
  card.showPopover();
  if (words) words.inert = true;
  html.dataset.phoneLifted = '';

  const listening = new AbortController();
  lift = { card, place, host, words, trigger, out, fit, listening, closing: false, timer: 0 };
  listen(lift);

  // From where it stood to where it rests, on the card's own clock.
  void card.offsetWidth;
  card.dataset.lifted = 'up';
  out.focus({ preventScroll: true });
}

/** Put the phone back: on the clock, or at once when the page under it has moved. */
function close(how: 'glide' | 'jump'): void {
  const now = lift;
  if (!now) return;
  if (how === 'jump') return end(now);
  if (now.closing) return;
  now.closing = true;
  if (calm()) return end(now);
  now.card.dataset.lifted = 'on';
  const spans = getComputedStyle(now.card).transitionDuration.split(',').map((span) => parseFloat(span) * (span.trim().endsWith('ms') ? 1 : 1000));
  const longest = Math.max(0, ...spans.filter(Number.isFinite));
  now.card.addEventListener(
    'transitionend',
    (event) => {
      if (event.target === now.card && event.propertyName === 'transform') end(now);
    },
    { signal: now.listening.signal },
  );
  now.timer = window.setTimeout(() => end(now), longest + 120);
}

function end(now: Lift): void {
  if (lift !== now) return;
  lift = null;
  clearTimeout(now.timer);
  now.listening.abort();
  const { card, host } = now;
  const held = card.contains(document.activeElement);
  if (host) {
    host.style.inset = '';
    host.style.inlineSize = '';
    host.style.blockSize = '';
  }
  // The picture is still the lifted one until the engine draws again: it is kept to the screen's size meanwhile.
  now.fit?.settle();
  try {
    if (card.matches(':popover-open')) card.hidePopover();
  } catch {
    // Out of the document already: there is nothing to hide.
  }
  card.removeAttribute('popover');
  delete card.dataset.lifted;
  for (const name of VARS) card.style.removeProperty(name);
  now.place.remove();
  now.out.remove();
  if (now.words) now.words.inert = false;
  delete html.dataset.phoneLifted;
  if (held && now.trigger.isConnected) now.trigger.focus({ preventScroll: true });
}

/** Keys that would move the page. */
const MOVES = new Set([' ', 'PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp']);

function listen(now: Lift): void {
  const { signal } = now.listening;
  const inside = (target: EventTarget | null): boolean => target instanceof Node && now.card.contains(target);

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close('glide');
        return;
      }
      // The page holds still under a lifted phone. What is on the phone's screen keeps its keys.
      if (!MOVES.has(event.key) || (now.host && event.target instanceof Node && now.host.contains(event.target))) return;
      if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
    },
    { capture: true, signal },
  );

  // A press on the page puts the phone back, and is for nothing else.
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (inside(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      const swallow = (click: Event): void => {
        click.preventDefault();
        click.stopPropagation();
      };
      document.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 600);
      close('glide');
    },
    { capture: true, signal },
  );

  // The wheel is the phone's while it is lifted: its scene may scroll, the page does not (lib/wheel.ts
  // leaves alone a turn that is already spoken for).
  document.addEventListener('wheel', (event) => event.preventDefault(), { capture: true, passive: false, signal });
  document.addEventListener(
    'touchmove',
    (event) => {
      if (!inside(event.target)) event.preventDefault();
    },
    { capture: true, passive: false, signal },
  );

  // Focus that leaves the phone has gone back to the page.
  document.addEventListener(
    'focusin',
    (event) => {
      if (!inside(event.target)) close('glide');
    },
    { signal },
  );

  // The page moved under it, or the window changed: its place is no longer where it left it.
  addEventListener('scroll', () => close('jump'), { passive: true, signal });
  addEventListener('resize', () => close('jump'), { passive: true, signal });
}

if (can && !html.dataset.phoneZoomBound) {
  html.dataset.phoneZoomBound = '';
  document.addEventListener('click', (event) => {
    const on = event.target instanceof Element ? event.target : null;
    const zoom = on?.closest<HTMLElement>('[data-phone-zoom]');
    if (zoom) {
      event.preventDefault();
      open(zoom);
    } else if (on?.closest('.reel-zoom-out')) close('glide');
  });
  const show = (): void => {
    for (const button of document.querySelectorAll<HTMLElement>('[data-phone-zoom][hidden]')) button.hidden = false;
  };
  document.addEventListener('astro:page-load', show);
  document.addEventListener('astro:before-swap', () => close('jump'));
  show();
}

// A module, so its names are its own.
export {};
