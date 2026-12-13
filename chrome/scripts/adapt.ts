/**
 * Adaptive glass: what glass does about what is behind it. On for every .glass element
 * once started; the kit's components start it. Progressive enhancement: without this
 * script, or where it cannot see, glass is the theme's own, with its full legibility band.
 *
 * It does two things.
 *
 * 1. Scheme. Glass takes its light or dark from what is behind it, not from the page's
 *    theme: dark glass with light ink over something dark, light glass with dark ink over
 *    something bright. It changes at once, and stays as it is over anything in between.
 *    Over a picture it leans dark. Light ink only needs the picture dimmed, which looks
 *    like tinted glass; dark ink needs its shadows lifted, which looks like frost. So
 *    glass goes light over a picture only where that takes next to no lift.
 *
 * 2. Band. The band in glass.css keeps text readable over anything, at the cost of
 *    lightening (or darkening) whatever is behind. Over a picture this script works out
 *    how that picture will look through the glass, and opens the band as far as it can
 *    while the text stays readable. Over an even picture that is all the way: the glass
 *    is then only a light blur.
 *
 *    "Readable" is set by --glass-guard (glass.css). At 0 the text is held against the
 *    tone of the picture behind it, and fine detail (a dark window frame behind a dark
 *    letter) can still cut into it. At 1 it is held against every detail, as the full
 *    band is, and the glass goes pale or dark over a busy picture to do it.
 *
 * What it can see: images, 2D canvases, video, and flat background colours. It picks a
 * scheme from any of those. It opens the band only over still images that fill the space
 * behind the glass. Anything it cannot read, or cannot trust to hold still, keeps the
 * full band: a canvas, a video, a cross-origin image, a CSS background image, text and
 * other page content, an element with pointer-events: none. It assumes nothing else is
 * painted between the glass and the picture.
 *
 * To leave glass alone, put data-glass-adapt="off" on it or on something around it. Glass
 * in an open dialog, and glass inside other glass, is left alone too. To choose a scheme
 * yourself, set data-glass-scheme="dark" or "light" on the glass or around it: the script
 * keeps to it.
 *
 * Nothing runs per frame: it looks again on scroll, resize and image load, and a few
 * times a second only while something that moves is behind the glass.
 */
const SCHEME = 'data-glass-scheme';
const TARGETS = '.glass';
const LEFT_ALONE = "[data-glass-adapt='off'], dialog[open]";
const BAND_LO = '--glass-band-lo';
const BAND_HI = '--glass-band-hi';

/**
 * Brightness, 0 to 1, below which glass goes dark and above which it goes light. Black
 * and white ink read equally well near 0.46. The gap is wide because the band keeps the
 * text readable in either scheme: the scheme only decides how far the band can open.
 */
const DARK_BELOW = 0.36;
const LIGHT_ABOVE = 0.56;
/**
 * Over a picture the choice is made by how far light glass would have to lift it (the low
 * end of its band): light at or under LIGHT_LIFT, dark at or over DARK_LIFT.
 */
const LIGHT_LIFT = 0.06;
const DARK_LIFT = 0.16;

/** One sample for about this many pixels of glass. */
const CELL = 8;
const MAX_CELLS = 48;
/** Samples are taken as this much darker (or lighter) than read, to cover their error. */
const MARGIN = 0.03;
/** The picture is taken as this much sharper than the glass will blur it. */
const BLUR_TRUST = 0.75;
/** The tone of a picture is its average over about this many pixels, however light the blur. */
const TONE_PX = 4;
/** The band moves in steps this big. */
const STEP = 0.02;
/** While scrolling, look this far ahead of the glass. */
const LOOKAHEAD_MS = 160;
/** Each picture is read once at MID pixels on its long side, then kept POOL times smaller. */
const MID = 512;
const POOL = 4;
const THROTTLE_MS = 80;
const MOVING_MS = 400;
const SETTLE_MS = 120;
/** A small copy of a moving picture is kept this long, and this long while the page scrolls. */
const LIVE_MS = 1000;
const STALE_MS = LIVE_MS * 2;
/** How many moving pictures may be copied in one pass. */
const COPIES = 1;

