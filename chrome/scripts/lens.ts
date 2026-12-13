/**
 * Lensing: edge refraction for `.glass` elements, as progressive enhancement.
 *
 * Each glass element that declares a bezel (`--glass-bezel`, `--glass-depth` in
 * glass.css) gets an SVG filter matched to its size and radius, used as the first step
 * of its `backdrop-filter`. The filter bends the backdrop at the rim and blurs it in
 * the middle (`--glass-blur`, as much of it as `--glass-frost`), leaving the rim
 * polished: the blur is all there `--glass-frost-reach` in from the edge. Only Chromium
 * draws SVG filters there, so only Chromium is enhanced; every other engine keeps the
 * plain blur, untouched.
 *
 * Nothing here runs per frame. A filter is built when an element comes on or near the
 * screen, or changes size there; glass that is away from the screen wears none. Elements
 * are read first and written to after, all together, because a write between two reads
 * makes the browser restyle the page for the second.
 *
 * The filter is drawn again on every frame the glass or its backdrop moves, for every
 * piece of glass on screen, so it is kept to five steps, and no step's result is used
 * twice: the browser works a result out again for each step that reads it.
 */
import { lensCore, lensField, type LensCore, type LensShape } from './lens-field.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFS_ATTR = 'data-glass-defs';
const LENS_ATTR = 'data-glass-lens';
const SELECTOR = '.glass';

interface Entry {
  id: string;
  node: SVGFilterElement;
  users: number;
}

interface Size {
  width: number;
  height: number;
}

interface Spec {
  shape: LensShape;
  core: LensCore | undefined;
}

/** How far past the window's edges still counts as near it, in windows. */
const NEAR = 0.5;
/** How many maps are kept after the last filter that used them has gone. */
const KEEP = 32;

const filters = new Map<string, Entry>();
const maps = new Map<string, { href: string; scale: number }>();
const applied = new WeakMap<Element, string>();
/** Elements whose lens is not following their size, and the size it is made for instead. */
const held = new WeakMap<Element, Size | undefined>();
/** Elements away from the screen, and those that have been looked for at all. */
const far = new WeakSet<Element>();
const placed = new WeakSet<Element>();
/** Elements waiting to be fitted, and the size to fit them to if it is not their own. */
const pending = new Map<HTMLElement, Size | undefined>();
let scheduled = false;
let serial = 0;
let defs: SVGSVGElement | undefined;
let scratch: HTMLCanvasElement | undefined;
let resizeObserver: ResizeObserver | undefined;
let intersectionObserver: IntersectionObserver | undefined;
let mutationObserver: MutationObserver | undefined;

/**
 * `CSS.supports('backdrop-filter', 'url(#a)')` is true in engines that parse the value
 * and then draw nothing, so it can't be used. Chromium is the only engine that renders
 * it, and the only one that exposes `userAgentData`.
 */
export function lensSupported(): boolean {
  const data = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData;
  return Boolean(data?.brands?.some((entry) => entry.brand === 'Chromium'));
}

function wantsFlat(): boolean {
  return (
    matchMedia('(prefers-reduced-transparency: reduce)').matches ||
    matchMedia('(prefers-contrast: more)').matches ||
    document.documentElement.dataset.glass === 'solid'
  );
}

function ensureDefs(): SVGSVGElement {
  if (defs?.isConnected) return defs;
  defs ??= document.createElementNS(SVG_NS, 'svg');
  defs.setAttribute(DEFS_ATTR, '');
  defs.setAttribute('aria-hidden', 'true');
  defs.setAttribute('width', '0');
  defs.setAttribute('height', '0');
  defs.style.position = 'absolute';
  defs.style.pointerEvents = 'none';
  document.body.append(defs);
  return defs;
}

function encode(shape: LensShape): { href: string; scale: number } {
  // A size that comes back (a card that grows and shrinks again) is not worked out twice.
  const key = [shape.width, shape.height, shape.radius, shape.bezel, shape.depth].map((n) => n.toFixed(2)).join('|');
  const kept = maps.get(key);
  if (kept) {
    maps.delete(key);
    maps.set(key, kept);
    return kept;
  }
  const field = lensField(shape);
  scratch ??= document.createElement('canvas');
  scratch.width = field.width;
  scratch.height = field.height;
  // Kept in memory, not on the graphics card: reading it back from there waits for
  // whatever is being drawn, which is longest just when the glass is moving.
  const context = scratch.getContext('2d', { willReadFrequently: true });
  if (!context) return { href: '', scale: 0 };
  const image = context.createImageData(field.width, field.height);
  image.data.set(field.data);
  context.putImageData(image, 0, 0);
  const made = { href: scratch.toDataURL('image/png'), scale: field.scale };
  maps.set(key, made);
  if (maps.size > KEEP) {
    for (const oldest of maps.keys()) {
      maps.delete(oldest);
      break;
    }
  }
  return made;
}

