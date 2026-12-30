/**
 * Demo stand-in for the gallery's own scripts: theme, redlines, the pager and the leader line.
 * It imitates the behaviour described in wiki/chrome/contract.md so the chrome can be exercised.
 * Not part of the kit; never ship it.
 */

import { ACTS } from './lib/acts.ts';
import { syncPager } from './lib/pager.ts';
import { onMotionStop, reveal, still } from './lib/choreography.ts';
import { refreshAdapt, startAdapt } from '../chrome/scripts/adapt.ts';

const root = document.documentElement;

/**
 * The design system's axes, as attributes on the root: `data-palette`, `data-density` and so
 * on. Its generated styles and its live views read them from there. The first value of each
 * is the default, and is what an absent attribute means. A `data-demo-set="density:compact"`
 * button anywhere on a page sets one, and is marked pressed while its value holds. The same
 * buttons set `dir:rtl`, `glass:solid` and `redlines:on`.
 */
const AXES: Record<string, readonly string[]> = {
  palette: ['cool', 'black'],
  theme: ['light', 'dark'],
  density: ['comfortable', 'compact', 'spacious'],
  radius: ['soft', 'sharp', 'pill'],
  card: ['soft', 'flat', 'elevated'],
  material: ['flat', 'glass'],
  textScale: ['1', '1.15', '1.3', '1.5', '2'],
  motion: ['full', 'reduced'],
};
const REVEAL_MS = 620;
const REVEAL_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Counts handler calls, so a test can prove nothing is bound twice. */
const calls = { theme: 0, redlines: 0, step: 0 };
(window as Window & { __demoCalls?: typeof calls }).__demoCalls = calls;

function mark(button: Element, name: string, value: string): void {
  if (button.getAttribute(name) !== value) button.setAttribute(name, value);
}

function sync(): void {
  const dark = root.dataset.theme === 'dark';
  for (const button of document.querySelectorAll('[data-toggle="theme"]')) {
    mark(button, 'aria-pressed', String(dark));
    const action = dark ? 'Light' : 'Dark';
    const label = button.querySelector('[data-theme-label]');
    if (label && label.textContent !== action) label.textContent = action;
    // In the dock the words are its small label's.
    if (button.hasAttribute('data-dock-tip')) mark(button, 'data-dock-tip', action);
  }
  const redlines = root.dataset.redlines === 'on';
  for (const button of document.querySelectorAll('[data-toggle="redlines"]')) {
    mark(button, 'aria-pressed', String(redlines));
  }
  // Glass adapts to what is behind it by default; ?adapt=off shows it without.
  for (const el of document.querySelectorAll('.gc-masthead, .demo-main')) {
    if (root.dataset.demoAdapt === 'off') mark(el, 'data-glass-adapt', 'off');
    else el.removeAttribute('data-glass-adapt');
  }
  refreshAdapt();
  const state: Record<string, string> = {
    glass: root.dataset.glass ?? 'glass',
    dir: root.dir || 'ltr',
    redlines: root.dataset.redlines === 'on' ? 'on' : 'off',
    ...Object.fromEntries(Object.entries(AXES).map(([axis, [first]]) => [axis, root.dataset[axis] ?? first ?? ''])),
  };
  for (const button of document.querySelectorAll('[data-demo-set]')) {
    const [key = '', value = ''] = (button.getAttribute('data-demo-set') ?? '').split(':');
    // One of a set is a radio and is checked; a lone switch is pressed.
    const radio = button.getAttribute('role') === 'radio';
    mark(button, radio ? 'aria-checked' : 'aria-pressed', String(state[key] === value));
    if (radio) button.removeAttribute('aria-pressed');
  }
  leader();
}

/* The pager, as the gallery drives it: the kit only draws what it is told. */

/** One slide of a room's carousel. `id` is what a live view is told to show. */
interface RoomAct {
  id?: string;
  label: string;
  context: string;
  caption: string;
}

/**
 * A page's own acts: a `<script type="application/json" data-room-acts>` holding a list.
 * A page without one is the sandbox's room and takes the stand-in list.
 */
function pageActs(): RoomAct[] {
  const text = document.querySelector('script[data-room-acts]')?.textContent;
  if (text) {
    try {
      const list: unknown = JSON.parse(text);
      if (Array.isArray(list) && list.length) return list as RoomAct[];
    } catch {
      /* A list that does not parse is no list. */
    }
  }
  return ACTS;
}

let acts = pageActs();
let actsFor = location.pathname;
let act = Math.max(0, Math.min(acts.length - 1, Number(root.dataset.demoAct ?? 0) || 0));

/** A navigation brings another page's acts: read them, and start that page at its first. */
function loadActs(): void {
  acts = pageActs();
  if (actsFor !== location.pathname) {
    actsFor = location.pathname;
    act = 0;
  }
  act = Math.max(0, Math.min(acts.length - 1, act));
}

