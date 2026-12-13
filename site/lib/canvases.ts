/**
 * Demo canvases: stand-ins for the gallery's live renders, and the page's backdrop.
 * One animation loop drives every canvas on the page; it stops while the tab is hidden.
 * `?t=<seconds>` freezes time so screenshots are repeatable.
 *
 * The backdrop is one of three scenes, by the page's place in the site's order (lib/rotation.ts):
 * the word and its water (lib/dots.ts), the maple (lib/maple.ts) or the black hole
 * (lib/blackhole.ts). The other two are drawn on the word's own canvas, under the word, on this
 * loop and its clock; a page runs only its own, and the next page's takes its place. The word's
 * dots go into whichever it is as the hero scrolls out, as they go into the water.
 */
import { ACTS, type Act } from './acts.ts';
import { drawWord, lendColours, type Look } from './particles.ts';
import { drawDots, dotsReady, type DotsLook, type Stand } from './dots.ts';

/** `key` is the canvas's data-demo-key: which of a scene's pictures to draw. */
type Scene = (g: CanvasRenderingContext2D, w: number, h: number, t: number, dark: boolean, key: string) => void;

/** Text in a render is set as the page is: in the design system's typeface where the sandbox has it. */
const FONT = "'Circular', ui-sans-serif, system-ui, sans-serif";

const HUES = ['#ff4d2e', '#ffc21a', '#19c37d', '#00b3c7', '#2f6fed', '#7a4dff', '#ff3d8b', '#ffffff', '#0b0c10'];

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function pick<T>(list: readonly T[], n: number): T {
  return list[Math.floor(n * list.length) % list.length] as T;
}

function inkFor(fill: string): string {
  const v = parseInt(fill.slice(1), 16);
  const luma = 0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255);
  return luma > 150 ? '#0b0c10' : '#ffffff';
}

function block(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  g.fill();
}

function card(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const fill = pick(HUES, hash(seed, 1));
  const ink = inkFor(fill);
  g.fillStyle = fill;
  block(g, x, y, w, h, 18);
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 18);
  g.clip();
  g.fillStyle = ink;
  const kind = Math.floor(hash(seed, 2) * 5);
  const pad = 16;
  if (kind === 0) {
    // text lines
    const rows = Math.max(2, Math.floor((h - pad * 2) / 18));
    for (let i = 0; i < rows; i++) {
      const len = (0.35 + 0.6 * hash(seed, 10 + i)) * (w - pad * 2);
      block(g, x + pad, y + pad + i * 18, len, i === 0 ? 10 : 6, 3);
    }
  } else if (kind === 1) {
    // fine vertical stripes
    for (let sx = x + 6; sx < x + w; sx += 12) g.fillRect(sx, y, 4, h);
  } else if (kind === 2) {
    // a disc and a caption
    const r = Math.min(w, h) * 0.26;
    g.beginPath();
    g.arc(x + w / 2, y + h / 2 - 8, r, 0, Math.PI * 2);
    g.fill();
    block(g, x + w / 2 - r, y + h - pad - 8, r * 2, 6, 3);
  } else if (kind === 3) {
    // checker
    const size = 14;
    for (let cy = 0; cy * size < h; cy++) {
      for (let cx = 0; cx * size < w; cx++) {
        if ((cx + cy) % 2 === 0) g.fillRect(x + cx * size, y + cy * size, size, size);
      }
    }
  } else {
    // ruled lines and a heading
    block(g, x + pad, y + pad, w * 0.45, 12, 3);
    for (let ly = y + pad + 28; ly < y + h - pad; ly += 9) g.fillRect(x + pad, ly, w - pad * 2, 2);
  }
  g.restore();
}

const busy: Scene = (g, w, h, t) => {
  g.fillStyle = '#12151f';
  g.fillRect(0, 0, w, h);
  const gap = 14;
  const rows = Math.max(2, Math.round(h / 190));
  const rowH = (h - gap * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++) {
    const speed = pick([22, -30, 16, -20], r / 4 + 0.01);
    const cardW = rowH * pick([1.5, 1.05, 1.8, 1.25], r / 4 + 0.01);
    const period = cardW + gap;
    const scroll = t * speed + r * 57;
    const first = Math.floor((-scroll - cardW) / period);
    const last = Math.ceil((w - scroll) / period);
    for (let k = first; k <= last; k++) {
      card(g, k * period + scroll, gap + r * (rowH + gap), cardW, rowH, k * 31 + r * 977);
    }
  }
};

/**
 * The page's backdrop, drawn on a canvas: the word, in particles, and nothing else. It
 * stands in where the graphics card cannot draw the word (dots.ts), and rests where it can.
 */
const dust: Scene = (g, w, h, t, dark) => {
  g.clearRect(0, 0, w, h);
  // A page of words with the water or another scene behind it has no word to stand in for.
  if (word.plain || word.stands) return;
  // Over another scene, which this canvas has none of, the word goes quietly as the hero leaves.
  const { strength, quiet, colour } = clock.look;
  drawWord(g, w, h, t, dark, scene.kind === 'water' ? clock.look : { strength: strength * (1 - light.now), quiet, colour: colour * (1 - light.now) }, clock.frozen);
};


