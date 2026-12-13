/**
 * The half wheel on the Color page (site/components/ColorFan.astro).
 *
 * One group of colours is up at a time, its blades fanned from horizon to horizon. A blade
 * under the hand rises a little; pressed, it opens and the others make room, and what each of
 * its chips is called is written on it. The hub holds the colour in hand. Another group comes
 * up over the horizon as this one goes under: the wheel is whole, and the page shows the half
 * above its foot. A drag turns it by hand. The first time, the fan opens from one side.
 *
 * The wheel gives off an aura (lib/color-aura.ts) in its blades' own colours, and the blade in
 * hand gives the most. Where the wheel is large enough the name of the blade in hand, and of the
 * one picked, comes up off its rim in dots of the same aura, and falls back into the wheel when
 * the hand moves on; on a small wheel every name is written on its blade. The field of dots
 * behind the rest of the page takes the ramp of the colour that was picked.
 *
 * Every colour is read from the page's own custom properties, never written here. Nothing
 * overshoots, and under reduced motion nothing travels. Bound on astro:page-load, torn down
 * on astro:before-swap.
 */
import { AURA_COLUMNS, AURA_ROWS, AURA_SLOTS, startAura, type Aura } from './color-aura.ts';
import { lendColours } from './particles.ts';
import { over, parseColour, ratio, type RGBA } from '../pages/foundations/color/_color.ts';

/* -------------------------------------------------------------------- data */

interface ChipData {
  id: string;
  name: string;
  prop: string;
  tag: string;
  ramp?: string;
  value?: { light: string; dark: string };
  ref?: { light: string; dark: string };
  sheer?: boolean;
}

interface BladeData {
  id: string;
  label: string;
  code: boolean;
  chips: ChipData[];
}

interface PageData {
  id: string;
  blades: BladeData[];
  lead?: string;
}

interface Data {
  rim: number;
  hub: number;
  room: number;
  pages: PageData[];
  ramps: Record<string, { name: string; steps: Record<string, string> }>;
  ends: Record<string, { name: string; prop: string }>;
  /** token -> the primitive it names, by brightness. */
  use: Record<string, { light: string; dark: string }>;
}

/* ------------------------------------------------------------------ tuning */

/** How far a blade under the hand rises, in the drawing's units, and how much of that an open one keeps. */
const LIFT = 30;
const LIFT_OPEN = 0.5;
/** An open blade is this many times its width, and no narrower or wider than these, in degrees. */
const OPEN = { by: 2, least: 56, most: 120 } as const;
/** The times, in ms: a blade rising, a blade opening, the wheel turning to another group, the fan opening, the aura's change, the field's, a name coming up. */
const MS = { lift: 220, open: 620, turn: 1150, unfurl: 1400, give: 520, lend: 600, rise: 900 } as const;
/** How far a press travels, in px, before it is a turn; and how far a turn goes, in degrees, before letting go carries on. */
const SLOP = 6;
const CARRY = 26;
/** A turn let go faster than this, in degrees a second, carries on too. */
const FLICK = 140;
/** Past the first or the last group the wheel gives this much of the hand's turn. */
const HELD_BACK = 0.18;
/** How strongly a blade gives off its aura: at rest, under the hand, picked, and the others while one is picked. */
const GIVE = { rest: 0.42, near: 0.8, held: 1, others: 0.16 } as const;
/** A ramp's steps in a blade's aura, from the rim out; and the ones the page's field takes. */
const AURA_STEPS = ['300', '400', '400', '500', '600'] as const;
const FIELD_STEPS = ['200', '300', '400', '500', '600'] as const;
/** A mark sits this far inside its chip, in the drawing's units. */
const INSET = 9;
/** A label needs this much room either side of it, in the drawing's units, and a chip this much height in px for its tag. */
const AIR = 22;
const TAG_HEIGHT = 17;
/**
 * The names off the rim, in dots. Only a blade in hand, or the one picked, shows its name. The
 * size is a share of the wheel's radius, between two sizes in px. The line a name stands on is
 * this far over the rim, and it keeps this much air from the horizon at either end. A wheel
 * smaller than this, in px, writes every name on its blade instead. A name must read this
 * well on the page's ground.
 */
const NAMES = { size: 0.062, least: 15, most: 38, gap: 15, air: 10, wheel: 340, contrast: 5, weight: 700 } as const;

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const still = (): boolean => calm.matches || root.dataset.motion === 'reduced';
let controller: AbortController | null = null;

