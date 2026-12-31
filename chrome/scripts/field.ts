/**
 * The search field: the whole collection as a field of cards over the page.
 *
 * Left alone it drifts slowly towards the start of the line. As a query is typed, the
 * cards that no longer match drop away and the rest close up round the best match, down
 * to none. Clearing the query brings them back.
 *
 * The round buttons at the end of the search box narrow the field to one group: the cards
 * that carry its tag. What is typed is then looked for among those. Pressing the chosen
 * one again, or shutting the field, lets the group go.
 *
 * The cards are in the page already (SearchField.astro) and never change order. This
 * script only says which are in, where the track sits, and moves things from where they
 * were to where they are. Nothing runs per frame while it is left alone: the drift is one
 * animation the browser runs by itself, and cards are sent round from one end to the other
 * as others leave the window.
 *
 * It can be taken in hand: the arrow keys walk from card to card, the wheel or a drag
 * pulls the field along, and a field let go of coasts to rest.
 *
 * Hooks: `dialog[data-search-field]` and any number of `[data-search-trigger]` elements.
 */
import { navigate } from 'astro:transitions/client';
import { holdLens, releaseLens } from './lens.ts';
import { glassValues, HOLD, makeGhost, onScreen, SWAP, transitionRunning } from './morph.ts';
import { rank, segments, tagged, type Match, type SearchItem, type Span } from './rank.ts';

/** Drift, in pixels a second. */
const DRIFT = 14;
/** The drift is one long move of this many pixels; cards come round, so it never runs out. */
const FAR = 2_000_000;
/** A card dropping away falls this much of its own height, and one arriving rises this much. */
const DROP = 0.6;
const RISE = 0.35;
/** Queries shorter than this are matched against names only. */
const NAMES_ONLY_UNDER = 3;
/** A fall, as a body falls: distance and fade at each quarter of the time. */
const FALL = [
  [0, 1],
  [0.0625, 1],
  [0.25, 0.9],
  [0.5625, 0.55],
  [1, 0],
] as const;
/** A few results grow to fill the window: up to this many times the usual cell, and this much of the height. */
const GROW = 1.8;
const FILL = 0.86;
/** The field goes round if one round is at least this many windows wide, so a card comes round well out of sight. */
const LOOP = 2.5;
/** Let go of, the field loses the same share of its speed in each moment: about two thirds in this many milliseconds. */
const COAST = 325;
/** A pointer travels this far before it is pulling the field and not pressing a card. */
const SLOP = 6;
/** The large trigger hands over this many header heights down the window, and counts as whole from this much of it in view. */
const LEAD_CLEAR = 1.5;
const LEAD_WHOLE = 0.98;
/** A wheel that counts in lines: this many pixels to a line. */
const LINE = 16;
/** After the wheel, this long before the field drifts again. */
const REST = 1200;
/** Results sit in a block at most this much wider than it is tall. */
const ASPECT = 2.4;
/** The cards wait this long after a key before they move, in milliseconds: a quick run of keys
    is one move, and not a move begun and cut off for every letter. A fast typist leaves about
    120 to 160 between keys, so it is a little more than that. */
const SETTLE = 180;

interface Field {
  dialog: HTMLDialogElement;
  bar: HTMLElement;
  input: HTMLInputElement;
  view: HTMLElement;
  track: HTMLElement;
  empty: HTMLElement;
  status: HTMLElement;
  /** The group buttons, if there are any, the row they stand in, and what the search box says with none chosen. */
  groups: HTMLElement[];
  row: HTMLElement | null;
  placeholder: string;
  cards: HTMLElement[];
  items: SearchItem[];
  index: Map<SearchItem, number>;
  abort: AbortController;
  watcher: IntersectionObserver;
}

let field: Field | undefined;
let opener: HTMLElement | null = null;
/** Watching the large trigger of a page that leads with search, if it has one. */
let lead: { watcher: IntersectionObserver; abort: AbortController } | undefined;
let started = false;
let state: 'closed' | 'open' | 'closing' = 'closed';
let query = '';
/** The tag of the group the field is narrowed to, or nothing. */
let group = '';
let active = -1;
let drift: Animation | undefined;
let moving: Animation[] = [];
/** What each name is marked with now, so that one already right is left alone. */
const marked = new WeakMap<Element, string>();
let resume = 0;
let shut = 0;
/** The wait after a key, while what is typed has yet to be searched for. */
let typing = 0;
/** The search box opening out of its trigger, or folding back: its animations and the trigger's still face. */
let morphing: Animation[] = [];
let ghost: HTMLElement | null = null;
/** The arrow keys are moving from card to card, so left and right are theirs and not the caret's. */
let walking = false;
/** The pointer is over the cards. */
let hover = false;
/** The frame request of a field that is coasting. */
let coasting = 0;
/** The track following the arrow keys. */
let sliding: Animation | undefined;
/** A press that may become, or has become, a pull on the field. */
let drag: { id: number; x: number; y: number; at: number; speed: number; on: boolean } | undefined;
/** The press just ended was a pull, so the click that follows it is not one. */
let dragged = false;
/**
 * The round the cards go in, when there are enough of them: how long it is, where the
 * track's own edge is on screen when it has not moved, and where each card's middle is
 * along it. Measured when the cards are laid out, so that moving the field is arithmetic.
 */
let loop: { period: number; origin: number; middle: number; mids: number[]; turns: number[] } | undefined;

function calm(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
}

function editable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'));
}

/** "0.64s" or "640ms", as milliseconds. */
function time(el: Element, name: string): number {
  const text = getComputedStyle(el).getPropertyValue(name).trim();
  const value = parseFloat(text);
  if (!Number.isFinite(value)) return 0;
  return text.endsWith('ms') ? value : value * 1000;
}

function curve(el: Element): string {
  return getComputedStyle(el).getPropertyValue('--chrome-search-ease').trim() || 'ease-out';
}