// An independent carousel, such as Color rules, owns its own movement.
const pagePager = '.gc-pager:not([data-local-pager])';
function showAct(animate = false): void {
  const pager = document.querySelector(pagePager);
  if (!pager) return;
  const now = acts[act] ?? acts[0];
  if (!now) return;
  root.dataset.demoAct = String(act);
  // For the page: which act is up, by name, for its styles and its live views to follow.
  const name = now.id ?? String(act);
  root.dataset.roomAct = name;
  for (const el of document.querySelectorAll<HTMLElement>('[data-follows-act]')) el.dataset.variant = name;
  for (const el of document.querySelectorAll<HTMLElement>('[data-act-only]')) el.hidden = el.dataset.actOnly !== name;
  document.dispatchEvent(new CustomEvent('room:act', { detail: { index: act, id: name, total: acts.length } }));
  syncPager(pager, act, acts.length);
  for (const el of document.querySelectorAll('[data-act-label], [data-demo-act-label]')) el.textContent = now.label;
  for (const el of document.querySelectorAll('[data-act-context]')) el.textContent = now.context;
  for (const el of document.querySelectorAll('[data-act-caption]')) el.textContent = now.caption;
  if (animate) {
    reveal(document.querySelector('.room-words__pager [data-act-no]'), 'label');
    for (const line of document.querySelectorAll('.room-phone__card :is(.gc-tile__label, .gc-tile__note)')) reveal(line);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-demo-specs]')) el.hidden = el.dataset.demoSpecs !== String(act);
}

function step(by: number): void {
  const to = Math.max(0, Math.min(acts.length - 1, act + by));
  if (to === act) return;
  calls.step++;
  act = to;
  showAct(true);
}

/**
 * A page may ask for an act itself, by number or by name:
 * `document.dispatchEvent(new CustomEvent('room:go', { detail: { index: 3 } }))`.
 */
document.addEventListener('room:go', (event) => {
  const detail = (event as CustomEvent<{ index?: number; id?: string } | null>).detail ?? {};
  const to = detail.id !== undefined ? acts.findIndex((a) => a.id === detail.id) : Number(detail.index);
  if (Number.isInteger(to)) step(to - act);
});

/*
 * The leader line, which the gallery draws: from the component on the phone to the
 * loupe. The kit's part is the label at its end. Here the label sits just past the
 * loupe's end edge, level with the component, when there is room for it.
 */
function leader(): void {
  const svg = document.querySelector<SVGSVGElement>('[data-demo-leader]');
  const note = document.querySelector<HTMLElement>('[data-demo-callout]');
  const stage = svg?.parentElement;
  const cell = document.querySelector<HTMLElement>('.demo-stage__swap');
  const loupe = cell?.querySelector<HTMLElement>('[data-loupe]');
  const phone = document.querySelector<HTMLElement>('.demo-phone');
  if (!svg || !note || !stage || !cell || !loupe || !phone) return;
  const rtl = getComputedStyle(stage).direction === 'rtl';
  const s = stage.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  const p = phone.getBoundingClientRect();
  const u = p.width / 393;
  // Where the loupe rests: its box now may be part way through its slide.
  const top = c.top + (c.height - loupe.offsetHeight) / 2;
  const edge = rtl ? c.right - loupe.offsetWidth : c.left + loupe.offsetWidth;
  const target = { x: rtl ? p.right - 24 * u : p.left + 24 * u, y: p.bottom - 90 * u };
  const near = rtl ? p.right : p.left;
  // Shown to be measured: a label that is put away has no width.
  note.removeAttribute('data-demo-off');
  const wide = note.offsetWidth;
  const gap = 16;
  const beside = Math.abs(near - edge) >= wide + gap + 28 && (rtl ? near < edge : near > edge);
  svg.toggleAttribute('data-demo-off', !beside);
  note.toggleAttribute('data-demo-off', !beside);
  if (!beside) return;
  const y = Math.max(top + 24, Math.min(top + loupe.offsetHeight - 24, target.y));
  const dot = rtl ? edge - gap - wide : edge + gap + wide;
  note.style.left = `${(rtl ? dot : dot - wide) - s.left}px`;
  note.style.top = `${y - s.top}px`;
  const line = svg.querySelector('line');
  const ring = svg.querySelector('circle');
  line?.setAttribute('x1', String(dot - s.left));
  line?.setAttribute('y1', String(y - s.top));
  line?.setAttribute('x2', String(target.x - s.left));
  line?.setAttribute('y2', String(target.y - s.top));
  ring?.setAttribute('cx', String(target.x - s.left));
  ring?.setAttribute('cy', String(target.y - s.top));
}

addEventListener('resize', leader, { passive: true });

/** Apply a choice from the component dock or a Foundation practice control. */
function setDemo(key: string, value: string): void {
  if (key === 'dir') {
    root.dir = value === 'rtl' ? 'rtl' : '';
  } else if (key === 'glass') {
    // The kit's own switch: "solid" swaps the glass for opaque sheets. lens.ts watches it.
    if (value === 'solid') root.dataset.glass = value;
    else delete root.dataset.glass;
  } else if (key === 'redlines') {
    root.dataset.redlines = value === 'on' ? 'on' : 'off';
  } else if (AXES[key]?.includes(value)) {
    // The design system's own axes: its styles and its live views read them off the root.
    if (key === 'theme') stopWipe();
    if (root.dataset[key] !== value) root.dataset[key] = value;
  }
  sync();
}

