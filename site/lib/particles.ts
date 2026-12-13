/**
 * Demo only: the word, at a grand scale, in particles, on the page's dust field.
 *
 * The letters are packed with dots in ink that contrasts with the page: light on dark,
 * dark on light. Around them is an aura: dots that leave the edge of a letter, travel
 * outwards through rings of colour, slow down, shrink and are gone. Each letter dot sways
 * about its own place and a slow swell passes through them all, so glass always has
 * edges, colour and fine texture moving under it.
 *
 * The word can also be quiet: the same dots, in the same places, a few shades off the
 * page and no more, for pages where something else is the subject.
 *
 * The letters come from site/lib/wordmark.ts. Nothing here is random: where a dot is, how
 * large and what colour, all follow from the time, so a frozen page (?t=) draws the same
 * picture every time.
 *
 * There are some twenty thousand dots, and drawing them all took 9 to 12 ms a frame. So
 * the word is kept as two pictures the size of the canvas, letters and aura, and each
 * frame redraws only a band of each: the letters, which barely move, come round about six
 * times a second, the aura twenty. A frame then costs two pictures and a few thousand
 * dots. See the layers, below.
 */
import { wordmark } from './wordmark.ts';
import { DOT_SETS, INK, RINGS, type DotSet } from './palette.ts';

/** How much of the canvas the word spans, along its length and across it. */
const COVER = 0.92;
const DEPTH = 0.8;
/** About this many dots span the word, so a larger canvas gets larger dots, not more. */
const ACROSS = 300;
/** The least a dot's cell can be, in pixels; a small canvas gets fewer dots. */
const SMALLEST = 3;
/** How far a dot strays from the middle of its cell, as a share of the cell. */
const STRAY = 0.7;
/** Letter dots: radius in cells, from and up to. */
const INK_RADIUS = [0.25, 0.46] as const;
/** How far the aura reaches from the letters, as a share of their height. */
const REACH = 0.2;
/** Aura dots that leave each place on a letter's edge, their radius, and their pace in cells a second. */
const LEAVING = 8;
const AURA_RADIUS = [0.22, 0.42] as const;
const PACE = 1.1;

const RING_COUNT = RINGS.dark.length;
/**
 * Quiet, this much of the word is left: it is drawn this faintly over the page, which
 * leaves every colour in it only a few shades from the page's own.
 */
export const QUIET = { dark: 0.1, light: 0.085 } as const;
/** The letters' picture is redrawn in this many bands, the whole of it in this many seconds; then the aura's. */
const INK_BANDS = 16;
const INK_EVERY = 0.16;
const AURA_BANDS = 6;
const AURA_EVERY = 0.05;

/**
 * How the word looks: how much of it is there, how quiet it is, and how far the colours
 * round its letters are brought back up while it is quiet (a backlight). Each 0 to 1.
 */
export interface Look {
  strength: number;
  quiet: number;
  colour: number;
}

/** Dots are stamped from sprites in a few sizes, each this much smaller than the last. */
const LEVELS = 8;
const STEP = 0.72;
/** The largest dot there is, as a share of a cell. */
const LARGEST = 0.5;
/** An aura dot thinner than this share of the largest is left out. */
const LEAST = 0.06;

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Which sprite size to stamp a dot from: the smallest that is at least as large as it. */
function level(share: number): number {
  return Math.max(0, Math.min(LEVELS - 1, Math.floor(Math.log(share) / Math.log(STEP))));
}

/* ------------------------------------------------------------ the letters */

/** How far every point is from the edge of the letters: below zero inside them. */
interface Field {
  width: number;
  height: number;
  pad: number;
  reach: number;
  distance: Float32Array;
}

let field: Field | undefined;