function animate(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation {
  let animation: Animation;
  try {
    animation = el.animate(keyframes, options);
  } catch {
    // An easing the engine can't parse: keep the motion, lose the curve.
    animation = el.animate(keyframes, { ...options, easing: 'ease-out' });
  }
  moving.push(animation);
  return animation;
}

// -------------------------------------------------------------------- drift

/** Where the track is now, whatever is moving it. */
function trackX(f: Field): number {
  return parseFloat(getComputedStyle(f.track).translate) || 0;
}

function stopDrift(f: Field): void {
  clearTimeout(resume);
  if (!drift) return;
  const x = trackX(f);
  drift.cancel();
  drift = undefined;
  f.track.style.setProperty('--chrome-field-x', `${x}px`);
}

/** Start drifting from where the track is. Gathers speed; it has weight. */
function startDrift(f: Field): void {
  clearTimeout(resume);
  if (drift || !loop || calm() || query || state !== 'open' || walking || hover || coasting || drag?.on) return;
  const x = trackX(f);
  const towards = getComputedStyle(f.dialog).direction === 'rtl' ? 1 : -1;
  drift = f.track.animate({ translate: [`${x}px 0`, `${x + towards * FAR}px 0`] }, { duration: (FAR / DRIFT) * 1000, easing: 'linear', fill: 'forwards' });
  ease(drift, 0, 1);
}

/** Take an animation's speed from one rate to another over a moment, not at once. */
function ease(animation: Animation, from: number, to: number): void {
  const start = performance.now();
  const length = 900;
  animation.playbackRate = from;
  const step = (now: number): void => {
    if (animation !== drift) return;
    const t = Math.min(1, (now - start) / length);
    animation.playbackRate = from + (to - from) * (t * t * (3 - 2 * t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * Send each card round so that it is within half a round of the middle of the window,
 * with the track at `x`. There are then always cards waiting on both sides, whichever way
 * the field is going, and a card changes side only when it is far out of sight.
 */
function wrapAll(f: Field, x: number): void {
  if (!loop) return;
  const { period, origin, middle, mids, turns } = loop;
  for (let n = 0; n < mids.length; n++) {
    const turn = Math.round((middle - (origin + x + (mids[n] ?? 0))) / period);
    if (turn === turns[n]) continue;
    turns[n] = turn;
    if (turn) f.cards[n]?.style.setProperty('--chrome-field-wrap', String(turn));
    else f.cards[n]?.style.removeProperty('--chrome-field-wrap');
  }
}

// ------------------------------------------------------------------ in hand

/**
 * The field is being pulled along by hand, so the arrow keys' walk is over. With nothing
 * typed, the ring was only ever theirs, and it would be carried out of sight: it goes.
 */
function grip(f: Field): void {
  hold(f);
  if (!walking) return;
  walking = false;
  if (!query) setActive(f, -1);
}

/** Take hold of the field: whatever was moving it stops where it is. */
function hold(f: Field): void {
  stopDrift(f);
  cancelAnimationFrame(coasting);
  coasting = 0;
  if (!sliding) return;
  const x = trackX(f);
  sliding.cancel();
  sliding = undefined;
  f.track.style.setProperty('--chrome-field-x', `${x}px`);
  wrapAll(f, x);
}

/** Move the track by `dx`, as far as it will go. False if it is at its end. */
function nudge(f: Field, dx: number): boolean {
  let by = dx;
  if (!loop) {
    // A line of results has ends, and stays in the middle if it all fits.
    const frame = f.view.getBoundingClientRect();
    const laid = f.track.getBoundingClientRect();
    if (laid.width <= frame.width) return false;
    by = Math.min(frame.left - laid.left, Math.max(frame.right - laid.right, dx));
  }
  if (!by) return false;
  const x = trackX(f) + by;
  f.track.style.setProperty('--chrome-field-x', `${x}px`);
  wrapAll(f, x);
  return true;
}

/** Let go of the field at `speed` pixels a millisecond: it runs on, slowing, and is caught. */
function coast(f: Field, speed: number): void {
  cancelAnimationFrame(coasting);
  coasting = 0;
  if (calm() || Math.abs(speed) < 0.05) {
    startDrift(f);
    return;
  }
  let last = performance.now();
  let v = speed;
  const step = (now: number): void => {
    const dt = Math.min(64, now - last);
    last = now;
    const kept = Math.exp(-dt / COAST);
    const went = nudge(f, v * COAST * (1 - kept));
    v *= kept;
    if (went && Math.abs(v) > 0.02) {
      coasting = requestAnimationFrame(step);
    } else {
      coasting = 0;
      startDrift(f);
    }
  };
  coasting = requestAnimationFrame(step);
}

/** Bring a card wholly into the window, the field moving under it with weight. */
function reveal(f: Field, card: HTMLElement): void {
  const frame = f.view.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const room = parseFloat(getComputedStyle(f.track).columnGap) || 0;
  let shift = 0;
  if (box.left < frame.left + room) shift = frame.left + room - box.left;
  else if (box.right > frame.right - room) shift = frame.right - room - box.right;
  if (!loop) {
    const laid = f.track.getBoundingClientRect();
    if (laid.width <= frame.width) return;
    shift = Math.min(frame.left - laid.left, Math.max(frame.right - laid.right, shift));
  }
  if (Math.abs(shift) < 1) return;
  const from = trackX(f);
  const to = from + shift;
  sliding?.cancel();
  sliding = undefined;
  f.track.style.setProperty('--chrome-field-x', `${to}px`);
  wrapAll(f, to);
  if (calm()) return;
  const slide = f.track.animate({ translate: [`${from}px 0`, `${to}px 0`] }, { duration: time(f.dialog, '--chrome-search-dur'), easing: curve(f.dialog) });
  sliding = slide;
  const done = (): void => {
    if (sliding === slide) sliding = undefined;
  };
  void slide.finished.then(done, done);
}

/**
 * Move the ring from card to card with an arrow key, by where the cards are on screen:
 * the nearest one in that direction that lines up with this one. With no ring yet, it
 * starts on the first whole card in view, where reading starts.
 */
function walk(f: Field, key: string): void {
  const boxes: [number, DOMRect][] = [];
  f.cards.forEach((card, n) => {
    if (!card.hidden && !card.hasAttribute('data-leaving')) boxes.push([n, card.getBoundingClientRect()]);
  });
  if (!boxes.length) return;
  hold(f);
  walking = true;
  const here = boxes.find(([n]) => n === active)?.[1];
  let next = -1;
  let least = Infinity;
  if (!here) {
    const frame = f.view.getBoundingClientRect();
    const rtl = getComputedStyle(f.dialog).direction === 'rtl';
    for (const [n, box] of boxes) {
      if (box.left < frame.left || box.right > frame.right) continue;
      const far = Math.hypot(rtl ? frame.right - box.right : box.left - frame.left, box.top - frame.top);
      if (far < least) [least, next] = [far, n];
    }
    if (next < 0) next = boxes[0]?.[0] ?? -1;
  } else {
    const across = key === 'ArrowLeft' || key === 'ArrowRight';
    const on = key === 'ArrowRight' || key === 'ArrowDown';
    for (const [n, box] of boxes) {
      if (n === active) continue;
      const ahead = across ? (on ? box.left - here.right : here.left - box.right) : on ? box.top - here.bottom : here.top - box.bottom;
      if (ahead < -1) continue;
      const shared = across ? Math.min(box.bottom, here.bottom) - Math.max(box.top, here.top) : Math.min(box.right, here.right) - Math.max(box.left, here.left);
      if (shared <= 1) continue;
      const aside = across ? Math.abs(box.top + box.height / 2 - here.top - here.height / 2) : Math.abs(box.left + box.width / 2 - here.left - here.width / 2);
      const far = ahead + aside / 100;
      if (far < least) [least, next] = [far, n];
    }
  }
  const card = f.cards[next];
  if (!card) return;
  setActive(f, next);
  reveal(f, card);
}

// ------------------------------------------------------------------ results

function mark(label: Element, name: string, spans: readonly Span[]): void {
  // Most names are marked as they were: a letter typed changes a few of them.
  const key = spans.length ? JSON.stringify(spans) : '';
  if ((marked.get(label) ?? '') === key) return;
  marked.set(label, key);
  label.textContent = '';
  for (const part of segments(name, spans)) {
    if (!part.hit) {
      label.append(part.text);
      continue;
    }
    const hit = document.createElement('mark');
    hit.textContent = part.text;
    label.append(hit);
  }
}

/**
 * What a query finds. A letter or two is matched against names only: nearly everything
 * has an "s" somewhere in its description, and a field where nothing drops says nothing.
 * From the third letter on, descriptions count too, and always if no name matches.
 */
function found(text: string, items: SearchItem[]): Match[] {
  const all = rank(text, items);
  if (text.length >= NAMES_ONLY_UNDER) return all;
  const named = all.filter((match) => match.tier < 3);
  return named.length ? named : all;
}

/** Put a card that was lifted off the grid back on it. Its other inline styles are not ours. */
function unpin(card: HTMLElement): void {
  for (const name of ['left', 'top', 'width', 'height']) card.style.removeProperty(name);
}

function setActive(f: Field, next: number): void {
  if (active >= 0) f.cards[active]?.setAttribute('aria-selected', 'false');
  active = next;
  const card = next >= 0 ? f.cards[next] : undefined;
  if (card) {
    card.setAttribute('aria-selected', 'true');
    f.input.setAttribute('aria-activedescendant', card.id);
  } else {
    f.input.removeAttribute('aria-activedescendant');
  }
}

/**
 * Show the cards that match what is typed, moving everything from where it was. This is
 * the whole of the search: which cards are in, how many rows they take, where the track
 * sits, and one move from the old picture to the new one.
 */
function apply(f: Field, move: boolean): void {
  // A group with nothing typed is everything in it, closed up as results are.
  const pool = group ? tagged(f.items, group) : f.items;
  const matches = query ? found(query, pool) : group ? rank('', pool) : undefined;
  const keep = new Map<number, Match>();
  for (const match of matches ?? []) keep.set(f.index.get(match.item) ?? -1, match);
  // The best match is of what was typed: with nothing typed there is none.
  const best = query ? (matches?.find((match) => match.item.href)?.item ?? matches?.[0]?.item) : undefined;
  const frame = f.view.getBoundingClientRect();
  const seen = (box: DOMRect | undefined): boolean => box !== undefined && box.right > frame.left - box.width && box.left < frame.right + box.width;
  move &&= !calm();
  walking = false;

  // Where everything is now, mid-move or not.
  const before = new Map<HTMLElement, { box: DOMRect; left: number; top: number; width: number; height: number; faded: number }>();
  if (move) {
    // With the last move over, every card showing is all there: nothing to read.
    const settled = moving.every((animation) => animation.playState === 'finished' || animation.playState === 'idle');
    for (const card of f.cards) {
      if (card.hidden) continue;
      before.set(card, { box: card.getBoundingClientRect(), left: card.offsetLeft, top: card.offsetTop, width: card.offsetWidth, height: card.offsetHeight, faded: settled ? 1 : Number(getComputedStyle(card).getPropertyValue('--chrome-field-in')) });
    }
  }
  const cell = (): number => parseFloat(getComputedStyle(f.track).getPropertyValue('--chrome-field-size')) || 0;
  const sizeBefore = cell();
  hold(f);
  loop = undefined;
  for (const animation of moving) animation.cancel();
  moving = [];

  // The new picture.
  const leaving: HTMLElement[] = [];
  const arriving: HTMLElement[] = [];
  let cells = 0;
  let tallest = 1;
  f.cards.forEach((card, n) => {
    const match = keep.get(n);
    const wanted = !matches || !!match;
    const was = before.get(card);
    card.style.removeProperty('--chrome-field-wrap');
    const label = card.querySelector('[data-tile-label]');
    const item = f.items[n]!;
    if (label) mark(label, item.name, match?.spans ?? []);
    // A real href keeps clicks, keyboard activation and opening in another tab in sync.
    if (item.specHref && item.href) {
      const href = match?.specHref ?? item.href;
      if (card.getAttribute('href') !== href) {
        card.setAttribute('href', href);
        const note = card.querySelector('.gc-tile__note')!;
        note.toggleAttribute('data-reference', !!match?.specHref);
        note.textContent = match?.specHref ? 'Written spec' : item.note ?? item.summary;
      }
    }
    if (wanted) {
      if (card.hidden || card.hasAttribute('data-leaving')) arriving.push(card);
      card.hidden = false;
      card.removeAttribute('data-leaving');
      unpin(card);
      const wide = card.classList.contains('gc-tile--2x1') || card.classList.contains('gc-tile--2x2');
      const tall = card.classList.contains('gc-tile--1x2') || card.classList.contains('gc-tile--2x2');
      cells += (wide ? 2 : 1) * (tall ? 2 : 1);
      if (tall) tallest = 2;
    } else if (was && seen(was.box)) {
      // Lifted off the grid where it stood, to fall from there.
      card.setAttribute('data-leaving', '');
      Object.assign(card.style, { left: `${was.left}px`, top: `${was.top}px`, width: `${was.width}px`, height: `${was.height}px` });
      leaving.push(card);
    } else {
      card.hidden = true;
      card.removeAttribute('data-leaving');
      unpin(card);
    }
  });

  // With a query, as many rows as make a block of the results, not a single long line.
  const most = Number(getComputedStyle(f.dialog).getPropertyValue('--chrome-field-rows')) || 3;
  // The block is as wide for its height as the window is, and no wider than ASPECT: a tall
  // window stacks its results where a wide one sets them side by side.
  const aspect = Math.min(ASPECT, frame.width / Math.max(1, frame.height));
  let rows = matches ? Math.min(most, Math.max(tallest, Math.round(Math.sqrt(cells / aspect)))) : most;
  if (matches) f.track.style.setProperty('--chrome-field-rows-now', String(rows));
  else f.track.style.removeProperty('--chrome-field-rows-now');

  // A few results get larger cells, as large as lets the block fit the window. The cells
  // themselves grow, so a render is laid out again at its new size and nothing is stretched.
  f.track.style.removeProperty('--chrome-field-size');
  const usual = cell();
  let size = usual;
  if (matches && cells) {
    const trackStyle = getComputedStyle(f.track);
    const gap = parseFloat(trackStyle.columnGap) || 0;
    const pad = parseFloat(trackStyle.paddingInlineStart) || 0;
    // A row nothing reached is not kept: the block would sit off the middle by half of it.
    let low = 0;
    for (const card of f.cards) if (!card.hidden && !card.hasAttribute('data-leaving')) low = Math.max(low, card.offsetTop + card.offsetHeight);
    const reached = Math.max(1, Math.round((low + gap) / (usual + gap)));
    if (reached < rows) {
      rows = reached;
      f.track.style.setProperty('--chrome-field-rows-now', String(rows));
    }
    // Counted from the cards that are staying: one on its way out still hangs from the track.
    let [first, last] = [Infinity, -Infinity];
    for (const card of f.cards) {
      if (card.hidden || card.hasAttribute('data-leaving')) continue;
      first = Math.min(first, card.offsetLeft);
      last = Math.max(last, card.offsetLeft + card.offsetWidth);
    }
    const columns = Math.max(1, Math.round((last - first + gap) / (usual + gap)));
    const wide = (frame.width - 2 * pad - (columns - 1) * gap) / columns;
    const high = (frame.height * FILL - (rows - 1) * gap) / rows;
    size = Math.max(usual, Math.min(usual * GROW, wide, high));
  }
  if (size !== usual) f.track.style.setProperty('--chrome-field-size', `${size}px`);

  // Where the track sits: results in the middle, or the best match in the middle if they
  // run past the window. With no query it stays where it was, within its ends. Worked out
  // from where things are on screen, so it reads the same in either direction.
  const laid = f.track.getBoundingClientRect();
  const target = best ? f.cards[f.index.get(best) ?? -1] : undefined;
  const middle = frame.left + frame.width / 2;
  let shift = 0;
  if (laid.width <= frame.width) {
    shift = middle - (laid.left + laid.width / 2);
  } else {
    if (matches && target) {
      const box = target.getBoundingClientRect();
      shift = middle - (box.left + box.width / 2);
    }
    shift = Math.min(frame.left - laid.left, Math.max(frame.right - laid.right, shift));
  }
  const x = trackX(f) + shift;
  f.track.style.setProperty('--chrome-field-x', `${x}px`);

  // With nothing typed the cards go round, if a round is long enough for it not to show:
  // the whole collection, or a group with that many in it.
  if (!query) {
    // With a group, cards on their way out still hang from the track where they stood, far
    // along it, and would be counted in how far it scrolls: its own width leaves them out.
    const length = matches ? f.track.offsetWidth : f.track.scrollWidth;
    const period = length - (parseFloat(getComputedStyle(f.track).paddingInlineStart) || 0);
    if (period >= frame.width * LOOP) {
      loop = { period, origin: laid.left + shift - x, middle, mids: f.cards.map((card) => card.offsetLeft + card.offsetWidth / 2), turns: f.cards.map(() => 0) };
      // The cards read this one, so it is only written when it has changed.
      if (f.track.style.getPropertyValue('--chrome-field-period') !== `${period}px`) f.track.style.setProperty('--chrome-field-period', `${period}px`);
      wrapAll(f, x);
    }
  }

  setActive(f, matches && best ? (f.index.get(best) ?? -1) : -1);
  const count = matches ? matches.length : f.cards.length;
  f.empty.hidden = count > 0;
  const nothing = query ? (f.dialog.dataset.emptyText ?? '').replace('{q}', query) : (f.groups.find((button) => button.dataset.fieldGroup === group)?.dataset.emptyText ?? '');
  f.empty.textContent = count ? '' : nothing;
  f.status.textContent = count ? (count === 1 ? (f.dialog.dataset.countOne ?? '') : (f.dialog.dataset.countMany ?? '').replace('{n}', String(count))) : f.empty.textContent;

  if (!move) {
    for (const card of leaving) {
      card.hidden = true;
      card.removeAttribute('data-leaving');
      unpin(card);
    }
    return;
  }

  // If the cells are changing size, the layout itself moves during the move. Each card's
  // start is then worked out against the new arrangement at the old size, and the size and
  // the cards run on the same clock, so every corner still travels in a straight line.
  const resizing = Math.abs(sizeBefore - size) > 0.5;
  const mid = new Map<HTMLElement, DOMRect>();
  if (resizing) {
    f.track.style.setProperty('--chrome-field-size', `${sizeBefore}px`);
    for (const card of f.cards) if (!card.hidden) mid.set(card, card.getBoundingClientRect());
    if (size !== usual) f.track.style.setProperty('--chrome-field-size', `${size}px`);
    else f.track.style.removeProperty('--chrome-field-size');
  }
  // Where everything ends up, read before anything starts to move.
  const after = new Map<HTMLElement, DOMRect>();
  for (const card of f.cards) if (!card.hidden) after.set(card, card.getBoundingClientRect());

  // One move, on one clock, from the old picture to the new.
  const duration = time(f.dialog, '--chrome-search-dur');
  const easing = curve(f.dialog);
  const timing: KeyframeAnimationOptions = { duration, easing, fill: 'backwards' };
  const coming = new Set(arriving);
  const going = new Set(leaving);
  if (resizing) {
    animate(f.track, [{ '--chrome-field-size': `${sizeBefore}px` }, { '--chrome-field-size': `${size}px` }], timing);
  }
  for (const card of f.cards) {
    if (card.hidden) continue;
    const was = before.get(card);
    const now = after.get(card);
    if (!now) continue;
    const from = mid.get(card) ?? now;
    if (!seen(was?.box) && !seen(now)) {
      if (going.has(card)) card.hidden = true;
      continue;
    }
    if (going.has(card) && was) {
      // It falls as a body falls: slowly at first, then away, fading as it goes.
      const dx = was.box.left - from.left;
      const dy = was.box.top - from.top;
      const fall = animate(
        card,
        FALL.map(([far, there]) => ({ transform: `translate(${dx}px, ${dy + was.height * DROP * far}px)`, '--chrome-field-in': was.faded * there })),
        { duration: duration * 0.75, easing: 'linear', fill: 'both' },
      );
      // It hangs from the track, which is moving as the cells resize: take that back out.
      if (resizing) animate(card, [{ transform: 'translate(0, 0)' }, { transform: `translate(${from.left - now.left}px, ${from.top - now.top}px)` }], { ...timing, fill: 'both', composite: 'add' });
      void fall.finished.then(
        () => {
          if (!card.hasAttribute('data-leaving')) return;
          card.hidden = true;
          card.removeAttribute('data-leaving');
          unpin(card);
          // Gone: nothing is left holding it where it fell.
          for (const animation of card.getAnimations()) animation.cancel();
        },
        () => {},
      );
    } else if (coming.has(card) && !was) {
      animate(card, [{ transform: `translate(0, ${now.height * RISE}px)`, '--chrome-field-in': 0 }, { transform: 'translate(0, 0)', '--chrome-field-in': 1 }], timing);
    } else if (was) {
      const dx = was.box.left - from.left;
      const dy = was.box.top - from.top;
      // A card that is all there only travels, which the compositor does alone; one that
      // is where it will be has nothing to do at all.
      if (was.faded < 1) animate(card, [{ transform: `translate(${dx}px, ${dy}px)`, '--chrome-field-in': was.faded }, { transform: 'translate(0, 0)', '--chrome-field-in': 1 }], timing);
      else if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) animate(card, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], timing);
    }
  }
  // The words wait for the last cards to go.
  if (!f.empty.hidden) animate(f.empty, [{ opacity: 0, translate: `0 ${f.empty.offsetHeight * RISE}px` }, { opacity: 1, translate: '0 0' }], { ...timing, delay: duration / 2 });
  if (!query) resume = setTimeout(() => startDrift(f), duration);
}

/** Narrow the field to the group with this tag, or to none, and say so on the buttons and in the search box. */
function setGroup(f: Field, tag: string): void {
  group = tag;
  let chosen: HTMLElement | undefined;
  for (const button of f.groups) {
    const on = tag !== '' && button.dataset.fieldGroup === tag;
    button.setAttribute('aria-pressed', String(on));
    if (on) chosen = button;
  }
  const says = chosen?.dataset.placeholder ?? f.placeholder;
  f.input.placeholder = says;
  f.input.setAttribute('aria-label', says);
}

// ------------------------------------------------------------ open and shut

function triggers(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-search-trigger]')];
}

const large = (trigger: HTMLElement): boolean => trigger.dataset.size === 'lg';
const inHeader = (trigger: HTMLElement): boolean => Boolean(trigger.closest('.gc-masthead'));

/** A trigger that has stood down for the other is not where search opens from. */
function stoodDown(trigger: HTMLElement): boolean {
  const way = document.documentElement.dataset.searchLead;
  return large(trigger) ? way === 'past' : way === 'in' && inHeader(trigger);
}

function unwatchLead(): void {
  lead?.watcher.disconnect();
  lead?.abort.abort();
  lead = undefined;
  delete document.documentElement.dataset.searchLead;
}

/**
 * One way into search at a time. A page that leads with search has a large trigger in it
 * as well as the header's. The header's stands down while the large one is in view, and
 * the large one when it has gone up under the header (styles/chrome.css moves them): this
 * only says which, on the root, when the large one crosses a line. Nothing runs on scroll.
 */
function watchLead(): void {
  unwatchLead();
  const header = document.querySelector<HTMLElement>('.gc-masthead');
  const leads = triggers().filter((trigger) => large(trigger) && !inHeader(trigger));
  if (!header || !leads.length || !triggers().some(inHeader)) return;
  const root = document.documentElement;
  const where = new Map<Element, 'in' | 'past' | 'ahead'>();
  const abort = new AbortController();
  const say = (): void => {
    const all = [...where.values()];
    const way = all.includes('in') ? 'in' : all.includes('past') ? 'past' : 'ahead';
    if (root.dataset.searchLead === way) return;
    // The one going keeps nothing: if it held the focus, the one coming takes it.
    const held = document.activeElement instanceof HTMLElement && document.activeElement.matches('[data-search-trigger]') ? document.activeElement : null;
    root.dataset.searchLead = way;
    if (held && stoodDown(held)) triggers().find((trigger) => (large(held) ? inHeader(trigger) : large(trigger) && where.get(trigger) === 'in'))?.focus({ preventScroll: true });
  };
  const build = (): IntersectionObserver => {
    // The line is a little below the header, so the large one has gone before it gets there.
    const line = Math.round(header.offsetHeight * LEAD_CLEAR);
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const box = entry.boundingClientRect;
          const top = entry.rootBounds?.top ?? line;
          // Whole and clear of the header, or at least half way in from the bottom: in view.
          const whole = entry.intersectionRatio >= LEAD_WHOLE;
          const past = box.height > 0 && box.top < top;
          where.set(entry.target, whole ? 'in' : past ? 'past' : entry.intersectionRatio >= 0.5 ? 'in' : 'ahead');
        }
        say();
      },
      { rootMargin: `-${line}px 0px 0px 0px`, threshold: [0, 0.5, LEAD_WHOLE] },
    );
    for (const trigger of leads) watcher.observe(trigger);
    return watcher;
  };
  const made = { watcher: build(), abort };
  lead = made;
  // The header's height is a token, and a token can change with the window.
  addEventListener(
    'resize',
    () => {
      made.watcher.disconnect();
      made.watcher = build();
    },
    { signal: abort.signal, passive: true },
  );
}

