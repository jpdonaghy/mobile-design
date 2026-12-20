/**
 * The exploded view (site/components/Exploded.astro): one component, taken apart on a bench.
 * Which component, and what its pieces are, is a model: one file in ./exploded-models, and the
 * only one this loads.
 *
 * What it does: the pieces float apart along the axis they go together on; a pinch or the slider
 * pulls them apart and together; a piece, or its name, is chosen and comes out to a still, flat,
 * magnified plate where its redlines are drawn. The view is not turned by hand: it holds one pose
 * at rest and moves to another while a piece is out, so every name and its line has one place.
 * Every pose is computed here (one matrix per piece, one projection for the lines), so the
 * numbers that make the feel are in one place: TUNE, below.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */

import type { Env, Model, Piece, Rect, Solo } from './exploded-types';

const MODELS = import.meta.glob<{ default: Model }>('./exploded-models/*.ts');

const TUNE = {
  /** Px drawn per system px in the assembly, so pieces stay sharp scaled down. */
  unit: 4,
  /** The resting view, in degrees: leaned back, turned. */
  tilt: 58,
  yaw: -26,
  /** The view while a piece is out on the plate: more from the side, so its place in the stack
      is what shows, now that its face is on the plate. */
  outTilt: 62,
  outYaw: -34,
  /** Air between two pieces when fully apart, in system px along the axis. */
  gap: 44,
  /** How far a piece under the pointer steps out, in system px. */
  lift: 7,
  /** Moves, in ms. */
  open: 760,
  stagger: 46,
  fly: 620,
  home: 480,
  hover: 180,
  /** Room round the piece on the plate for its dimension lines, in px. */
  marginX: 92,
  marginY: 66,
  /** The plate's magnifications. */
  steps: [1, 1.25, 1.5, 2, 3, 4, 5, 6, 8, 10, 12],
  /** No component is enlarged to fill the stage (the owner's rule): a small one is
      drawn at the size a card would be, and stays small beside it. The card's footprint, in
      system px; a model is fitted as though it were at least this. */
  leastW: 360,
  leastH: 200,
  /** The largest any model is drawn, in px to each of the system's px, however large the window. */
  most: 2,
  /** The largest a piece is drawn on the plate. */
  plateMost: 12,
};

type Mat = number[];
type Point = [number, number];
/** Which of a piece's shapes an element shows, where there are many of the piece. */
type Which = 'own' | 'rest' | 'whole';

// ------------------------------------------------------------------ maths

const rad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Column-major 4x4, as CSS matrix3d takes it. */
function mul(a: Mat, b: Mat): Mat {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + r]! * b[c * 4 + k]!;
      out[c * 4 + r] = sum;
    }
  }
  return out;
}
const chain = (...m: Mat[]) => m.reduce(mul);
const move = (x: number, y: number, z: number): Mat => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const scale = (k: number): Mat => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
const leanBack = (deg: number): Mat => {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
};
const turnTable = (deg: number): Mat => {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
};
const css = (m: Mat) => `matrix3d(${m.map((n) => +n.toFixed(5)).join(',')})`;

function cubic(x1: number, y1: number, x2: number, y2: number): (p: number) => number {
  const at = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (p) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid, x1, x2) < p) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2, y1, y2);
  };
}
const EASE = { standard: cubic(0.4, 0, 0.2, 1), settle: cubic(0.05, 0.7, 0.1, 1), out: cubic(0.2, 0.7, 0.2, 1), slide: cubic(0, 0, 0.2, 1), line: (p: number) => p };

/** How far the floor ring stands off the footprint's ends and sides, how far the floor sits under
    the lowest piece, the room between a name and the model, and the least room between two names:
    all in the model's own px. */
const RING_X = 16;
const RING_Y = 56;
const FLOOR = 24;
/** The room between a name and the model: at rest, and closer in while the plate has half the stage. */
const TAG_GAP = 56;
const TAG_GAP_OUT = 32;
const TAG_STEP = 44;

const fmt = (v: number) => {
  const r = Math.round(v * 10) / 10;
  return Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : r.toFixed(1);
};

/** A colour as the browser reports it, as red, green, blue and how solid it is, each 0 to 1. It
    reports `rgb(18, 21, 36)` or, for a mix, `color(srgb 0.07 0.08 0.14 / 0.06)`. */
function rgba(colour: string): [number, number, number, number] {
  const n = (colour.match(/-?[\d.]+(?:e-?\d+)?%?/g) ?? []).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : Number(v)));
  const k = colour.startsWith('rgb') ? 255 : 1;
  return [(n[0] ?? 0) / k, (n[1] ?? 0) / k, (n[2] ?? 0) / k, n[3] ?? 1];
}

/** How far apart a colour and the ground it lies on are, 1 to 21, as the contrast rule counts
    it. A colour that is partly clear is taken as it looks on that ground. */