function survey(): Field {
  const reach = wordmark.height * REACH;
  const pad = Math.ceil(reach) + 8;
  const width = wordmark.width + pad * 2;
  const height = wordmark.height + pad * 2;
  const ink = new Uint8Array(width * height);
  wordmark.rows.split(';').forEach((row, y) => {
    if (!row) return;
    const runs = row.split(',').map((n) => parseInt(n, 36));
    for (let n = 0; n < runs.length; n += 2) {
      const from = (y + pad) * width + pad + (runs[n] ?? 0);
      ink.fill(1, from, from + (runs[n + 1] ?? 0));
    }
  });
  // Two sweeps give each cell its distance to the nearest cell of the other kind.
  const sweep = (target: number): Float32Array => {
    const d = new Float32Array(width * height);
    for (let i = 0; i < d.length; i++) d[i] = ink[i] === target ? 0 : 1e6;
    const near = (i: number, x: number, y: number, dx: number, dy: number, cost: number): void => {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
      const through = (d[ny * width + nx] ?? 0) + cost;
      if (through < (d[i] ?? 0)) d[i] = through;
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        near(i, x, y, -1, 0, 1);
        near(i, x, y, 0, -1, 1);
        near(i, x, y, -1, -1, 1.4142);
        near(i, x, y, 1, -1, 1.4142);
      }
    }
    for (let y = height - 1; y >= 0; y--) {
      for (let x = width - 1; x >= 0; x--) {
        const i = y * width + x;
        near(i, x, y, 1, 0, 1);
        near(i, x, y, 0, 1, 1);
        near(i, x, y, 1, 1, 1.4142);
        near(i, x, y, -1, 1, 1.4142);
      }
    }
    return d;
  };
  const out = sweep(1);
  const into = sweep(0);
  const distance = new Float32Array(width * height);
  for (let i = 0; i < distance.length; i++) distance[i] = ink[i] ? 0.5 - (into[i] ?? 0) : (out[i] ?? 0) - 0.5;
  return { width, height, pad, reach, distance };
}