function endBar(f: Field): void {
  for (const animation of morphing) animation.cancel();
  morphing = [];
  ghost?.remove();
  ghost = null;
  releaseLens(f.bar);
}

/**
 * Grow the search box out of the trigger, or fold it back into it. Real geometry moves and
 * not a scale, so the rim stays a hairline and the ends stay round; the trigger's face
 * goes before the box's own shows, so two are never read at once.
 */
function morphBar(f: Field, source: HTMLElement, opening: boolean, duration: number): void {
  endBar(f);
  const small = source.getBoundingClientRect();
  const large = f.bar.getBoundingClientRect();
  const radius = (el: Element, box: DOMRect): number => Math.min(parseFloat(getComputedStyle(el).borderStartStartRadius) || 0, box.height / 2);
  const closed: Keyframe = {
    translate: `${small.left + small.width / 2 - (large.left + large.width / 2)}px ${small.top - large.top}px`,
    inlineSize: `${small.width}px`,
    blockSize: `${small.height}px`,
    borderRadius: `${radius(source, small)}px`,
    ...glassValues(source),
  };
  const opened: Keyframe = {
    translate: '0px 0px',
    inlineSize: `${large.width}px`,
    blockSize: `${large.height}px`,
    borderRadius: `${radius(f.bar, large)}px`,
    ...glassValues(f.bar),
  };
  holdLens(f.bar);
  // The trigger's face rides on the glass, at the end it reads from: the box has some way
  // to travel, and a face left behind would be read apart from its glass.
  const face0 = makeGhost(f.bar, source, new DOMRect(0, 0, small.width, small.height));
  if (getComputedStyle(f.bar).direction === 'rtl') Object.assign(face0.style, { left: 'auto', right: '0px' });
  ghost = face0;
  const timing: KeyframeAnimationOptions = { duration, fill: 'both' };
  const easing = curve(f.dialog);
  const face = opening ? [{ opacity: 0 }, { opacity: 0, offset: SWAP }, { opacity: 1, offset: 0.5 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: SWAP }, { opacity: 0 }];
  const run = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation => {
    try {
      return el.animate(keyframes, options);
    } catch {
      return el.animate(
        keyframes.map(({ easing: _, ...rest }) => rest),
        { ...options, easing: 'ease-out' },
      );
    }
  };
  morphing = [
    // Closing, the glass waits a beat for its contents to go: the curve is fastest at the
    // start, and would otherwise cut through the text.
    opening ? run(f.bar, [closed, opened], { ...timing, easing }) : run(f.bar, [{ ...opened, easing: 'linear' }, { ...opened, offset: HOLD, easing }, closed], timing),
    run(face0, opening ? [{ opacity: 1 }, { opacity: 0, offset: SWAP }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }], timing),
    ...[...f.bar.children].filter((part) => part !== face0).map((part) => run(part, face, timing)),
    ...slideGroups(f, small, opening, { ...timing, easing }),
  ];
}