type Scheme = 'light' | 'dark';
type Moving = HTMLCanvasElement | HTMLVideoElement;
type Media = HTMLImageElement | Moving;
/** Which small copy of a picture: its average, or the darkest or lightest of each patch. */
type Kind = 'avg' | 'min' | 'max';
type Thumbs = Record<Kind, HTMLCanvasElement>;

interface Managed {
  /** The scheme this script put on the element, if any. */
  scheme?: Scheme;
  /** The band this script put on the element, if any. */
  lo?: number;
  hi?: number;
}

/** A stretch of still picture behind the glass that can be sampled again. */
interface View {
  area: DOMRect;
  cols: number;
  rows: number;
  sources: Media[];
}

interface Reading {
  /** Mean brightness of what is behind the element, 0 to 1. */
  mean: number;
  /** Present when everything behind the glass is a still picture this script can read. */
  view?: View;
}

interface Surface {
  el: Element;
  colour?: number;
}

/** What this script has changed, so it can be put back. */
const managed = new Map<HTMLElement, Managed>();
/** `copies` is "pending" while a picture is being read, null if it can't be. */
const thumbs = new WeakMap<HTMLImageElement, { src: string; copies: Thumbs | 'pending' | null }>();

/** The stylesheet's band for each scheme, read once and again after the theme changes. */
let floors: Partial<Record<Scheme, [number, number]>> = {};
let scratch: CanvasRenderingContext2D | null | undefined;
let pending = 0;
let again = 0;
let lastPass = 0;
let lastY = 0;
let sawMoving = false;
let started = false;
/** The small copy of each moving picture (null if it can't be read), and when it was taken. */
const lives = new WeakMap<Moving, { copy: HTMLCanvasElement | null; at: number }>();
/** The one canvas that moving pictures are drawn into. Nothing else is, and it is never drawn from. */
let reader: CanvasRenderingContext2D | null | undefined;
/** Moving pictures that were due a new copy and did not get one: in the last pass, in this. */
let waited = new Set<Moving>();
let waiting = new Set<Moving>();
let copiesLeft = 0;
let scrolling = false;

function wantsFlat(): boolean {
  return (
    matchMedia('(prefers-reduced-transparency: reduce)').matches ||
    matchMedia('(prefers-contrast: more)').matches ||
    document.documentElement.dataset.glass === 'solid'
  );
}

function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function clamp(value: number, low = 0, high = 1): number {
  return value < low ? low : value > high ? high : value;
}

/** A computed colour → brightness, or nothing if it is mostly see-through. */
function ofColour(text: string): number | undefined {
  const numbers = text.match(/-?[\d.]+(?:e-?\d+)?%?/g);
  if (!numbers || numbers.length < 3) return undefined;
  const alphaText = numbers[3];
  const alpha = alphaText === undefined ? 1 : alphaText.endsWith('%') ? parseFloat(alphaText) / 100 : parseFloat(alphaText);
  if (alpha < 0.5) return undefined;
  // A colour mixed in oklab or oklch comes back as one: its first number is its lightness,
  // whose cube is the light it gives off. The grey that gives off as much stands for it.
  if (text.startsWith('oklab(') || text.startsWith('oklch(')) {
    const first = numbers[0] ?? '0';
    const light = clamp(parseFloat(first) / (first.endsWith('%') ? 100 : 1)) ** 3;
    return light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055;
  }
  const unit = text.startsWith('color(') ? 1 : 1 / 255;
  const [r = 0, g = 0, b = 0] = numbers.slice(0, 3).map((n) => parseFloat(n) * unit);
  return luma(r, g, b);
}

function isMedia(el: Element): el is Media {
  return el instanceof HTMLImageElement || el instanceof HTMLCanvasElement || el instanceof HTMLVideoElement;
}

/** The first thing painted behind the glass at a point that this script can read. */
function surfaceAt(glass: HTMLElement, x: number, y: number): Surface | undefined {
  const stack = document.elementsFromPoint(x, y);
  let from = 0;
  stack.forEach((hit, index) => {
    if (hit === glass || glass.contains(hit)) from = index + 1;
  });
  for (const under of stack.slice(from)) {
    if (isMedia(under)) return { el: under };
    const colour = ofColour(getComputedStyle(under).backgroundColor);
    if (colour !== undefined) return { el: under, colour };
  }
  return undefined;
}

