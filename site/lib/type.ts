/**
 * The Type page. The stage follows the carousel: on room:act it is given the role's numbers,
 * and the role's name sets itself, letter by letter. The hand can take the name and drag it
 * up and down the scale; on release the carousel is told where it came to rest. Below, three
 * tiles come alive when they are seen. With motion reduced, nothing moves by itself.
 * Bound on astro:page-load, torn down on astro:before-swap.
 */

/** One act, as the page writes it in its data-room-acts list. */
interface Role {
  id: string;
  label: string;
  size: number;
  line: number;
  weight: number;
  tracking: number;
  /** Its size over the largest role's. */
  scale: number;
}

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let controller: AbortController | null = null;

/** Letters rise this far apart; a word of fourteen is home in under half a second. */
const LETTER_MS = 20;
/** Steps of the scale tile are laid this far apart. */
const STEP_MS = 70;
/** How far the hand travels from one role to the next. */
const WALK_PX = 32;
/** The loupe enlarges a role at most this many times, and keeps this much room around it. */
const ZOOM_MAX = 8;
const ZOOM_ROOM_PX = 24;

/**
 * Resolves when the system's face is in, at every weight the roles use: the face is named
 * once, in --aura-type-family, and read here from `el`. Letters are only measured after this.
 */
function faceIn(el: Element, roles: Role[]): Promise<void> {
  const family = getComputedStyle(el).fontFamily;
  const weights = [...new Set(roles.map((role) => role.weight))];
  return Promise.all(weights.map((weight) => document.fonts.load(`${weight} 1em ${family}`)))
    .then(() => document.fonts.ready)
    .then(
      () => undefined,
      () => undefined,
    );
}

function readRoles(): Role[] {
  const text = document.querySelector('script[data-room-acts]')?.textContent ?? '[]';
  try {
    return JSON.parse(text) as Role[];
  } catch {
    return [];
  }
}

/**
 * Sets `text` in `el` as letters that rise into place, the first `delay` ms from now and each
 * LETTER_MS after the one before. Each letter's box is as wide as its advance in the plain text
 * (kerning and tracking included), in em, so the boxes lie where the plain letters lie at any
 * size. When the last letter is home the plain text comes back, in the same place. The word is
 * read once, from an unseen copy; the letters are hidden from assistive technology.
 */
function rise(el: HTMLElement, text: string, delay = 0): void {
  el.textContent = text;
  const plain = el.firstChild;
  if (calm.matches || !(plain instanceof Text) || !text.trim()) return;

  const size = Number.parseFloat(getComputedStyle(el).fontSize) || 1;
  const range = document.createRange();
  const box = (i: number): DOMRect => {
    range.setStart(plain, i);
    range.setEnd(plain, i + 1);
    return range.getBoundingClientRect();
  };
  const rects = Array.from(text, (_, i) => box(i));
  const advance = rects.map((r, i) => (i + 1 < rects.length ? rects[i + 1]!.left - r.left : r.width));

  const said = document.createElement('span');
  said.className = 'demo-unseen';
  said.textContent = text;
  const word = document.createElement('span');
  word.className = 'type-rise-word';
  word.dir = 'ltr';
  word.setAttribute('aria-hidden', 'true');
  let order = 0;
  let last: HTMLElement | null = null;
  Array.from(text).forEach((char, i) => {
    const cell = document.createElement('span');
    cell.className = 'type-rise';
    cell.style.inlineSize = `${advance[i]! / size}em`;
    if (char.trim()) {
      const letter = document.createElement('span');
      letter.className = 'type-rise__in';
      letter.textContent = char;
      letter.style.setProperty('--rise-delay', `${delay + order++ * LETTER_MS}ms`);
      cell.append(letter);
      last = letter;
    }
    word.append(cell);
  });
  el.replaceChildren(said, word);
  (last as HTMLElement | null)?.addEventListener(
    'animationend',
    () => {
      if (el.contains(word)) el.textContent = text;
    },
    { once: true },
  );
}