/**
 * The group buttons come out of the search box as it opens and go back into it as it
 * shuts: the row as one piece, between where it lies wholly under the box and its own
 * place, on the box's clock. `box` is where the search box starts from, or ends up. The
 * row fades as it passes under the box, so it is hardly read through the box's glass.
 */
function slideGroups(f: Field, box: DOMRect, opening: boolean, timing: KeyframeAnimationOptions): Animation[] {
  const row = f.row;
  if (!row) return [];
  const at = row.getBoundingClientRect();
  // As near its own place as lies under the box; in the box's middle if the box is the shorter.
  const under = at.width >= box.width ? box.left + (box.width - at.width) / 2 : Math.min(box.right - at.width, Math.max(box.left, at.left));
  const dx = under - at.left;
  const dy = box.top + box.height / 2 - (at.top + at.height / 2);
  const tucked = { translate: `${dx}px ${dy}px`, opacity: 0 };
  const out = { translate: '0px 0px', opacity: 1 };
  const keyframes = opening ? [tucked, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.8 }, out] : [out, { opacity: 0, offset: 0.4 }, tucked];
  try {
    return [row.animate(keyframes, timing)];
  } catch {
    // An easing the engine can't parse: keep the motion, lose the curve.
    return [row.animate(keyframes, { ...timing, easing: 'ease-out' })];
  }
}