/**
 * Three small copies of a picture, each pixel standing for a patch of it: the patch's
 * average, its darkest and its lightest. Dark ink is checked against the darkest, light
 * ink against the lightest, so a thin dark line is not averaged away.
 */
function pool(bitmap: ImageBitmap, width: number, height: number): Thumbs | null {
  try {
    const mid = document.createElement('canvas');
    mid.width = width * POOL;
    mid.height = height * POOL;
    const context = mid.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, mid.width, mid.height);
    const { data } = context.getImageData(0, 0, mid.width, mid.height); // throws if the picture came from another origin
    const out: Record<Kind, ImageData> = { avg: new ImageData(width, height), min: new ImageData(width, height), max: new ImageData(width, height) };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        for (let channel = 0; channel < 3; channel++) {
          let sum = 0;
          let low = 255;
          let high = 0;
          for (let dy = 0; dy < POOL; dy++) {
            for (let dx = 0; dx < POOL; dx++) {
              const value = data[((y * POOL + dy) * mid.width + x * POOL + dx) * 4 + channel] ?? 0;
              sum += value;
              if (value < low) low = value;
              if (value > high) high = value;
            }
          }
          out.avg.data[o + channel] = sum / (POOL * POOL);
          out.min.data[o + channel] = low;
          out.max.data[o + channel] = high;
        }
        out.avg.data[o + 3] = out.min.data[o + 3] = out.max.data[o + 3] = 255;
      }
    }
    const made = {} as Thumbs;
    for (const kind of ['avg', 'min', 'max'] as const) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      // Kept in ordinary memory, like the canvas they are drawn into: copying from the
      // graphics card on every pass is what makes reading slow.
      canvas.getContext('2d', { willReadFrequently: true })?.putImageData(out[kind], 0, 0);
      made[kind] = canvas;
    }
    return made;
  } catch {
    return null;
  }
}

/**
 * The small copies of a picture, made once. Reading the full picture on every pass costs
 * too much, and decoding it here would hold up a frame, so it is decoded and scaled off
 * the main thread: until that is done there is nothing to read, and the band stays full.
 */
function thumb(img: HTMLImageElement): Thumbs | null {
  if (!img.complete || !img.naturalWidth || typeof createImageBitmap !== 'function') return null;
  const known = thumbs.get(img);
  if (known && known.src === img.currentSrc) return known.copies === 'pending' ? null : known.copies;
  const entry: { src: string; copies: Thumbs | 'pending' | null } = { src: img.currentSrc, copies: 'pending' };
  thumbs.set(img, entry);
  const scale = Math.min(1, MID / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round((img.naturalWidth * scale) / POOL));
  const height = Math.max(1, Math.round((img.naturalHeight * scale) / POOL));
  createImageBitmap(img, { resizeWidth: width * POOL, resizeHeight: height * POOL, resizeQuality: 'high' })
    .then((bitmap) => {
      const finish = (): void => {
        entry.copies = pool(bitmap, width, height);
        bitmap.close();
        schedule();
      };
      // Between frames where the browser can say when that is.
      if (typeof requestIdleCallback === 'function') requestIdleCallback(finish, { timeout: 400 });
      else finish();
    })
    .catch(() => {
      entry.copies = null;
    });
  return null;
}

/**
 * A small copy of a moving picture: a canvas, a video. Taking it is the one costly step
 * in this file. The picture is on the graphics card, and reading it back waits for all
 * that is being drawn there: about 20 ms in Chromium with a screenful of lensed glass
 * (measured 2026-12-09). And a canvas that has had such a picture drawn into it is as
 * slow to read ever after, as is any canvas that one is then drawn into.
 *
 * So one canvas, `reader`, is kept for this and for nothing else. What it reads is put, as
 * plain pixels, into a copy that belongs to the picture, and `scratch` only ever draws
 * from those copies. The whole picture is copied, so the copy serves wherever the glass
 * is over it, and it is kept for LIVE_MS. While the page scrolls it is kept longer: what
 * is behind the glass changes with the scroll then, more than with the picture. No more
 * than COPIES are taken in one pass, and a picture that had to wait goes first in the next.
 */