function contrast(a: string, ground: string): number {
  const under = rgba(ground);
  const over = rgba(a);
  const lum = (c: number[]) => {
    const [r = 0, g = 0, bl = 0] = c.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const shown = [0, 1, 2].map((i) => over[i]! * over[3] + under[i]! * (1 - over[3]));
  const [hi, lo] = [lum(shown), lum(under)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// ------------------------------------------------------------------ setup

let stop: (() => void) | null = null;

// The bench is solid paper. Switch the controls with the specimen in the
// same paint, without sampling the outgoing theme during a reveal.
function syncGlass(controls: HTMLElement): void {
  controls.dataset.glassScheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function setup(): void {
  stop?.();
  stop = null;
  const root = document.querySelector<HTMLElement>('[data-xv]');
  if (!root) return;
  const controls = root.querySelector<HTMLElement>('.xv__controls')!;
  syncGlass(controls);
  const off = new AbortController();
  const { signal } = off;
  stop = () => off.abort();
  const load = MODELS[`./exploded-models/${root.dataset.model}.ts`];
  if (!load) return;
  const prepare = async () => {
    // Measuring type and building the 3D planes can wait until this section
    // approaches. A jump past it should not load the model at all.
    const face = getComputedStyle(root).getPropertyValue('--aura-type-family').split(',')[0]!.trim().replace(/['"]/g, '') || 'sans-serif';
    const faces = Promise.allSettled([400, 500, 700].map(weight => document.fonts.load(`${weight} 64px "${face}"`)));
    const [file] = await Promise.all([load(), faces]);
    if (!signal.aborted) {
      syncGlass(controls);
      start(root, file.default, controls, signal);
    }
  };
  if (root.dataset.xv !== 'section') return void prepare();
  const bench = root.querySelector<HTMLElement>('[data-xv-bench]')!;
  // The wheel needs to know where to stop even before the model loads.
  lock(bench, signal);
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.intersectionRatio > 0)) return;
    near.disconnect();
    void prepare();
  }, { rootMargin: '0px 0px 420px', threshold: 0.001 });
  near.observe(bench);
  signal.addEventListener('abort', () => near.disconnect());
}

function start(root: HTMLElement, model: Model, controls: HTMLElement, signal: AbortSignal): void {
  const need = <T extends Element>(name: string) => root.querySelector<T>(`[data-xv-${name}]`)!;
  const bench = need<HTMLElement>('bench');
  const ground = need<HTMLElement>('room');
  const space = need<HTMLElement>('space');
  const lines = need<SVGSVGElement>('lines');
  const plate = need<HTMLElement>('plate');
  const well = need<HTMLElement>('well');
  const grid = need<SVGSVGElement>('grid');
  const backing = need<HTMLElement>('backing');
  const nameEl = need<HTMLElement>('name');
  const rowsEl = need<HTMLElement>('rows');
  const pull = need<HTMLInputElement>('pull');
  const close = need<HTMLButtonElement>('close');
  const flightHome = need<HTMLElement>('flight');
  const names = need<HTMLElement>('names');
  const tags = new Map<string, HTMLButtonElement>();
  root.querySelectorAll<HTMLButtonElement>('[data-xv-tag]').forEach((tag) => tags.set(tag.dataset.xvTag!, tag));

  // The plate's redlines sit over the piece, so they live in a layer above it, laid on the well.
  const over = document.createElement('div');
  over.className = 'xv__over';
  over.style.cssText = 'position:absolute;overflow:hidden;pointer-events:none;';
  const red = need<SVGSVGElement>('red');
  const scaleTag = need<HTMLElement>('scale');
  over.append(red, scaleTag);
  bench.append(over);

  const query = new URLSearchParams(location.search);
  const knob = (name: keyof typeof TUNE) => {
    const given = Number(query.get(name));
    return query.has(name) && Number.isFinite(given) ? given : (TUNE[name] as number);
  };
  const REST = { tilt: knob('tilt'), yaw: knob('yaw'), gap: query.has('gap') ? knob('gap') : (model.gap ?? TUNE.gap) };
  const OUT = { tilt: knob('outTilt'), yaw: knob('outYaw') };
  const MOST = knob('most');
  const PLATE_MOST = knob('plateMost');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || document.documentElement.dataset.motion === 'reduced';

  // ---------------------------------------------------------------- the model

  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;';
  const env: Env = {
    text(text, size, weight, track = 0) {
      probe.style.font = `${weight} ${size * 10}px/1 var(--aura-type-family)`;
      probe.style.letterSpacing = `${track * 10}px`;
      probe.textContent = text;
      root.append(probe);
      const width = probe.getBoundingClientRect().width / 10;
      probe.remove();
      return Math.round(width * 2) / 2;
    },
    radius: (name) => parseFloat(getComputedStyle(root).getPropertyValue(`--aura-radius-${name}`)) || 0,
  };
  let pieces = model.build(env, root.dataset.state ?? model.states[0]!.id);
  let byId = new Map(pieces.map((piece) => [piece.id, piece]));
  // A piece that is not in a form (`absent`) is left out of what is sized from the forms. A model
  // that has such pieces is sized from every form, so no form is cut off by another's size.
  const first = (pieces.some((piece) => piece.absent) ? model.states.flatMap((form) => model.build(env, form.id)) : pieces).filter((piece) => !piece.absent);
  const levels = Math.max(...first.map((piece) => piece.level)) + 1;
  // The footprint: the box that holds every piece, as they first stand.
  const foot: Rect = (() => {
    const x = Math.min(...first.map((piece) => piece.x));
    const y = Math.min(...first.map((piece) => piece.y));
    return { x, y, w: Math.max(...first.map((piece) => piece.x + piece.w)) - x, h: Math.max(...first.map((piece) => piece.y + piece.h)) - y };
  })();
  const footC: Point = [foot.x + foot.w / 2, foot.y + foot.h / 2];
  // How many px a piece is drawn at to each of the system's px: enough to be sharp at the largest
  // size the model is ever shown, and no more. A large model is shown small, and drawing it at
  // four times that would be sixteen times the paint for every frame it moves.
  const unit = clamp(Math.ceil(1100 / Math.max(foot.w, foot.h)), 1, TUNE.unit);
  // The floor ring stands off the footprint's long ends a little and its sides more: an oval.
  const ringOf = (w: number, h: number): Point => {
    const x = h > w ? Math.min(h / 2 + RING_X, w / 2 + RING_Y) : w / 2 + RING_X;
    return [x, h > w ? h / 2 + RING_X : Math.min(x, h / 2 + RING_Y)];
  };
  const [ringX, ringY] = ringOf(foot.w, foot.h);
  root.style.setProperty('--xv-r', String(first.reduce((best, piece) => (piece.w * piece.h > best.w * best.h ? piece : best)).r));

  // A piece the colour of the ground would be lost on it: such a piece gets a line of ink round it.
  const tone = document.createElement('i');
  tone.style.cssText = 'position:absolute;visibility:hidden;';
  /** What a colour comes to under the page's settings as they stand. Looked up once for each
      repaint: a new theme or palette empties the list. */
  const tones = new Map<string, string>();
  const seen = (colour: string): string => {
    let value = tones.get(colour);
    if (value === undefined) {
      tone.style.color = colour;
      root.append(tone);
      value = getComputedStyle(tone).color;
      tone.remove();
      tones.set(colour, value);
    }
    return value;
  };
  // A solid colour near the ground's own is lost. A see-through one is a wash and is meant to be
  // soft: it is lost only when it barely shows at all, as glass does on a pale ground.
  const lost = (colour: string | undefined) => {
    if (colour === undefined) return false;
    const own = seen(colour);
    return contrast(own, seen('var(--xv-well)')) < (rgba(own)[3] < 1 ? 1.3 : 2.2);
  };

  /** Put a shape's place, size and corners on an element. Its place is measured from `from`. */
  function seat(el: HTMLElement, at: Rect, r: number, unit: number, from: Point, corners?: 'top'): void {
    el.style.left = `${(at.x - from[0]) * unit}px`;
    el.style.top = `${(at.y - from[1]) * unit}px`;
    el.style.inlineSize = `${at.w * unit}px`;
    el.style.blockSize = `${at.h * unit}px`;
    const round = `${Math.min(r, at.w / 2, at.h / 2) * unit}px`;
    el.style.borderRadius = corners === 'top' ? `${round} ${round} 0 0` : round;
  }

  /** Put one shape's place and paint on an element. */
  function dress(el: HTMLElement, at: Rect, r: number, p: Solo, unit: number, from: Point, corners?: 'top'): void {
    seat(el, at, r, unit, from, corners);
    const kind = `${p.kind}:${p.kind === 'text' ? p.text : p.kind === 'icon' ? p.d : ''}`;
    if (el.dataset.made !== kind) {
      el.dataset.made = kind;
      el.dataset.paint = p.kind;
      if (p.kind === 'text') el.textContent = p.text;
      else if (p.kind === 'icon') el.innerHTML = `<svg viewBox="0 0 ${p.view} ${p.view}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path class="xv__edge" d="${p.d}"/><path d="${p.d}"/></svg>`;
      else if (p.kind === 'arc') {
        const c = at.w / 2;
        const rr = c - p.stroke / 2;
        const turn = 2 * Math.PI * rr;
        const ring = `cx="${c}" cy="${c}" r="${rr}" stroke-dasharray="${(turn * 0.7).toFixed(2)} ${turn.toFixed(2)}" transform="rotate(-90 ${c} ${c})"`;
        el.innerHTML = `<svg viewBox="0 0 ${at.w} ${at.w}" fill="none" stroke="currentColor" stroke-linecap="round"><circle class="xv__edge" ${ring}/><circle ${ring}/></svg>`;
      } else el.replaceChildren();
    }
    el.style.background = p.kind === 'box' && p.fill ? p.fill : '';
    el.style.setProperty('--xv-ring', p.kind === 'box' && p.ring ? `inset 0 0 0 ${p.ring.w * unit}px ${p.ring.color}` : '0 0 #0000');
    el.style.color = p.kind === 'text' || p.kind === 'icon' || p.kind === 'arc' ? p.color : '';
    if (p.kind === 'text') {
      el.style.fontSize = `${p.size * unit}px`;
      el.style.lineHeight = `${p.line * unit}px`;
      el.style.fontWeight = String(p.weight);
      el.style.textAlign = p.align ?? '';
      el.style.textDecoration = p.strike ? 'line-through' : '';
      el.style.fontVariantNumeric = p.tabular ? 'tabular-nums' : '';
      el.style.letterSpacing = p.track ? `${p.track * unit}px` : '';
    }
    if (p.kind === 'icon' || p.kind === 'arc') el.style.setProperty('--xv-stroke', String(p.stroke));
    // A line of ink round a shape that would be lost on the ground. A hairline is left as it is:
    // a line round it would make it something else.
    const own = p.kind === 'box' ? (p.fill ?? p.ring?.color) : p.kind === 'none' ? undefined : p.color;
    el.dataset.key = Math.min(at.w, at.h) > 4 && lost(own) ? '1' : '0';
  }

  /** Put a piece's place, shape and paint on its element. A piece of several shapes holds one
      element for each, placed from its own corner. Where there are many of a piece, an element
      shows the one that comes apart (own), the others (rest), or all of them (whole). */
  function paint(el: HTMLElement, piece: Piece, unit: number, which: Which = (el.dataset.which as Which | undefined) ?? 'own'): void {
    el.dataset.which = which;
    if (piece.ground) el.dataset.ground = '1';
    const p = piece.paint;
    if (p.kind !== 'group') {
      delete el.dataset.each;
      dress(el, piece, piece.r, p, unit, [foot.x, foot.y], piece.corners);
      return;
    }
    const others = piece.rest?.bits ?? [];
    const bits = which === 'rest' ? others : which === 'whole' ? [...p.bits, ...others] : p.bits;
    // Its own box holds the shapes and paints nothing. The shapes it already has are kept and
    // painted again: nothing is made twice.
    if (el.dataset.made !== 'group') {
      el.replaceChildren();
      el.style.background = el.style.color = '';
      el.style.setProperty('--xv-ring', '0 0 #0000');
      el.dataset.made = el.dataset.paint = 'group';
    }
    seat(el, piece, piece.r, unit, [foot.x, foot.y], piece.corners);
    el.dataset.each = p.each ? '1' : '0';
    // Its shapes take the line of ink from it, each one that needs it.
    el.dataset.key = '1';
    while (el.children.length > bits.length) el.lastElementChild!.remove();
    while (el.children.length < bits.length) {
      const bit = document.createElement('div');
      bit.className = 'xv__bit';
      el.append(bit);
    }
    bits.forEach((bit, k) => dress(el.children[k] as HTMLElement, bit, bit.r, bit.paint, unit, [piece.x, piece.y]));
  }

  /** One sheet the size of the whole footprint, holding the given pieces at their places. */
  function sheet(ids: string[], unit: number, which: Which = 'own'): HTMLElement {
    const plane = document.createElement('div');
    plane.className = 'xv__plane';
    plane.dataset.unit = String(unit);
    plane.style.setProperty('--u', `${unit}px`);
    plane.style.inlineSize = `${foot.w * unit}px`;
    plane.style.blockSize = `${foot.h * unit}px`;
    for (const id of ids) {
      const el = document.createElement('div');
      el.className = 'xv__piece';
      el.dataset.piece = id;
      paint(el, byId.get(id)!, unit, which);
      plane.append(el);
    }
    return plane;
  }

  // -------------------------------------------------------------- the clock

  let clock = performance.now();
  let frame = 0;
  let revealLines = 0;
  let visible = root.dataset.xv !== 'section';
  const wake = () => {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  };
  /** The time a new move starts from. The clock stops when nothing moves, so its last reading may
      be long past: a move timed from that would be part over, or all over, in its first frame. */
  const startTime = () => {
    if (!frame) clock = performance.now();
    return clock;
  };

  /** One number on the clock. A new target starts from wherever it is: nothing restarts. */
  class Anim {
    v: number;
    private a: number;
    private b: number;
    private t0 = 0;
    private d = 0;
    private e = EASE.standard;
    done = true;
    constructor(v: number) {
      this.v = this.a = this.b = v;
    }
    get target() {
      return this.b;
    }
    to(target: number, dur: number, delay = 0, e = EASE.standard) {
      if (still()) return this.jump(target);
      this.a = this.v;
      this.b = target;
      this.t0 = startTime() + delay;
      this.d = dur;
      this.e = e;
      this.done = false;
      wake();
    }
    jump(v: number) {
      this.v = this.a = this.b = v;
      this.done = true;
      wake();
    }
    step(now: number) {
      if (this.done) return;
      const p = this.d <= 0 ? (now >= this.t0 ? 1 : 0) : clamp((now - this.t0) / this.d, 0, 1);
      this.v = mix(this.a, this.b, this.e(p));
      if (p >= 1) this.done = true;
    }
  }

  const cam = { yaw: new Anim(0), tilt: new Anim(0) };
  const place = { x: new Anim(0), y: new Anim(0), s: new Anim(1) };
  /** Where each column of names starts: the one before the model, and the one after it. */
  const tagX = { start: new Anim(0), end: new Anim(0) };
  /** The plate: 0 away, 1 in its place. */
  const stage = new Anim(0);
  /** The top and bottom of the room the drawing and its names have: less while the plate is under them. */
  const lot = { top: new Anim(0), bottom: new Anim(0) };
  const parts = pieces.map((piece, index) => ({
    piece,
    index,
    apart: new Anim(0),
    lift: new Anim(0),
    out: new Anim(0),
    /** 1 while the piece is in the form, 0 while it is not: a piece fades in and out. */
    here: new Anim(piece.absent ? 0 : 1),
    /** Where it is drawn: a piece that moves between states slides there. */
    at: { x: new Anim(piece.x), y: new Anim(piece.y) },
    plane: sheet([piece.id], unit),
    /** Where there are many of it: the ones that stay put, on their own level. */
    rest: piece.rest ? sheet([piece.id], unit, 'rest') : null,
  }));
  /** Where a piece's line ends on it: its near corner on its name's side, unless it says otherwise. */
  const anchorOf = (piece: Piece, x = piece.x, y = piece.y): Point => {
    const end = piece.side === 'end';
    return piece.anchor ? [piece.anchor.x + x - piece.x, piece.anchor.y + y - piece.y] : [x + (end ? piece.w : 0), y + (end ? piece.h : 0)];
  };
  // The names on each side, lowest on the page first: by how low each one's line meets the edge of
  // its plane in the resting view, so the lines of one side never cross.
  const drop = (piece: Piece) => {
    const x = (piece.side === 'end' ? foot.x + foot.w : foot.x) - footC[0];
    const y = anchorOf(piece)[1] - footC[1];
    const z = (piece.level - (levels - 1) / 2) * REST.gap;
    return (x * Math.sin(rad(REST.yaw)) + y * Math.cos(rad(REST.yaw))) * Math.cos(rad(REST.tilt)) - z * Math.sin(rad(REST.tilt));
  };
  const sides = (['start', 'end'] as const).map((side) => ({
    side,
    parts: parts.filter((part) => part.piece.side === side).sort((a, b) => drop(b.piece) - drop(a.piece) || a.index - b.index),
  }));
  const partOf = (id: string) => parts.find((part) => part.piece.id === id)!;
  const shade = document.createElement('div');
  shade.className = 'xv__plane';
  shade.style.setProperty('--u', `${unit}px`);
  shade.style.inlineSize = `${foot.w * unit}px`;
  shade.style.blockSize = `${foot.h * unit}px`;
  shade.innerHTML = '<div class="xv__shade"></div>';
  space.replaceChildren(shade, ...parts.flatMap((part) => (part.rest ? [part.rest, part.plane] : [part.plane])));

  // The lines under the model: the floor ring, the four seat lines, a leader to each name.
  const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, cls: string, into: Element = lines) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    el.setAttribute('class', cls);
    into.append(el);
    return el;
  };
  lines.replaceChildren();
  const ring = svgEl('path', 'xv__ring');
  const ringFaint = svgEl('path', 'xv__ring xv__ring--faint');
  const ticks = svgEl('path', 'xv__ticks');
  const guides = svgEl('path', 'xv__guides');
  const leaders = new Map(pieces.map((piece) => [piece.id, { path: svgEl('path', 'xv__leader'), dot: svgEl('circle', 'xv__dot') }]));

  // ------------------------------------------------------------------ state

  let chosen: string | null = null;
  let landed = false;
  let hot: string | null = null;
  let pinnedDim: string | null = null;
  let apart = 1;
  let box = bench.getBoundingClientRect();
  let wellBox = { cx: 0, cy: 0, w: 0, h: 0, left: 0, top: 0 };
  /** The plate in its place, in px from the bench's corner; how far off it waits when no piece is
      out; and how far from its place it is drawn right now. It comes on from the side it stands
      on (from below, where it stands under the drawing), on the drawing's own clock: the drawing
      gives way as it arrives, and neither is ever over the other. */
  let plateBox = { left: 0, top: 0, w: 0, h: 0 };
  let stageFrom: Point = [0, 0];
  let slid: Point = [0, 0];
  /** The room the drawing has, in px from the bench's corner. */
  let room = { left: 0, top: 0, right: 0, bottom: 0 };
  const tagWide = { start: 0, end: 0 };
  const tagSize = new Map<string, { w: number; h: number }>();

  interface Flight {
    space: HTMLElement;
    plane: HTMLElement;
    s: number;
    /** Where system (0, 0) lands on the plate, in px from the well's corner. */
    ox: number;
    oy: number;
    /** The sheet's centre at rest, in px from the bench's centre. */
    sx: number;
    sy: number;
    /** How far the plate's view has gone since the piece landed, in px: a state moved it. */
    px: number;
    py: number;
  }
  const flights = new Map<string, Flight>();

  function measure(): void {
    box = bench.getBoundingClientRect();
    // A wrapped toolbar takes space from the drawing, never from its labels.
    root.style.setProperty('--xv-controls-h', controls.offsetHeight + 'px');
    const g = ground.getBoundingClientRect();
    room = { left: g.left - box.left, top: g.top - box.top, right: g.right - box.left, bottom: g.bottom - box.top };
    // The plate and its well are measured where they stand when a piece is out, wherever they are now.
    const p = plate.getBoundingClientRect();
    plateBox = { left: p.left - slid[0] - box.left, top: p.top - slid[1] - box.top, w: p.width, h: p.height };
    const aside = plateBox.w < box.width * 0.8;
    const atEnd = plateBox.left + plateBox.w / 2 > box.width / 2;
    stageFrom = aside ? [atEnd ? box.width - plateBox.left : -(plateBox.left + plateBox.w), 0] : [0, box.height - plateBox.top];
    const w = well.getBoundingClientRect();
    const wl = w.left - slid[0];
    const wt = w.top - slid[1];
    wellBox = { cx: wl + w.width / 2 - (box.left + box.width / 2), cy: wt + w.height / 2 - (box.top + box.height / 2), w: w.width, h: w.height, left: wl - box.left, top: wt - box.top };
    over.style.left = `${wellBox.left}px`;
    over.style.top = `${wellBox.top}px`;
    over.style.inlineSize = `${w.width}px`;
    over.style.blockSize = `${w.height}px`;
    over.style.borderRadius = getComputedStyle(well).borderRadius;
    const count = Math.max(...sides.map(side => side.parts.length));
    const step = Math.floor(g.height / Math.max(1, count));
    root.style.setProperty('--xv-tag-h', clamp(step - 4, 24, 32) + 'px');
    for (const [id, tag] of tags) tagSize.set(id, { w: tag.offsetWidth, h: tag.offsetHeight });
    widen();
  }
  /** The width of each column of names: the widest of the names that are shown. */
  function widen(): void {
    for (const { side, parts: group } of sides) tagWide[side] = Math.max(0, ...group.filter((part) => !part.piece.absent).map((part) => tagSize.get(part.piece.id)?.w ?? 0));
  }
  /** A piece that is not in the form is not drawn on the plate's ground either. */
  function settleBacking(): void {
    backing.querySelectorAll<HTMLElement>('.xv__piece').forEach((el) => {
      el.style.visibility = byId.get(el.dataset.piece ?? '')?.absent ? 'hidden' : '';
    });
  }

  /** Where the assembly stands: the middle of the room it has, at the size that fits. */
  function arrange(dur: number): void {
    const beside = chosen !== null && plateBox.w < box.width * 0.8;
    const below = chosen !== null && !beside;
    const left = room.left;
    const right = beside ? plateBox.left - 28 : room.right;
    const top = room.top;
    const bottom = below ? plateBox.top - 16 : room.bottom;
    // What the view it is going to covers, in system px: every piece fully apart, and the floor ring.
    const pose = chosen ? OUT : REST;
    const cy = Math.cos(rad(pose.yaw));
    const sy = Math.sin(rad(pose.yaw));
    const ct = Math.cos(rad(pose.tilt));
    const st = Math.sin(rad(pose.tilt));
    const high = ((levels - 1) / 2) * REST.gap;
    const on = (x: number, y: number, z: number): [number, number, number] => [x * cy - y * sy, (x * sy + y * cy) * ct - z * st, (x * sy + y * cy) * st + z * ct];
    /** The corners of a footprint's stack, fully apart, and of the floor ring under it. */
    const cornersOf = (w: number, h: number): Array<[number, number, number]> => {
      const all: Array<[number, number, number]> = [];
      const [rx, ry] = ringOf(w, h);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as Point[]) {
        for (const z of [-high, high]) all.push(on((a * w) / 2, (b * h) / 2, z));
      }
      for (let i = 0; i < 24; i++) all.push(on(rx * Math.cos(rad(i * 15)), ry * Math.sin(rad(i * 15)), -high - FLOOR));
      return all;
    };
    const corners = cornersOf(foot.w, foot.h);
    // The size is a card's: a model smaller than a card is fitted as a card would be, and is
    // drawn small. Fitted to itself it would be enlarged to fill the stage.
    const sized = cornersOf(Math.max(foot.w, TUNE.leastW), Math.max(foot.h, TUNE.leastH));
    // A column of names on each side that has any, and the model between them.
    const gap = chosen ? TAG_GAP_OUT : TAG_GAP;
    const before = tagWide.start ? tagWide.start + gap : 0;
    const after = tagWide.end ? tagWide.end + gap : 0;
    // A large model's near end is drawn larger than its far end: it is fitted as it will be drawn,
    // at the size a first fit gives.
    const fit = (at: number, of: Array<[number, number, number]>) => {
      const cover = of.map(([x, y, z]): Point => {
        const k = at > 0 && eye > 2200 ? eye / (eye - z * at) : 1;
        return [x * k, y * k];
      });
      const xs = cover.map((point) => point[0]);
      const ys = cover.map((point) => point[1]);
      const wide = Math.max(...xs) - Math.min(...xs);
      const tall = Math.max(...ys) - Math.min(...ys);
      // Whatever size fits: with the plate up there is less room, and the drawing gives way to it.
      return { xs, ys, wide, s: clamp(Math.min((right - left - before - after) / wide, (bottom - top) / tall) * 0.94, 0.08, MOST) };
    };
    const { s } = fit(fit(0, sized).s, sized);
    // Where it stands is its own: the names keep close to the model, whatever size it was fitted as.
    const { xs, ys, wide } = fit(s, corners);
    const from = left + (right - left - before - after - wide * s) / 2;
    tagX.start.to(from, dur);
    tagX.end.to(from + before + wide * s + gap, dur);
    place.x.to(from + before - Math.min(...xs) * s - box.width / 2, dur);
    place.y.to((top + bottom) / 2 - ((Math.max(...ys) + Math.min(...ys)) / 2) * s - box.height / 2, dur);
    place.s.to(s, dur);
    lot.top.to(top, dur);
    lot.bottom.to(bottom, dur);
  }

  function stageOf(piece: Piece) {
    // A close-up may deliberately crop context. Always include the measured
    // edges and allow tall sheets to fit below 1× on shorter screens.
    const { x, y, w, h } = piece.frame;
    const xs = [x, x + w], ys = [y, y + h];
    for (const dim of piece.dims) {
      if (dim.kind === 'v') {
        xs.push(dim.edge);
        ys.push(dim.y1, dim.y2);
      } else if (dim.kind === 'r') {
        xs.push(dim.x, dim.x + dim.r);
        ys.push(dim.y, dim.y + dim.r);
      } else {
        xs.push(dim.x1, dim.x2);
        ys.push(dim.kind === 'h' ? dim.edge : dim.y);
      }
    }
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    const fit = Math.min(PLATE_MOST, (wellBox.w - 2 * TUNE.marginX) / (right - left), (wellBox.h - 2 * TUNE.marginY) / (bottom - top));
    const s = TUNE.steps.findLast(step => step <= fit) ?? Math.max(0.1, Math.floor(fit * 20) / 20);
    const ox = Math.round((wellBox.w - (left + right) * s) / 2);
    const oy = Math.round((wellBox.h - (top + bottom) * s) / 2);
    return { s, ox, oy, sx: wellBox.left + ox + footC[0] * s - box.width / 2, sy: wellBox.top + oy + footC[1] * s - box.height / 2 };
  }

  function flightFor(id: string): Flight {
    flights.get(id)?.space.remove();
    const at = stageOf(byId.get(id)!);
    const room = document.createElement('div');
    room.className = 'xv__space xv__space--flight';
    const plane = sheet([id], at.s);
    plane.style.setProperty('--hair', '1px');
    plane.style.setProperty('--hair-n', String(1 / at.s));
    room.append(plane);
    flightHome.before(room);
    const flight = { space: room, plane, ...at, px: 0, py: 0 };
    flights.set(id, flight);
    return flight;
  }

  // ------------------------------------------------------------- the plate

  function fillWords(id: string): void {
    const piece = byId.get(id)!;
    nameEl.textContent = piece.label;
    rowsEl.replaceChildren(
      ...piece.dims.map((dim) => {
        const li = document.createElement('li');
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'xv__row';
        row.dataset.dim = dim.id;
        row.setAttribute('aria-pressed', String(dim.id === pinnedDim));
        const value = dim.kind === 'h' || dim.kind === 'in' ? dim.x2 - dim.x1 : dim.kind === 'v' ? dim.y2 - dim.y1 : dim.r;
        row.innerHTML = `<span></span><b></b>${dim.token ? '<code></code>' : ''}`;
        row.children[0]!.textContent = dim.label;
        row.children[1]!.textContent = fmt(value);
        if (dim.token) row.children[2]!.textContent = dim.token;
        li.append(row);
        return li;
      }),
    );
  }

  function fillPlate(id: string): void {
    const piece = byId.get(id)!;
    const flight = flights.get(id)!;
    scaleTag.textContent = `${flight.s}×`;
    // What it sits on, faint, in true position.
    const under = sheet(piece.context, flight.s, 'whole');
    if (piece.rest) under.append(...sheet([id], flight.s, 'rest').children);
    under.style.setProperty('--hair', '1px');
    under.style.setProperty('--hair-n', String(1 / flight.s));
    under.style.transform = `translate(${flight.ox + foot.x * flight.s}px, ${flight.oy + foot.y * flight.s}px)`;
    backing.replaceChildren(under);
    settleBacking();
    drawGrid(flight);
  }

  // Preserve the model's 4 px rhythm. Thin out minor rules before they
  // become a haze, especially when a whole sheet fits inside the well.
  const gridStep = (s: number) => s * (s < 0.5 ? 32 : s < 1 ? 16 : s < 2 ? 8 : 4);
  function drawGrid(flight: Flight): void {
    const step = gridStep(flight.s);
    let minor = '', major = '';
    for (const vertical of [true, false]) {
      const origin = vertical ? flight.ox : flight.oy;
      const limit = vertical ? wellBox.w : wellBox.h;
      for (let i = Math.floor(-origin / step); origin + i * step < limit + step; i++) {
        const at = Math.round(origin + i * step) + 0.5;
        const rule = vertical ? `M${at} ${-step}V${wellBox.h + step}` : `M${-step} ${at}H${wellBox.w + step}`;
        if (i % 4) minor += rule;
        else major += rule;
      }
    }
    grid.innerHTML = `<path d="${minor}"/><path class="xv__major" d="${major}"/>`;
  }

  /** The plate's view goes to a new place: a state has moved the piece it frames, or what it
      frames. The piece and what is under it go together, as margins, on the clock a piece's own
      move between states runs on (styles/exploded.css), so a piece the view follows holds still
      on the plate while the rest slides by under it. */
  function pan(flight: Flight, ox: number, oy: number): void {
    const dx = ox - flight.ox;
    const dy = oy - flight.oy;
    flight.ox = ox;
    flight.oy = oy;
    flight.px += dx;
    flight.py += dy;
    const under = backing.firstElementChild as HTMLElement | null;
    for (const sheetEl of [flight.plane, under]) {
      if (!sheetEl) continue;
      sheetEl.style.marginLeft = `${flight.px}px`;
      sheetEl.style.marginTop = `${flight.py}px`;
    }
    // The grid is the same everywhere but for where its lines fall: it slides the part of a step
    // that is left over.
    const step = gridStep(flight.s);
    drawGrid(flight);
    grid.style.transition = 'none';
    grid.style.translate = `${-(dx % step)}px ${-(dy % step)}px`;
    void grid.getBoundingClientRect();
    grid.style.transition = '';
    grid.style.translate = '0px 0px';
  }

  /** Dimension lines as a drawing office sets them, on whole pixels, measured from the model.
      They draw on as a piece lands. Set again under a piece that is already there, for a new theme
      or a new size of window, they are simply there. */
  function drawRed(id: string, atOnce = false): void {
    cancelAnimationFrame(revealLines);
    const piece = byId.get(id)!;
    const flight = flights.get(id)!;
    const X = (x: number) => Math.round(flight.ox + x * flight.s) + 0.5;
    const Y = (y: number) => Math.round(flight.oy + y * flight.s) + 0.5;
    red.replaceChildren();
    red.classList.remove('is-on', 'has-hot');
    red.classList.toggle('is-set', atOnce);
    const labels: Array<{ left: number; right: number; y: number }> = [];
    piece.dims.forEach((dim, index) => {
      const g = svgEl('g', 'xv__dim', red);
      g.dataset.dim = dim.id;
      g.style.setProperty('--xv-wait', `${index * 55}ms`);
      const path = (d: string, cls: string) => {
        const el = svgEl('path', cls, g);
        el.setAttribute('d', d);
        if (cls.includes('xv__draw')) el.setAttribute('pathLength', '1');
        return el;
      };
      const figure = (x: number, y: number, value: number, anchor = 'middle') => {
        // Labels use fixed-width figures. Pack them without forcing SVG layout
        // between writes. Neighbouring short dimensions can share a baseline.
        const text = fmt(value);
        const width = text.length * 7.5;
        const offset = anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0;
        const left = clamp(x - offset, 6, wellBox.w - width - 6);
        const dir = anchor === 'start' ? 1 : -1;
        const gap = (pos: number) => labels.every(other =>
          Math.abs(y - other.y) >= 17 || pos >= other.right + 6 || pos + width <= other.left - 6);
        const start = [0, 1, -1, 2, -2].map(i => left + dir * i * (width + 12))
          .find(pos => pos >= 5 && pos + width < wellBox.w - 4 && gap(pos)) ?? left;
        labels.push({ left: start, right: start + width, y });
        x = start + offset;
        const el = svgEl('text', 'xv__figure', g);
        el.setAttribute('x', String(x));
        el.setAttribute('y', String(y));
        el.setAttribute('text-anchor', anchor);
        el.setAttribute('dominant-baseline', 'central');
        el.textContent = text;
      };
      if (dim.kind === 'h') {
        const dir = dim.side === 'above' ? -1 : 1;
        const xa = X(dim.x1);
        const xb = X(dim.x2);
        const y = Y(dim.edge) + dir * (20 + (dim.level ?? 0) * 24);
        const mid = (xa + xb) / 2;
        path(`M${xa} ${Y(dim.ya) + dir * 4}V${y + dir * 5}M${xb} ${Y(dim.yb) + dir * 4}V${y + dir * 5}`, 'xv__ext xv__draw');
        path(`M${mid} ${y}H${xa}`, 'xv__draw');
        path(`M${mid} ${y}H${xb}`, 'xv__draw');
        path(`M${xa - 3} ${y + 3}l6 -6M${xb - 3} ${y + 3}l6 -6`, 'xv__draw');
        path(`M${xa} ${y}H${xb}`, 'xv__hit');
        if (xb - xa < 40) figure(xb + 10, y, dim.x2 - dim.x1, 'start');
        else figure(mid, y, dim.x2 - dim.x1);
      } else if (dim.kind === 'v') {
        const dir = dim.side === 'start' ? -1 : 1;
        const ya = Y(dim.y1);
        const yb = Y(dim.y2);
        const mid = (ya + yb) / 2;
        // An inset is measured right at the edge. Give a height at the
        // same midpoint its own outer dimension line.
        const inset = dim.side === 'start' && piece.dims.some(d =>
          d.kind === 'in' && Math.abs(Y(d.y) - mid) < 17 && Math.abs(X(d.x1) - X(dim.edge)) < 16);
        const x = X(dim.edge) + dir * (inset ? 66 : 24 + (dim.level ?? 0) * 28);
        path(`M${X(dim.xa) + dir * 4} ${ya}H${x + dir * 5}M${X(dim.xb) + dir * 4} ${yb}H${x + dir * 5}`, 'xv__ext xv__draw');
        path(`M${x} ${mid}V${ya}`, 'xv__draw');
        path(`M${x} ${mid}V${yb}`, 'xv__draw');
        path(`M${x - 3} ${ya + 3}l6 -6M${x - 3} ${yb + 3}l6 -6`, 'xv__draw');
        path(`M${x} ${ya}V${yb}`, 'xv__hit');
        if (yb - ya < 30) figure(x + dir * 12, mid, dim.y2 - dim.y1, dir < 0 ? 'end' : 'start');
        else figure(x, mid, dim.y2 - dim.y1);
      } else if (dim.kind === 'in') {
        const xa = X(dim.x1);
        const xb = X(dim.x2);
        const y = Y(dim.y);
        path(`M${xa} ${y - 7}v14M${xb} ${y - 7}v14`, 'xv__draw');
        path(`M${xa} ${y}h-16M${xb} ${y}h16`, 'xv__draw');
        path(`M${xa - 16} ${y}H${xb + 16}`, 'xv__hit');
        figure(xa - 24, y, dim.x2 - dim.x1, 'end');
      } else {
        const rs = dim.r * flight.s;
        const cx = X(dim.x + dim.r);
        const cy = Y(dim.y + dim.r);
        const mx = cx - rs * Math.SQRT1_2;
        const my = cy - rs * Math.SQRT1_2;
        path(`M${X(dim.x)} ${cy}A${rs} ${rs} 0 0 1 ${cx} ${Y(dim.y)}`, 'xv__arc xv__draw');
        path(`M${cx} ${cy}L${mx} ${my}`, 'xv__arc xv__ext xv__draw');
        path(`M${cx - 4} ${cy}h8M${cx} ${cy - 4}v8`, 'xv__draw');
        path(`M${mx} ${my}l-14 -14`, 'xv__arc xv__draw');
        path(`M${X(dim.x)} ${cy}A${rs} ${rs} 0 0 1 ${cx} ${Y(dim.y)}`, 'xv__hit');
        figure(mx - 20, my - 20, dim.r, 'end');
      }
    });
    // The drawing can animate, but a measurement must always read true.
    setHotDim(null);
    if (atOnce || still()) red.classList.add('is-on');
    else revealLines = requestAnimationFrame(() => red.classList.add('is-on'));
  }

  function setHotDim(id: string | null): void {
    id ??= pinnedDim;
    red.classList.toggle('has-hot', id !== null);
    red.querySelectorAll<SVGGElement>('.xv__dim').forEach((g) => g.classList.toggle('is-hot', g.dataset.dim === id));
    rowsEl.querySelectorAll<HTMLElement>('.xv__row').forEach(row => {
      row.classList.toggle('is-hot', row.dataset.dim === id);
      row.setAttribute('aria-pressed', String(row.dataset.dim === pinnedDim));
    });
  }

  // ---------------------------------------------------------------- choices

  function choose(id: string | null): void {
    if (id === chosen || (id !== null && byId.get(id)?.absent)) return;
    if (id && apart < 0.72) setApart(1, 'step');
    const before = chosen;
    chosen = id;
    cancelAnimationFrame(revealLines);
    landed = false;
    root.classList.remove('is-landed');
    red.classList.remove('is-on');
    pinnedDim = null;
    setHotDim(null);
    if (before) {
      partOf(before).out.to(0, TUNE.home, 0, EASE.standard);
      // It goes home from where it stands: the plate's own move is let go as it leaves.
      const leaving = flights.get(before);
      if (leaving) leaving.plane.style.marginLeft = leaving.plane.style.marginTop = '0px';
    }
    root.classList.toggle('has-chosen', id !== null);
    plate.inert = !id;
    if (id) fillWords(id);
    measure();
    if (id) {
      flightFor(id);
      fillPlate(id);
      partOf(id).out.to(1, TUNE.fly, before ? 90 : 0, EASE.standard);
    }
    for (const [key, tag] of tags) tag.setAttribute('aria-pressed', String(key === id));
    for (const part of parts) part.plane.classList.toggle('is-chosen', part.piece.id === id);
    for (const [key, leader] of leaders) {
      leader.path.classList.toggle('is-chosen', key === id);
      leader.dot.classList.toggle('is-chosen', key === id);
    }
    // The view goes with the choice: to the side while a piece is out, back when it is home.
    const pose = id ? OUT : REST;
    cam.yaw.to(pose.yaw, TUNE.fly);
    cam.tilt.to(pose.tilt, TUNE.fly);
    stage.to(id ? 1 : 0, TUNE.fly);
    arrange(TUNE.fly);
    wake();
  }

  function setHot(id: string | null): void {
    if (apart < 0.3) id = null;
    if (id === hot) return;
    const previous = hot;
    hot = id;
    for (const part of parts) {
      const on = part.piece.id === id;
      if (!on && part.piece.id !== previous) continue;
      part.lift.to(on ? TUNE.lift : 0, TUNE.hover, 0, EASE.out);
      part.plane.firstElementChild!.classList.toggle('is-hot', on);
      part.rest?.firstElementChild!.classList.toggle('is-hot', on);
    }
    for (const [key, tag] of tags) tag.classList.toggle('is-hot', key === id);
    for (const [key, leader] of leaders) {
      leader.path.classList.toggle('is-hot', key === id);
      leader.dot.classList.toggle('is-hot', key === id);
    }
  }

  function setApart(value: number, how: 'scrub' | 'step'): void {
    apart = clamp(value, 0, 1);
    if (apart < 0.3) setHot(null);
    if (apart < 0.05 && chosen) choose(null);
    pull.value = String(apart);
    const percent = Math.round(apart * 100);
    pull.style.setProperty('--xv-position', percent + '%');
    pull.setAttribute('aria-valuetext', !apart ? 'Assembled' : apart === 1 ? 'Fully exploded' : percent + '% apart');
    parts.forEach((part) => {
      if (how === 'scrub') part.apart.to(apart, 90, 0, EASE.line);
      else part.apart.to(apart, TUNE.open, part.piece.level * TUNE.stagger, EASE.standard);
    });
  }

  // ------------------------------------------------------------------ frame

  // The eye stands further off a large model, so its far end is not drawn much smaller than its near one.
  const eye = Math.max(parseFloat(getComputedStyle(root).getPropertyValue('--xv-eye')) || 2200, Math.round(6.5 * Math.hypot(foot.w, foot.h)));
  root.style.setProperty('--xv-eye', `${eye}px`);
  const flat = (m: Mat, x: number, y: number, z: number): Point => {
    const X = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
    const Y = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
    const Z = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
    const k = eye / (eye - Z);
    return [box.width / 2 + X * k, box.height / 2 + Y * k];
  };
  const toPath = (points: Point[], shut = false) => points.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + (shut ? 'Z' : '');

  const all = [cam.yaw, cam.tilt, place.x, place.y, place.s, tagX.start, tagX.end, stage, lot.top, lot.bottom, ...parts.flatMap((part) => [part.apart, part.lift, part.out, part.here, part.at.x, part.at.y])];
  function tick(now: number): void {
    frame = 0;
    clock = now;
    for (const anim of all) anim.step(now);

    // Follow the actual spacing, including a reversal mid-flight. Face the
    // reader when assembled and leave the working pose alone at full spread.
    const shown = parts.filter(part => !part.piece.absent);
    const spread = shown.reduce((sum, part) => sum + part.apart.v, 0) / shown.length;
    const turn = clamp(spread / 0.62, 0, 1);
    const angle = turn * turn * (3 - 2 * turn);
    const yaw = cam.yaw.v * angle;
    const tilt = cam.tilt.v * angle;
    const front = Math.min(MOST, (room.right - room.left) / Math.max(foot.w, TUNE.leastW) * 0.86,
      (room.bottom - room.top) / Math.max(foot.h, TUNE.leastH) * 0.88);
    const s = mix(front, place.s.v, angle);
    const x = place.x.v * angle;
    const y = mix((room.top + room.bottom - box.height) / 2, place.y.v, angle);
    const detail = clamp(spread * 5, 0, 1).toFixed(3);
    lines.style.opacity = detail;
    space.style.setProperty('--xv-detail', detail);
    // The plate, and what is drawn over it, where the clock has them.
    slid = [stageFrom[0] * (1 - stage.v), stageFrom[1] * (1 - stage.v)];
    plate.style.translate = over.style.translate = `${slid[0].toFixed(1)}px ${slid[1].toFixed(1)}px`;
    plate.style.visibility = over.style.visibility = stage.v > 0.001 ? 'visible' : 'hidden';
    const base = chain(move(x, y, 0), scale(s), leanBack(tilt), turnTable(yaw));
    const centre = chain(scale(1 / unit), move((-foot.w * unit) / 2, (-foot.h * unit) / 2, 0));
    space.style.setProperty('--hair', `${(1.2 * unit) / s}px`);
    space.style.setProperty('--hair-n', (1.2 / s).toFixed(4));
    const home = (part: (typeof parts)[number]) => (part.piece.level - (levels - 1) / 2) * REST.gap;
    const zs = parts.map((part) => home(part) * part.apart.v + part.index * 0.02 + part.lift.v);
    const floor = Math.min(...shown.map((part) => zs[part.index]!)) - 10 - (FLOOR - 10) * spread;

    parts.forEach((part, index) => {
      // A piece that comes into the form or leaves it fades.
      for (const el of [part.plane.firstElementChild, part.rest?.firstElementChild] as Array<HTMLElement | null | undefined>) {
        if (!el) continue;
        el.style.opacity = part.here.v < 1 ? part.here.v.toFixed(3) : '';
        el.style.visibility = part.here.v > 0.002 ? '' : 'hidden';
      }
      const name = tags.get(part.piece.id)?.parentElement;
      if (name) {
        name.style.opacity = part.here.v < 1 ? part.here.v.toFixed(3) : '';
        name.style.visibility = part.here.v > 0.002 ? '' : 'hidden';
      }
      part.plane.style.transform = css(chain(base, move(0, 0, zs[index]!), centre));
      if (part.rest && part.piece.rest) part.rest.style.transform = css(chain(base, move(0, 0, (part.piece.rest.level - (levels - 1) / 2) * REST.gap * part.apart.v + index * 0.02), centre));
      const piece = part.plane.firstElementChild!;
      const out = part.out.v;
      piece.classList.toggle('is-out', out > 0.02);
      const flight = flights.get(part.piece.id);
      if (!flight) return;
      if (out <= 0 && part.out.done && chosen !== part.piece.id) {
        flight.space.remove();
        flights.delete(part.piece.id);
        return;
      }
      // Out to the plate: it travels, turns to face on and grows as one move.
      const to = Math.round(yaw / 360) * 360;
      const pose = chain(
        move(mix(x, flight.sx, out), mix(y, flight.sy, out), 0),
        scale(mix(s, flight.s, out) * (1 + 0.05 * Math.sin(Math.PI * out))),
        leanBack(mix(tilt, 0, out)),
        turnTable(mix(yaw, to, out)),
        move(0, 0, mix(zs[index]!, 0, out)),
        scale(1 / flight.s),
        move((-foot.w * flight.s) / 2, (-foot.h * flight.s) / 2, 0),
      );
      flight.plane.style.transform = css(pose);
      flight.plane.style.setProperty('--hair', `${(1.2 * flight.s) / mix(s, flight.s, out)}px`);
      flight.plane.style.setProperty('--hair-n', (1.2 / mix(s, flight.s, out)).toFixed(4));
      // Keep a fine key around low-contrast shapes on the inspection grid.
      flight.plane.style.setProperty('--xv-k', (1 - 0.66 * out ** 2).toFixed(3));
      // Shut in by the well as it lands, so a piece larger than the well is cut by its edge.
      const shut = out ** 4;
      const edge = (inset: number) => `${mix(-900, inset, shut).toFixed(1)}px`;
      flight.space.style.clipPath = `inset(${edge(wellBox.top + slid[1])} ${edge(box.width - wellBox.left - wellBox.w - slid[0])} ${edge(box.height - wellBox.top - wellBox.h - slid[1])} ${edge(wellBox.left + slid[0])} round ${over.style.borderRadius || '0px'})`;
      flight.space.style.visibility = out > 0.001 ? 'visible' : 'hidden';
    });
    shade.style.transform = css(chain(base, move(0, 0, floor), centre));
    // The shadow goes most of the way while a piece is out: the stack is faint then, and it would show through.
    shade.style.opacity = String((0.1 + 0.12 * spread) * (model.shade ?? 1) * (1 - 0.8 * Math.max(...parts.map((part) => part.out.v))));

    // The floor ring with its marks, the seat lines, and a leader from each name.
    const round = (k: number) => Array.from({ length: 73 }, (_, i): Point => flat(base, ringX * k * Math.cos(rad(i * 5)), ringY * k * Math.sin(rad(i * 5)), floor));
    ring.setAttribute('d', toPath(round(1), true));
    ringFaint.setAttribute('d', toPath(round(0.6), true));
    let marks = '';
    for (let i = 0; i < 36; i++) {
      const a = rad(i * 10);
      const far = i % 9 === 0 ? 7 : 3;
      marks += toPath([flat(base, ringX * Math.cos(a), ringY * Math.sin(a), floor), flat(base, (ringX + far) * Math.cos(a), (ringY + far) * Math.sin(a), floor)]);
    }
    ticks.setAttribute('d', marks);
    // The seat lines: one up each corner of the footprint, as high as the highest piece that comes
    // near that corner. Where one of many comes apart, one more: up from the others, through it.
    const nearX = Math.max(48, foot.w * 0.15);
    const nearY = Math.max(48, foot.h * 0.15);
    const reachOf = (a: number, b: number) =>
      Math.max(
        floor,
        ...shown
          .filter(({ piece }) => (a < 0 ? piece.x - foot.x <= nearX : foot.x + foot.w - piece.x - piece.w <= nearX) && (b < 0 ? piece.y - foot.y <= nearY : foot.y + foot.h - piece.y - piece.h <= nearY))
          .map((part) => zs[part.index]!),
      );
    guides.setAttribute(
      'd',
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]
        .map(([a, b]) => toPath([flat(base, (a! * foot.w) / 2, (b! * foot.h) / 2, floor), flat(base, (a! * foot.w) / 2, (b! * foot.h) / 2, reachOf(a!, b!))]))
        .join('') +
        parts
          .filter((part) => part.piece.seat && part.piece.rest)
          .map((part) => {
            const { seat, rest } = part.piece;
            const low = (rest!.level - (levels - 1) / 2) * REST.gap * part.apart.v;
            return toPath([flat(base, seat!.x - footC[0], seat!.y - footC[1], low), flat(base, seat!.x - footC[0], seat!.y - footC[1], zs[part.index]!)]);
          })
          .join(''),
    );
    guides.style.opacity = String(spread);

    // Every name has one place and one line. A name stands in a column beside the model, level
    // with the edge of its piece's own plane, as the piece sits fully apart. Its line runs level
    // to that edge, then along the plane to the piece's near corner: a line never leaves its own
    // plane, so no two can cross and none runs over another piece. A name does not follow its
    // piece as the stack closes or a piece steps out: the line does, with one short turn.
    // The names and their lines are for the view fully apart: they go early as it closes, before
    // the lines have far to turn, and put together it is one thing with no names at all.
    const named = clamp((spread - 0.6) / 0.3, 0, 1);
    names.style.opacity = named.toFixed(3);
    names.inert = named < 0.4;
    for (const { side, parts: every } of sides) {
      const group = every.filter((part) => !part.piece.absent);
      // The line of a name that is not shown goes with it.
      for (const part of every) if (part.piece.absent) leaders.get(part.piece.id)!.path.style.opacity = leaders.get(part.piece.id)!.dot.style.opacity = (named * part.here.v).toFixed(3);
      if (!group.length) continue;
      const end = side === 'end';
      const dir = end ? -1 : 1;
      // Where a piece's line meets the edge of its plane, and the corner of the piece it ends on.
      const reach = (part: (typeof parts)[number], z: number): [Point, Point] => {
        const [ax, ay] = anchorOf(part.piece, part.at.x.v, part.at.y.v);
        return [flat(base, (end ? foot.x + foot.w : foot.x) - footC[0], ay - footC[1], z), flat(base, ax - footC[0], ay - footC[1], z)];
      };
      const wanted = group.map((part) => reach(part, home(part))[0][1]);
      const set = [...wanted];
      // The names stand a step apart, or closer where the room is short, so the column always fits.
      const step = Math.min(TAG_STEP, (lot.bottom.v - lot.top.v - 32) / Math.max(1, set.length - 1));
      for (let k = 1; k < set.length; k++) set[k] = Math.min(set[k]!, set[k - 1]! - step);
      const drift = set.reduce((sum, y, k) => sum + (y - wanted[k]!), 0) / set.length;
      // Then the column is kept in the room it has: pushed up from the bottom of it, then down
      // from the top, each name keeping its step from the next.
      const at = set.map((y) => y - drift);
      at[0] = Math.min(at[0]!, lot.bottom.v - 16);
      for (let k = 1; k < at.length; k++) at[k] = Math.min(at[k]!, at[k - 1]! - step);
      const top = at.length - 1;
      at[top] = Math.max(at[top]!, lot.top.v + 16);
      for (let k = top - 1; k >= 0; k--) at[k] = Math.max(at[k]!, at[k + 1]! + step);
      const column = end ? tagX.end.v : tagX.start.v + tagWide.start;
      group.forEach((part, k) => {
        const size = tagSize.get(part.piece.id);
        const tag = tags.get(part.piece.id);
        const leader = leaders.get(part.piece.id)!;
        if (!tag || !size) return;
        const y = at[k]!;
        tag.parentElement!.style.transform = `translate(${(end ? column : column - size.w).toFixed(1)}px, ${(y - size.h / 2).toFixed(1)}px)`;
        const [edge, corner] = reach(part, zs[part.index]!);
        const from: Point = [column + dir * 8, y];
        const off = Math.abs(edge[1] - y);
        const route: Point[] = [from];
        if (off >= 0.5) route.push([end ? Math.min(from[0] - 12, edge[0] + off) : Math.max(from[0] + 12, edge[0] - off), y]);
        route.push(edge, corner);
        // The line stops just short of the piece, where its dot is.
        const last = route[route.length - 1]!;
        const prev = route[route.length - 2]!;
        const run = Math.hypot(last[0] - prev[0], last[1] - prev[1]);
        if (run > 5) route[route.length - 1] = [last[0] - ((last[0] - prev[0]) / run) * 4, last[1] - ((last[1] - prev[1]) / run) * 4];
        else route.splice(route.length - 2, 2, [edge[0] - dir * 4, edge[1]]);
        leader.path.setAttribute('d', toPath(route));
        leader.dot.setAttribute('cx', corner[0].toFixed(1));
        leader.dot.setAttribute('cy', corner[1].toFixed(1));
        leader.dot.setAttribute('r', '1.75');
        leader.path.style.opacity = leader.dot.style.opacity = (named * part.here.v).toFixed(3);
      });
    }
    // Landed: the redlines draw on. Leaving: they go first.
    if (chosen && !landed && partOf(chosen).out.done && partOf(chosen).out.v === 1) {
      landed = true;
      root.classList.add('is-landed');
      drawRed(chosen);
    }

    // Nothing moves on its own, so the clock stops when the last move ends.
    if (all.some((anim) => !anim.done)) wake();
  }

  // ----------------------------------------------------------------- inputs

  const pieceAt = (target: EventTarget | null) => {
    const id = target instanceof Element ? (target.closest<HTMLElement>('.xv__space:not(.xv__space--flight) [data-piece]')?.dataset.piece ?? null) : null;
    return id !== null && byId.get(id)?.absent ? null : id;
  };
  const onChrome = (target: EventTarget | null) => target instanceof Element && target.closest('.xv__plate, .xv__tag, .xv__over .xv__dim') !== null;

  // The hand chooses; it does not turn the view. A tap that has wandered is not a tap.
  let press: { x: number; y: number; id: number; piece: string | null } | null = null;
  bench.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || onChrome(event.target)) return;
      press = { x: event.clientX, y: event.clientY, id: event.pointerId, piece: pieceAt(event.target) };
    },
    { signal },
  );
  // Follow the hand, not a moving layer crossing a stationary pointer.
  bench.addEventListener('pointermove', event => {
    const tag = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-xv-tag]') : null;
    setHot(tag?.dataset.xvTag ?? pieceAt(event.target));
  }, { signal });
  bench.addEventListener(
    'pointerup',
    (event) => {
      if (!press || event.pointerId !== press.id) return;
      const was = press;
      press = null;
      if (Math.hypot(event.clientX - was.x, event.clientY - was.y) > 6) return;
      // A tap on a piece chooses it. Put together there are no pieces to choose, so a tap opens it.
      if (apart < 0.3 && was.piece && !chosen) setApart(1, 'step');
      else choose(was.piece === chosen ? null : was.piece);
    },
    { signal },
  );
  bench.addEventListener('pointercancel', () => (press = null), { signal });
  bench.addEventListener('pointerleave', () => setHot(null), { signal });
  // A pinch pulls the pieces apart and together. A plain scroll is the page's.
  bench.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      setApart(apart - event.deltaY * 0.012, 'scrub');
    },
    { signal, passive: false },
  );
  bench.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === ' ' && event.target !== bench) return;
      const order = pieces.filter((piece) => !piece.absent).map((piece) => piece.id);
      const at = chosen ? order.indexOf(chosen) : hot ? order.indexOf(hot) : -1;
      const step = (by: number) => choose(order[clamp(at + by, 0, order.length - 1)]!);
      if (event.key === 'ArrowUp') step(at < 0 ? order.length : 1);
      else if (event.key === 'ArrowDown') step(at < 0 ? 1 : -1);
      else if (event.key === ' ') setApart(apart > 0.5 ? 0 : 1, 'step');
      else if (event.key === '+' || event.key === '=') setApart(apart + 0.1, 'scrub');
      else if (event.key === '-') setApart(apart - 0.1, 'scrub');
      else return;
      event.preventDefault();
    },
    { signal },
  );
  for (const [id, tag] of tags) {
    tag.addEventListener('click', () => choose(id === chosen ? null : id), { signal });
    tag.addEventListener('focus', () => setHot(id), { signal });
    tag.addEventListener('blur', () => setHot(null), { signal });
  }
  const dismiss = () => {
    const tag = chosen && tags.get(chosen);
    choose(null);
    if (tag && !names.inert) tag.focus({ preventScroll: true });
    else bench.focus({ preventScroll: true });
  };
  close.addEventListener('click', dismiss, { signal });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !chosen || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  }, { signal });
  for (const button of controls.querySelectorAll<HTMLButtonElement>('[data-xv-apart]')) {
    button.addEventListener('click', () => setApart(Number(button.dataset.xvApart), 'step'), { signal });
  }
  pull.addEventListener('input', () => setApart(Number(pull.value), 'scrub'), { signal });
  pull.addEventListener('dblclick', () => setApart(1, 'step'), { signal });
  /** A state changes what some pieces paint and where some stand: each goes there on its own. */
  function setState(id: string, atOnce = false): void {
    tones.clear();
    root.dataset.state = id;
    pieces = model.build(env, id);
    byId = new Map(pieces.map((piece) => [piece.id, piece]));
    parts.forEach((part, index) => {
      part.piece = pieces[index]!;
      part.at.x.to(part.piece.x, 220, 0, EASE.slide);
      part.at.y.to(part.piece.y, 220, 0, EASE.slide);
      // A piece the form has comes in and one it has not goes out, on the same clock.
      const there = part.piece.absent ? 0 : 1;
      if (atOnce) part.here.jump(there);
      else part.here.to(there, 220, 0, EASE.slide);
    });
    // What was chosen or in hand and is not in this form is let go, as any piece is.
    if (hot && byId.get(hot)?.absent) setHot(null);
    if (chosen && byId.get(chosen)?.absent) choose(null);
    // The names that are shown may be wider or narrower: the drawing stands as that column leaves it.
    const wide = { ...tagWide };
    widen();
    if (wide.start !== tagWide.start || wide.end !== tagWide.end) arrange(220);
    root.querySelectorAll<HTMLElement>('.xv__piece').forEach((el) => {
      const piece = byId.get(el.dataset.piece ?? '');
      if (piece) paint(el, piece, Number(el.parentElement?.dataset.unit) || 1);
    });
    settleBacking();
    root.querySelectorAll('[data-xv-state]').forEach((other) => other.setAttribute('aria-pressed', String((other as HTMLElement).dataset.xvState === id)));
    if (chosen) {
      if (!byId.get(chosen)!.dims.some(dim => dim.id === pinnedDim)) pinnedDim = null;
      fillWords(chosen);
      const oldHeight = wellBox.h;
      measure();
      // The plate keeps its piece framed. A frame of another size is set again whole.
      const flight = flights.get(chosen);
      const next = stageOf(byId.get(chosen)!);
      if (flight && (next.s !== flight.s || oldHeight !== wellBox.h)) {
        flightFor(chosen);
        fillPlate(chosen);
      } else if (flight && (next.ox !== flight.ox || next.oy !== flight.oy)) pan(flight, next.ox, next.oy);
      if (landed) drawRed(chosen, atOnce);
    }
    wake();
  }
  root.querySelectorAll<HTMLButtonElement>('[data-xv-state]').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.xvState !== root.dataset.state) setState(button.dataset.xvState!);
    }, { signal });
  });
  // The page's own settings change the system's colours and corners: draw the pieces again.
  let repaint = false;
  const settings = new MutationObserver(() => {
    syncGlass(controls);
    if (visible) setState(root.dataset.state!, true);
    else repaint = true;
  });
  settings.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette', 'data-radius', 'data-density'] });
  signal.addEventListener('abort', () => settings.disconnect());
  const dimAt = (target: EventTarget | null) => (target instanceof Element ? (target.closest<HTMLElement | SVGGElement>('[data-dim]')?.dataset.dim ?? null) : null);
  for (const zone of [rowsEl, red] as Element[]) {
    zone.addEventListener('click', event => {
      const id = dimAt(event.target);
      pinnedDim = id === pinnedDim ? null : id;
      setHotDim(null);
    }, { signal });
    zone.addEventListener('pointerover', (event) => setHotDim(dimAt(event.target)), { signal });
    zone.addEventListener('pointerleave', () => setHotDim(null), { signal });
    zone.addEventListener('focusin', (event) => setHotDim(dimAt(event.target)), { signal });
    zone.addEventListener('focusout', () => setHotDim(null), { signal });
  }

  let resize = false;
  const layout = () => {
    measure();
    if (chosen) {
      flightFor(chosen);
      fillPlate(chosen);
      if (landed) drawRed(chosen, true);
    }
    arrange(0);
    wake();
  };
  const sized = new ResizeObserver(() => {
    if (visible) layout();
    else resize = true;
  });
  sized.observe(bench);
  sized.observe(controls);
  signal.addEventListener('abort', () => {
    sized.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(revealLines);
    delete (window as unknown as Record<string, unknown>).auraExploded;
    over.remove();
    for (const flight of flights.values()) flight.space.remove();
  });
  document.addEventListener('visibilitychange', wake, { signal });

  // The opening: together and face on, then it leans back, turns, and comes apart in a wave. On a
  // page of its own that is at once. Further down a page it waits until it is in the window.
  measure();
  arrange(0);
  for (const anim of [place.x, place.y, place.s, tagX.start, tagX.end, lot.top, lot.bottom]) anim.jump(anim.target);
  const open = (wait: number) => {
    cam.yaw.to(REST.yaw, 980, wait, EASE.settle);
    cam.tilt.to(REST.tilt, 980, wait, EASE.settle);
    parts.forEach((part) => part.apart.to(1, TUNE.open, wait + 160 + part.piece.level * TUNE.stagger, EASE.standard));
    wake();
  };
  const settle = () => {
    cam.yaw.jump(REST.yaw);
    cam.tilt.jump(REST.tilt);
    parts.forEach((part) => part.apart.jump(1));
  };
  if (root.dataset.xv === 'section') {
    let opened = false;
    const seen = new IntersectionObserver(entries => {
      const entry = entries.at(-1)!;
      visible = entry.intersectionRatio > 0;
      root.toggleAttribute('data-xv-away', !visible);
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      if (repaint) setState(root.dataset.state!, true);
      if (resize) layout();
      repaint = resize = false;
      if (!opened && (still() || entry.intersectionRatio >= 0.45 || entry.intersectionRect.height >= innerHeight * 0.45)) {
        opened = true;
        if (still()) settle();
        else open(0);
      }
      wake();
    }, { threshold: [0.001, 0.45] });
    seen.observe(bench);
    signal.addEventListener('abort', () => seen.disconnect());
  } else if (still()) settle();
  else open(260);
  // For the screenshots and for trying things from the console.
  (window as unknown as Record<string, unknown>).auraExploded = { choose, setApart, setState, cam, parts, place, foot };
  wake();
}