/** The field at any point, read between its four nearest cells. */
function sample(f: Field, u: number, v: number): number {
  const x = Math.max(0, Math.min(f.width - 1.001, u));
  const y = Math.max(0, Math.min(f.height - 1.001, v));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * f.width + x0;
  const a = f.distance[i] ?? 0;
  const b = f.distance[i + 1] ?? 0;
  const c = f.distance[i + f.width] ?? 0;
  const d = f.distance[i + f.width + 1] ?? 0;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/* --------------------------------------------------------------- the dots */

/** Every dot, placed on the word's own drawing; the canvas only scales it. */
interface Cloud {
  cell: number;
  /** Rows of cells down the field, and where each row's letter dots begin. */
  rows: number;
  row: Uint32Array;
  /** Letter dots: place, sprite size, how much of that sprite, and where in its sway. */
  ink: { count: number; u: Float32Array; v: Float32Array; size: Uint8Array; share: Float32Array; turn: Float32Array };
  /** Aura dots: where on the edge they leave from, which way, how far, how large, when. */
  aura: { count: number; u: Float32Array; v: Float32Array; du: Float32Array; dv: Float32Array; far: Float32Array; share: Float32Array; start: Float32Array };
}

let cloud: Cloud | undefined;

function gather(f: Field, cell: number): Cloud {
  const ink = { u: [] as number[], v: [] as number[], size: [] as number[], share: [] as number[], turn: [] as number[] };
  const aura = { u: [] as number[], v: [] as number[], du: [] as number[], dv: [] as number[], far: [] as number[], share: [] as number[], start: [] as number[] };
  const columns = Math.ceil(f.width / cell);
  const rows = Math.ceil(f.height / cell);
  const row = new Uint32Array(rows + 1);
  for (let gy = 0; gy < rows; gy++) {
    row[gy] = ink.u.length;
    for (let gx = 0; gx < columns; gx++) {
      const u = (gx + 0.5 + (hash(gx, gy * 7 + 1) - 0.5) * STRAY) * cell;
      const v = (gy + 0.5 + (hash(gx * 3 + 2, gy) - 0.5) * STRAY) * cell;
      const depth = -sample(f, u, v) / cell;
      if (depth > 0.2) {
        // Inside a letter. A dot near the edge is made small enough to stay inside it,
        // which is what keeps the outline of the letters clean.
        const wanted = INK_RADIUS[0] + (INK_RADIUS[1] - INK_RADIUS[0]) * hash(gx + 3, gy + 17);
        const share = Math.min(wanted, depth * 0.9) / LARGEST;
        const size = level(share);
        ink.u.push(u - f.pad);
        ink.v.push(v - f.pad);
        ink.size.push(size);
        ink.share.push(share / STEP ** size);
        ink.turn.push(hash(gx + 71, gy + 73) * Math.PI * 2);
      } else if (depth < 0 && depth >= -1) {
        // Just outside a letter: find the edge, and the way straight out from it.
        let du = sample(f, u + 1, v) - sample(f, u - 1, v);
        let dv = sample(f, u, v + 1) - sample(f, u, v - 1);
        const steep = Math.hypot(du, dv);
        if (steep < 0.2) continue;
        du /= steep;
        dv /= steep;
        const eu = u + du * depth * cell;
        const ev = v + dv * depth * cell;
        // How far it can go before it is nearer some other edge: the inside of a bowl is short.
        let open = 1;
        while (open < f.reach && sample(f, eu + du * (open + 1), ev + dv * (open + 1)) > (open + 1) * 0.8) open++;
        // Fewer leave where there is little room, or a bowl would fill up with them.
        const room = 0.3 + 0.7 * (open / f.reach);
        for (let k = 0; k < LEAVING; k++) {
          if (hash(gx * 7 + k, gy + 151) > room) continue;
          const far = Math.min(open, f.reach * (0.2 + 0.8 * hash(gx * 5 + k, gy + 101) ** 1.3));
          if (far < cell * 1.5) continue;
          const lean = (hash(gx + 211, gy * 5 + k) - 0.5) * 0.6;
          const along = (hash(gx * 11 + k, gy + 251) - 0.5) * cell;
          const share = (AURA_RADIUS[0] + (AURA_RADIUS[1] - AURA_RADIUS[0]) * hash(gx + 307 + k, gy + 311)) / LARGEST;
          aura.u.push(eu - f.pad - dv * along);
          aura.v.push(ev - f.pad + du * along);
          aura.du.push(du * Math.cos(lean) - dv * Math.sin(lean));
          aura.dv.push(du * Math.sin(lean) + dv * Math.cos(lean));
          aura.far.push(far);
          aura.share.push(share);
          aura.start.push(hash(gx + 401, gy * 3 + k + 409));
        }
      }
    }
  }
  row[rows] = ink.u.length;
  return {
    cell,
    rows,
    row,
    ink: {
      count: ink.u.length,
      u: Float32Array.from(ink.u),
      v: Float32Array.from(ink.v),
      size: Uint8Array.from(ink.size),
      share: Float32Array.from(ink.share),
      turn: Float32Array.from(ink.turn),
    },
    aura: {
      count: aura.u.length,
      u: Float32Array.from(aura.u),
      v: Float32Array.from(aura.v),
      du: Float32Array.from(aura.du),
      dv: Float32Array.from(aura.dv),
      far: Float32Array.from(aura.far),
      share: Float32Array.from(aura.share),
      start: Float32Array.from(aura.start),
    },
  };
}

/* ------------------------------------------------------------ the sprites */

interface Sprites {
  key: string;
  sheet: HTMLCanvasElement;
  /** A sprite's side: in the sheet's own pixels, and as it is drawn. */
  cell: number;
  side: number;
}

let sprites: Sprites | undefined;

/**
 * A page may lend the word its own colours, from the body outwards: the colour page does,
 * so that the backdrop is made of the palette it is showing. Fewer than five repeat. Null
 * gives the sandbox's own back.
 */
let lent: readonly string[] | null = null;
/** A change of colours that is on its way: what they were, when it set off, how long it takes. */
let turned: { from: readonly string[]; since: number; ms: number } | null = null;

/**
 * Lend the word colours, or give its own back with null. With `ms` the change travels for
 * that long where the drawing can show it (the graphics card's); elsewhere it is at once.
 */
export function lendColours(colours: readonly string[] | null, ms = 0): void {
  const given = colours?.filter(Boolean) ?? [];
  const next = given.length ? Array.from({ length: RING_COUNT }, (_, i) => given[i % given.length] ?? '') : null;
  const root = document.documentElement;
  const dark = (root.dataset.chromeTheme ?? root.dataset.theme) === 'dark';
  const from = ringColours(dark);
  lent = next;
  turned = ms > 0 && from.join() !== ringColours(dark).join() ? { from, since: performance.now(), ms } : null;
}

/** A change of colours on its way: what they were, and how far along it is, 0 to 1. */
export function ringsTurning(): { from: readonly string[]; k: number } | null {
  if (!turned) return null;
  const k = (performance.now() - turned.since) / turned.ms;
  if (k < 1) return { from: turned.from, k };
  turned = null;
  return null;
}

/**
 * The word's own colours: the sandbox's list, or the design system's tokens. The tokens are
 * the five the owner picked on the Decide page, which the layout writes on the root as
 * `data-dot-picked` (lib/dot-pick.ts), or a set the root names to try one (palette.ts). They
 * are read from the page as it is now, in the brightness of its own ground, so they follow that
 * and the palette, and are read once for each. A token the page does not have leaves the sandbox's colour in its place, and
 * is asked for again.
 */
/** With the owner's five, the letters are the palette's ink. */
const PICKED_INK = '--aura-ink-primary';

let taken: { key: string; ink: string; rings: readonly string[] } | undefined;

/**
 * Where the tokens are read in one brightness. The root's theme may be the components' alone,
 * with the page's own ground pinned dark (layouts/Demo.astro): then the root would give the
 * word the wrong brightness, and an unseen element that carries the right one is asked.
 */
let asked: HTMLElement | undefined;

function tokensIn(dark: boolean): CSSStyleDeclaration {
  const root = document.documentElement;
  if ((root.dataset.theme === 'dark') === dark) return getComputedStyle(root);
  asked ??= document.createElement('span');
  asked.hidden = true;
  asked.dataset.theme = dark ? 'dark' : 'light';
  // A navigation swaps the body and leaves it behind.
  if (!asked.isConnected) document.body.append(asked);
  return getComputedStyle(asked);
}

function ownColours(dark: boolean): { ink: string; rings: readonly string[] } {
  const ink = dark ? INK.dark : INK.light;
  const rings: readonly string[] = dark ? RINGS.dark : RINGS.light;
  const root = document.documentElement;
  const name = root.dataset.dotColours ?? '';
  const picked = (root.dataset.dotPicked ?? '').split(' ').filter(Boolean);
  const set: { ink: string; rings: readonly string[] } | null = Object.hasOwn(DOT_SETS, name)
    ? DOT_SETS[name as DotSet]
    : picked.length === RING_COUNT
      ? { ink: PICKED_INK, rings: picked }
      : null;
  if (!set) return { ink, rings };
  const key = `${name}|${picked.join()}|${dark}|${root.dataset.palette ?? ''}`;
  if (taken?.key === key) return taken;
  const style = tokensIn(dark);
  let whole = true;
  const read = (token: string, or: string): string => {
    const found = style.getPropertyValue(token).trim();
    if (!found) whole = false;
    return found || or;
  };
  const found = { key, ink: read(set.ink, ink), rings: set.rings.map((token, i) => read(token, rings[i] ?? ink)) };
  if (whole) taken = found;
  return found;
}

/** The letters' colour as it is now. */
export function inkColour(dark: boolean): string {
  return ownColours(dark).ink;
}

/** The rings' colours as they are now, from the body outwards: the word's own, or the ones lent. */
export function ringColours(dark: boolean): readonly string[] {
  return lent ?? ownColours(dark).rings;
}

/**
 * The water's colours (dots.ts): the rings' five. A dot takes one by how high the swell lifts it,
 * so the colours pass through the water as the swells do. The owner's pick over one colour a page:
 * it gives the water a shimmer, like moonlight and stars dancing on the surface. A page that lends colours has those. `?hue=one` gives a
 * page the one ramp it names instead (`data-demo-hue` on its main element, which canvases.ts
 * writes on the root as `data-dot-hue`), in five of its steps from pale to deep.
 */
const SEA_STEPS = ['200', '300', '400', '500', '600'] as const;
let sea: { key: string; tones: readonly string[] } | undefined;

export function seaColours(dark: boolean): readonly string[] {
  if (lent) return lent;
  const root = document.documentElement;
  const hue = root.dataset.fxHue === 'one' ? (root.dataset.dotHue ?? '') : '';
  if (!hue) return ownColours(dark).rings;
  if (sea?.key !== hue) {
    const style = getComputedStyle(root);
    const tones = SEA_STEPS.map((step) => style.getPropertyValue(`--aura-ramp-${hue}-${step}`).trim());
    // A ramp the page does not have: the rings', and it is asked for again.
    if (tones.some((tone) => !tone)) return ownColours(dark).rings;
    sea = { key: hue, tones };
  }
  return sea.tones;
}

/** Every dot there can be, drawn once: a row for each colour, a column for each size. */
function stamp(key: string, pitch: number, ratio: number, dark: boolean): Sprites {
  const colours = [inkColour(dark), ...ringColours(dark)];
  const cell = Math.ceil((pitch * LARGEST * 2 + 2) * ratio);
  const sheet = document.createElement('canvas');
  sheet.width = cell * LEVELS;
  sheet.height = cell * colours.length;
  const g = sheet.getContext('2d');
  if (g) {
    colours.forEach((colour, row) => {
      g.fillStyle = colour;
      for (let size = 0; size < LEVELS; size++) {
        g.beginPath();
        g.arc((size + 0.5) * cell, (row + 0.5) * cell, pitch * LARGEST * STEP ** size * ratio, 0, Math.PI * 2);
        g.fill();
      }
    });
  }
  return { key, sheet, cell, side: cell / ratio };
}

/* ------------------------------------------------------------- the layers */

/** A picture of part of the word, the size of the canvas, redrawn a band at a time. */
interface Layer {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D | null;
  /** The band to redraw next, and how many bands are due. */
  next: number;
  due: number;
}

let layers: { key: string; ink: Layer; aura: Layer; seen: number } | undefined;

function layer(width: number, height: number): Layer {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, g: canvas.getContext('2d'), next: 0, due: 0 };
}

