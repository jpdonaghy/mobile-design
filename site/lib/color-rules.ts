/**
 * The colour rules on the Color page (components/ColorRules.astro). The row of cards scrolls as
 * any scroller does, by swipe, touch and wheel; here it also follows a mouse drag, the arrow
 * keys and its two buttons, and keeps its count and line in step with where it is, however it
 * got there. Two of the figures move: the inks' bars are worked out from the page's own colours,
 * again on every theme or palette change, and the theme change plays on a loop while it is on
 * screen. Bound on astro:page-load, let go on astro:before-swap.
 */
import { over, parseColour, ratio, ratioText } from '../pages/foundations/color/_color.ts';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let controller: AbortController | null = null;

/** Less motion, asked for by the system or by the page's own motion axis. */
const calm = (): boolean => reduce.matches || root.dataset.motion === 'reduced';

/** A custom property's value on an element, as the stylesheet resolves it there. */
function read(el: Element, prop: string): string {
  return getComputedStyle(el).getPropertyValue(prop).replace(/\s+/g, ' ').trim();
}

/* -------------------------------------------------------------------- the row */

/** A press becomes a drag once the pointer has gone this far, in px. */
const SLOP = 6;
/** A drag this far, in px, or a flick this fast, in px a millisecond, goes on to the next card. */
const NUDGE = 40;
const FLICK = 0.35;
/** How far ahead of a flick to look for the card it lands on, in ms. */
const GLIDE = 180;
/** The row is still once it has not moved for this long, in ms. */
const STILL = 160;

interface Press {
  id: number;
  x: number;
  left: number;
  from: number;
  moved: boolean;
  trail: { t: number; x: number }[];
}