/** Which variant the room is on. The stub writes it. */
function currentAct(): Act {
  return ACTS[Number(document.documentElement.dataset.demoAct ?? 0)] ?? (ACTS[0] as Act);
}

/** 0, then once up to 1 and back, every `every` seconds: a finger on a button. */
function tap(t: number, every: number, offset = 0): number {
  const k = ((((t + offset) % every) + every) % every) / 0.6;
  return k < 1 ? Math.sin(k * Math.PI) : 0;
}

type Glyph = 'plus' | 'arrow';

function glyph(g: CanvasRenderingContext2D, kind: Glyph, cx: number, cy: number, r: number, ink: string): void {
  g.strokeStyle = ink;
  g.lineWidth = Math.max(1.5, r * 0.26);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(cx - r, cy);
  g.lineTo(cx + r, cy);
  if (kind === 'plus') {
    g.moveTo(cx, cy - r);
    g.lineTo(cx, cy + r);
  } else {
    g.moveTo(cx + r * 0.3, cy - r * 0.7);
    g.lineTo(cx + r, cy);
    g.lineTo(cx + r * 0.3, cy + r * 0.7);
  }
  g.stroke();
}

interface Pill {
  label?: string;
  /** 0 to 1: how far a finger is into it. */
  press?: number;
  glyph?: Glyph;
  trailing?: boolean;
}

/** A button, as the stand-in design system draws one. */
function pill(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, look: Pick<Act, 'fill' | 'ink'>, dark: boolean, { label = '', press = 0, glyph: kind, trailing = false }: Pill = {}): void {
  const ink = look.ink ?? (dark ? '#8fb0ff' : '#2f6fed');
  if (look.fill) {
    g.fillStyle = look.fill;
    block(g, x, y, w, h, h / 2);
  }
  if (press > 0) {
    g.fillStyle = look.fill ? `rgba(0, 0, 0, ${0.18 * press})` : `rgba(47, 111, 237, ${0.14 * press})`;
    block(g, x, y, w, h, h / 2);
  }
  const size = h * 0.305;
  g.font = `600 ${size}px ${FONT}`;
  g.textBaseline = 'middle';
  const r = size * 0.36;
  const gap = label && kind ? size * 0.5 : 0;
  const text = label ? g.measureText(label).width : 0;
  const all = text + gap + (kind ? r * 2 : 0);
  let at = x + (w - all) / 2;
  if (kind && !trailing) {
    glyph(g, kind, at + r, y + h / 2, r, ink);
    at += r * 2 + gap;
  }
  if (label) {
    g.fillStyle = ink;
    g.fillText(label, at, y + h / 2 + size * 0.04);
    at += text + gap;
  }
  if (kind && trailing) glyph(g, kind, at + r, y + h / 2, r, ink);
}

/** The loupe's render: the component by itself, twice the size, with its measurements. Nothing behind it. */
const loupe: Scene = (g, w, h, t, dark) => {
  g.clearRect(0, 0, w, h);
  const act = currentAct();
  const red = dark ? '#ff9b96' : '#e5484d';
  const k = Math.min((w * 0.5) / 136, (h * 0.38) / 56);
  const bw = 136 * k;
  const bh = 56 * k;
  const x = (w - bw) / 2 + 8;
  const y = (h - bh) / 2 + 6;
  pill(g, x, y, bw, bh, act, dark, { label: 'Continue', press: tap(t, 5, -1) });

  // the insets, tinted, inside the button's own shape
  g.save();
  g.beginPath();
  g.roundRect(x, y, bw, bh, bh / 2);
  g.clip();
  g.globalAlpha = 0.2;
  g.fillStyle = red;
  g.fillRect(x, y, 24 * k, bh);
  g.fillRect(x + bw - 24 * k, y, 24 * k, bh);
  g.restore();

  g.strokeStyle = red;
  g.fillStyle = red;
  g.lineWidth = 1;
  g.lineCap = 'butt';
  g.font = `600 11px ${FONT}`;
  g.textBaseline = 'middle';
  const rule = (x1: number, y1: number, x2: number, y2: number): void => {
    const across = x1 === x2;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    for (const [px, py] of [[x1, y1], [x2, y2]] as const) {
      g.moveTo(px - (across ? 4 : 0), py - (across ? 0 : 4));
      g.lineTo(px + (across ? 4 : 0), py + (across ? 0 : 4));
    }
    g.stroke();
  };
  // the bounds, for a button with no fill of its own
  if (!act.fill) {
    g.save();
    g.setLineDash([3, 3]);
    g.globalAlpha = 0.6;
    g.beginPath();
    g.roundRect(x + 0.5, y + 0.5, bw - 1, bh - 1, bh / 2);
    g.stroke();
    g.restore();
  }
  // height
  const hx = Math.round(x - 20) + 0.5;
  rule(hx, y, hx, y + bh);
  g.textAlign = 'end';
  g.fillText('56', hx - 9, y + bh / 2);
  // inset
  const iy = Math.round(y - 16) + 0.5;
  rule(x, iy, x + 24 * k, iy);
  g.textAlign = 'center';
  g.fillText('24', x + 12 * k, iy - 12);
  // radius: an arc just outside the corner it measures
  const cx = x + bw - bh / 2;
  const cy = y + bh / 2;
  const out = bh / 2 + 8;
  g.beginPath();
  g.arc(cx, cy, out, 0, Math.PI / 2);
  for (const a of [0, Math.PI / 2]) {
    g.moveTo(cx + Math.cos(a) * (out - 4), cy + Math.sin(a) * (out - 4));
    g.lineTo(cx + Math.cos(a) * (out + 4), cy + Math.sin(a) * (out + 4));
  }
  g.stroke();
  g.textAlign = 'start';
  g.fillText('28', cx + out * Math.SQRT1_2 + 8, cy + out * Math.SQRT1_2 + 8);
};