/** How far a letter dot sways about its place, and how far the slow swell carries it, in cells. */
const SWAY = 0.14;
const SWELL = 0.34;

/** Where the word lies on a canvas of this size: its scale, its cell, and the way from its own drawing to the canvas. */
function place(w: number, h: number): { turned: boolean; scale: number; cell: number; x0: number; y0: number; ux: number; uy: number; vx: number; vy: number } {
  // On a tall canvas the word runs up the page, so that it still spans the long side.
  const turned = h > w * 1.15;
  const along = turned ? h : w;
  const across = turned ? w : h;
  const scale = Math.min((along * COVER) / wordmark.width, (across * DEPTH) / wordmark.height);
  // A cell, on the word's own drawing. It is the same at every size until dots would be too small.
  const cell = Math.round((Math.max(SMALLEST, (wordmark.width * scale) / ACROSS) / scale) * 8) / 8;
  const left = (along - wordmark.width * scale) / 2;
  const top = (across - wordmark.height * scale) / 2;
  return {
    turned,
    scale,
    cell,
    x0: turned ? top : left,
    y0: turned ? h - left : top,
    ux: turned ? 0 : scale,
    uy: turned ? -scale : 0,
    vx: turned ? scale : 0,
    vy: turned ? 0 : scale,
  };
}