function carousel(box: HTMLElement, signal: AbortSignal): void {
  const track = box.querySelector<HTMLElement>('[data-rules-track]');
  if (!track) return;
  const cards = [...track.querySelectorAll<HTMLElement>('[data-rules-card]')];
  const steps = [...box.querySelectorAll<HTMLButtonElement>('[data-rules-step]')];
  const no = box.querySelector<HTMLElement>('[data-rules-no]');
  const line = box.querySelector<HTMLElement>('[data-rules-progress]');
  const last = cards.length - 1;
  if (last < 0) return;

  const rtl = (): boolean => getComputedStyle(track).direction === 'rtl';
  /** From one card's start to the next one's: a card and a gap. */
  const pitch = (): number => {
    const [a, b] = cards;
    if (!a || !b) return track.clientWidth || 1;
    return Math.abs(b.getBoundingClientRect().left - a.getBoundingClientRect().left) || 1;
  };
  /** Where the row is, counted in cards from the first: 2.5 is half way from the third to the fourth. */
  const at = (): number => Math.max(0, Math.min(last, Math.abs(track.scrollLeft) / pitch()));

  /** The card the buttons or the keys last sent the row to, while it is on its way. */
  let aim = -1;
  let shown = -1;
  let frame = 0;
  let still = 0;
  let press: Press | null = null;
  let swallow = false;

  const from = (): number => (aim >= 0 ? aim : Math.round(at()));

  /** The count, the line, the buttons and the card that has the keys, for where the row is now. */
  const paint = (): void => {
    const now = at();
    line?.style.setProperty('--p', String((now + 1) / cards.length));
    const i = Math.round(now);
    if (i === shown) return;
    shown = i;
    if (no) no.textContent = String(i + 1).padStart(2, '0');
    cards.forEach((card, n) => card.toggleAttribute('data-current', n === i));
    for (const step of steps) {
      const to = i + Number(step.dataset.rulesStep);
      const off = to < 0 || to > last;
      // A button switched off under the keyboard hands its focus to the other one.
      if (off && step === document.activeElement) steps.find((s) => s !== step)?.focus();
      step.disabled = off;
    }
  };

  const settled = (): void => {
    if (press?.moved) return;
    clearTimeout(still);
    still = 0;
    aim = -1;
    track.removeAttribute('data-free');
  };
  const settleSoon = (): void => {
    clearTimeout(still);
    still = window.setTimeout(settled, STILL);
  };

  /** To a card, with the row's own smooth scroll, or at once for anyone who asked for less motion. */
  const go = (to: number): void => {
    const i = Math.max(0, Math.min(last, to));
    aim = i;
    track.scrollTo({ left: i * pitch() * (rtl() ? -1 : 1), behavior: calm() ? 'instant' : 'smooth' });
    // A row already there does not scroll, and says nothing: it is still now.
    settleSoon();
  };

  track.addEventListener(
    'scroll',
    () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          paint();
        });
      }
      if (!press?.moved && (aim >= 0 || track.hasAttribute('data-free'))) settleSoon();
    },
    { passive: true, signal },
  );
  track.addEventListener('scrollend', settled, { signal });

  for (const step of steps) {
    step.addEventListener('click', () => go(from() + Number(step.dataset.rulesStep)), { signal });
  }

  // The keys: one card at a time, or to either end. Taken here, so the page's own carousel
  // above does not take them too.
  box.addEventListener(
    'keydown',
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const back = rtl() ? 'ArrowRight' : 'ArrowLeft';
      const on = rtl() ? 'ArrowLeft' : 'ArrowRight';
      const to = event.key === on ? from() + 1 : event.key === back ? from() - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? last : null;
      if (to === null) return;
      event.preventDefault();
      go(to);
    },
    { signal },
  );

  // A mouse wheel turned with shift held: one card for each turn. A trackpad's sideways swipe
  // is the row's own, and a plain turn of the wheel is the page's.
  let turned = 0;
  let sum = 0;
  let quiet = 0;
  track.addEventListener(
    'wheel',
    (event) => {
      if (!event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      if (event.timeStamp - turned > 240) sum = 0;
      turned = event.timeStamp;
      if (event.timeStamp < quiet) return;
      sum += event.deltaY;
      if (Math.abs(sum) < 24) return;
      go(from() + Math.sign(sum) * (rtl() ? -1 : 1));
      sum = 0;
      quiet = event.timeStamp + 360;
    },
    { passive: false, signal },
  );

  // A mouse drag: the row follows the hand, free of its snap, and on letting go it carries on
  // to the card the hand was heading for. No text is picked up and no click is let through.
  track.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      event.preventDefault();
      track.focus({ preventScroll: true });
      press = { id: event.pointerId, x: event.clientX, left: track.scrollLeft, from: from(), moved: false, trail: [{ t: event.timeStamp, x: event.clientX }] };
    },
    { signal },
  );
  track.addEventListener(
    'pointermove',
    (event) => {
      if (!press || event.pointerId !== press.id) return;
      if (!(event.buttons & 1)) {
        press = null;
        return;
      }
      const dx = event.clientX - press.x;
      if (!press.moved) {
        if (Math.abs(dx) < SLOP) return;
        press.moved = true;
        track.setPointerCapture(event.pointerId);
        clearTimeout(still);
        aim = -1;
        track.setAttribute('data-free', '');
        track.setAttribute('data-dragging', '');
        getSelection()?.removeAllRanges();
      }
      track.scrollLeft = press.left - dx;
      press.trail.push({ t: event.timeStamp, x: event.clientX });
      if (press.trail.length > 12) press.trail.shift();
    },
    { signal },
  );
  const release = (event: PointerEvent): void => {
    if (!press || event.pointerId !== press.id) return;
    const { moved, from: start, trail } = press;
    press = null;
    if (!moved) return;
    track.removeAttribute('data-dragging');
    // The click this release is about to make is the drag's, not a press on anything.
    swallow = true;
    setTimeout(() => (swallow = false), 0);
    // How fast the hand was going over its last tenth of a second.
    const recent = trail.filter((p) => event.timeStamp - p.t <= 100);
    const first = recent[0];
    const end = recent[recent.length - 1];
    const speed = first && end && end.t > first.t ? (end.x - first.x) / (end.t - first.t) : 0;
    const onward = (-speed * (rtl() ? -1 : 1)) / pitch();
    const now = at();
    let to = Math.round(now + onward * GLIDE);
    const pushed = now - start;
    if (to === start && (Math.abs(pushed) * pitch() > NUDGE || Math.abs(speed) > FLICK)) to = start + Math.sign(pushed || onward);
    go(to);
  };
  track.addEventListener('pointerup', release, { signal });
  track.addEventListener('pointercancel', release, { signal });
  addEventListener('pointerup', release, { signal });
  track.addEventListener(
    'click',
    (event) => {
      if (!swallow) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal },
  );
  track.addEventListener(
    'selectstart',
    (event) => {
      if (press) event.preventDefault();
    },
    { signal },
  );

  addEventListener(
    'resize',
    () => {
      shown = -1;
      requestAnimationFrame(paint);
    },
    { passive: true, signal },
  );

  signal.addEventListener('abort', () => {
    clearTimeout(still);
    cancelAnimationFrame(frame);
    track.removeAttribute('data-free');
    track.removeAttribute('data-dragging');
  });

  paint();
}