/** A tile's render: one lesser variant of the button, on nothing, doing what it does. */
const tile: Scene = (g, w, h, t, dark, key) => {
  g.clearRect(0, 0, w, h);
  const look = ACTS[0] as Act;
  const tinted = ACTS[1] as Act;
  const plain = ACTS[2] as Act;
  const quiet = dark ? '#262932' : '#d9dae0';
  const cx = w / 2;
  // In the middle of the well, both ways.
  const mid = h / 2;
  const u = Math.max(0.7, Math.min(1.4, w / 250, (h - 80) / 150));
  if (key === 'sizes') {
    const sizes = [['Large', 56], ['Medium', 44], ['Small', 32]] as const;
    const gap = 20 * u;
    let y = mid - (132 * u + gap * 2) / 2;
    sizes.forEach(([label, size], i) => {
      const bh = size * u;
      const bw = bh * 3.3;
      pill(g, cx - bw / 2, y, bw, bh, look, dark, { label, press: tap(t, 4.8, -i * 1.6) });
      y += bh + gap;
    });
  } else if (key === 'stacked') {
    // a sheet that fills the well: a picture, a heading, two lines, and the two buttons one
    // over the other. Everything is as far in from the well as the well is from its card,
    // and the picture's corner is the well's less that, so card, well and picture nest.
    const s = Math.max(0.6, Math.min(1.3, w / 250));
    const inset = 8;
    const sw = w - inset * 2;
    const x = inset;
    const below = 206 * s;
    const ph = Math.max(40, h - inset * 2 - below);
    const y0 = inset + ph;
    g.fillStyle = quiet;
    block(g, x, inset, sw, ph, 20 - inset);
    block(g, x, y0 + 22 * s, sw * 0.58, 12 * s, 4 * s);
    block(g, x, y0 + 48 * s, sw, 8 * s, 4 * s);
    block(g, x, y0 + 64 * s, sw * 0.7, 8 * s, 4 * s);
    pill(g, x, y0 + 98 * s, sw, 50 * s, look, dark, { label: 'Continue', press: tap(t, 6) });
    pill(g, x, y0 + 156 * s, sw, 50 * s, plain, dark, { label: 'Not now', press: tap(t, 6, -3) });
  } else if (key === 'loading') {
    // it keeps its width while it works
    const bh = 52 * u;
    const bw = Math.min(w - 40 * u, 176 * u);
    const at = t % 6;
    const working = at > 2 && at < 4.4;
    pill(g, cx - bw / 2, mid - bh / 2, bw, bh, look, dark, { label: working ? '' : at >= 4.4 ? 'Done' : 'Continue', press: tap(t, 6, -1.7) });
    if (working) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.4 * u;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(cx, mid, 9 * u, t * 6, t * 6 + Math.PI * 1.4);
      g.stroke();
    }
  } else if (key === 'icon') {
    const d = 56 * u;
    const gap = 16 * u;
    pill(g, cx - d - gap / 2, mid - d / 2, d, d, look, dark, { glyph: 'plus', press: tap(t, 5) });
    pill(g, cx + gap / 2, mid - d / 2, d, d, tinted, dark, { glyph: 'arrow', press: tap(t, 5, -2.5) });
  } else if (key === 'with-icon') {
    const bh = 52 * u;
    const bw = Math.min((w - 72 * u) / 2, 190 * u);
    const gap = 16 * u;
    pill(g, cx - bw - gap / 2, mid - bh / 2, bw, bh, look, dark, { label: 'Add item', glyph: 'plus', press: tap(t, 5) });
    pill(g, cx + gap / 2, mid - bh / 2, bw, bh, tinted, dark, { label: 'Next', glyph: 'arrow', trailing: true, press: tap(t, 5, -2.5) });
  } else {
    // disabled until the field has something in it
    const bh = 52 * u;
    const bw = Math.min(w - 48 * u, 230 * u);
    const gap = 14 * u;
    const top = mid - (bh * 2 + gap) / 2;
    const at = t % 7;
    const typed = Math.max(0, Math.min(6, Math.floor((at - 0.8) / 0.45)));
    const ready = Math.max(0, Math.min(1, (at - 3.5) / 0.4)) * Math.max(0, Math.min(1, (6.6 - at) / 0.4));
    g.strokeStyle = quiet;
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(cx - bw / 2 + 0.75, top + 0.75, bw - 1.5, bh - 1.5, bh / 2);
    g.stroke();
    g.fillStyle = dark ? '#f2f2f3' : '#141518';
    for (let i = 0; i < (at > 6.6 ? 0 : typed); i++) {
      g.beginPath();
      g.arc(cx - bw / 2 + (22 + i * 16) * u, top + bh / 2, 3.5 * u, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    g.globalAlpha = 0.38 + 0.62 * ready;
    pill(g, cx - bw / 2, top + bh + gap, bw, bh, look, dark, { label: 'Continue' });
    g.restore();
  }
};

/** A plausible app screen with a primary button: the "live component" on the phone. */
const phone: Scene = (g, w, h, t, dark) => {
  const u = w / 393;
  const paper = dark ? '#0d0e12' : '#ffffff';
  const ink = dark ? '#f2f2f3' : '#141518';
  const quiet = dark ? '#2a2d36' : '#e9eaee';
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);

  // status bar
  g.fillStyle = ink;
  g.font = `600 ${15 * u}px ${FONT}`;
  g.textBaseline = 'middle';
  g.fillText('9:41', 32 * u, 30 * u);
  block(g, w - 58 * u, 24 * u, 26 * u, 12 * u, 4 * u);

  // a slow shelf of cards
  const shelfY = 84 * u;
  const cardW = 232 * u;
  const step = cardW + 12 * u;
  const scroll = -((t * 14 * u) % (step * HUES.length));
  for (let i = 0; i < HUES.length * 2; i++) {
    const x = 24 * u + i * step + scroll;
    if (x > w || x + cardW < 0) continue;
    const fill = HUES[i % 7] as string;
    g.fillStyle = fill;
    block(g, x, shelfY, cardW, 236 * u, 22 * u);
    g.fillStyle = inkFor(fill);
    block(g, x + 18 * u, shelfY + 180 * u, 120 * u, 12 * u, 4 * u);
    block(g, x + 18 * u, shelfY + 202 * u, 76 * u, 8 * u, 4 * u);
  }

  // title and copy
  g.fillStyle = ink;
  g.font = `700 ${30 * u}px ${FONT}`;
  g.fillText('Ready when you are', 24 * u, 372 * u);
  g.fillStyle = quiet;
  for (let i = 0; i < 3; i++) block(g, 24 * u, (410 + i * 22) * u, [320, 296, 188][i]! * u, 10 * u, 5 * u);

  // list rows
  for (let i = 0; i < 3; i++) {
    const y = (506 + i * 68) * u;
    g.fillStyle = quiet;
    block(g, 24 * u, y, 44 * u, 44 * u, 12 * u);
    block(g, 84 * u, y + 6 * u, (150 + i * 28) * u, 10 * u, 5 * u);
    block(g, 84 * u, y + 28 * u, (96 + i * 12) * u, 8 * u, 4 * u);
  }

  // the component: the button, in the variant the room is on
  pill(g, 24 * u, h - 118 * u, w - 48 * u, 56 * u, currentAct(), dark, { label: 'Continue' });

  // home indicator
  g.fillStyle = ink;
  block(g, w / 2 - 67 * u, h - 18 * u, 134 * u, 5 * u, 3 * u);
};