function primitive(name: string, attributes: Record<string, string>): SVGElement {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function acquire(shape: LensShape, core: LensCore | undefined): string | undefined {
  const key = [shape.width, shape.height, shape.radius, shape.bezel, shape.depth, core?.inset ?? 0, core?.blur ?? 0]
    .map((n) => n.toFixed(2))
    .join('|');
  const existing = filters.get(key);
  if (existing) {
    existing.users++;
    return key;
  }

  const { href, scale } = encode(shape);
  if (!href) return undefined;

  const id = `glass-lens-${++serial}`;
  const filter = document.createElementNS(SVG_NS, 'filter');
  filter.id = id;
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', String(shape.width));
  filter.setAttribute('height', String(shape.height));

  const size = { x: '0', y: '0', width: String(shape.width), height: String(shape.height) };
  filter.append(
    primitive('feImage', { ...size, href, preserveAspectRatio: 'none', result: 'map' }),
    // 1. Bend the backdrop.
    primitive('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: String(scale), xChannelSelector: 'R', yChannelSelector: 'G', result: 'lens' }),
  );
  if (core) {
    // 2. Cut the middle out of the backdrop and blur it. The blur spreads the cut-out
    //    past its own outline and thins it there, so it fades in around that line by
    //    itself. It is cut from the backdrop as it came, not from the bent picture:
    //    the two are the same past the bezel, and nearly so just inside it.
    // 3. Lay it over the bent picture, which shows through at the rim.
    const merge = primitive('feMerge', {});
    merge.append(primitive('feMergeNode', { in: 'lens' }), primitive('feMergeNode', { in: 'soft' }));
    filter.append(
      primitive('feOffset', {
        in: 'SourceGraphic',
        dx: '0',
        dy: '0',
        x: String(core.inset),
        y: String(core.inset),
        width: String(shape.width - core.inset * 2),
        height: String(shape.height - core.inset * 2),
        result: 'core',
      }),
      primitive('feGaussianBlur', { ...size, in: 'core', stdDeviation: String(core.blur), result: 'soft' }),
      merge,
    );
  }
  ensureDefs().append(filter);
  filters.set(key, { id, node: filter, users: 1 });
  return key;
}

function release(key: string | undefined): void {
  if (!key) return;
  const entry = filters.get(key);
  if (!entry) return;
  entry.users--;
  if (entry.users <= 0) {
    entry.node.remove();
    filters.delete(key);
  }
}

function clear(el: HTMLElement): void {
  const key = applied.get(el);
  if (!key && !el.hasAttribute(LENS_ATTR)) return;
  release(key);
  applied.delete(el);
  el.removeAttribute(LENS_ATTR);
  el.style.removeProperty('--glass-lens');
}

/** On or near the screen, as of the last layout. */
function nearNow(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  const x = innerWidth * NEAR;
  const y = innerHeight * NEAR;
  return box.width > 0 && box.right > -x && box.left < innerWidth + x && box.bottom > -y && box.top < innerHeight + y;
}

/** Look for an element that has not been looked for yet, or was last seen away. */
function place(el: HTMLElement): void {
  if (placed.has(el) && !far.has(el)) return;
  placed.add(el);
  if (nearNow(el)) far.delete(el);
  else far.add(el);
}

/** Read what lens an element of this size should wear. Nothing: none. */
function measure(el: HTMLElement, width: number, height: number, flat: boolean): Spec | undefined {
  if (flat || far.has(el) || width < 2 || height < 2) return undefined;
  const style = getComputedStyle(el);
  const bezel = parseFloat(style.getPropertyValue('--glass-bezel')) || 0;
  const depth = parseFloat(style.getPropertyValue('--glass-depth')) || 0;
  if (bezel <= 0 || depth <= 0) return undefined;
  const blur = parseFloat(style.getPropertyValue('--glass-blur')) || 0;
  const frost = parseFloat(style.getPropertyValue('--glass-frost'));
  const reach = parseFloat(style.getPropertyValue('--glass-frost-reach')) || 0;
  const radius = Math.min(parseFloat(style.borderStartStartRadius) || 0, width / 2, height / 2);
  return { shape: { width, height, radius, bezel, depth }, core: lensCore({ width, height, blur, frost: Number.isFinite(frost) ? frost : 1, reach }) };
}

/** Put that lens on. */
function wear(el: HTMLElement, spec: Spec | undefined): void {
  const key = spec && acquire(spec.shape, spec.core);
  const entry = key ? filters.get(key) : undefined;
  if (!key || !entry) {
    clear(el);
    return;
  }
  const previous = applied.get(el);
  if (previous !== key) {
    el.style.setProperty('--glass-lens', `url(#${entry.id})`);
    el.setAttribute(LENS_ATTR, '');
    applied.set(el, key);
  }
  release(previous);
}

/** Fit everything that is waiting: every read, then every write. */
function flush(): void {
  scheduled = false;
  if (!pending.size) return;
  const list = [...pending];
  pending.clear();
  const flat = wantsFlat();
  const specs = list.map(([el, size]) => (el.isConnected ? measure(el, size?.width ?? el.offsetWidth, size?.height ?? el.offsetHeight, flat) : undefined));
  list.forEach(([el], n) => wear(el, specs[n]));
}

function queue(el: HTMLElement, size?: Size): void {
  pending.set(el, size);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(flush);
}

function track(root: ParentNode): void {
  if (!resizeObserver) return;
  const all = [...root.querySelectorAll<HTMLElement>(SELECTOR)];
  if (root instanceof HTMLElement && root.matches(SELECTOR)) all.push(root);
  for (const el of all) {
    resizeObserver.observe(el);
    intersectionObserver?.observe(el);
  }
}

function refitAll(): void {
  for (const el of document.querySelectorAll<HTMLElement>(SELECTOR)) {
    if (!held.has(el)) pending.set(el, undefined);
  }
  flush();
}

/**
 * Re-measure every glass element. Sizes are watched for you; call this after changing
 * something that isn't a size, such as `--glass-bezel` or a radius.
 */
export function refreshLens(): void {
  if (resizeObserver) refitAll();
}

/**
 * Stop fitting one element's lens to its size: call before animating the size, so a new
 * filter isn't built on every frame. Given a size, it wears the lens for that size
 * meanwhile (the larger of the size it has and the size it is going to, so the glass is
 * still glass while it moves). Given none, the lens comes off and the plain blur shows.
 * Call it once the layout it will move from is settled: it looks where the element is.
 */
export function holdLens(el: HTMLElement, size?: Size): void {
  if (size && resizeObserver) {
    place(el);
    queue(el, size);
  } else {
    pending.delete(el);
    clear(el);
  }
  held.set(el, size);
}

/** Give a held element its lens back, fitted to the size it has now. */
export function releaseLens(el: HTMLElement): void {
  if (!held.has(el)) return;
  held.delete(el);
  if (resizeObserver && el.isConnected) queue(el);
}

/** Start lensing. Safe to call more than once; does nothing where it can't render. */
export function startLens(): void {
  if (resizeObserver || !lensSupported()) return;

  resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target as HTMLElement;
      if (!el.isConnected) {
        resizeObserver?.unobserve(el);
        intersectionObserver?.unobserve(el);
        pending.delete(el);
        clear(el);
        continue;
      }
      if (held.has(el)) continue;
      // Looked for here and now, so glass that appears on screen has its lens in its
      // first frame: word from the other observer comes a frame late.
      place(el);
      pending.set(el, undefined);
    }
    flush();
  });

  // Glass that comes near the screen is fitted; glass that leaves gives its filter up.
  intersectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        placed.add(el);
        if (!entry.isIntersecting) {
          far.add(el);
          pending.delete(el);
          clear(el);
        } else if (far.delete(el)) {
          const size = held.get(el);
          if (size || !held.has(el)) pending.set(el, size);
        }
      }
      flush();
    },
    { rootMargin: `${NEAR * 100}%` },
  );

  mutationObserver = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLElement) track(node);
      }
    }
  });

  const begin = () => {
    ensureDefs();
    track(document);
    mutationObserver?.disconnect();
    mutationObserver?.observe(document.body, { childList: true, subtree: true });
  };
  begin();

  // Client-side navigation replaces <body>. Carry the filters across so persisted glass
  // never loses its lens, then pick up whatever the new page brought.
  document.addEventListener('astro:before-swap', (event) => {
    const incoming = (event as Event & { newDocument?: Document }).newDocument;
    if (defs && incoming) incoming.body.append(defs);
  });
  document.addEventListener('astro:after-swap', begin);

  for (const query of ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)']) {
    matchMedia(query).addEventListener('change', refitAll);
  }
  // The host's own switch: <html data-glass="solid">.
  new MutationObserver(refitAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-glass'] });
}