/* ------------------------------------------------------------------- the inks */

/** Every ink's contrast on the surface, from the colours the page has now. */
function inks(box: HTMLElement, signal: AbortSignal): (() => void) | null {
  const chart = box.querySelector<HTMLElement>('[data-rules-inks]');
  if (!chart) return null;
  const lanes = [...chart.querySelectorAll<HTMLElement>('[data-rules-ink]')];

  const update = (): void => {
    const ground = parseColour(read(chart, '--aura-surfaces-surface'));
    if (!ground) return;
    for (const lane of lanes) {
      const ink = parseColour(read(chart, lane.dataset.rulesInk ?? ''));
      if (!ink) continue;
      const r = ratio(over(ink, ground), ground);
      lane.style.setProperty('--r', r.toFixed(3));
      const out = lane.querySelector('[data-rules-ratio]');
      if (out) out.textContent = ratioText(r).split(' ')[0] ?? '';
    }
  };
  update();

  // The bars wait at nothing until the card is in view, then grow out to their lengths.
  if (!calm()) {
    chart.setAttribute('data-rules-wait', '');
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        requestAnimationFrame(() => chart.removeAttribute('data-rules-wait'));
      },
      { threshold: 0.35 },
    );
    seen.observe(chart);
    signal.addEventListener('abort', () => {
      seen.disconnect();
      chart.removeAttribute('data-rules-wait');
    });
  }
  return update;
}

/* ------------------------------------------------------------------- the switch */

/** Out, in milliseconds; the hold at either end; and the whole loop, out and back. */
const OUT = 4000;
const HOLD = 800;
const LOOP = 2 * (OUT + HOLD);

/** Eased in and out, and symmetric: the middle of the way is the middle of the time. */
const ease = (x: number): number => 0.5 - Math.cos(Math.PI * x) / 2;

/** Where the playhead is, 0 to 1, at a time in the loop. */
function playhead(t: number): number {
  if (t < OUT) return ease(t / OUT);
  if (t < OUT + HOLD) return 1;
  if (t < 2 * OUT + HOLD) return 1 - ease((t - OUT - HOLD) / OUT);
  return 0;
}

/** The theme change, on a slow loop while its card is on screen and the tab is in view. */
function timeline(box: HTMLElement, signal: AbortSignal): (() => void) | null {
  const play = box.querySelector<HTMLElement>('[data-rules-play]');
  const row = play?.querySelector<HTMLElement>('[data-rules-row]');
  if (!play || !row) return null;
  // It starts on its hold at the start, so the light row is seen before it goes.
  let clock = LOOP - HOLD;
  let then = 0;
  let frame = 0;
  let seen = false;

  const draw = (x: number, theme: 'light' | 'dark'): void => {
    play.style.setProperty('--t', x.toFixed(4));
    if (row.dataset.theme !== theme) row.dataset.theme = theme;
  };
  const here = (): void => {
    const x = playhead(clock);
    draw(x, x >= 0.5 ? 'dark' : 'light');
  };
  const tick = (now: number): void => {
    clock = (clock + Math.min(64, Math.max(0, now - then))) % LOOP;
    then = now;
    here();
    frame = requestAnimationFrame(tick);
  };

  const run = (): void => {
    const held = calm();
    const moving = seen && !document.hidden && !held;
    if (moving && !frame) {
      then = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!moving && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    // Held still: the row's first half light and its second dark, the playhead at the middle.
    if (held) draw(0.5, 'light');
    else if (!frame) here();
  };

  const view = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      seen = entry.isIntersecting && entry.intersectionRatio > 0.3;
      run();
    },
    { threshold: [0, 0.35] },
  );
  view.observe(play);
  signal.addEventListener('abort', () => {
    view.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
  });
  run();
  return run;
}

/* ---------------------------------------------------------------------- setup */

function setup(): void {
  controller?.abort();
  controller = null;
  const box = document.querySelector<HTMLElement>('[data-color-rules]');
  if (!box) return;
  controller = new AbortController();
  const { signal } = controller;
  carousel(box, signal);
  const reink = inks(box, signal);
  const replay = timeline(box, signal);

  // A theme or palette change: the numbers are worked again. A change to the motion axis
  // starts or stills the loop.
  const changed = new MutationObserver(() => {
    reink?.();
    replay?.();
  });
  changed.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-palette', 'data-motion'] });
  reduce.addEventListener('change', () => replay?.(), { signal });
  document.addEventListener('visibilitychange', () => replay?.(), { signal });
  signal.addEventListener('abort', () => changed.disconnect());
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});