function live(el: Moving, frame: DOMRect): HTMLCanvasElement | null {
  const now = performance.now();
  const kept = lives.get(el);
  if (kept && now - kept.at < (scrolling ? STALE_MS : LIVE_MS)) return kept.copy;
  if (copiesLeft <= 0 || (waited.size > 0 && !waited.has(el))) {
    waiting.add(el);
    return kept?.copy ?? null;
  }
  copiesLeft--;
  const width = clamp(Math.round(frame.width / CELL), 1, MAX_CELLS);
  const height = clamp(Math.round(frame.height / CELL), 1, MAX_CELLS);
  let copy: HTMLCanvasElement | null = null;
  try {
    if (reader === undefined) reader = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (reader) {
      // Sizing a canvas also clears it and resets its state.
      reader.canvas.width = width;
      reader.canvas.height = height;
      reader.imageSmoothingQuality = 'high';
      reader.drawImage(el, 0, 0, width, height);
      const pixels = reader.getImageData(0, 0, width, height); // throws if the picture came from another origin
      copy = kept?.copy ?? document.createElement('canvas');
      copy.width = width;
      copy.height = height;
      copy.getContext('2d', { willReadFrequently: true })?.putImageData(pixels, 0, 0);
    }
  } catch {
    reader = undefined; // tainted by another origin: start again with a clean one
    copy = null;
  }
  lives.set(el, { copy, at: now });
  return copy;
}

function grid(cols: number, rows: number): CanvasRenderingContext2D | null {
  if (scratch === undefined) scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!scratch) return null;
  // Sizing a canvas also clears it and resets its state.
  scratch.canvas.width = cols;
  scratch.canvas.height = rows;
  scratch.globalCompositeOperation = 'lighter'; // so two pictures that meet add up to one
  scratch.imageSmoothingQuality = 'high';
  return scratch;
}

/** Draw the part of a picture that sits behind `area` into the same part of the grid. */
function draw(context: CanvasRenderingContext2D, el: Media, area: DOMRect, cols: number, rows: number, kind: Kind = 'avg'): void {
  let source: CanvasImageSource | null = el;
  let width: number;
  let height: number;
  if (el instanceof HTMLImageElement) {
    source = thumb(el)?.[kind] ?? null;
    [width, height] = [el.naturalWidth, el.naturalHeight];
  } else if (el instanceof HTMLVideoElement) {
    [width, height] = [el.videoWidth, el.videoHeight];
  } else {
    [width, height] = [el.width, el.height];
  }
  const frame = el.getBoundingClientRect();
  if (!source || !width || !height || !frame.width || !frame.height) return;
  if (!(el instanceof HTMLImageElement)) {
    source = live(el, frame);
    if (!source) return; // its turn to be copied comes in the next pass
  }

  // How the source is fitted into its frame (object-position is taken as centred).
  let scaleX = frame.width / width;
  let scaleY = frame.height / height;
  if (!(el instanceof HTMLCanvasElement)) {
    const fit = getComputedStyle(el).objectFit;
    if (fit === 'cover') scaleX = scaleY = Math.max(scaleX, scaleY);
    else if (fit === 'contain' || fit === 'scale-down') scaleX = scaleY = Math.min(scaleX, scaleY);
    else if (fit === 'none') scaleX = scaleY = 1;
  }
  const left = frame.left + (frame.width - width * scaleX) / 2;
  const top = frame.top + (frame.height - height * scaleY) / 2;
  const x0 = Math.max(area.left, frame.left, left);
  const y0 = Math.max(area.top, frame.top, top);
  const x1 = Math.min(area.right, frame.right, left + width * scaleX);
  const y1 = Math.min(area.bottom, frame.bottom, top + height * scaleY);
  if (x1 <= x0 || y1 <= y0) return;

  // The source may be a small copy: work in fractions of it.
  const own = source instanceof HTMLCanvasElement ? [source.width, source.height] : [width, height];
  const fx = (own[0] ?? width) / (width * scaleX);
  const fy = (own[1] ?? height) / (height * scaleY);
  context.drawImage(
    source,
    (x0 - left) * fx,
    (y0 - top) * fy,
    (x1 - x0) * fx,
    (y1 - y0) * fy,
    ((x0 - area.left) / area.width) * cols,
    ((y0 - area.top) / area.height) * rows,
    ((x1 - x0) / area.width) * cols,
    ((y1 - y0) / area.height) * rows,
  );
}