/** A trigger the search box now sits over has become it, like the one it opened from. */
function coverTriggers(f: Field): void {
  const bar = f.bar.getBoundingClientRect();
  for (const trigger of triggers()) {
    const box = trigger.getBoundingClientRect();
    const under = box.right > bar.left && box.left < bar.right && box.bottom > bar.top && box.top < bar.bottom;
    if (trigger === opener || under) trigger.setAttribute('data-search-open', '');
  }
}

/** A visit can remember a position without keeping any nodes from the old page.
 * Anchor to the chosen tile, since resizing can change how many rows fit. */
export interface FieldPosition {
  href: string;
  text: string;
  group: string;
  center: number;
  walking: boolean;
  lead: boolean;
  caret: [number, number];
}

export function fieldPosition(href: string): FieldPosition | undefined {
  const f = field;
  if (!f || state !== 'open') return;
  const card = f.cards.find(el => el.getAttribute('href') === href);
  if (!card || card.hidden || card.hasAttribute('data-leaving')) return;
  hold(f);
  const box = card.getBoundingClientRect();
  const center = (box.left + box.width / 2) / innerWidth;
  return {
    href, text: f.input.value, group,
    center: onScreen(card) ? center : 0.5,
    walking, lead: !!opener && large(opener),
    caret: [f.input.selectionStart ?? 0, f.input.selectionEnd ?? 0],
  };
}

