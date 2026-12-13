/**
 * Demo stand-in for the gallery's own scripts: theme, redlines, the pager and the leader line.
 * It imitates the behaviour described in CONTRACT.md so the chrome can be exercised.
 * Not part of the kit; never ship it.
 */

import { ACTS } from './lib/acts.ts';
import { artwork } from './lib/artwork.ts';
import { refreshAdapt, startAdapt } from '../chrome/scripts/adapt.ts';
import { refreshLens } from '../chrome/scripts/lens.ts';

const root = document.documentElement;

/**
 * The design system's axes, as attributes on the root: `data-palette`, `data-density` and so
 * on. Its generated styles and its live views read them from there. The first value of each
 * is the default, and is what an absent attribute means. The gallery shows the one palette,
 * the default, so the palette is no axis here. A `data-demo-set="density:compact"`
 * button anywhere on a page sets one, and is marked pressed while its value holds. The same
 * buttons set `dir:rtl`, `glass:solid` and `redlines:on`.
 */
const AXES: Record<string, readonly string[]> = {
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

function sync(): void {
  const dark = root.dataset.theme === 'dark';
  for (const button of document.querySelectorAll('[data-toggle="theme"]')) {
    button.setAttribute('aria-pressed', String(dark));
    const label = button.querySelector('[data-theme-label]');
    if (label) label.textContent = dark ? 'Light' : 'Dark';
    // In the dock the words are its small label's.
    if (button.hasAttribute('data-dock-tip')) button.setAttribute('data-dock-tip', dark ? 'Light' : 'Dark');
  }
  const redlines = root.dataset.redlines === 'on';
  for (const button of document.querySelectorAll('[data-toggle="redlines"]')) {
    button.setAttribute('aria-pressed', String(redlines));
  }
  // Glass adapts to what is behind it by default; ?adapt=off shows it without.
  for (const el of document.querySelectorAll('.gc-masthead, .demo-main')) {
    if (root.dataset.demoAdapt === 'off') el.setAttribute('data-glass-adapt', 'off');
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
    button.setAttribute(radio ? 'aria-checked' : 'aria-pressed', String(state[key] === value));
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

function showAct(): void {
  const steps = [...document.querySelectorAll<HTMLButtonElement>('[data-step]')];
  if (!steps.length) return;
  const now = acts[act] ?? acts[0];
  if (!now) return;
  root.dataset.demoAct = String(act);
  // For the page: which act is up, by name, for its styles and its live views to follow.
  const name = now.id ?? String(act);
  root.dataset.roomAct = name;
  for (const el of document.querySelectorAll<HTMLElement>('[data-follows-act]')) el.dataset.variant = name;
  for (const el of document.querySelectorAll<HTMLElement>('[data-act-only]')) el.hidden = el.dataset.actOnly !== name;
  document.dispatchEvent(new CustomEvent('room:act', { detail: { index: act, id: name, total: acts.length } }));
  for (const el of document.querySelectorAll('[data-act-no]')) el.textContent = String(act + 1).padStart(2, '0');
  for (const el of document.querySelectorAll<HTMLElement>('[data-act-progress]')) el.style.setProperty('--p', String((act + 1) / acts.length));
  for (const el of document.querySelectorAll('[data-act-label], [data-demo-act-label]')) el.textContent = now.label;
  for (const el of document.querySelectorAll('[data-act-context]')) el.textContent = now.context;
  for (const el of document.querySelectorAll('[data-act-caption]')) el.textContent = now.caption;
  for (const el of document.querySelectorAll<HTMLElement>('[data-demo-specs]')) el.hidden = el.dataset.demoSpecs !== String(act);
  for (const step of steps) {
    const to = act + Number(step.dataset.step);
    const off = to < 0 || to >= acts.length;
    // A button that is switched off under the keyboard hands its focus to the other one.
    if (off && step === document.activeElement) step.parentElement?.querySelector<HTMLButtonElement>(`[data-step="${-Number(step.dataset.step)}"]`)?.focus();
    step.disabled = off;
  }
}

function step(by: number): void {
  const to = Math.max(0, Math.min(acts.length - 1, act + by));
  if (to === act) return;
  calls.step++;
  act = to;
  showAct();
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

/** Sandbox controls: glass or solid, reading direction. */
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
    root.dataset[key] = value;
  }
  sync();
}

function flipTheme(origin: Element): void {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  const apply = () => {
    root.dataset.theme = next;
    sync();
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || typeof document.startViewTransition !== 'function') {
    apply();
    return;
  }

  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const frames = { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] };

  root.classList.add('is-theming');
  const transition = document.startViewTransition(apply);
  void transition.ready.then(() => {
    root.animate(frames, {
      duration: REVEAL_MS,
      easing: REVEAL_EASE,
      pseudoElement: '::view-transition-new(root)',
    });
  });
  void transition.finished.finally(() => root.classList.remove('is-theming'));
}

// Bound once per visit: the header persists across navigations, and so does this.
document.addEventListener('click', (event) => {
  const setter = event.target instanceof Element ? event.target.closest('[data-demo-set]') : null;
  if (setter) {
    const [key = '', value = ''] = (setter.getAttribute('data-demo-set') ?? '').split(':');
    setDemo(key, value);
    return;
  }
  const stepper = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-step]') : null;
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
  if (!document.querySelector('[data-step]')) return;
  const forward = (event.key === 'ArrowRight') !== (getComputedStyle(root).direction === 'rtl');
  step(forward ? 1 : -1);
});

// A slider retunes one variable on the root: the kit's own (the text guard), or one of the
// sandbox's that demo.css hands on to the cards (their blur, their frost).
document.addEventListener('input', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.dataset.demoRange) return;
  const unit = input.dataset.demoUnit ?? '';
  root.style.setProperty(input.dataset.demoRange, `${input.value}${unit}`);
  const out = document.querySelector(`[data-demo-readout="${input.dataset.demoRange}"]`);
  if (out) out.textContent = unit ? `${Number(input.value).toFixed(1)} ${unit}` : Number(input.value).toFixed(2);
  // The lens is fitted from the stylesheet's numbers, so it is fitted again.
  refreshLens();
  refreshAdapt();
});

// A client-side navigation replaces the root's attributes; carry the state across.
document.addEventListener('astro:before-swap', (event) => {
  const incoming = (event as Event & { newDocument?: Document }).newDocument?.documentElement;
  if (!incoming) return;
  for (const name of ['theme', 'redlines', 'glass', 'face', 'demoAdapt', 'demoTime', 'demoAct', ...Object.keys(AXES)]) {
    const value = root.dataset[name];
    if (value !== undefined) incoming.dataset[name] = value;
  }
  if (root.dir) incoming.dir = root.dir;
  for (const input of document.querySelectorAll<HTMLInputElement>('[data-demo-range]')) {
    const name = input.dataset.demoRange ?? '';
    const value = root.style.getPropertyValue(name);
    if (value) incoming.style.setProperty(name, value);
  }
});

// Stand-ins for the renders the gallery would mount into each card.
function mountArtwork(): void {
  for (const host of document.querySelectorAll<HTMLElement>('[data-tile-host][data-item]:empty')) host.innerHTML = artwork(host.dataset.item ?? '');
}

document.addEventListener('astro:page-load', mountArtwork);
mountArtwork();

document.addEventListener('astro:page-load', () => {
  loadActs();
  showAct();
});
document.addEventListener('astro:page-load', sync);
startAdapt();
showAct();
sync();