const SVG = 'http://www.w3.org/2000/svg';
const read = (el: Element, prop: string): string => getComputedStyle(el).getPropertyValue(prop).replace(/\s+/g, ' ').trim();
const hexOf = (c: RGBA): string => `#${[c[0], c[1], c[2]].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const css = (c: RGBA): string => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;

/** A cubic-bezier curve from 0,0 to 1,1, as CSS has them. */
function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const at = (a: number, b: number, t: number): number => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let [lo, hi] = [0, 1];
    let t = x;
    for (let i = 0; i < 18; i++) {
      const got = at(x1, x2, t);
      if (Math.abs(got - x) < 1e-4) break;
      if (got < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(y1, y2, t);
  };
}
/** The chrome's own two curves: one for small changes, one for long moves. */
const EASE_OUT = bezier(0.2, 0.7, 0.2, 1);
const EASE_LONG = bezier(0.16, 1, 0.3, 1);

/** A number on its way somewhere. It closes on where it is going and never passes it. */
class Moving {
  private from: number;
  private to: number;
  private since = 0;
  private ms = 0;
  private ease = EASE_OUT;
  constructor(value: number) {
    this.from = this.to = value;
  }
  go(to: number, now: number, ms: number, ease = EASE_OUT): void {
    if (to === this.to && !this.since) return;
    this.from = this.at(now);
    this.to = to;
    this.ms = ms;
    this.ease = ease;
    this.since = ms > 0 && !still() && this.from !== to ? now : 0;
  }
  set(value: number): void {
    this.from = this.to = value;
    this.since = 0;
  }
  at(now: number): number {
    if (!this.since) return this.to;
    const k = (now - this.since) / this.ms;
    if (k >= 1) {
      this.since = 0;
      return this.to;
    }
    return this.from + (this.to - this.from) * this.ease(Math.max(0, k));
  }
  get going(): number {
    return this.to;
  }
  get moving(): boolean {
    return this.since !== 0;
  }
}

/* ------------------------------------------------------------------- views */

interface Chip {
  data: ChipData;
  blade: Blade;
  path: SVGPathElement;
  under: SVGPathElement | null;
  tag: SVGTextElement;
  /** Its edges at rest, and as drawn now. */
  r0: number;
  r1: number;
  at0: number;
  at1: number;
  /** As it is seen: over its surface, where it lets one show. */
  rgb: RGBA | null;
  tagLength: number;
}

interface Blade {
  data: BladeData;
  chips: Chip[];
  /** Its outer edge, drawn: a dark colour at the rim would be lost on the site's ground without it. */
  edge: SVGPathElement;
  label: SVGTextElement;
  labelLength: number;
  /** Its name in dots: the face, how wide it is for each px of its size, how far it has come up, its colour. */
  family: string;
  nameWide: number;
  shown: Moving;
  ink: RGBA;
  /** Where its rim is now, in the drawing's units. */
  top: number;
  wide: Moving;
  lift: Moving;
  give: Moving;
  /** Its edges now, in degrees from the horizon at the start. */
  a0: number;
  a1: number;
  /** What it gives off, a colour for each stretch of a dot's journey. */
  aura: RGBA[];
}

interface Leaf {
  g: SVGGElement;
  page: PageData | null;
  blades: Blade[];
  /** Which half of the aura's places its names take, the size they are set at in px (0: written on the blades), and what was last set. */
  half: 0 | 1;
  names: number;
  set: string;
}

function setup(): void {
  controller?.abort();
  controller = null;
  const fan = document.querySelector<HTMLElement>('[data-color-fan]');
  const svg = fan?.querySelector<SVGSVGElement>('[data-fan-svg]');
  const frontG = svg?.querySelector<SVGGElement>('[data-fan-leaf="front"]');
  const backG = svg?.querySelector<SVGGElement>('[data-fan-leaf="back"]');
  if (!fan || !svg || !frontG || !backG) return;
  let data: Data;
  try {
    data = JSON.parse(fan.querySelector('script[data-fan-data]')?.textContent ?? '') as Data;
  } catch {
    return;
  }
  controller = new AbortController();
  const { signal } = controller;
  const { rim: RIM, hub: HUB } = data;

  const disc = svg.querySelector<SVGPathElement>('[data-fan-disc]');
  const hub = fan.querySelector<HTMLElement>('[data-fan-hub]');
  const lines = {
    name: fan.querySelector<HTMLElement>('[data-fan-hub-name]'),
    value: fan.querySelector<HTMLElement>('[data-fan-hub-value]'),
    use: fan.querySelector<HTMLElement>('[data-fan-hub-use]'),
  };
  const said = fan.querySelector<HTMLElement>('[data-fan-said]');
  const marks = {
    near: svg.querySelector<SVGPathElement>('[data-fan-mark="near"]'),
    chosen: svg.querySelector<SVGPathElement>('[data-fan-mark="chosen"]'),
  };
  const canvas = document.querySelector<HTMLCanvasElement>('[data-fan-aura]');
  const aura: Aura | null = canvas ? startAura(canvas, signal) : null;

  /* ------------------------------------------------------------- reading */

  const theme = (): 'light' | 'dark' => (root.dataset.theme === 'dark' ? 'dark' : 'light');
  const end = (id: 'white' | 'black'): RGBA | null => parseColour(read(root, data.ends[id]?.prop ?? ''));
  const surface = (): RGBA | null => parseColour(read(root, '--aura-surfaces-surface'));

  /** Which of the two ends reads better on a colour. */
  const inkOn = (c: RGBA | null): 'white' | 'black' => {
    const [white, black] = [end('white'), end('black')];
    return c && white && black && ratio(black, c) >= ratio(white, c) ? 'black' : 'white';
  };

  /** The tokens that name a primitive, as the page is now, in the file's order. */
  const usersOf = (id: string): string[] => Object.entries(data.use).flatMap(([token, by]) => (by[theme()] === id ? [token] : []));

  /** The ramp a chip belongs to: its own, or the one behind what the token names now. */
  const rampOf = (chip: Chip): string | null => {
    const id = chip.data.ramp ?? chip.data.ref?.[theme()].split('.')[0] ?? '';
    return data.ramps[id] ? id : null;
  };
  const stepsOf = (ramp: string, steps: readonly string[]): RGBA[] =>
    steps.map((s) => parseColour(read(root, data.ramps[ramp]?.steps[s] ?? ''))).filter((c): c is RGBA => c !== null);

  /* ---------------------------------------------------------------- state */

  const leaves: { front: Leaf; back: Leaf } = {
    front: { g: frontG, page: null, blades: [], half: 0, names: 0, set: '' },
    back: { g: backG, page: null, blades: [], half: 1, names: 0, set: '' },
  };
  let index = 0;
  /** The chip pressed: it holds the hub and keeps its blade open until another is, or it is let go. */
  let chosen: Chip | null = null;
  /** The chip under the pointer or the keyboard. */
  let near: Chip | null = null;
  let roving: Chip | null = null;
  /** The wheel's turn, in degrees: 0 with this group up, half a turn either way with the next. */
  const turn = new Moving(0);
  /** The group the wheel is turning to, while it is. */
  let turningTo = -1;
  /** How far open the fan is, 0 to 1. */
  const unfurl = new Moving(0);
  /** Px for each of the drawing's units, once the wheel has been measured. */
  let scale = 1;
  let measured = false;
  let frame = 0;
  let hand: { id: number; x: number; y: number; from: number; turning: boolean; last: number; when: number; speed: number } | null = null;
  let dragged = false;

  /* --------------------------------------------------------------- drawing */

  const n2 = (v: number): string => (Math.round(v * 100) / 100).toString();
  const point = (r: number, degrees: number): string => {
    const a = (degrees * Math.PI) / 180;
    return `${n2(-r * Math.cos(a))} ${n2(-r * Math.sin(a))}`;
  };
  /** The part of a ring between two angles, in degrees clockwise from the horizon at the start. */
  const cell = (r0: number, r1: number, a0: number, a1: number): string =>
    a1 - a0 < 0.01 ? '' : `M${point(r1, a0)}A${n2(r1)} ${n2(r1)} 0 0 1 ${point(r1, a1)}L${point(r0, a1)}A${n2(r0)} ${n2(r0)} 0 0 0 ${point(r0, a0)}Z`;
  /** The same shape drawn in from every edge by the same distance. */
  const inner = (r0: number, r1: number, a0: number, a1: number, by: number): string => {
    const off = (r: number): number => (Math.asin(Math.min(1, by / r)) * 180) / Math.PI;
    const [lo, hi] = [r0 + by, r1 - by];
    if (hi - lo < 2 || a1 - off(lo) - (a0 + off(lo)) < 0.2) return '';
    return `M${point(hi, a0 + off(hi))}A${n2(hi)} ${n2(hi)} 0 0 1 ${point(hi, a1 - off(hi))}L${point(lo, a1 - off(lo))}A${n2(lo)} ${n2(lo)} 0 0 0 ${point(lo, a0 + off(lo))}Z`;
  };

  const make = <K extends keyof SVGElementTagNameMap>(name: K, cls: string): SVGElementTagNameMap[K] => {
    const el = document.createElementNS(SVG, name);
    el.setAttribute('class', cls);
    return el;
  };

  /** Put a group on a leaf: its blades' chips, then every word over them. */
  const build = (leaf: Leaf, page: PageData | null): void => {
    leaf.g.replaceChildren();
    leaf.page = page;
    leaf.blades = [];
    if (!page) return;
    const words: SVGTextElement[] = [];
    const edges: SVGPathElement[] = [];
    for (const b of page.blades) {
      const label = make('text', 'color-fan__label');
      label.textContent = b.label;
      if (b.code) label.dataset.code = '';
      const edge = make('path', 'color-fan__edge');
      const blade: Blade = {
        data: b,
        chips: [],
        edge,
        label,
        labelLength: 0,
        family: '',
        nameWide: 0,
        shown: new Moving(0),
        ink: [255, 255, 255, 1],
        top: RIM,
        wide: new Moving(1),
        lift: new Moving(0),
        give: new Moving(GIVE.rest),
        a0: 0,
        a1: 0,
        aura: [],
      };
      b.chips.forEach((c, i) => {
        const under = c.sheer ? make('path', 'color-fan__under') : null;
        const path = make('path', 'color-fan__chip');
        path.style.setProperty('--chip', `var(${c.prop})`);
        path.setAttribute('role', 'button');
        path.setAttribute('tabindex', '-1');
        path.setAttribute('aria-label', c.name);
        path.setAttribute('aria-pressed', 'false');
        path.dataset.fanChip = c.id;
        if (c.sheer) path.dataset.sheer = '';
        const tag = make('text', 'color-fan__tag');
        const r0 = HUB + ((RIM - HUB) * i) / b.chips.length;
        const r1 = HUB + ((RIM - HUB) * (i + 1)) / b.chips.length;
        blade.chips.push({ data: c, blade, path, under, tag, r0, r1, at0: r0, at1: r1, rgb: null, tagLength: 0 });
        if (under) leaf.g.append(under);
        leaf.g.append(path);
        words.push(tag);
      });
      edges.push(edge);
      words.push(label);
      leaf.blades.push(blade);
    }
    leaf.g.append(...edges, ...words);
    colour(leaf);
    if (measured) name(leaf);
  };

  const pen = document.createElement('canvas').getContext('2d');
  /** The faces asked for so far: a name read before its face has come is read again when it has. */
  const asked = new Set<string>();

  /**
   * Read a leaf's names into dots, at the one size the wheel has them. One shows at a time,
   * or two, so none needs to fit its own blade. A wheel too small keeps them written on its blades.
   */
  const name = (leaf: Leaf): void => {
    const r = RIM * scale;
    let size = 0;
    if (aura && pen && leaf.blades.length && leaf.blades.length <= AURA_SLOTS / 2 && r >= NAMES.wheel) {
      size = Math.max(NAMES.least, Math.min(NAMES.most, r * NAMES.size));
      for (const blade of leaf.blades) {
        // One sturdy face for every name: letters made of dots need the weight.
        blade.family = getComputedStyle(fan).fontFamily;
        const face = `${NAMES.weight} 100px ${blade.family}`;
        if (!asked.has(face)) {
          asked.add(face);
          if (!document.fonts.check(face)) {
            void document.fonts.load(face).then(() => {
              if (signal.aborted) return;
              leaves.front.set = leaves.back.set = '';
              measure();
            });
          }
        }
        pen.font = face;
        blade.nameWide = pen.measureText(blade.data.label).width / 100;
      }
    }
    leaf.names = size;
    leaf.g.toggleAttribute('data-fan-names', size > 0);
    const list = size > 0 ? leaf.blades.map((b, i) => ({ slot: leaf.half * (AURA_SLOTS / 2) + i, text: b.data.label, weight: NAMES.weight, family: b.family })) : [];
    const set = `${size.toFixed(2)} ${list.map((n) => `${n.text}/${n.family}`).join('|')}`;
    if (set === leaf.set) return;
    leaf.set = set;
    // The line stands clear of the rim by the gap and by what a letter hangs under it.
    aura?.names(leaf.half, size, NAMES.gap + size * 0.24, list);
  };

  const chips = (leaf: Leaf): Chip[] => leaf.blades.flatMap((b) => b.chips);
  const chipOf = (el: EventTarget | null): Chip | null => {
    const path = el instanceof Element ? el.closest<SVGPathElement>('[data-fan-chip]') : null;
    return path ? (chips(leaves.front).find((c) => c.path === path) ?? null) : null;
  };

  /** Read a leaf's colours as the page has them now, and set every word in the ink that reads on its chip. */
  const colour = (leaf: Leaf): void => {
    const ground = surface();
    for (const blade of leaf.blades) {
      for (const chip of blade.chips) {
        const own = parseColour(getComputedStyle(chip.path).fill);
        chip.rgb = own && chip.data.sheer && ground ? over(own, ground) : own;
        chip.tag.textContent = chip.data.value ? [chip.data.tag, chip.data.value[theme()]].filter(Boolean).join('  ') : chip.data.tag;
        chip.tag.dataset.ink = inkOn(chip.rgb);
        chip.tagLength = 0;
      }
      const rim = blade.chips.at(-1);
      blade.label.dataset.ink = inkOn(rim?.rgb ?? null);
      // A ramp gives off its own steps; any other blade, the colour at its rim.
      const ramp = blade.chips.every((c) => c.data.ramp) ? blade.chips[0]?.data.ramp : undefined;
      const steps = ramp ? stepsOf(ramp, AURA_STEPS) : [];
      blade.aura = Array.from({ length: AURA_ROWS }, (_, i) => steps[i] ?? rim?.rgb ?? [0, 0, 0, 1]);
      // Its name is in the same colour, brought up towards white until it reads on the page's ground.
      const [under, white] = [parseColour(read(root, '--chrome-surface')), end('white')];
      let ink: RGBA = blade.aura[1] ?? [255, 255, 255, 1];
      for (let i = 0; under && white && i < 16 && ratio(ink, under) < NAMES.contrast; i++) {
        ink = [ink[0] + (white[0] - ink[0]) * 0.12, ink[1] + (white[1] - ink[1]) * 0.12, ink[2] + (white[2] - ink[2]) * 0.12, 1];
      }
      blade.ink = ink;
    }
  };

  /** A word laid along its ring: upright at the top of the wheel. */
  const along = (el: SVGTextElement, r: number, degrees: number): void => {
    el.setAttribute('transform', `rotate(${n2(degrees - 90)}) translate(0 ${n2(-r)})`);
  };

  /** Lay a leaf out as it is at this moment. */
  const lay = (leaf: Leaf, now: number): void => {
    const open = leaf === leaves.front ? unfurl.at(now) : 1;
    const total = leaf.blades.reduce((sum, b) => sum + b.wide.at(now), 0) || 1;
    let a = 0;
    for (const blade of leaf.blades) {
      const wide = (blade.wide.at(now) / total) * 180 * open;
      blade.a0 = a;
      blade.a1 = a + wide;
      a += wide;
      // A blade that rises is drawn out from the hub: its foot stays where it is.
      const up = 1 + (LIFT * blade.lift.at(now)) / (RIM - HUB);
      const mid = (blade.a0 + blade.a1) / 2;
      const isOpen = chosen?.blade === blade;
      for (const chip of blade.chips) {
        chip.at0 = HUB + (chip.r0 - HUB) * up;
        chip.at1 = HUB + (chip.r1 - HUB) * up;
        const d = cell(chip.at0, chip.at1, blade.a0, blade.a1);
        chip.path.setAttribute('d', d);
        chip.under?.setAttribute('d', d);
        const r = (chip.at0 + chip.at1) / 2;
        along(chip.tag, r, mid);
        if (isOpen && !chip.tagLength) chip.tagLength = chip.tag.getComputedTextLength();
        const fits = isOpen && (chip.at1 - chip.at0) * scale >= TAG_HEIGHT && chip.tagLength + 2 * AIR < (wide * Math.PI * r) / 180;
        chip.tag.toggleAttribute('data-on', fits);
      }
      // Its edge: the arc at its rim, and as much of each side as stands clear of its neighbours.
      const top = HUB + (RIM - HUB) * up;
      blade.edge.setAttribute('d', wide < 0.01 ? '' : `M${point(RIM, blade.a0)}L${point(top, blade.a0)}A${n2(top)} ${n2(top)} 0 0 1 ${point(top, blade.a1)}L${point(RIM, blade.a1)}`);
      blade.top = top;
      if (leaf.names) {
        // Its name is up while the blade is in hand or picked, and falls back when it is neither.
        const want = leaf === leaves.front && (isOpen || near?.blade === blade) ? 1 : 0;
        if (blade.shown.going !== want) blade.shown.go(want, now, MS.rise, EASE_LONG);
      }
      const r = top - 46;
      along(blade.label, r, mid);
      if (!blade.labelLength) blade.labelLength = blade.label.getComputedTextLength();
      // An open blade's own tags say more than its name would, where the two would meet.
      const last = blade.chips.at(-1);
      const crowded = isOpen && blade.chips.length > 1 && last?.tag.hasAttribute('data-on');
      blade.label.toggleAttribute('data-on', !crowded && blade.labelLength + 2 * AIR < (wide * Math.PI * r) / 180);
    }
  };

  const mark = (kind: 'near' | 'chosen', chip: Chip | null): void => {
    const path = marks[kind];
    if (!path) return;
    const d = chip && !turn.moving && !hand?.turning && turn.going === 0 ? inner(chip.at0, chip.at1, chip.blade.a0, chip.blade.a1, INSET) : '';
    path.setAttribute('d', d);
    if (chip) path.dataset.ink = inkOn(chip.rgb);
  };

  /** The picture the aura is drawn from: what each degree of the wheel gives off, and how strongly. */
  const texels = new Uint8Array(AURA_COLUMNS * AURA_ROWS * 4);
  const stands = new Float32Array(AURA_SLOTS * 4);
  const inks = new Float32Array(AURA_SLOTS * 4);
  const paint = (now: number): void => {
    if (!aura) return;
    texels.fill(0);
    stands.fill(0);
    const turned = turn.at(now);
    for (const [leaf, from] of [
      [leaves.front, 0],
      [leaves.back, 180],
    ] as const) {
      leaf.blades.forEach((blade, i) => {
        const giving = Math.max(0, Math.min(1, blade.give.at(now)));
        const give = Math.round(255 * giving);
        // Its name: on its rim, over the middle of the blade, or as near that as keeps the whole of it over the horizon.
        const slot = (leaf.half * (AURA_SLOTS / 2) + i) * 4;
        if (leaf.names && slot + 3 < stands.length) {
          const line = blade.top * scale + NAMES.gap + leaf.names / 2;
          const half = (((blade.nameWide * leaf.names) / 2 + NAMES.air) / line) * (180 / Math.PI);
          const mid = Math.max(half, Math.min(180 - half, (blade.a0 + blade.a1) / 2));
          stands.set([mid + from + turned, blade.top * scale, blade.shown.at(now), 0], slot);
          inks.set([blade.ink[0] / 255, blade.ink[1] / 255, blade.ink[2] / 255, 1], slot);
        }
        for (let c = Math.ceil(blade.a0 - 0.5); c + 0.5 < blade.a1; c++) {
          for (let row = 0; row < AURA_ROWS; row++) {
            const at = (row * AURA_COLUMNS + ((from + c + AURA_COLUMNS) % AURA_COLUMNS)) * 4;
            const rgb = blade.aura[row];
            texels[at] = rgb?.[0] ?? 0;
            texels[at + 1] = rgb?.[1] ?? 0;
            texels[at + 2] = rgb?.[2] ?? 0;
            texels[at + 3] = give;
          }
        }
      });
    }
    aura.blades(texels);
    aura.stand(stands, inks);
    aura.turn(turned);
  };

  /* ------------------------------------------------------------------ hub */

  const write = (name: string, value: string, use: string, fill: string, shown: RGBA | null, code: boolean): void => {
    if (lines.name) {
      lines.name.textContent = name.replace(/\./g, '.​');
      lines.name.toggleAttribute('data-code', code);
    }
    if (lines.value) lines.value.textContent = value;
    if (lines.use) lines.use.textContent = use.replace(/\./g, '.​');
    disc?.style.setProperty('--hub', fill || 'initial');
    if (hub) hub.dataset.ink = inkOn(shown);
    if (disc) disc.dataset.ink = inkOn(shown);
  };

  const showChip = (chip: Chip): void => {
    // A colour that lets what is under it show fills the hub as it is seen on its surface, as its chip is.
    const fill = chip.data.sheer && chip.rgb ? css(chip.rgb) : `var(${chip.data.prop})`;
    const own = parseColour(getComputedStyle(chip.path).fill);
    if (chip.data.value) {
      // A token: what it names, and that colour's own value where the name is not one.
      const names = chip.data.value[theme()];
      write(chip.data.name, names, own && !names.startsWith('#') ? hexOf(own) : '', fill, chip.rgb, true);
    } else {
      const list = usersOf(chip.data.id);
      write(chip.data.name, own ? hexOf(own) : '', list.length > 1 ? `${list[0]} +${list.length - 1}` : (list[0] ?? ''), fill, chip.rgb, false);
    }
  };

  /** What the hub holds with nothing in hand: the group's own first colour, or white, where every ramp begins. */
  const lead = (): Chip | null => chips(leaves.front).find((c) => c.data.id === leaves.front.page?.lead) ?? null;

  const render = (): void => {
    const shown = near ?? chosen ?? lead();
    if (shown) showChip(shown);
    else {
      const white = data.ends.white;
      const own = end('white');
      write(white?.name ?? '', own ? hexOf(own) : '', '', white ? `var(${white.prop})` : '', own, false);
    }
  };

  /**
   * The field behind the rest of the page. Only what was picked reaches it: its ramp's steps,
   * or for a colour on no ramp, its blade's own. With nothing picked the field is the site's.
   */
  const lend = (): void => {
    let list: RGBA[] = [];
    if (chosen) {
      const ramp = rampOf(chosen);
      list = ramp ? stepsOf(ramp, FIELD_STEPS) : chosen.blade.chips.flatMap((c) => (c.rgb ? [c.rgb] : []));
    }
    lendColours(list.length ? list.map(css) : null, MS.lend);
    document.dispatchEvent(new Event('backdrop:redraw'));
  };

  /* ---------------------------------------------------------------- moving */

  const anyMoving = (): boolean =>
    turn.moving || unfurl.moving || hand?.turning === true || [...leaves.front.blades, ...leaves.back.blades].some((b) => b.wide.moving || b.lift.moving || b.give.moving || b.shown.moving);

  /** The wheel has come round: the group that came up is the one that is up. */
  const arrive = (): void => {
    if (turningTo < 0) return;
    [leaves.front, leaves.back] = [leaves.back, leaves.front];
    leaves.front.g.dataset.fanLeaf = 'front';
    leaves.back.g.dataset.fanLeaf = 'back';
    build(leaves.back, null);
    index = turningTo;
    turningTo = -1;
    turn.set(0);
    // Focus that came round with the turn is on the group that is up now: the hub says what it is on.
    const held = chipOf(document.activeElement);
    rove(held ?? chips(leaves.front)[0] ?? null);
    near = held?.path.matches(':focus-visible') ? held : null;
    settle();
    render();
  };

  const tick = (now: number): void => {
    frame = 0;
    const t = turn.at(now);
    if (!turn.moving && !hand?.turning && Math.abs(t) >= 180) arrive();
    else if (!turn.moving && !hand?.turning && t === 0 && turningTo < 0 && leaves.back.page) build(leaves.back, null);
    const angle = turn.at(now);
    leaves.front.g.setAttribute('transform', `rotate(${n2(angle)})`);
    leaves.back.g.setAttribute('transform', `rotate(${n2(angle + 180)})`);
    lay(leaves.front, now);
    if (leaves.back.page) lay(leaves.back, now);
    mark('near', near !== chosen ? near : null);
    mark('chosen', chosen);
    paint(now);
    if (fan.hasAttribute('data-fan-wait') && !unfurl.moving && unfurl.going === 1) fan.removeAttribute('data-fan-wait');
    if (anyMoving()) run();
  };

  const run = (): void => {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(tick);
  };

  /** How strongly each blade gives, and how high it stands, for what is in hand now. */
  const settle = (): void => {
    const now = performance.now();
    const open = chosen?.blade ?? null;
    const count = leaves.front.blades.length;
    const base = 180 / Math.max(1, count);
    const wanted = Math.min(OPEN.most, Math.max(OPEN.least, base * OPEN.by));
    for (const blade of leaves.front.blades) {
      const isOpen = blade === open;
      const isNear = near?.blade === blade;
      // An open blade weighs as much as gives it the width it wants among the rest.
      const weight = open && isOpen && count > 1 && wanted > base ? (wanted * (count - 1)) / (180 - wanted) : 1;
      blade.wide.go(weight, now, MS.open, EASE_LONG);
      blade.lift.go(isNear ? 1 : isOpen ? LIFT_OPEN : 0, now, MS.lift);
      blade.give.go(isOpen ? GIVE.held : isNear ? GIVE.near : open ? GIVE.others : GIVE.rest, now, MS.give);
    }
    run();
  };

  const rove = (chip: Chip | null): void => {
    if (roving && roving !== chip) roving.path.setAttribute('tabindex', '-1');
    chip?.path.setAttribute('tabindex', '0');
    roving = chip;
  };

  const setNear = (chip: Chip | null): void => {
    if (chip === near) return;
    near = chip;
    settle();
    render();
  };

  const choose = (chip: Chip | null): void => {
    chosen?.path.setAttribute('aria-pressed', 'false');
    chosen = chip === chosen ? null : chip;
    chosen?.path.setAttribute('aria-pressed', 'true');
    if (chosen) rove(chosen);
    settle();
    render();
    lend();
    if (said && chosen) said.textContent = [lines.name?.textContent, lines.value?.textContent, lines.use?.textContent].filter(Boolean).join(' ').replace(/​/g, '');
  };

  /** Turn to another group. A turn the hand began carries on from where it is. */
  const go = (to: number): void => {
    const now = performance.now();
    if (turningTo >= 0 && !hand) {
      // One turn at a time: the one under way lands first.
      turn.set(turn.going);
      arrive();
    }
    if (to === index || !data.pages[to]) return;
    const refocus = document.activeElement instanceof Element && svg.contains(document.activeElement);
    chosen = null;
    near = null;
    for (const blade of leaves.front.blades) {
      blade.wide.go(1, now, MS.open, EASE_LONG);
      blade.lift.go(0, now, MS.lift);
      blade.give.go(GIVE.rest, now, MS.give);
    }
    if (leaves.back.page !== data.pages[to]) build(leaves.back, data.pages[to] ?? null);
    turningTo = to;
    // The next group comes up at the end; the one before, at the start.
    const way = to > index ? -180 : 180;
    if (still()) {
      turn.set(way);
      arrive();
    } else turn.go(way, now, MS.turn * (1 - Math.min(0.6, Math.abs(turn.at(now)) / 180)), EASE_LONG);
    if (refocus) requestAnimationFrame(() => (to > index ? chips(leaves.back)[0] : chips(leaves.back).at(-1))?.path.focus({ preventScroll: true }));
    if (turningTo >= 0) {
      // The hub says what it will hold, as the group comes up.
      const was = leaves.front;
      leaves.front = leaves.back;
      render();
      leaves.front = was;
    }
    lend();
    run();
  };

  /* -------------------------------------------------------------- the hand */

  /** Where a point is round the wheel's centre, in degrees clockwise from the horizon at the start. */
  const angleAt = (x: number, y: number): number => {
    const box = svg.getBoundingClientRect();
    return (Math.atan2(box.bottom - y, box.left + box.width / 2 - x) * 180) / Math.PI;
  };

  svg.addEventListener('pointerover', (event) => !hand?.turning && turningTo < 0 && setNear(chipOf(event.target)), { signal });
  svg.addEventListener('pointerleave', () => setNear(null), { signal });

  svg.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || turningTo >= 0 || !chipOf(event.target)) return;
      dragged = false;
      hand = { id: event.pointerId, x: event.clientX, y: event.clientY, from: angleAt(event.clientX, event.clientY), turning: false, last: 0, when: event.timeStamp, speed: 0 };
    },
    { signal },
  );

  svg.addEventListener(
    'pointermove',
    (event) => {
      if (!hand || event.pointerId !== hand.id) return;
      const [dx, dy] = [event.clientX - hand.x, event.clientY - hand.y];
      if (!hand.turning) {
        if (Math.hypot(dx, dy) < SLOP) return;
        // Up and down is the page's scroll; a turn starts sideways.
        if (Math.abs(dy) > Math.abs(dx) && event.pointerType !== 'mouse') {
          hand = null;
          return;
        }
        hand.turning = true;
        dragged = true;
        svg.setPointerCapture(hand.id);
        fan.setAttribute('data-fan-turning', '');
        setNear(null);
      }
      let by = angleAt(event.clientX, event.clientY) - hand.from;
      // The group that turn brings up, if there is one; past either end the wheel holds back.
      const to = by < 0 ? index + 1 : index - 1;
      const there = data.pages[to];
      if (!there) by *= HELD_BACK;
      else if (leaves.back.page !== there) build(leaves.back, there);
      by = Math.max(-179, Math.min(179, by));
      const passed = Math.max(1, event.timeStamp - hand.when);
      hand.speed = hand.speed * 0.6 + (((by - hand.last) / passed) * 1000) * 0.4;
      hand.last = by;
      hand.when = event.timeStamp;
      turn.set(by);
      run();
    },
    { signal },
  );

  const release = (event: PointerEvent): void => {
    if (!hand || event.pointerId !== hand.id) return;
    const { turning, last, speed } = hand;
    if (svg.hasPointerCapture(hand.id)) svg.releasePointerCapture(hand.id);
    fan.removeAttribute('data-fan-turning');
    if (!turning) {
      hand = null;
      return;
    }
    const to = last < 0 ? index + 1 : index - 1;
    const carry = data.pages[to] && (Math.abs(last) > CARRY || (Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(last)));
    if (carry) {
      // The carousel hears of it and says so to everyone, this wheel included.
      document.dispatchEvent(new CustomEvent('room:go', { detail: { index: to } }));
      hand = null;
    } else {
      hand = null;
      turn.go(0, performance.now(), MS.turn * 0.5, EASE_LONG);
      run();
    }
  };
  svg.addEventListener('pointerup', release, { signal });
  svg.addEventListener('pointercancel', release, { signal });

  svg.addEventListener(
    'click',
    (event) => {
      const chip = chipOf(event.target);
      if (dragged || !chip || turningTo >= 0) {
        dragged = false;
        return;
      }
      choose(chip);
    },
    { signal },
  );

  svg.addEventListener(
    'focusin',
    (event) => {
      const chip = chipOf(event.target);
      if (chip && chip.path.matches(':focus-visible')) setNear(chip);
    },
    { signal },
  );
  svg.addEventListener('focusout', () => setNear(null), { signal });

  svg.addEventListener(
    'keydown',
    (event) => {
      const chip = chipOf(event.target);
      if (!chip || event.metaKey || event.ctrlKey || event.altKey) return;
      const blades = leaves.front.blades;
      const b = blades.indexOf(chip.blade);
      const c = chip.blade.chips.indexOf(chip);
      let to: Chip | undefined;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        choose(chip);
        return;
      }
      if (event.key === 'Escape' && chosen) {
        event.preventDefault();
        choose(chosen);
        return;
      }
      const rtl = getComputedStyle(root).direction === 'rtl';
      if (event.key === 'ArrowUp') to = chip.blade.chips[c + 1];
      else if (event.key === 'ArrowDown') to = chip.blade.chips[c - 1];
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        // Across the fan, to the chip as far out on the next blade. Past the last blade the page's own keys turn the group.
        const next = blades[b + ((event.key === 'ArrowRight') !== rtl ? 1 : -1)];
        to = next?.chips[Math.min(next.chips.length - 1, Math.round(((c + 0.5) / chip.blade.chips.length) * next.chips.length - 0.5))];
        if (!to) return;
      } else return;
      event.preventDefault();
      if (!to) return;
      rove(to);
      to.path.focus({ preventScroll: true });
    },
    { signal },
  );

  /* ------------------------------------------------------------------ page */

  /** The wheel's size on the page, and with it the aura's place and the size of every word. */
  const measure = (): void => {
    const box = svg.getBoundingClientRect();
    const view = svg.viewBox.baseVal;
    if (box.width === 0 || view.width === 0) return;
    scale = box.width / view.width;
    measured = true;
    svg.style.setProperty('--fan-u', String(1 / scale));
    name(leaves.front);
    name(leaves.back);
    for (const blade of [...leaves.front.blades, ...leaves.back.blades]) {
      blade.labelLength = 0;
      for (const chip of blade.chips) chip.tagLength = 0;
    }
    if (canvas) {
      const on = canvas.getBoundingClientRect();
      aura?.place(box.left + box.width / 2 - on.left, box.bottom - on.top, RIM * scale);
    }
    run();
  };

  const acts = data.pages.map((p) => p.id);
  index = Math.max(0, acts.indexOf(root.dataset.roomAct ?? ''));
  build(leaves.front, data.pages[index] ?? null);
  rove(chips(leaves.front)[0] ?? null);
  measure();
  render();
  lend();
  if (still()) unfurl.set(1);
  else unfurl.go(1, performance.now(), MS.unfurl, EASE_LONG);
  run();

  document.addEventListener('room:act', (event) => go((event as CustomEvent<{ index: number }>).detail.index), { signal });
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && chosen && !event.defaultPrevented) choose(chosen);
    },
    { signal },
  );

  // A theme change: every colour is read again.
  const changed = new MutationObserver(() => {
    colour(leaves.front);
    colour(leaves.back);
    render();
    lend();
    run();
  });
  changed.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  const sized = new ResizeObserver(measure);
  sized.observe(svg);
  document.fonts.addEventListener(
    'loadingdone',
    () => {
      // A name read in a face that had not come yet is read again.
      leaves.front.set = leaves.back.set = '';
      measure();
    },
    { signal },
  );

  signal.addEventListener('abort', () => {
    changed.disconnect();
    sized.disconnect();
    cancelAnimationFrame(frame);
  });
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
  // The field's own colours come back with the next page.
  lendColours(null);
});