/** Lay out a remembered field. The host can display it inert for an animation
 * before opening the actual modal, without taking focus or starting the drift. */
export function placeField(position: FieldPosition): HTMLElement | undefined {
  const f = field;
  if (!f) return;
  f.input.value = position.text;
  query = position.text.trim();
  setGroup(f, position.group);
  f.track.style.removeProperty('--chrome-field-x');
  apply(f, false);
  // The query can select a different destination on the same tile.
  const index = f.cards.findIndex(el => el.getAttribute('href') === position.href);
  const card = f.cards[index];
  if (!card || card.hidden) return;
  const b = card.getBoundingClientRect();
  nudge(f, innerWidth * position.center - b.left - b.width / 2);
  setActive(f, index);
  walking = position.walking;
  f.input.setSelectionRange(...position.caret);
  return card;
}

/** The persistent search dialog only needs its card DOM after the first opening. */
function materialize(f: Field): void {
  if (f.cards.length) return;
  const template = f.track.querySelector<HTMLTemplateElement>('[data-field-tile]');
  if (!template) return;
  const batch = document.createDocumentFragment();
  for (const [i, item] of f.items.entries()) {
    const el = template.content.firstElementChild!.cloneNode(true) as HTMLAnchorElement;
    el.id = 'gc-field-' + i;
    el.dataset.index = String(i);
    if (item.href) el.setAttribute('href', item.href);
    else { el.removeAttribute('href'); el.setAttribute('aria-disabled', 'true'); }
    el.classList.replace('gc-tile--1x1', 'gc-tile--' + (item.size ?? '1x1'));
    el.querySelector<HTMLElement>('[data-tile-host]')!.dataset.item = item.name;
    el.querySelector('[data-tile-label]')!.textContent = item.name;
    const note = el.querySelector('.gc-tile__note')!;
    note.textContent = item.note ?? item.summary;
    if (item.compactNote) {
      const short = document.createElement('span');
      short.className = 'gc-tile__note gc-tile__note--compact';
      short.textContent = item.compactNote;
      note.after(short);
    }
    f.cards.push(el);
    batch.append(el);
    f.watcher.observe(el);
  }
  f.track.append(batch);
  f.dialog.dispatchEvent(new CustomEvent('field:cards', { bubbles: true }));
}