// A second press can precede the first snapshot's update callback. Toggle the
// requested state and only let the current wipe publish or clear its theme.
let wipe: { transition: ViewTransition; theme: string } | undefined;
function stopWipe(): void {
  if (!wipe) return;
  wipe.transition.skipTransition();
  wipe = undefined;
  root.classList.remove('is-theming');
}

// Settle before Astro takes its own snapshot, even on navigation between the
// toggle press and the browser's first update callback.
function settleWipe(): void {
  if (!wipe) return;
  const { theme } = wipe;
  stopWipe();
  if (root.dataset.theme !== theme) {
    root.dataset.theme = theme;
    sync();
  }
}
onMotionStop(settleWipe);
document.addEventListener('astro:before-preparation', settleWipe);

// Chromium hit-tests a captured page as the root, even with pointer-events
// disabled on the wipe. End the snapshot and let the actual dock button
// finish this press. Keep the native click, including dragging away.
window.addEventListener('pointerdown', (event) => {
  if (!wipe || event.target !== root || !event.isTrusted || !event.isPrimary || event.button !== 0) return;
  settleWipe();
  const hit = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY);
  const control = hit(event)?.closest<HTMLButtonElement>('[data-dock] button:enabled, button[data-toggle="theme"]:enabled');
  if (!control || control.closest('[inert]')) return;
  control.setPointerCapture(event.pointerId);
  const leave = (move: PointerEvent) => {
    if (move.pointerId === event.pointerId && !control.contains(hit(move))) control.releasePointerCapture(move.pointerId);
  };
  control.addEventListener('pointermove', leave);
  control.addEventListener('lostpointercapture', () => control.removeEventListener('pointermove', leave), { once: true });
}, { capture: true });

function flipTheme(origin: Element): void {
  const next = (wipe?.theme ?? root.dataset.theme) === 'dark' ? 'light' : 'dark';
  stopWipe();
  if (next === (root.dataset.theme ?? 'light')) return;
  const apply = () => {
    root.dataset.theme = next;
    sync();
  };
  if (still() || typeof document.startViewTransition !== 'function') {
    apply();
    return;
  }

  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const frames = { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] };

  root.classList.add('is-theming');
  const transition = document.startViewTransition(() => {
    if (wipe?.transition === transition) apply();
  });
  wipe = { transition, theme: next };
  void transition.ready.then(() => {
    if (wipe?.transition !== transition || still()) return;
    root.animate(frames, {
      duration: REVEAL_MS,
      easing: REVEAL_EASE,
      pseudoElement: '::view-transition-new(root)',
    });
  }, () => {}); // A skipped snapshot rejects ready, but its update can still run.
  void transition.finished.then(() => {
    if (wipe?.transition !== transition) return;
    wipe = undefined;
    root.classList.remove('is-theming');
  });
}

// Bound once per visit: the header persists across navigations, and so does this.
document.addEventListener('click', (event) => {
  const setter = event.target instanceof Element ? event.target.closest('[data-demo-set]') : null;
  if (setter) {
    const [key = '', value = ''] = (setter.getAttribute('data-demo-set') ?? '').split(':');
    setDemo(key, value);
    return;
  }
  const stepper = event.target instanceof Element ? event.target.closest<HTMLElement>(`${pagePager} [data-step]`) : null;
  if (stepper) {
    step(Number(stepper.dataset.step));
    return;
  }
  const target = event.target instanceof Element ? event.target.closest('[data-toggle]') : null;
  if (!target) return;
  const kind = target.getAttribute('data-toggle');
  if (kind === 'theme') {
    calls.theme++;
    flipTheme(target);
  } else if (kind === 'redlines') {
    calls.redlines++;
    root.dataset.redlines = root.dataset.redlines === 'on' ? 'off' : 'on';
    sync();
  }
});

// ← and → are the carousel's, as in the gallery: the kit leaves them alone.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  const on = event.target instanceof Element ? event.target : null;
  if (on?.closest('input, textarea, select, [contenteditable], dialog')) return;
  if (!document.querySelector(pagePager)) return;
  const forward = (event.key === 'ArrowRight') !== (getComputedStyle(root).direction === 'rtl');
  step(forward ? 1 : -1);
});

// A client-side navigation replaces the root's attributes; carry the state across.
document.addEventListener('astro:before-swap', (event) => {
  settleWipe();
  const incoming = (event as Event & { newDocument?: Document }).newDocument?.documentElement;
  if (!incoming) return;
  for (const name of ['theme', 'redlines', 'glass', 'face', 'demoAdapt', 'demoTime', 'demoAct', ...Object.keys(AXES)]) {
    const value = root.dataset[name];
    if (value !== undefined) incoming.dataset[name] = value;
  }
  if (root.dir) incoming.dir = root.dir;
});

document.addEventListener('astro:page-load', () => {
  loadActs();
  showAct();
});
document.addEventListener('astro:page-load', sync);
startAdapt();
showAct();
sync();