/**
 * What is behind this element. With `closely`, it also says whether all of it is still
 * picture that can be sampled (see `samples`), looking `ahead` pixels beyond the glass.
 */
function read(glass: HTMLElement, closely: boolean, ahead = 0): Reading | undefined {
  const box = glass.getBoundingClientRect();
  if (!box.width || !box.height || box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) return undefined;
  const centre = surfaceAt(glass, clamp(box.left + box.width / 2, 0, innerWidth - 1), clamp(box.top + box.height / 2, 0, innerHeight - 1));
  if (!centre) return undefined;
  if (centre.colour !== undefined) return { mean: centre.colour };
  if (!isMedia(centre.el)) return undefined;
  if (!(centre.el instanceof HTMLImageElement)) sawMoving = true;

  // Every sample is wanted only where the answer can be trusted: still pictures all the
  // way across. One hit test found the picture behind the middle of the glass; where its
  // frame stops short of the area, one more just past that edge finds the next picture.
  const sources: Media[] = [centre.el];
  let trusted = closely && centre.el instanceof HTMLImageElement;
  const left = Math.max(0, box.left);
  const right = Math.min(innerWidth, box.right);
  let top = Math.max(0, box.top);
  let bottom = Math.min(innerHeight, box.bottom);
  if (trusted) {
    const reach = [Math.max(0, box.top - ahead), Math.min(innerHeight, box.bottom + ahead)] as const;
    const x = clamp((left + right) / 2, 0, innerWidth - 1);
    let frame = centre.el.getBoundingClientRect();
    let [covered0, covered1] = [frame.top, frame.bottom];
    for (let n = 0; trusted && n < 2 && covered0 > reach[0] + 0.5; n++) {
      const under = surfaceAt(glass, x, clamp(covered0 - 1, 0, innerHeight - 1));
      if (!under || !(under.el instanceof HTMLImageElement) || sources.includes(under.el)) trusted = false;
      else {
        sources.push(under.el);
        frame = under.el.getBoundingClientRect();
        covered0 = frame.top;
      }
    }
    for (let n = 0; trusted && n < 2 && covered1 < reach[1] - 0.5; n++) {
      const under = surfaceAt(glass, x, clamp(covered1 + 1, 0, innerHeight - 1));
      if (!under || !(under.el instanceof HTMLImageElement) || sources.includes(under.el)) trusted = false;
      else {
        sources.push(under.el);
        frame = under.el.getBoundingClientRect();
        covered1 = frame.bottom;
      }
    }
    if (trusted) [top, bottom] = reach;
    else sources.length = 1;
  }
  if (right - left < 1 || bottom - top < 1) return undefined;
  const area = new DOMRect(left, top, right - left, bottom - top);
  const cols = clamp(Math.round(area.width / CELL), 4, MAX_CELLS);
  const rows = clamp(Math.round(area.height / CELL), 2, MAX_CELLS);

  try {
    let context = grid(cols, rows);
    if (!context) return undefined;
    for (const source of sources) draw(context, source, area, cols, rows);
    let { data } = context.getImageData(0, 0, cols, rows);

    // The mean is of what is behind the glass itself, not of what is on its way there.
    let sum = 0;
    let weight = 0;
    let count = 0;
    let covered = true;
    for (let row = 0; row < rows; row++) {
      const y = area.top + ((row + 0.5) / rows) * area.height;
      const inside = y >= box.top && y <= box.bottom;
      for (let col = 0; col < cols; col++) {
        const i = (row * cols + col) * 4;
        const alpha = (data[i + 3] ?? 0) / 255;
        if (alpha < 0.98) covered = false;
        if (!inside) continue;
        sum += (luma(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0) / 255) * alpha;
        weight += alpha;
        count++;
      }
    }
    if (!count || weight / count < 0.5) return undefined;
    const mean = sum / weight;
    return trusted && covered ? { mean, view: { area, cols, rows, sources } } : { mean };
  } catch {
    scratch = undefined; // tainted by another origin: start again with a clean one
    return undefined;
  }
}