/** A fixed test card: the same backdrop in every lab cell, so only the glass differs. */
const swatch: Scene = (g, w, h) => {
  g.fillStyle = '#12151f';
  g.fillRect(0, 0, w, h);
  const third = w / 3;
  g.fillStyle = '#ff3d8b';
  g.fillRect(0, 0, third, h * 0.62);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(third * 0.5, h * 0.3, h * 0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f6fed';
  g.fillRect(third, 0, third, h * 0.62);
  g.fillStyle = '#ffffff';
  for (let x = third + 5; x < third * 2; x += 12) g.fillRect(x, 0, 4, h * 0.62);
  g.fillStyle = '#ffc21a';
  g.fillRect(third * 2, 0, third, h * 0.62);
  g.fillStyle = '#0b0c10';
  for (let y = 8; y < h * 0.62; y += 9) g.fillRect(third * 2 + 12, y, third - 24, 2);
  const size = 14;
  for (let cy = 0; h * 0.62 + cy * size < h; cy++) {
    for (let cx = 0; cx * size < w; cx++) {
      g.fillStyle = (cx + cy) % 2 === 0 ? '#ffffff' : '#0b0c10';
      g.fillRect(cx * size, h * 0.62 + cy * size, size, size);
    }
  }
};

const SCENES: Record<string, Scene> = { busy, dust, loupe, phone, swatch, tile };

interface Mounted {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  scene: Scene;
  key: string;
}

let mounted: Mounted[] = [];
let frame = 0;
const started = performance.now();
/** Someone who has asked for less motion gets every canvas as a still. */
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** The frame being drawn: when, whether time is standing still, and how the word looks in it. */
const clock: { now: number; frozen: boolean; look: Look } = { now: 0, frozen: false, look: { strength: 0, quiet: 0, colour: 0 } };
/** The two canvases the word can be drawn on: the graphics card's, and the one that stands in for it. */
let dotsCanvas: HTMLCanvasElement | null = null;
let dustCanvas: HTMLCanvasElement | null = null;

/**
 * How the word looks on this page. A page with data-demo-word="full" has it in full
 * colour, one with data-demo-word="quiet" has it a few shades off the page, one with
 * data-demo-word="lit" has quiet letters with the colours round them at full from the top
 * of the page, and any other page has none. It never moves: when the page changes, its
 * colours turn, on one clock. A page with data-demo-word="field" has no word of its own to
 * show: its hero is the subject, and the dots are the field from the start, coming up
 * behind what follows the hero as it scrolls out. A page in the site's order with no word
 * and the water for its scene (lib/rotation.ts) is `plain`: the water is there from the start.
 * One with no word and another scene `stands`: the scene is there from the start, with the
 * word's dots already in their seats.
 */
const word = { now: { strength: 0, quiet: 0, lit: 0 }, from: { strength: 0, quiet: 0, lit: 0 }, to: { strength: 0, quiet: 0, lit: 0 }, since: 0, turning: false, field: false, plain: false, stands: false };
const WORD_TURN = 600;

type Backdrop = 'water' | 'maple' | 'hole';

/**
 * How strong each scene is on a page, of its full light: behind what follows the hero once it has
 * scrolled out and the word's dots are in the scene, as the water is there at its full; and on a
 * page with no hero, which is words and cards from the top. The study pages show the maple and
 * the hole at full behind a title alone; a page is busier. Each is set so text and glass read
 * over it as they do over the water. The maple's and the hole's colours are a fifth up on where
 * they were first set (the owner's pick).
 */
const STRENGTH = {
  water: { plain: 0.6 },
  maple: { behind: 0.72, plain: 0.36 },
  hole: { behind: 0.48, plain: 0.36 },
} as const;
/** How long a scene takes to come to the strength a page wants, in milliseconds: it comes in, and changes between pages, smoothly. */
const LEVEL_EASE_MS = 200;

/**
 * The black hole behind a page: the study's mix of dots, so the knot by the shadow is as bright
 * here as there (the owner's pick). It was the house's dots alone
 * at first, to be lighter on a page that also has glass and live renders to draw; headless, on
 * the machine's graphics card, the mix cost no frames (see lib/blackhole.ts's mount).
 * `?grain=house` puts the plainer dots back.
 */
const HOLE = { grain: 'mix' } as const;

/**
 * The page's scene: which, the one mounted (lib/dots.ts's Stand), and how strong it is now and
 * when that was. A new page's ticket turns away a scene the last page asked for.
 */
const scene: { kind: Backdrop; now: Stand | null; level: number; levelAt: number; ticket: number; pending: boolean; failed: number } = {
  kind: 'water',
  now: null,
  level: 0,
  levelAt: 0,
  ticket: 0,
  pending: false,
  failed: -1,
};

/** The scene the page asks for: `?backdrop=` first, then its own (lib/rotation.ts), then the water. */
function backdropWanted(): Backdrop {
  const asked = document.documentElement.dataset.fxBackdrop;
  if (asked === 'water' || asked === 'maple' || asked === 'hole') return asked;
  const own = document.querySelector<HTMLElement>('[data-demo-backdrop]')?.dataset.demoBackdrop;
  return own === 'maple' || own === 'hole' ? own : 'water';
}

/** What a scene tells on the canvas for whoever is measuring (lib/maple.ts, lib/blackhole.ts). */
const TOLD = ['dots', 'pitch', 'cost', 'air', 'seats'] as const;

/** Let the last page's scene go, and ask for this page's when it is drawn. */
function setScene(kind: Backdrop): void {
  if (kind === scene.kind) return;
  const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-demo-dots]');
  if (scene.now) {
    scene.now.stop();
    if (canvas) for (const key of TOLD) delete canvas.dataset[key];
  }
  if (canvas) canvas.dataset.scene = kind === 'water' ? 'water' : '';
  scene.now = null;
  scene.kind = kind;
  scene.ticket++;
}

