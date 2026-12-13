/**
 * The refraction field for a rounded glass shape. Pure maths, no DOM: unit-tested with
 * `node --test`, and turned into an SVG filter by lens.ts.
 *
 * Model: the glass is flat in the middle and rolls off towards its edge along a convex
 * squircle. A ray looking straight down enters that slope, bends towards the normal
 * (Snell's law), and lands on the backdrop a little nearer the centre of the shape. So
 * each pixel in the bezel shows the backdrop from further in, most strongly at the very
 * edge: the squeezed band that makes the material read as glass.
 *
 * `lensCore` says where the glass is blurred. The flat middle is; the rolled edge is
 * polished, so the bend reads crisply there and softens into the blur.
 */

export interface LensShape {
  /** Border-box size, CSS px. */
  width: number;
  height: number;
  /** Corner radius, CSS px. Clamped to half the shorter side. */
  radius: number;
  /** Width of the refracting band, measured in from the edge, CSS px. */
  bezel: number;
  /** Peak displacement, CSS px. */
  depth: number;
}

export interface LensField {
  width: number;
  height: number;
  /**
   * RGBA bytes. R carries x and G carries y displacement; 128 means none. B is unused.
   */
  data: Uint8ClampedArray;
  /** The `scale` attribute for feDisplacementMap that reproduces `depth`. */
  scale: number;
}

const REFRACTIVE_INDEX = 1.5;
const PROFILE_SAMPLES = 256;
const NEUTRAL = 128;
const SWING = 127;
/**
 * Displacement across the bezel, edge (index 0) to flat (last index), peak normalised
 * to 1. Height follows the squircle y = (1 - (1 - x)^4)^(1/4).
 */
export function bezelProfile(samples = PROFILE_SAMPLES, ior = REFRACTIVE_INDEX): Float32Array {
  const out = new Float32Array(samples);
  let peak = 0;
  for (let i = 0; i < samples; i++) {
    const x = (i + 0.5) / samples;
    const u = 1 - x;
    const body = 1 - u ** 4;
    const height = body ** 0.25;
    const slope = u ** 3 * body ** -0.75;
    const incidence = Math.atan(slope);
    const refracted = Math.asin(Math.sin(incidence) / ior);
    const value = height * Math.tan(incidence - refracted);
    out[i] = value;
    if (value > peak) peak = value;
  }
  for (let i = 0; i < samples; i++) out[i] = (out[i] ?? 0) / peak;
  return out;
}

let cachedProfile: Float32Array | undefined;

/** Build the displacement map for one shape. */
export function lensField(shape: LensShape): LensField {
  const width = Math.max(1, Math.ceil(shape.width));
  const height = Math.max(1, Math.ceil(shape.height));
  const data = new Uint8ClampedArray(width * height * 4);
  const profile = (cachedProfile ??= bezelProfile());
  const last = profile.length - 1;

  const halfW = shape.width / 2;
  const halfH = shape.height / 2;
  // The band can't be wider than the shape is deep, and the corner the field follows
  // can't be tighter than the band, or the field would crease along the diagonals.
  const bezel = Math.max(0, Math.min(shape.bezel, halfW, halfH));
  const radius = Math.min(Math.max(shape.radius, bezel), halfW, halfH);
  const coreW = halfW - radius;
  const coreH = halfH - radius;

  for (let y = 0; y < height; y++) {
    const py = y + 0.5 - halfH;
    const qy = Math.abs(py) - coreH;
    const sy = py < 0 ? -1 : 1;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const px = x + 0.5 - halfW;
      const qx = Math.abs(px) - coreW;
      const sx = px < 0 ? -1 : 1;

      // Distance in from the edge, and the outward normal at the nearest edge point.
      let inset: number;
      let nx: number;
      let ny: number;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(qx, qy);
        inset = radius - len;
        nx = (qx / len) * sx;
        ny = (qy / len) * sy;
      } else if (qx > qy) {
        inset = radius - qx;
        nx = sx;
        ny = 0;
      } else {
        inset = radius - qy;
        nx = 0;
        ny = sy;
      }
      const depthIn = Math.max(0, inset);

      data[i] = NEUTRAL;
      data[i + 1] = NEUTRAL;
      data[i + 3] = 255;
      if (bezel === 0 || inset >= bezel) continue;

      const strength = profile[Math.min(last, Math.floor((depthIn / bezel) * profile.length))] ?? 0;
      // Sample towards the centre: against the outward normal.
      data[i] = NEUTRAL + Math.round(-nx * strength * SWING);
      data[i + 1] = NEUTRAL + Math.round(-ny * strength * SWING);
    }
  }

  return { width, height, data, scale: (shape.depth * 255) / SWING };
}

export interface LensCore {
  /** How far in from every edge the blurred part starts, CSS px. */
  inset: number;
  /** The blur's standard deviation, CSS px. */
  blur: number;
}

/**
 * Where the blur goes, and how hard it is.
 *
 * The blurred part is the shape pulled in from its edge. Blurring that part softens its
 * own outline too, so it fades in around the line it was cut on, over about twice the
 * blur either side: there is no line where the sharp picture stops, and no mask to draw.
 *
 * `reach` is how far in from the edge the blur is all there, so the cut is half way.
 * `frost` is how much of the blur the middle gets, 0 to 1. A shape too small for its
 * reach still keeps half of itself as middle. Nothing comes back when there is no blur.
 */
export function lensCore(shape: { width: number; height: number; blur: number; frost?: number; reach: number }): LensCore | undefined {
  const frost = Math.min(1, Math.max(0, shape.frost ?? 1));
  const blur = Math.max(0, shape.blur) * frost;
  if (!(blur > 0) || shape.width < 2 || shape.height < 2) return undefined;
  const inset = Math.min(Math.max(0, shape.reach) / 2, Math.min(shape.width, shape.height) / 4);
  return { inset, blur };
}