/** r, g, b (0 to 1) for each sample of a view, from one kind of small copy. */
function cellsOf(view: View, kind: Kind, blur = 0): Float32Array | undefined {
  try {
    const context = grid(view.cols, view.rows);
    if (!context) return undefined;
    if (blur > 0 && 'filter' in context) context.filter = `blur(${((blur * view.cols) / view.area.width).toFixed(2)}px)`;
    for (const source of view.sources) draw(context, source, view.area, view.cols, view.rows, kind);
    const { data } = context.getImageData(0, 0, view.cols, view.rows);
    const cells = new Float32Array(view.cols * view.rows * 3);
    for (let n = 0; n < view.cols * view.rows; n++) {
      cells[n * 3] = (data[n * 4] ?? 0) / 255;
      cells[n * 3 + 1] = (data[n * 4 + 1] ?? 0) / 255;
      cells[n * 3 + 2] = (data[n * 4 + 2] ?? 0) / 255;
    }
    return cells;
  } catch {
    scratch = undefined; // tainted by another origin: start again with a clean one
    return undefined;
  }
}

/**
 * The picture as the ink has to face it. `guard` says how much of its fine detail counts:
 * at 0 only the tone of each patch (its average, blurred as the glass blurs it), at 1 the
 * darkest thing in each patch for dark ink and the lightest for light ink.
 */
function samples(view: View, scheme: Scheme, blur: number, guard: number): Float32Array | undefined {
  const tone = cellsOf(view, 'avg', Math.max(blur * BLUR_TRUST, TONE_PX));
  if (!tone || guard <= 0) return tone;
  const worst = cellsOf(view, scheme === 'light' ? 'min' : 'max');
  if (!worst) return undefined;
  for (let i = 0; i < tone.length; i++) tone[i] = (tone[i] ?? 0) + ((worst[i] ?? 0) - (tone[i] ?? 0)) * guard;
  return tone;
}