/**
 * On a component's page the stage holds the window (styles/exploded.css): it keeps to the
 * window's top while the page passes over its hold. This marks the hold for the wheel
 * (lib/wheel.ts), which lands on it and leaves it in one move, and says when the stage is in
 * its place, which is when its controls are shown.
 *
 * Without the wheel's glide the lock is the browser's (on the root while `data-xv-snap` is
 * there), so it lands as part of the scroll. It is for arriving: the moment the page is on the
 * stage it lets go, so scrolling on from there is not pulled back, and it is set again when the
 * stage is well away. Without this a wheel that turns a notch at a time could never leave.
 */
function lock(bench: HTMLElement, signal: AbortSignal): void {
  const page = document.documentElement;
  const section = bench.closest<HTMLElement>('.xv');
  const hold = bench.closest<HTMLElement>('[data-xv-hold]');
  const pin = bench.closest<HTMLElement>('[data-xv-pin]');
  let frame = 0;
  const look = (): void => {
    frame = 0;
    const top = bench.getBoundingClientRect().top;
    // The stage holds where it is laid out to: a window too small for it scrolls it as any other.
    const holds = pin !== null && getComputedStyle(pin).position === 'sticky';
    // The wheel's glide reads where the hold is from this mark.
    hold?.toggleAttribute('data-scroll-hold', holds);
    section?.toggleAttribute('data-xv-held', holds && Math.abs(top) < 1.5);
    /** How far the stage's top is from the window's. */
    const off = Math.abs(top);
    // Set past the browser's own reach for a lock (a third of the window), with some to spare.
    if (off > innerHeight / 3 + 48) page.toggleAttribute('data-xv-snap', true);
    else if (off < 1.5) page.removeAttribute('data-xv-snap');
  };
  // A wheel that goes on turning after the lock has caught the page: each notch moves the page on
  // and the lock draws it back, so the page stands still under a turning wheel. The furthest the
  // page has been the wheel's way is kept; a notch that finds the page short of that has been
  // pulled against, and the lock lets go. A trackpad's own scroll never goes back on itself.
  let way = 0;
  let furthest = scrollY;
  let last = 0;
  const moved = (): void => {
    if (way) furthest = way > 0 ? Math.max(furthest, scrollY) : Math.min(furthest, scrollY);
    frame ||= requestAnimationFrame(look);
  };
  addEventListener('scroll', moved, { passive: true, signal });
  addEventListener('resize', moved, { passive: true, signal });
  addEventListener(
    'wheel',
    (event) => {
      const now = Math.sign(event.deltaY);
      if (!now) return;
      // A turn the other way, or the first after a pause, starts the count again.
      if (now !== way || event.timeStamp - last > 300) {
        way = now;
        furthest = scrollY;
      } else if ((furthest - scrollY) * way > 8) page.removeAttribute('data-xv-snap');
      last = event.timeStamp;
    },
    { passive: true, signal },
  );
  look();
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    page.removeAttribute('data-xv-snap');
    hold?.removeAttribute('data-scroll-hold');
    section?.removeAttribute('data-xv-held');
  });
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  stop?.();
  stop = null;
});

// A module, so its names are its own.
export {};