/** Mount the page's scene on the word's canvas, once, when the canvas can take it. */
function mountScene(canvas: HTMLCanvasElement): void {
  if (scene.kind === 'water' || scene.now || scene.pending || scene.failed === scene.ticket) return;
  const { kind, ticket } = scene;
  scene.pending = true;
  const made: Promise<Stand | null> = kind === 'maple' ? import('./maple.ts').then((m) => m.mountMaple(canvas)) : import('./blackhole.ts').then((m) => m.mountBlackHole(canvas, HOLE));
  made
    .then((standing) => {
      scene.pending = false;
      if (ticket !== scene.ticket) {
        standing?.stop();
        return;
      }
      if (!standing) scene.failed = ticket;
      scene.now = standing;
      // It comes in from nothing.
      scene.level = 0;
      scene.levelAt = 0;
      // Which scene the canvas has, for whoever is measuring.
      canvas.dataset.scene = standing ? kind : 'water';
    })
    .catch((error: unknown) => {
      scene.pending = false;
      scene.failed = ticket;
      console.error('backdrop:', error);
    })
    .finally(() => {
      if (frozenTime() !== undefined) draw(0);
    });
}

function lookForWord(): void {
  const main = document.querySelector<HTMLElement>('[data-demo-word]');
  const wanted = main?.dataset.demoWord;
  const backdrop = backdropWanted();
  const rotating = Boolean(document.querySelector('[data-demo-backdrop]') || document.documentElement.dataset.fxBackdrop);
  word.field = wanted === 'field';
  word.plain = !wanted && backdrop === 'water' && rotating;
  word.stands = !wanted && backdrop !== 'water' && rotating;
  // The page's one colour, for the water its dots settle into (particles.ts).
  document.documentElement.dataset.dotHue = main?.dataset.demoHue ?? '';
  // Coming or going, it fades in the colours it has or is to have.
  const quiet = wanted ? (wanted === 'quiet' || wanted === 'lit' || wanted === 'field' ? 1 : 0) : word.plain || word.stands ? 1 : word.now.quiet;
  const lit = wanted ? (wanted === 'lit' || wanted === 'field' ? 1 : 0) : word.plain || word.stands ? 1 : word.now.lit;
  word.from = word.now.strength > 0 ? { ...word.now } : { strength: 0, quiet, lit };
  word.to = { strength: wanted || word.plain || word.stands ? 1 : 0, quiet, lit };
  word.since = 0;
  word.turning = true;
  // A page with nothing of the word showing, or with another scene than the last, has no journey
  // to make: its dots start where this page has them, and fade in there.
  if (backdrop !== scene.kind || word.now.strength <= 0.001) {
    loose.snap = true;
    word.from = { strength: 0, quiet, lit };
  }
  setScene(backdrop);
}