/** sRGB to linear light, for 0 to 255. A table, because this is asked a great many times. */
const LINEAR = Float32Array.from({ length: 256 }, (_, n) => {
  const channel = n / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

function linear(channel: number): number {
  return LINEAR[channel <= 0 ? 0 : channel >= 1 ? 255 : (channel * 255 + 0.5) | 0] ?? 0;
}

/** How light one sample ends up through the glass: the band, then the saturation. */
function through(r: number, g: number, b: number, lo: number, hi: number, saturate: number): number {
  r = lo + (hi - lo) * r;
  g = lo + (hi - lo) * g;
  b = lo + (hi - lo) * b;
  const y = luma(r, g, b);
  return luma(linear(y + saturate * (r - y)), linear(y + saturate * (g - y)), linear(y + saturate * (b - y)));
}

/** At most this many samples decide the band: the worst ones. */
const DECIDERS = 96;

/**
 * The most open band under which every sample is still as readable against the ink as the
 * full band makes pure black (for dark ink) or pure white (for light ink).
 */
function openBand(cells: Float32Array, scheme: Scheme, floorLo: number, floorHi: number, saturate: number): [number, number] {
  const darkInk = scheme === 'light';
  const shift = darkInk ? -MARGIN : MARGIN;
  const limit = linear(darkInk ? floorLo : floorHi);
  const openHi = darkInk ? floorHi : 1;

  // Closing the band only ever helps a sample, so the ones that already hold with the
  // band wide open can be forgotten. Of the rest, the worst decide.
  const failing: Array<[number, number]> = [];
  for (let i = 0; i < cells.length; i += 3) {
    const value = through(clamp((cells[i] ?? 0) + shift), clamp((cells[i + 1] ?? 0) + shift), clamp((cells[i + 2] ?? 0) + shift), 0, openHi, saturate);
    if (darkInk ? value < limit : value > limit) failing.push([value, i]);
  }
  if (!failing.length) return [0, openHi];
  if (failing.length > DECIDERS) {
    failing.sort((one, two) => (darkInk ? one[0] - two[0] : two[0] - one[0]));
    failing.length = DECIDERS;
  }
  const holds = (lo: number, hi: number): boolean => {
    for (const [, i] of failing) {
      const value = through(clamp((cells[i] ?? 0) + shift), clamp((cells[i + 1] ?? 0) + shift), clamp((cells[i + 2] ?? 0) + shift), lo, hi, saturate);
      if (darkInk ? value < limit : value > limit) return false;
    }
    return true;
  };
  if (darkInk) {
    let [open, shut] = [0, floorLo];
    for (let n = 0; n < 6; n++) {
      const mid = (open + shut) / 2;
      if (holds(mid, floorHi)) shut = mid;
      else open = mid;
    }
    return [Math.min(floorLo, Math.ceil(shut / STEP) * STEP), floorHi];
  }
  let [shut, open] = [floorHi, 1];
  for (let n = 0; n < 6; n++) {
    const mid = (open + shut) / 2;
    if (holds(0, mid)) shut = mid;
    else open = mid;
  }
  return [0, Math.max(floorHi, Math.floor(shut / STEP) * STEP)];
}

function setScheme(el: HTMLElement, state: Managed, scheme: Scheme, theme: Scheme): void {
  // The theme's own scheme needs no attribute, so themed glass is untouched.
  if (scheme === theme) {
    if (state.scheme) el.removeAttribute(SCHEME);
    delete state.scheme;
  } else {
    el.setAttribute(SCHEME, scheme);
    state.scheme = scheme;
  }
}

function setBand(el: HTMLElement, state: Managed, band?: [number, number]): void {
  if (!band) {
    if (state.lo === undefined) return;
    el.style.removeProperty(BAND_LO);
    el.style.removeProperty(BAND_HI);
    delete state.lo;
    delete state.hi;
    return;
  }
  if (state.lo !== undefined && state.hi !== undefined && Math.abs(state.lo - band[0]) < STEP / 2 && Math.abs(state.hi - band[1]) < STEP / 2) return;
  [state.lo, state.hi] = band;
  el.style.setProperty(BAND_LO, band[0].toFixed(2));
  el.style.setProperty(BAND_HI, band[1].toFixed(2));
}

/** Put an element back as the stylesheet has it. */
function release(el: HTMLElement, state: Managed): void {
  if (state.scheme && el.getAttribute(SCHEME) === state.scheme) el.removeAttribute(SCHEME);
  setBand(el, state);
}

/** The stylesheet's band for a scheme, read from a hidden probe. */
function floorOf(scheme: Scheme): [number, number] {
  const probe = document.createElement('i');
  probe.hidden = true;
  probe.setAttribute(SCHEME, scheme);
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const floor: [number, number] = [parseFloat(style.getPropertyValue('--glass-lo')), parseFloat(style.getPropertyValue('--glass-hi'))];
  probe.remove();
  return floor;
}

/** Glass this script keeps its hands off: asked to, in a dialog, or inside other glass. */
function leftAlone(el: HTMLElement): boolean {
  return Boolean(el.closest(LEFT_ALONE) || el.parentElement?.closest(TARGETS));
}

function pass(): void {
  const now = performance.now();
  const elapsed = now - lastPass;
  const speed = elapsed > 0 && elapsed < 500 ? Math.abs(scrollY - lastY) / elapsed : 0;
  const ahead = Math.min(innerHeight / 2, speed * LOOKAHEAD_MS);
  pending = 0;
  lastPass = now;
  lastY = scrollY;
  sawMoving = false;
  scrolling = ahead > 0;
  copiesLeft = COPIES;
  waited = waiting;
  waiting = new Set();

  // The chrome's own theme: the page's, unless the page pins it (data-chrome-theme).
  const pinned = document.documentElement.dataset.chromeTheme ?? document.documentElement.dataset.theme;
  const theme: Scheme = pinned === 'dark' ? 'dark' : 'light';
  const flat = wantsFlat();
  for (const [el, state] of managed) {
    if (flat || !el.isConnected || !el.matches(TARGETS) || leftAlone(el)) {
      release(el, state);
      managed.delete(el);
    }
  }
  if (flat) return;

  // Read everything first and write afterwards, so the page is laid out once per pass and
  // not once per element.
  const writes: Array<() => void> = [];
  for (const el of document.querySelectorAll<HTMLElement>(TARGETS)) {
    if (leftAlone(el)) continue;
    const state = managed.get(el) ?? {};
    managed.set(el, state);

    // A scheme set by hand, here or on something around the glass, is kept to.
    const own = el.getAttribute(SCHEME) as Scheme | null;
    const given = own && own !== state.scheme ? own : ((el.parentElement?.closest(`[${SCHEME}]`)?.getAttribute(SCHEME) as Scheme | null | undefined) ?? null);
    const current: Scheme = given ?? own ?? theme;
    const reading = read(el, true, ahead);
    let scheme = current;
    let band: [number, number] | undefined;

    if (reading?.view) {
      const style = getComputedStyle(el);
      const saturate = parseFloat(style.getPropertyValue('--glass-saturate')) || 1;
      const guard = clamp(parseFloat(style.getPropertyValue('--glass-guard')) || 0);
      const blur = parseFloat(style.getPropertyValue('--glass-blur')) || 0;
      const light = (floors.light ??= floorOf('light'));
      const dark = (floors.dark ??= floorOf('dark'));
      const view = reading.view;
      const bandFor = (as: Scheme): [number, number] | undefined => {
        const floor = as === 'light' ? light : dark;
        const cells = samples(view, as, blur, guard);
        return cells && Number.isFinite(floor[0]) && Number.isFinite(floor[1]) ? openBand(cells, as, floor[0], floor[1], saturate) : undefined;
      };
      const asLight = bandFor('light');
      if (!given && asLight) scheme = asLight[0] <= LIGHT_LIFT ? 'light' : asLight[0] >= DARK_LIFT ? 'dark' : current;
      band = scheme === 'light' ? asLight : bandFor('dark');
    } else if (!given && reading) {
      scheme = reading.mean < DARK_BELOW ? 'dark' : reading.mean > LIGHT_ABOVE ? 'light' : current;
    }

    if (scheme !== current || (!given && own && scheme === theme)) writes.push(() => setScheme(el, state, scheme, theme));
    if (band || state.lo !== undefined) writes.push(() => setBand(el, state, band));
  }
  for (const write of writes) write();

  clearTimeout(again);
  again = 0;
  if (document.hidden) return;
  // Come back once scrolling stops, for a moving picture that is waiting to be copied, or
  // to follow something that moves.
  if (ahead > 0) again = window.setTimeout(schedule, SETTLE_MS);
  else if (waiting.size) again = window.setTimeout(schedule, THROTTLE_MS);
  else if (sawMoving) again = window.setTimeout(schedule, MOVING_MS);
}

function schedule(): void {
  if (pending || !started) return;
  pending = window.setTimeout(pass, Math.max(0, THROTTLE_MS - (performance.now() - lastPass)));
}

/** Look again now: call after adding glass, or changing data-glass-adapt, by script. */
export function refreshAdapt(): void {
  schedule();
}

/** Start adapting. Safe to call more than once. */
export function startAdapt(): void {
  if (started) return;
  started = true;
  lastY = scrollY;
  document.addEventListener('scroll', schedule, { passive: true, capture: true });
  document.addEventListener('load', schedule, { capture: true });
  addEventListener('resize', schedule, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  for (const query of ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)']) {
    matchMedia(query).addEventListener('change', schedule);
  }
  const restyled = (): void => {
    floors = {};
    schedule();
  };
  document.addEventListener('astro:page-load', restyled);
  new MutationObserver(restyled).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-chrome-theme', 'data-glass', 'data-redlines', 'class', 'style'] });
  schedule();
}