/** The stage: the role's numbers on room:act, its name rising, and the name in the hand. */
function stage(roles: Role[], signal: AbortSignal): void {
  const el = document.querySelector<HTMLElement>('[data-type-stage]');
  const name = el?.querySelector<HTMLElement>('[data-type-word]');
  const ladder = name?.parentElement;
  if (!el || !name || !ladder || !roles.length) return;

  const byId = new Map(roles.map((role) => [role.id, role]));
  const figure = el.querySelector<HTMLElement>('.type-loupe__figure');
  const sample = figure?.querySelector<HTMLElement>('.type-loupe__text');
  const well = figure?.closest<HTMLElement>('.gc-loupe__stage');
  // The walk is the scale, largest first; roles of one size keep the spec's order.
  const walk = [...roles].sort((a, b) => b.size - a.size);
  const top = walk[0]!.size;

  /** The role the name shows. */
  let shown = '';
  /** Fonts are in and the name can be measured: until then it waits, unseen. */
  let ready = false;
  /** The hand's hold on the name, while the pointer is down. */
  let held: { pointer: number; y: number; from: number; at: number; near: Role; frame: number; fit: Map<string, number>; topPx: number } | null = null;
  /** The next room:act comes from a release: the name is already where it is going. */
  let settling = false;

  /** The sample's width per px of size, at each role's weight and tracking, once the face is in. */
  const sampleEm = new Map<string, number>();

  /**
   * The loupe's enlargement for a role: the largest whole number, up to ZOOM_MAX, at which
   * its line box fits the loupe's stage with room to spare, and the sample with its two
   * measures fits across. The stage's size never depends on it, so the pager stays put.
   */
  const zoom = (role: Role): void => {
    if (!figure || !sample || !well || !ready) return;
    let em = sampleEm.get(role.id);
    if (em === undefined) {
      const probe = document.createElement('span');
      probe.className = 'type-ladder__probe';
      probe.textContent = sample.textContent;
      probe.style.fontFamily = getComputedStyle(figure).fontFamily;
      probe.style.fontWeight = String(role.weight);
      probe.style.letterSpacing = `${role.tracking}em`;
      figure.append(probe);
      em = probe.getBoundingClientRect().width / 100;
      probe.remove();
      sampleEm.set(role.id, em);
    }
    // The measures and their numbers either side of the sample keep their size at any zoom.
    const marks = [...figure.querySelectorAll<HTMLElement>('.type-loupe__dim, .type-loupe__dim > span')].map((m) => m.getBoundingClientRect());
    const text = sample.getBoundingClientRect();
    const sides = marks.length ? Math.max(...marks.map((m) => m.right)) - Math.min(...marks.map((m) => m.left)) - text.width : 0;
    const box = well.getBoundingClientRect();
    const tall = (box.height - 2 * ZOOM_ROOM_PX) / role.line;
    const wide = (box.width - 2 * ZOOM_ROOM_PX - sides) / (em * role.size);
    figure.style.setProperty('--zoom', String(Math.max(1, Math.min(ZOOM_MAX, Math.floor(Math.min(tall, wide))))));
  };

  const numbers = (role: Role): void => {
    zoom(role);
    el.style.setProperty('--type-scale', String(role.scale));
    el.style.setProperty('--type-weight', String(role.weight));
    el.style.setProperty('--type-track', `${role.tracking}em`);
    el.style.setProperty('--type-size', `${role.size}px`);
    el.style.setProperty('--type-line', `${role.line}px`);
    for (const mark of el.querySelectorAll<HTMLElement>('[data-type-mark]')) {
      mark.textContent = String(mark.dataset.typeMark === 'line' ? role.line : role.size);
    }
  };

  const show = (id: string): void => {
    const role = byId.get(id);
    if (!role) return;
    numbers(role);
    // The hand has the name; its release settles it. Before the face is in, letters cannot
    // be measured, so the name waits; with motion reduced it is written at once.
    if (held || role.id === shown || (!ready && !calm.matches)) return;
    shown = role.id;
    if (settling) name.textContent = role.label;
    else rise(name, role.label);
  };

  // The carousel may have spoken before this was listening.
  show(root.dataset.roomAct ?? '');
  document.addEventListener('room:act', (event) => show((event as CustomEvent<{ id: string }>).detail.id), { signal });

  // Arrival: the name sets itself once the system's face is in, and only then is the stage
  // let go.
  void faceIn(name, roles).then(() => {
    if (signal.aborted) return;
    ready = true;
    const now = byId.get(root.dataset.roomAct ?? '') ?? walk[0]!;
    zoom(now);
    show(now.id);
    // Draw where it is now, without travelling there, then let it travel.
    void getComputedStyle(name).fontSize;
    if (figure) void getComputedStyle(figure).fontSize;
    el.removeAttribute('data-type-still');
  });

  // A new window size can take a larger or a smaller enlargement.
  if (well) {
    const watch = new ResizeObserver(() => {
      const now = byId.get(root.dataset.roomAct ?? '');
      if (now) zoom(now);
    });
    watch.observe(well);
    signal.addEventListener('abort', () => watch.disconnect());
  }

  /** For each role, the largest size, in px, at which its name still fits the column. */
  const fits = (): Map<string, number> => {
    const probe = document.createElement('span');
    probe.className = 'type-ladder__probe';
    probe.setAttribute('aria-hidden', 'true');
    ladder.append(probe);
    const room = ladder.clientWidth;
    const fit = new Map<string, number>();
    for (const role of walk) {
      probe.textContent = role.label;
      probe.style.fontWeight = String(role.weight);
      probe.style.letterSpacing = `${role.tracking}em`;
      fit.set(role.id, (room / probe.getBoundingClientRect().width) * 100);
    }
    probe.remove();
    return fit;
  };

  /**
   * One frame of the hand: the size between the two nearest roles, the name of the nearer.
   * Halfway between two roles, where the name changes, the size is one at which both names
   * fit the column, so a long name never pushes past it and the size never jumps.
   */
  const follow = (): void => {
    if (!held) return;
    held.frame = 0;
    const { at, fit, topPx } = held;
    const px = (role: Role): number => (topPx * role.size) / top;
    const i = Math.min(Math.floor(at), walk.length - 2);
    const a = walk[i]!;
    const b = walk[i + 1]!;
    const near = walk[Math.round(at)]!;
    const half = Math.min((px(a) + px(b)) / 2, fit.get(a.id) ?? Infinity, fit.get(b.id) ?? Infinity);
    const t = at - i;
    const size = t < 0.5 ? px(a) + (half - px(a)) * t * 2 : half + (px(b) - half) * (t - 0.5) * 2;
    name.style.fontSize = `${Math.min(size, fit.get(near.id) ?? Infinity)}px`;
    if (near !== held.near || !name.style.fontWeight) {
      held.near = near;
      name.style.fontWeight = String(near.weight);
      name.style.letterSpacing = `${near.tracking}em`;
      name.textContent = near.label;
    }
  };

  name.addEventListener(
    'pointerdown',
    (event) => {
      if (held || event.button !== 0) return;
      event.preventDefault();
      const from = byId.get(shown) ?? walk[0]!;
      const start = walk.indexOf(from);
      held = {
        pointer: event.pointerId,
        y: event.clientY,
        from: start,
        at: start,
        near: from,
        frame: 0,
        fit: fits(),
        topPx: Number.parseFloat(getComputedStyle(ladder).fontSize),
      };
      name.setPointerCapture(event.pointerId);
      el.setAttribute('data-type-held', '');
      // One plain run in the hand, even if its letters were still rising.
      name.textContent = from.label;
    },
    { signal },
  );

  name.addEventListener(
    'pointermove',
    (event) => {
      if (!held || event.pointerId !== held.pointer) return;
      // Down the page walks down the scale.
      held.at = Math.max(0, Math.min(walk.length - 1, held.from + (event.clientY - held.y) / WALK_PX));
      held.frame ||= requestAnimationFrame(follow);
    },
    { signal },
  );

  const release = (event: PointerEvent): void => {
    if (!held || event.pointerId !== held.pointer) return;
    cancelAnimationFrame(held.frame);
    const near = walk[Math.round(held.at)]!;
    held = null;
    // The carousel moves the kicker, the caption and the pager; the name is
    // already there, so it does not rise again.
    settling = true;
    document.dispatchEvent(new CustomEvent('room:go', { detail: { id: near.id } }));
    settling = false;
    const role = byId.get(root.dataset.roomAct ?? '') ?? near;
    numbers(role);
    shown = role.id;
    name.textContent = role.label;
    // Let go: from the hand's size it eases onto the role's own.
    name.style.removeProperty('font-size');
    name.style.removeProperty('font-weight');
    name.style.removeProperty('letter-spacing');
    el.removeAttribute('data-type-held');
  };
  name.addEventListener('pointerup', release, { signal });
  name.addEventListener('pointercancel', release, { signal });
  name.addEventListener('lostpointercapture', release, { signal });
  signal.addEventListener('abort', () => {
    if (held) cancelAnimationFrame(held.frame);
  });
}