/**
 * The backlight. A page's hero (data-demo-hero) is the subject while it is in view, and
 * the word behind it is quiet. As the hero scrolls out of view the colours round the
 * letters come up to full behind what follows it, so that the glass there has colour to
 * bend. It follows the scroll and not a clock, smoothed a little so that a jump down the
 * page is a rise and not a flash.
 */
const LIT_BY = 0.85;
const LIT_EASE_MS = 160;
const light = { now: 0, at: 0 };

function backlight(): number {
  const hero = document.querySelector<HTMLElement>('[data-demo-hero]');
  let wanted = 0;
  if (hero) {
    const box = hero.getBoundingClientRect();
    const span = Math.min(box.height, innerHeight);
    // Full when the hero is LIT_BY of the way out: by then what follows has the window.
    const out = span > 0 ? Math.max(0, Math.min(1, (span - box.bottom) / (span * LIT_BY))) : 0;
    wanted = out * out * (3 - 2 * out);
  }
  const passed = light.at ? Math.min(100, clock.now - light.at) : 0;
  light.at = clock.now;
  light.now = clock.frozen ? wanted : light.now + (wanted - light.now) * (1 - Math.exp(-passed / LIT_EASE_MS));
  if (Math.abs(wanted - light.now) < 0.002) light.now = wanted;
  return light.now;
}

function wordLook(): Look {
  const colour = backlight();
  if (clock.frozen || !word.turning) word.now = word.to;
  else {
    word.since ||= clock.now;
    const k = Math.min(1, (clock.now - word.since) / WORD_TURN);
    const eased = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    const mix = (from: number, to: number) => from + (to - from) * eased;
    word.now = { strength: mix(word.from.strength, word.to.strength), quiet: mix(word.from.quiet, word.to.quiet), lit: mix(word.from.lit, word.to.lit) };
    if (k >= 1) word.turning = false;
  }
  // A lit page has its colours up from the start; any page has them up once the hero is gone.
  return { strength: word.now.strength, quiet: word.now.quiet, colour: Math.max(colour, word.now.lit) };
}

/**
 * The release. On the graphics card the backlight is the word itself: as the hero scrolls
 * out, the word lets go of its dots, which spread over the window in the rings' colours, and
 * it gathers them as the hero comes back. It follows the scroll with some weight, and may
 * not change faster than SLEW in a second, so that a jump down the page is still a journey.
 * `?release=off` keeps the word together and the old backlight in its place.
 */