/**
 * The house's dot, for another scene on the backdrop. On a canvas of this size: how far apart
 * dots lie where a shape is packed with them (the word's own pitch, in pixels), how far one
 * strays from the middle of its cell (a share of the cell), the radius of a dot of a body and
 * of one that has left it (least and most, in cells, before the drawing's own size), the radius
 * under which a dot is left out, how far a dot of a body sways and swells (cells), and the pace
 * of one that has left (cells a second). Every scene packs its shapes by these, one dot to a
 * cell, so that they all read as one hand's.
 */
export interface HouseDot {
  pitch: number;
  stray: number;
  body: readonly [number, number];
  loose: readonly [number, number];
  least: number;
  sway: number;
  swell: number;
  pace: number;
}

export function houseDot(w: number, h: number): HouseDot {
  const at = place(w, h);
  return { pitch: at.cell * at.scale, stray: STRAY, body: INK_RADIUS, loose: AURA_RADIUS, least: LEAST * LARGEST, sway: SWAY, swell: SWELL, pace: PACE };
}

/**
 * The word's dots as plain lists, for a renderer of its own (dots.ts draws them on the
 * graphics card). The same dots `drawWord` draws on a canvas of this size: a point on the
 * word's drawing (u, v) is at (x0 + u * ux + v * vx, y0 + u * uy + v * vy), and a radius in
 * cells is that many times `pitch` on the canvas.
 */