export function openField(source?: HTMLElement | null, position?: FieldPosition, initialGroup = ''): void {
  const f = field;
  if (!f || state !== 'closed') return;
  f.dialog.dispatchEvent(new CustomEvent('field:opening', { bubbles: true }));
  if (f.dialog.closest('[inert]')) return;
  materialize(f);
  clearTimeout(shut);
  // A keyboard shortcut opens it from the first trigger on screen.
  const saved = position && triggers().find(trigger => large(trigger) === position.lead && onScreen(trigger));
  opener = source ?? saved ?? triggers().find((trigger) => onScreen(trigger) && !stoodDown(trigger)) ?? null;
  const from = opener && onScreen(opener) ? opener : null;
  // The field opens out of its trigger, so it is the same glass: light or dark as the
  // trigger is now, and it stays that way while it is open. The cards are solid, on the
  // page's own ground, so they keep the page's own scheme whatever the glass wears.
  const scheme = from?.getAttribute('data-glass-scheme');
  if (scheme) {
    const pinned = document.documentElement.dataset.chromeTheme ?? document.documentElement.dataset.theme;
    f.dialog.setAttribute('data-glass-scheme', scheme);
    f.view.setAttribute('data-glass-scheme', pinned === 'dark' ? 'dark' : 'light');
  } else {
    f.dialog.removeAttribute('data-glass-scheme');
    f.view.removeAttribute('data-glass-scheme');
  }

  f.input.value = '';
  query = '';
  // Narrow before the first layout so a browse action never flashes unrelated cards.
  setGroup(f, f.groups.some(button => button.dataset.fieldGroup === initialGroup) ? initialGroup : '');
  clearTimeout(typing);
  typing = 0;
  f.dialog.showModal();
  state = 'open';
  if (!position || !placeField(position)) {
    f.track.style.removeProperty('--chrome-field-x');
    apply(f, false);
  }
  for (const trigger of triggers()) trigger.setAttribute('aria-expanded', 'true');
  f.input.focus({ preventScroll: true });

  // Flush, so the veil has a starting point to fade from.
  void f.dialog.offsetWidth;
  f.dialog.dataset.state = 'open';
  if (position || calm() || transitionRunning()) {
    coverTriggers(f);
    if (position && !query) resume = window.setTimeout(() => startDrift(f), REST);
    return;
  }

  // The whole field rises into place as one, and then begins to drift.
  const duration = time(f.dialog, '--chrome-search-dur');
  const timing: KeyframeAnimationOptions = { duration, easing: curve(f.dialog), fill: 'backwards' };
  const x = trackX(f);
  const rise = f.track.offsetHeight * 0.04;
  animate(f.track, [{ translate: `${x}px ${rise}px`, '--chrome-field-in': 0 }, { translate: `${x}px 0px`, '--chrome-field-in': 1 }], timing);
  // The search box opens out of the trigger, on the same clock. The trigger has become it.
  if (from) {
    morphBar(f, from, true, duration);
    from.setAttribute('data-search-open', '');
    const mine = morphing;
    const done = (): void => {
      if (morphing !== mine || state !== 'open') return;
      endBar(f);
      coverTriggers(f);
    };
    void Promise.all(mine.map((animation) => animation.finished)).then(done, () => {});
  } else {
    coverTriggers(f);
    animate(f.bar, [{ opacity: 0 }, { opacity: 1 }], { ...timing, duration: duration / 2 });
    moving.push(...slideGroups(f, f.bar.getBoundingClientRect(), true, timing));
  }
  clearTimeout(resume);
  resume = setTimeout(() => startDrift(f), duration);
}

function finishClose(focus: boolean): void {
  const f = field;
  clearTimeout(shut);
  clearTimeout(typing);
  typing = 0;
  if (!f || state === 'closed') return;
  hold(f);
  for (const animation of moving) animation.cancel();
  moving = [];
  walking = false;
  hover = false;
  drag = undefined;
  state = 'closed';
  endBar(f);
  delete f.dialog.dataset.state;
  if (f.dialog.open) f.dialog.close();
  for (const trigger of triggers()) {
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('data-search-open');
  }
  const from = opener;
  opener = null;
  if (focus && from?.isConnected) from.focus({ preventScroll: true });
}

export function closeField(): void {
  const f = field;
  if (!f || state !== 'open') return;
  // What was typed last and not yet searched for is let go: the cards are leaving.
  clearTimeout(typing);
  typing = 0;
  state = 'closing';
  f.dialog.dataset.state = 'closing';
  if (calm()) {
    finishClose(true);
    return;
  }
  // It goes as it came. The search box folds back into its trigger, if that is still there
  // to fold into; every other trigger it covered is back in its place first, under it.
  const to = opener?.isConnected && onScreen(opener) && !transitionRunning() ? opener : null;
  const duration = to ? time(f.dialog, '--chrome-search-dur') : time(f.dialog, '--chrome-search-dur') / 2;
  hold(f);
  const x = trackX(f);
  const timing: KeyframeAnimationOptions = { duration, easing: curve(f.dialog), fill: 'both' };
  // The cards go on the same curve as the box, quickest at the start: run backwards, they
  // would still be standing there after the box had got home.
  animate(f.track, [{ translate: `${x}px 0px`, '--chrome-field-in': 1 }, { translate: `${x}px ${f.track.offsetHeight * 0.04}px`, '--chrome-field-in': 0 }], timing);
  if (to) {
    for (const trigger of triggers()) if (trigger !== to) trigger.removeAttribute('data-search-open');
    morphBar(f, to, false, duration);
  } else {
    animate(f.bar, [{ opacity: 1 }, { opacity: 0 }], timing);
    moving.push(...slideGroups(f, f.bar.getBoundingClientRect(), false, timing));
  }
  shut = setTimeout(() => finishClose(true), duration);
}

/** Search for what is typed, now. With nothing waiting it does nothing. */
function settle(f: Field): void {
  if (!typing) return;
  clearTimeout(typing);
  typing = 0;
  query = f.input.value.trim();
  apply(f, true);
}

function go(card: HTMLElement | undefined): void {
  const href = card?.getAttribute('href');
  if (!href) return;
  if (new URL(href, location.href).href === location.href) {
    closeField();
    return;
  }
  // The field stays up: the page transition takes it away with the old page.
  void navigate(href);
}

// ------------------------------------------------------------------ binding

function unmount(): void {
  if (!field) return;
  finishClose(false);
  // A persisted field must not adopt a group's placeholder as its default.
  field.input.placeholder = field.placeholder;
  field.watcher.disconnect();
  field.abort.abort();
  field = undefined;
}