const RELEASE = [0.04, 0.8] as const;
/** A field page: how much of its hero has left when the field starts to show, and when it is all there. */
const FIELD_UP = [0.12, 0.7] as const;
const FOLLOW = 10;
const SLEW = 1.7;
/** How free the dots are, how far the page has gone on since, how much of the hero has left; whether the page has a hero; and whether the next frame starts where the page has them. */
const loose = { now: 0, fall: 0, at: 0, out: 0, hero: false, snap: false };

function releaseOn(): boolean {
  return document.documentElement.dataset.fxRelease !== 'off';
}

function release(): void {
  const hero = document.querySelector<HTMLElement>('[data-demo-hero]');
  loose.hero = Boolean(hero);
  let wanted = 0;
  loose.fall = 0;
  if (word.plain) {
    // A page of words over the water: free from the top, and brought on by the scroll.
    wanted = 1;
    loose.fall = scrollY;
    loose.out = 1;
  } else if (word.stands) {
    // Another scene on a page with no word stands from the top, with the word's dots in it: going
    // from here to a page with the word, they gather out of it into the word.
    wanted = 1;
  } else if (hero && releaseOn()) {
    const box = hero.getBoundingClientRect();
    const span = Math.min(box.height, innerHeight);
    if (span > 0) {
      /** How much of the hero has left the window. */
      const gone = span - box.bottom;
      wanted = Math.max(0, Math.min(1, (gone / span - RELEASE[0]) / (RELEASE[1] - RELEASE[0])));
      // Once free, the dots fall behind whatever the page scrolls on by.
      loose.fall = Math.max(0, gone - RELEASE[1] * span);
      loose.out = Math.max(0, Math.min(1, gone / span));
      // A field from the start: free at the top of the page, and falling behind from there.
      if (word.field) {
        wanted = 1;
        loose.fall = Math.max(0, gone);
      }
    }
  }
  const passed = loose.at ? Math.min(0.1, (clock.now - loose.at) / 1000) : 0;
  loose.at = clock.now;
  if (clock.frozen || loose.snap) {
    loose.now = wanted;
    loose.snap = false;
  } else {
    const eased = (wanted - loose.now) * (1 - Math.exp(-FOLLOW * passed));
    loose.now += Math.max(-SLEW * passed, Math.min(SLEW * passed, eased));
    if (Math.abs(wanted - loose.now) < 0.0005) loose.now = wanted;
  }
}

/** On a field page, how far the field has come up: none while the hero has the window, all once it has left. */
function fieldUp(): number {
  const up = Math.max(0, Math.min(1, (loose.out - FIELD_UP[0]) / (FIELD_UP[1] - FIELD_UP[0])));
  return up * up * (3 - 2 * up);
}

/** The look the graphics card draws: the word's, with the release in place of the backlight. */
function dotsLook(): DotsLook {
  release();
  const { strength, quiet, colour } = clock.look;
  // Another scene: the word lets go as here, and its dots take seats in it.
  const seated = scene.kind !== 'water';
  if (word.field && releaseOn()) {
    // The hero has the window to itself; the field comes up as it leaves. Another scene is the
    // field itself, and the word's dots have nothing to show.
    return { strength: seated ? 0 : strength * fieldUp(), quiet, colour: 1, free: loose.now, fall: loose.fall, mixed: true };
  }
  if (word.plain) return { strength: strength * STRENGTH.water.plain, quiet, colour: 1, free: loose.now, fall: loose.fall };
  return { strength, quiet, colour: releaseOn() ? word.now.lit : colour, free: loose.now, fall: loose.fall, seated };
}

/**
 * How much of its light the page's scene has this frame (STRENGTH): behind what follows the hero
 * on a page with one (or with the backlight, where the word does not let go), as a page with no
 * hero has it, and on a field page coming up as the water's field would. It comes in from nothing
 * when it arrives, and from one page's to the next's, a little behind.
 */
function sceneStrength(): number {
  if (scene.kind === 'water') return 0;
  const level = STRENGTH[scene.kind];
  const wanted = word.field && releaseOn() ? level.behind * fieldUp() : loose.hero && !word.stands ? level.behind * (releaseOn() ? 1 : light.now) : level.plain;
  const passed = scene.levelAt ? Math.min(100, clock.now - scene.levelAt) : 0;
  scene.levelAt = clock.now;
  scene.level = clock.frozen ? wanted : scene.level + (wanted - scene.level) * (1 - Math.exp(-passed / LEVEL_EASE_MS));
  if (Math.abs(wanted - scene.level) < 0.002) scene.level = wanted;
  return scene.level;
}

/**
 * How far the page's scene has come up, 0 to 1: as far as the word has let go, so it fills in as
 * the word's dots arrive and is not there while the word is whole, as the water is not. A field
 * page, and a page whose word keeps together (`?release=off`), have it standing.
 */
function sceneRise(): number {
  return word.field || (loose.hero && !word.stands && !releaseOn()) ? 1 : loose.now;
}