/** Calls `enter` when the element comes on screen and `leave` when it goes; stops on abort. */
function onScreen(el: Element, signal: AbortSignal, enter: () => void, leave?: () => void, threshold = 0): void {
  const watch = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) enter();
      else leave?.();
    },
    { threshold },
  );
  watch.observe(el);
  signal.addEventListener('abort', () => watch.disconnect());
}

/** Digits in a run of their own, set tabular; the rest keeps its own width. */
function writeDigits(el: HTMLElement, text: string): void {
  el.replaceChildren(
    ...text
      .split(/(\d+)/)
      .filter(Boolean)
      .map((part) => {
        if (!/^\d+$/.test(part)) return document.createTextNode(part);
        const run = document.createElement('span');
        run.className = 'foundation-tnum';
        run.textContent = part;
        return run;
      }),
  );
}

/** The two amounts count while the tile is on screen, and stop when it leaves. */
function figures(signal: AbortSignal): void {
  const tile = document.querySelector<HTMLElement>('[data-type-figures]');
  const proportional = tile?.querySelector<HTMLElement>('[data-type-amount="proportional"]');
  const tabular = tile?.querySelector<HTMLElement>('[data-type-amount="tabular"]');
  if (!tile || !proportional || !tabular) return;
  const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const TICK_MS = 90;
  let cents = 1_248_037;
  let frame = 0;
  let since = 0;
  let shown = 0;

  const write = (): void => {
    const text = `$${money.format(cents / 100)}`;
    proportional.textContent = text;
    writeDigits(tabular, text);
  };
  const tick = (now: number): void => {
    since ||= now;
    const steps = Math.floor((now - since) / TICK_MS);
    if (steps !== shown) {
      // 1.37 a step: every digit takes every value, narrow and wide.
      cents += 137 * (steps - shown);
      shown = steps;
      write();
    }
    frame = requestAnimationFrame(tick);
  };
  const run = (): void => {
    if (frame || calm.matches) return;
    since = 0;
    shown = 0;
    frame = requestAnimationFrame(tick);
  };
  const rest = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  onScreen(tile, signal, run, rest);
  calm.addEventListener('change', () => calm.matches && rest(), { signal });
  signal.addEventListener('abort', rest);
}