export interface WordDots {
  /** Letter dots: place, radius in cells, and where in its sway. */
  ink: { count: number; u: Float32Array; v: Float32Array; radius: Float32Array; turn: Float32Array };
  /** Aura dots: where on the edge they leave from, which way, how far, their largest radius in cells, when. */
  aura: { count: number; u: Float32Array; v: Float32Array; du: Float32Array; dv: Float32Array; far: Float32Array; radius: Float32Array; start: Float32Array };
  /** A cell on the word's drawing and on the canvas, and how far the aura reaches on the drawing. */
  cell: number;
  pitch: number;
  reach: number;
  /** An aura dot with a radius under this many cells is not drawn. */
  least: number;
  /** An aura dot's pace in cells a second, the rings it passes through, and a letter dot's sway and swell in cells. */
  pace: number;
  rings: number;
  sway: number;
  swell: number;
  x0: number;
  y0: number;
  ux: number;
  uy: number;
  vx: number;
  vy: number;
}

export function wordDots(w: number, h: number): WordDots {
  field ??= survey();
  const at = place(w, h);
  if (cloud?.cell !== at.cell) cloud = gather(field, at.cell);
  const { ink, aura } = cloud;
  return {
    ink: { count: ink.count, u: ink.u, v: ink.v, radius: ink.share.map((share, n) => share * STEP ** (ink.size[n] ?? 0) * LARGEST), turn: ink.turn },
    aura: { count: aura.count, u: aura.u, v: aura.v, du: aura.du, dv: aura.dv, far: aura.far, radius: aura.share.map((share) => share * LARGEST), start: aura.start },
    cell: at.cell,
    pitch: at.cell * at.scale,
    reach: field.reach,
    least: LEAST * LARGEST,
    pace: PACE,
    rings: RING_COUNT,
    sway: SWAY,
    swell: SWELL,
    x0: at.x0,
    y0: at.y0,
    ux: at.ux,
    uy: at.uy,
    vx: at.vx,
    vy: at.vy,
  };
}

/**
 * Draw the word across a canvas of this size. `t` is seconds, and the same `t` draws the
 * same picture. `whole` redraws all of it now, for a page whose time is standing still.
 */