function mount(): void {
  unmount();
  const dialog = document.querySelector<HTMLDialogElement>('dialog[data-search-field]');
  if (!dialog) return;
  const part = <T extends HTMLElement>(name: string) => dialog.querySelector<T>(`[data-field-${name}]`);
  const [bar, input, view, track, empty, status] = [part('bar'), part<HTMLInputElement>('input'), part('view'), part('track'), part('empty'), part('status')];
  const data = dialog.querySelector('script[data-search-items]');
  if (!bar || !input || !view || !track || !empty || !status || !data) return;
  let items: SearchItem[] = [];
  try {
    items = JSON.parse(data.textContent ?? '[]') as SearchItem[];
  } catch {
    return;
  }
  const cards = [...track.querySelectorAll<HTMLElement>('[data-tile]')];
  const groups = [...dialog.querySelectorAll<HTMLElement>('[data-field-group]')];
  const abort = new AbortController();
  const { signal } = abort;
  // Whenever a card enters or leaves the window, the ones far out of sight are sent round.
  const watcher = new IntersectionObserver(
    () => {
      if (loop) wrapAll(f, trackX(f));
    },
    { root: dialog },
  );
  const f: Field = { dialog, bar, input, view, track, empty, status, groups, row: part('groups'), placeholder: input.placeholder, cards, items, index: new Map(items.map((item, n) => [item, n])), abort, watcher };
  for (const card of cards) watcher.observe(card);
  field = f;

  dialog.addEventListener(
    'cancel',
    (event) => {
      event.preventDefault();
      closeField();
    },
    { signal },
  );
  // A persisted dialog may have reopened before its old close event arrives.
  dialog.addEventListener('close', () => { if (!dialog.open) finishClose(true); }, { signal });
  dialog.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element;
      // The dialog itself or the space between the cards is the backdrop.
      if (target === dialog || target.matches('[data-field-view], [data-field-track]') || target.closest('[data-field-close]')) closeField();
    },
    { signal },
  );
  dialog.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      // Enter on a focused control must activate that control.
      if (event.key === 'Enter' && event.target !== input) return;
      // Enter and the arrows act on the cards for what is typed, so those are found first.
      if (event.key === 'Enter' || event.key.startsWith('Arrow')) settle(f);
      if (event.key === 'Enter' && active >= 0) {
        event.preventDefault();
        go(f.cards[active]);
        return;
      }
      // Up and down are always the field's. Left and right are the caret's while there is
      // text to move through, until up or down has been pressed.
      const upDown = event.key === 'ArrowDown' || event.key === 'ArrowUp';
      const across = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      if (state === 'open' && !event.shiftKey && (upDown || (across && (walking || !input.value)))) {
        event.preventDefault();
        walk(f, event.key);
      }
    },
    { signal },
  );
  // A link can be pressed before the typing delay ends. Resolve its final
  // destination before the router reads it, including on modified clicks.
  dialog.addEventListener(
    'click',
    (event) => {
      if (!dragged) {
        const tile = event.target instanceof Element && event.target.closest<HTMLElement>('[data-tile]');
        if (!tile) return;
        settle(f);
        if (!tile.hidden && !tile.hasAttribute('data-leaving')) return;
      }
      // Swallow the click after a drag or on a result that no longer matches.
      dragged = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal },
  );
  // The wheel, or two fingers, pull the field along. Whichever way they go, it goes that way.
  let wheeled = 0;
  let wheelFrame = 0;
  dialog.addEventListener(
    'wheel',
    (event) => {
      if (state !== 'open' || event.ctrlKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? view.clientWidth : 1;
      const forward = getComputedStyle(dialog).direction === 'rtl' ? 1 : -1;
      wheeled += (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? -event.deltaX : forward * event.deltaY) * unit;
      wheelFrame ||= requestAnimationFrame(() => {
        wheelFrame = 0;
        grip(f);
        nudge(f, wheeled);
        wheeled = 0;
        resume = setTimeout(() => startDrift(f), REST);
      });
    },
    { passive: false, signal },
  );
  // A press on the field leaves the caret where it is, so that typing carries on after it.
  view.addEventListener('mousedown', (event) => event.preventDefault(), { signal });
  // So does a press on a group's button. It narrows the field to its group, or lets the
  // group go if it was the one chosen; what is typed is looked for again, there.
  for (const button of groups) {
    button.addEventListener('mousedown', (event) => event.preventDefault(), { signal });
    button.addEventListener(
      'click',
      () => {
        if (state !== 'open') return;
        clearTimeout(typing);
        typing = 0;
        query = input.value.trim();
        const tag = button.dataset.fieldGroup ?? '';
        setGroup(f, tag === group ? '' : tag);
        apply(f, true);
      },
      { signal },
    );
  }
  // A press that travels sideways takes hold of the field; let go, it coasts.
  view.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isPrimary || event.button !== 0 || state !== 'open') return;
      dragged = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, speed: 0, on: false };
      if (coasting) hold(f);
    },
    { signal },
  );
  view.addEventListener(
    'pointermove',
    (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      if (!drag.on) {
        if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
        drag.on = true;
        dragged = true;
        view.setPointerCapture(drag.id);
        grip(f);
        // A finger on the field has finished typing for now: the keyboard gets out of the way.
        if (event.pointerType === 'touch') input.blur();
      }
      const dt = Math.max(1, event.timeStamp - drag.at);
      drag.speed = drag.speed * 0.6 + (dx / dt) * 0.4;
      [drag.x, drag.y, drag.at] = [event.clientX, event.clientY, event.timeStamp];
      nudge(f, dx);
    },
    { signal },
  );
  const drop = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) return;
    const { on, speed, at } = drag;
    drag = undefined;
    // Held still before it was let go, it stays where it was put.
    if (on) coast(f, event.timeStamp - at > 80 ? 0 : speed);
  };
  view.addEventListener('pointerup', drop, { signal });
  view.addEventListener('pointercancel', drop, { signal });
  // A card is a link, and a link would otherwise be picked up and carried off.
  track.addEventListener('dragstart', (event) => event.preventDefault(), { signal });
  input.addEventListener(
    'input',
    () => {
      clearTimeout(typing);
      typing = setTimeout(() => settle(f), SETTLE);
    },
    { signal },
  );
  // A card under the pointer holds still to be read and clicked.
  track.addEventListener(
    'pointerover',
    () => {
      hover = true;
      if (drift) ease(drift, drift.playbackRate, 0);
    },
    { signal },
  );
  track.addEventListener(
    'pointerleave',
    () => {
      hover = false;
      if (drift) ease(drift, drift.playbackRate, 1);
      else startDrift(f);
    },
    { signal },
  );
  addEventListener(
    'resize',
    () => {
      if (state !== 'open') return;
      apply(f, false);
      startDrift(f);
    },
    { signal },
  );
}

/** Start search. Safe to call more than once. */
export function startField(): void {
  if (started) return;
  started = true;

  // On the way down, so that this runs before the router's own click handler.
  document.addEventListener(
    'click',
    (event) => {
      if (!field || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-search-trigger]') : null;
      if (!trigger) return;
      event.preventDefault();
      openField(trigger);
    },
    { capture: true },
  );

  document.addEventListener('keydown', (event) => {
    if (!field || event.defaultPrevented) return;
    const toggle = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';
    if (toggle) {
      event.preventDefault();
      if (state === 'closed') openField();
      else closeField();
    } else if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !editable(event.target) && state === 'closed') {
      event.preventDefault();
      openField();
    }
  });

  document.addEventListener('astro:before-swap', unmount);
  document.addEventListener('astro:page-load', mount);
  document.addEventListener('astro:before-swap', unwatchLead);
  document.addEventListener('astro:page-load', watchLead);
  mount();
  watchLead();
}