/** From nothing at `from` to all at `to`, easing at both ends: as the graphics card's smoothstep. */
function smoothstep(from: number, to: number, x: number): number {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

function frozenTime(): number | undefined {
  const value = document.documentElement.dataset.demoTime;
  return value === undefined ? (still.matches ? 0 : undefined) : Number(value);
}

function draw(now: number): void {
  const fixed = frozenTime();
  const t = fixed ?? (now - started) / 1000;
  clock.now = now;
  clock.frozen = fixed !== undefined;
  // The backdrop is the page's own: dark where its ground is, which a pinned chrome decides.
  // The other scenes stand in for components, and take the theme the components are shown in.
  const shown = document.documentElement.dataset.theme === 'dark';
  const dark = (document.documentElement.dataset.chromeTheme ?? document.documentElement.dataset.theme) === 'dark';
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  clock.look = wordLook();
  // The word is drawn once: on the graphics card where it can be, and the other canvas rests.
  const card = dotsCanvas !== null && document.documentElement.dataset.fxDots !== 'canvas' && dotsReady(dotsCanvas);
  if (dotsCanvas && dotsCanvas.hidden === card) dotsCanvas.hidden = !card;
  if (dustCanvas && dustCanvas.hidden !== card) dustCanvas.hidden = card;
  if (card && dotsCanvas) {
    const look = dotsLook();
    // The page's own scene, when it is not the water, is drawn first, under the word. Asked for
    // less motion, the scene is whole and the word fades into it where it is, as into the water.
    mountScene(dotsCanvas);
    const standing = scene.now;
    const strength = sceneStrength();
    const rise = sceneRise();
    const across = smoothstep(0.1, 0.9, rise);
    const under = standing ? () => standing.frame(now, clock.frozen, still.matches ? strength * across : strength, still.matches ? 1 : rise) : undefined;
    drawDots(dotsCanvas, dotsCanvas.clientWidth, dotsCanvas.clientHeight, ratio, t, dark, look, still.matches, under, standing);
  }
  for (const { canvas, context, scene, key } of mounted) {
    const box = canvas.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight || box.width === 0) continue;
    const w = Math.round(box.width * ratio);
    const h = Math.round(box.height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    // The renders are pictures of a left-to-right app, whichever way the page reads.
    context.direction = 'ltr';
    scene(context, box.width, box.height, t, scene === dust ? dark : shown, key);
  }
  frame = fixed === undefined && !document.hidden ? requestAnimationFrame(draw) : 0;
}

function mount(): void {
  cancelAnimationFrame(frame);
  mounted = [];
  dotsCanvas = document.querySelector<HTMLCanvasElement>('canvas[data-demo-dots]');
  dustCanvas = document.querySelector<HTMLCanvasElement>('canvas[data-demo-canvas="dust"]');
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-demo-canvas]')) {
    const scene = SCENES[canvas.dataset.demoCanvas ?? ''];
    const context = canvas.getContext('2d');
    if (scene && context) mounted.push({ canvas, context, scene, key: canvas.dataset.demoKey ?? '' });
  }
  frame = requestAnimationFrame(draw);
}

document.addEventListener('astro:page-load', mount);
// The word starts to turn as soon as the new page is in, not when it has finished arriving.
document.addEventListener('astro:after-swap', () => {
  // Colours a page lent the word go back when the page goes.
  lendColours(null);
  lookForWord();
});
lookForWord();
// A page that changes its own data-demo-word while it is open says so:
// `document.dispatchEvent(new Event('backdrop:word'))`.
document.addEventListener('backdrop:word', () => {
  lookForWord();
  if (frozenTime() !== undefined) draw(0);
});
document.addEventListener('astro:before-swap', () => cancelAnimationFrame(frame));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !frame) frame = requestAnimationFrame(draw);
});
still.addEventListener('change', () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
});
// Frozen pages still need to follow scroll, resize and theme. A scene lays itself out again only
// so often while the window changes size, so a still one is drawn once more when it has settled.
let settled = 0;
for (const type of ['scroll', 'resize'] as const) {
  addEventListener(type, () => {
    if (frozenTime() === undefined) return;
    draw(0);
    if (type === 'resize' && scene.now) {
      clearTimeout(settled);
      settled = setTimeout(() => frozenTime() !== undefined && draw(0), 300);
    }
  });
}
new MutationObserver(() => {
  if (frozenTime() !== undefined) draw(0);
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-demo-act', 'data-palette'] });
// A page that has just lent the word new colours asks a still backdrop to show them:
// `document.dispatchEvent(new Event('backdrop:redraw'))`. A moving one needs no asking.
document.addEventListener('backdrop:redraw', () => {
  if (frozenTime() !== undefined) draw(0);
});
// A still page drawn before the typeface arrived is drawn again when it has.
document.fonts.addEventListener('loadingdone', () => {
  if (frozenTime() !== undefined) draw(0);
});