/** The scale lays its steps down, largest first, the first time it is seen. */
function scale(signal: AbortSignal): void {
  const well = document.querySelector<HTMLElement>('[data-type-scale]');
  if (!well || calm.matches) return;
  const steps = [...well.querySelectorAll<HTMLElement>('.type-scale__step')];
  // Set and held under their edges until the tile is on screen.
  well.setAttribute('data-type-wait', '');
  steps.forEach((step, i) => {
    for (const part of step.children) rise(part as HTMLElement, part.textContent ?? '', i * STEP_MS);
  });
  let laid = false;
  onScreen(
    well,
    signal,
    () => {
      if (laid) return;
      laid = true;
      well.removeAttribute('data-type-wait');
    },
    undefined,
    0.35,
  );
}

/** Tracking breathes in, once, the first time it is seen, then answers the pointer. */
function tracking(signal: AbortSignal): void {
  const tile = document.querySelector<HTMLElement>('[data-type-tracking]');
  const word = tile?.querySelector<HTMLElement>('.type-tracking__word');
  if (!tile || !word || calm.matches) return;
  let breathed = false;
  onScreen(
    tile,
    signal,
    () => {
      if (breathed) return;
      breathed = true;
      tile.setAttribute('data-type-breath', '');
      // In, then out again: the pointer has it from here.
      word.addEventListener('transitionend', () => tile.removeAttribute('data-type-breath'), { once: true, signal });
    },
    undefined,
    0.6,
  );
}

/** The reader's text size: the row's type grows with it, and at 150% the row stacks. */
function textSize(signal: AbortSignal): void {
  const input = document.querySelector<HTMLInputElement>('[data-type-scale-input]');
  const row = document.querySelector<HTMLElement>('[data-type-row]');
  const out = document.querySelector<HTMLOutputElement>('[data-type-scale-out]');
  if (!input || !row || !out) return;
  const update = (): void => {
    const scale = Number(input.value) / 100;
    row.style.setProperty('--type-text-scale', String(scale));
    row.toggleAttribute('data-stacked', scale >= 1.5);
    writeDigits(out, `${input.value}%`);
  };
  input.addEventListener('input', update, { signal });
  update();
}

/** The chips say which role the reader's words are drawn in. */
function tryIt(roles: Role[], signal: AbortSignal): void {
  const field = document.querySelector<HTMLElement>('[data-type-try-field]');
  const chips = [...document.querySelectorAll<HTMLButtonElement>('[data-type-try-role]')];
  if (!field || !chips.length) return;
  const ids = new Set(roles.map((role) => role.id));
  // A line, not a page: the return key adds no line of its own.
  field.addEventListener('keydown', (event) => event.key === 'Enter' && event.preventDefault(), { signal });
  for (const chip of chips) {
    chip.addEventListener(
      'click',
      () => {
        const id = chip.dataset.typeTryRole ?? '';
        if (!ids.has(id)) return;
        for (const name of [...field.classList]) if (name.startsWith('type-r-')) field.classList.remove(name);
        field.classList.add(`type-r-${id}`);
        for (const other of chips) other.setAttribute('aria-pressed', String(other === chip));
      },
      { signal },
    );
  }
}

function setup(): void {
  controller?.abort();
  controller = null;
  if (!document.querySelector('[data-type-stage]')) return;
  controller = new AbortController();
  const { signal } = controller;
  const roles = readRoles();
  stage(roles, signal);
  figures(signal);
  textSize(signal);
  tryIt(roles, signal);
  // The tiles are measured once the system's face is in.
  const face = document.querySelector('.type-set');
  void (face ? faceIn(face, roles) : document.fonts.ready).then(() => {
    if (signal.aborted) return;
    scale(signal);
    tracking(signal);
  });
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});