export function drawWord(g: CanvasRenderingContext2D, w: number, h: number, t: number, dark: boolean, look: Look, whole = false): void {
  if (look.strength <= 0) return;
  field ??= survey();
  const f = field;
  const { turned, scale, cell, x0, y0, ux, uy, vx, vy } = place(w, h);
  if (cloud?.cell !== cell) cloud = gather(f, cell);
  const pitch = cell * scale;
  const ratio = g.getTransform().a || 1;
  const stamped = `${pitch.toFixed(1)}|${ratio}|${dark}|${inkColour(dark)}|${ringColours(dark).join()}`;
  if (sprites?.key !== stamped) sprites = stamp(stamped, pitch, ratio, dark);
  const { sheet, cell: from, side } = sprites;
  const key = `${g.canvas.width}x${g.canvas.height}|${stamped}|${cell}`;
  let all = whole;
  if (layers?.key !== key) {
    layers = { key, ink: layer(g.canvas.width, g.canvas.height), aura: layer(g.canvas.width, g.canvas.height), seen: t };
    all = true;
  }
  const passed = Math.max(0, Math.min(0.1, t - layers.seen));
  layers.seen = t;

  const sway = pitch * SWAY;
  const swell = pitch * SWELL;
  const { ink, aura, rows, row } = cloud;

  /** The letter dots of these rows. */
  const letters = (to: CanvasRenderingContext2D, lo: number, hi: number): void => {
    const end = row[Math.min(rows, hi)] ?? 0;
    for (let n = row[Math.max(0, lo)] ?? 0; n < end; n++) {
      const u = ink.u[n] ?? 0;
      const v = ink.v[n] ?? 0;
      const x = x0 + u * ux + v * vx;
      const y = y0 + u * uy + v * vy;
      const turn = ink.turn[n] ?? 0;
      const wave = Math.sin(x * 0.0045 + y * 0.003 - t * 0.35);
      const s = side * (ink.share[n] ?? 0);
      to.drawImage(sheet, (ink.size[n] ?? 0) * from, 0, from, from, x + Math.sin(t * 0.55 + turn) * sway + wave * swell - s / 2, y + Math.cos(t * 0.46 + turn * 1.3) * sway - wave * swell * 0.6 - s / 2, s, s);
    }
  };

  /** The aura dots that are in these rows now. Finding where each has got to is cheap; it is the drawing that costs. */
  const ring = f.reach / RING_COUNT;
  const log = Math.log(STEP);
  const halo = (to: CanvasRenderingContext2D, lo: number, hi: number): void => {
    const above = lo * cell - f.pad;
    const below = hi * cell - f.pad;
    for (let n = 0; n < aura.count; n++) {
      const far = aura.far[n] ?? 0;
      // How far through its journey: quick away from the letter, slowing to a stop.
      const through = ((aura.start[n] ?? 0) + (t * PACE * cell) / far) % 1;
      const gone = far * through * (2 - through);
      const v = (aura.v[n] ?? 0) + (aura.dv[n] ?? 0) * gone;
      if (v < above || v >= below) continue;
      // It grows as it leaves the edge, holds, then thins away.
      const share = (aura.share[n] ?? 0) * Math.min(1, through * 8) * (1 - through * through * through);
      if (share < LEAST) continue;
      const u = (aura.u[n] ?? 0) + (aura.du[n] ?? 0) * gone;
      const size = Math.max(0, Math.min(LEVELS - 1, Math.floor(Math.log(share) / log)));
      const s = (side * share) / STEP ** size;
      const colour = 1 + Math.min(RING_COUNT - 1, Math.floor(gone / ring));
      to.drawImage(sheet, size * from, colour * from, from, from, x0 + u * ux + v * vx - s / 2, y0 + u * uy + v * vy - s / 2, s, s);
    }
  };

  /** Bring a layer up to date: all of it, or the bands that have come due. */
  const refresh = (which: Layer, bands: number, every: number, dots: (to: CanvasRenderingContext2D, lo: number, hi: number) => void): void => {
    const to = which.g;
    if (!to) return;
    to.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (all) {
      to.clearRect(0, 0, w, h);
      dots(to, 0, rows);
      which.due = 0;
      return;
    }
    // A band's edge on the canvas, on a whole pixel, so that bands meet without a seam.
    const edge = (at: number): number => Math.round(((turned ? x0 : y0) + (at * cell - f.pad) * scale) * ratio) / ratio;
    which.due = Math.min(bands, which.due + (bands * passed) / every);
    for (; which.due >= 1; which.due--) {
      const lo = Math.floor((which.next * rows) / bands);
      const hi = Math.floor(((which.next + 1) * rows) / bands);
      which.next = (which.next + 1) % bands;
      const a = edge(lo);
      const b = edge(hi);
      to.save();
      to.beginPath();
      if (turned) to.rect(a, 0, b - a, h);
      else to.rect(0, a, w, b - a);
      to.clip();
      to.clearRect(0, 0, w, h);
      // A dot reaches less than a row beyond its own, so a row either side covers the band.
      dots(to, lo - 1, hi + 1);
      to.restore();
    }
  };
  refresh(layers.ink, INK_BANDS, INK_EVERY, letters);
  refresh(layers.aura, AURA_BANDS, AURA_EVERY, halo);

  // Pixel for pixel onto the canvas. Quiet is the same picture, faint. Lit from behind, the
  // letters stay as faint and the colours round them come back.
  const faint = 1 - look.quiet * (1 - (dark ? QUIET.dark : QUIET.light));
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = look.strength * faint;
  g.drawImage(layers.ink.canvas, 0, 0);
  g.globalAlpha = look.strength * (faint + (1 - faint) * look.colour);
  g.drawImage(layers.aura.canvas, 0, 0);
  g.restore();
}
