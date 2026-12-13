/**
 * Demo only: the word on the page's backdrop, drawn on the graphics card. Every dot, every
 * frame, in two draws. The dots are the word's own (particles.ts gives them as lists),
 * placed and timed as the canvas drawing places and times them, and a little smaller.
 *
 * On a page with a hero the word lets go of its dots as the hero scrolls out and gathers
 * them on the way back. Free, they settle into water, seen from its edge: a surface under the
 * lower part of the window that runs away to a horizon, the dots in lines across it that bend
 * over slow swells. A dot takes its colour by how high a swell lifts it, so the five colours
 * pass through the water as the swells do. A ridge catches the light; the water nearest
 * the eye is out of focus. A few dots go up to be stars. It is what the glass after the hero
 * has behind it. The page scrolling on brings the water towards the reader, slower than the page. (`?release=scatter` puts the old field back: dots spread over
 * the window, each where it fell.)
 *
 * On a page whose scene is another (lib/rotation.ts: the maple, the black hole), the dots go
 * there in place of the water. The scene offers seats, dots of its own spread over the whole of
 * it, and each of the word's dots is given one, as it is given one on the water; where the scene
 * has fewer dots than the word, some take the same seat, and the first to arrive keeps it. On its
 * way a dot takes its seat's colour and size, and it arrives where its seat is that moment, as the
 * scene moves it. The scene's other dots come up where they are, each at its own moment, as the
 * dots arrive; so once they are all in, the picture is the scene as it stands. On the way back the
 * seats are given up and the dots gather into the word again. The scene is drawn first, on this
 * canvas, under the word (`under` in drawDots), and writes where each seat is for the dots
 * (`Stand`).
 *
 * Nothing overshoots and nothing is stretched. Someone who has asked for less motion gets
 * the word still, and the word fading into the field in place of the journey.
 *
 * canvases.ts drives it, on the one clock every canvas keeps, and falls back to the canvas
 * drawing where there is no graphics card to draw on (or with `?dots=canvas`).
 */
import { inkColour, QUIET, ringColours, ringsTurning, seaColours, wordDots } from './particles.ts';

/**
 * How large every dot is drawn, against the canvas drawing's 1. The owner's notes,
 * 2026-12-10: a little smaller, twice (0.85, then this). `?size=1` tries another.
 */
const SIZE = 0.72;
/** The size every scene on the backdrop draws its dots at, against the canvas drawing's 1. */
export function dotSize(): number {
  return Number(document.documentElement.dataset.dotSize) || SIZE;
}
/** Dots leave one after another: the last sets off this far into the release. */
const STAGGER = 0.5;
/** Seats are matched to dots within this many slices of the turn round the window's middle. */
const SLICES = 64;
/** Free dots: how far past the window their seats reach, how far they drift, how far a path bends. Pixels. */
const MARGIN = 24;
const DRIFT = 5;
const BEND = 26;
/**
 * Free dots are not all one size: the least a dot is of its size in the word, and what the
 * largest add. Scattered, they were the size they had always been (0.7 to 2.2); they are
 * smaller now.
 */
const FREE_SIZE = [0.5, 1.0] as const;
/** Free dots fall behind the scroll by a share of it: the least, and what the nearest add. */
const DEPTH = [0.03, 0.12] as const;

/**
 * The water the dots settle into. Scattered, the dots were busy, so they settle into a water
 * surface with gentle waves.
 */
const WATER = {
  /**
   * Where the water is seen to end, down the window from its top, in window heights. It is seen
   * from its edge, not from above, and ends about 60% down the page.
   */
  horizon: 0.6,
  /** The water is drawn as far as where things are this size, of what they are at the near edge; it thins into haze before that. */
  reach: 0.15,
  /** How long the lens is: the shorter this, the flatter the water lies. */
  lens: 0.5,
  /** Every dot is drawn this many times, a part of a step on along its line: the lines read as lines. */
  along: 2,
  /** A dot's radius at the near edge, in pixels before SIZE; and how it shrinks with distance (a power of the scale). */
  dot: 3.3,
  shrink: 0.68,
  /** How high the swells stand, against how far they push a dot along. */
  lift: 1.6,
  /** How bright a dot is in a trough, of what it is on a ridge; and how much dimmer the far water's are, which lie closer (a power of the scale). */
  trough: 0.26,
  thin: 0.22,
  /** What is this size is sharp; nearer and farther, a dot is softer by this many pixels for each whole size off. */
  focus: 0.4,
  soft: [5.5, 1.2],
  /** How much of a dot's light adds to what is under it, where the rest covers it: ridges where dots crowd glow. */
  glow: 0.75,
  /** The water follows the scroll by this share of it, at the near edge. */
  follow: 0.1,
  /** Colours change over about this long, in seconds, when a page lends its own or another page comes. */
  turn: 0.28,
} as const;
/** Where the haze has all but taken the water: this many times the size things are where it ends. */
const HAZE = 2.4;
/**
 * The sky over the water has a few scattered stars, and none near the horizon. One to this many
 * square pixels at the top of the sky; the least and the most a star's radius is, in pixels
 * before SIZE. They are as many down to `full` of the way from the top of the window to where
 * the water ends, fewer and fainter below that, and there are none past `none`.
 */
const STARS = { each: 5200, radius: [0.7, 1.9], full: 0.35, none: 0.72 } as const;
/** A star's radius, least and most, in pixels before `dotSize()`: for another scene that has a sky. */
export const STAR_RADIUS = STARS.radius;
/**
 * Shooting stars. Now and then
 * one crosses the top of the sky, each from its own place, its own way and at its own moment.
 * The seconds between two, least and most, and before the first once the sky is there; how long
 * one takes; how far it goes, as a share of the window's width and in pixels at least and at
 * most; how steeply it falls, in degrees; how long its tail is, as a share of its way; the
 * radius of its head in pixels before SIZE; how much of a star's light it has; how many dots
 * draw it. Like the stars it fades as it comes down, and is gone well before the water.
 * `?shoot=off` has none, and `?shoot=often` one after another, to look at them.
 */
const SHOOTING = {
  wait: [6, 16],
  first: [2, 6],
  lasts: [0.7, 1.15],
  far: [0.16, 0.3],
  span: [180, 520],
  fall: [12, 34],
  tail: 0.45,
  radius: 1.5,
  light: 0.95,
  dots: 80,
} as const;
/**
 * The swells: which way each comes from (across, away), its length in half windows, the seconds
 * one takes to pass, how tall it is in half windows, and how much it gathers the dots at its crest.
 */
const SWELLS = [
  [0.42, 0.908, 1.9, 13.0, 0.021, 2.4],
  [-0.64, 0.768, 1.05, 9.0, 0.0085, 2.2],
  [0.12, 0.993, 0.52, 6.2, 0.0034, 2.0],
] as const;

/** How the word looks this frame. */
export interface DotsLook {
  /** How much of it is there, how quiet its letters are, how far the colours round them are brought up. Each 0 to 1. */
  strength: number;
  quiet: number;
  colour: number;
  /** How free the dots are, 0 to 1, and how far the page has scrolled on since they were. Pixels. */
  free: number;
  fall: number;
  /** Free dots take their colours each at random, and not by where they are on the window. Scattered dots only. */
  mixed?: boolean;
  /** The page has another scene: as the dots let go they take seats in it, and do not go to the water. */
  seated?: boolean;
}

/**
 * Where the word's dots can sit in another scene: dots of its own, and where each is on the
 * window as the seats are dealt. A scene gives a new one when its dots are laid out again.
 */
export interface Seating {
  x: Float32Array;
  y: Float32Array;
  count: number;
}

/**
 * Another scene behind the page, that the word's dots go to (lib/maple.ts, lib/blackhole.ts).
 * lib/canvases.ts mounts it on the word's canvas and draws it under the word on the one loop.
 */
export interface Stand {
  /**
   * Draw it over the canvas as the page has cleared it: as it is at `now` (milliseconds, the clock
   * requestAnimationFrame gives) or as its one still picture, with `strength` of its light, and
   * as far come up as `rise`, 0 to 1. Short of 1 its seats wait for the word's dots and its other
   * dots come up each at its own moment (RISEN); at 1 it is all there. While the dots are on their
   * way it writes where each one's seat is into the buffer `sit` gave.
   */
  frame(now: number, still: boolean, strength: number, rise: number): void;
  /** Its seats, once it knows them; the same object till they change. */
  seats(): Seating | null;
  /**
   * Seat the word: for each of its dots, in order, which of the seats it takes. Gives the buffer
   * the scene writes, every frame the dots are on their way, the seat of each dot: SEAT_VARYINGS,
   * SEAT_FLOATS numbers a dot.
   */
  sit(seats: Int32Array): WebGLBuffer | null;
  /** Let go of all it made on the canvas, which stays the page's. */
  stop(): void;
}

/** What a scene's program writes for each seat, in order: where it is (pixels), its radius (device pixels), its colour with its light. */
export const SEAT_VARYINGS = ['vSeat', 'vRadius', 'vColour'];
export const SEAT_FLOATS = 7;

/**
 * Run a scene's program, in use and with its uniforms set, over its seats laid in the word's order
 * (`seats`), and keep what it writes for each (SEAT_VARYINGS) in `into`. Nothing is drawn.
 */
export function captureSeats(gl: WebGL2RenderingContext, seats: WebGLVertexArrayObject, into: WebGLBuffer, count: number): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.bindVertexArray(seats);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, into);
  gl.beginTransformFeedback(gl.POINTS);
  gl.drawArrays(gl.POINTS, 0, count);
  gl.endTransformFeedback();
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
  gl.disable(gl.RASTERIZER_DISCARD);
  gl.bindVertexArray(null);
}

/** Mark which of a scene's dots are seats, as its program reads them (`aSeat`), beside the dots of its vertex array. */
export function markSeats(gl: WebGL2RenderingContext, program: WebGLProgram, dots: WebGLVertexArrayObject, marks: Float32Array): WebGLBuffer {
  const buffer = gl.createBuffer();
  gl.bindVertexArray(dots);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, marks, gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'aSeat');
  if (at >= 0) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 1, gl.FLOAT, false, 4, 0);
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  return buffer;
}

/**
 * For a scene's program: how far one of its dots that is not a seat has come up as the word lets
 * go, 0 to 1, with `uRise` the release. It comes up as a dot of the word arrives, at its own
 * moment and with the same ease, so the scene fills in as the word's dots sit down.
 */
export const RISEN = `
uniform float uRise;
float risen(float seed) {
  float f = clamp(uRise * ${(1 + STAGGER).toFixed(2)} - seed * ${STAGGER.toFixed(2)}, 0.0, 1.0);
  return f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
}
`;

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uRatio;
uniform float uTime;
uniform float uFree;
uniform float uStill;
uniform float uFall;
uniform float uSize;
uniform float uMixed;
// How much of the letters shows, of the aura, and of the dots when free.
uniform vec3 uShow;
uniform vec3 uInk;
uniform vec3 uRings[5];

vec4 place(vec2 p) {
  return vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}
`;

const INK_VERTEX = `${COMMON}
in vec2 aHome;
in vec2 aSeat;
in vec4 aDot;
uniform vec2 uSway;
// The water: whether the dots settle into it; the horizon's and the near edge's height on the
// window, half the near edge's width, and how far away a step across is; how far on the lines
// repeat, and how far the scroll has brought them; how small things are where the water ends;
// which drawing of the dots this is (a part of a step along its line, and whether it is the
// first, the one the word is made of); its five colours.
uniform float uWater;
uniform vec4 uSea;
uniform vec2 uLap;
uniform float uReach;
uniform vec3 uLayer;
uniform vec3 uTones[5];
// Another scene: 0 none; 1 its seats, where each dot's is this frame, its radius in device pixels
// and its colour with its light, as the scene writes them; 2 no seats known yet, and the dots grow
// smaller where they are. Whether a dot is the first to its seat is aSeat.x.
uniform float uSeated;
in vec2 aSeatAt;
in float aSeatSize;
in vec4 aSeatColour;
out vec4 vColour;
out float vRadius;
out float vSoft;

void main() {
  float turn = aDot.y;
  float seed = aDot.z;
  // Asked for less motion, the dots are drawn standing: once as the word, once as the field.
  float still = min(uStill, 1.0);
  float field = max(uStill - 1.0, 0.0);
  // In the word: the sway and the slow swell the canvas drawing gives it.
  float wave = sin(aHome.x * 0.0045 + aHome.y * 0.003 - uTime * 0.35);
  vec2 home = aHome + vec2(
    sin(uTime * 0.55 + turn) * uSway.x + wave * uSway.y,
    cos(uTime * 0.46 + turn * 1.3) * uSway.x - wave * uSway.y * 0.6);

  vec2 seat;
  // Free, in the water: how bright the dot is, how large, how soft, and which of the water's colours it has.
  float glint = 1.0;
  float girth = aDot.x;
  float soft = 0.0;
  vec3 tone = uInk;
  if (uWater > 0.5) {
    // Its place on the water: across, and away, in half windows. The scroll brings the water
    // on towards the reader, and its lines come round.
    float tt = uTime * (1.0 - still);
    vec2 at = aSeat + uLayer.xy - vec2(0.0, mod(uLap.y, uLap.x));
    float rise = 0.0;
    vec2 push = vec2(0.0);
    vec2 slope = vec2(0.0);
    ${SWELLS.map(
      ([dx, dz, length, period, tall, gather]) => `{
      float phase = dot(vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}), at) * ${((Math.PI * 2) / length).toFixed(4)} + tt * ${((Math.PI * 2) / period).toFixed(4)};
      rise += ${tall.toFixed(5)} * sin(phase);
      push += vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}) * ${(tall * gather).toFixed(5)} * cos(phase);
      slope += vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}) * ${((tall * Math.PI * 2) / length).toFixed(5)} * cos(phase);
    }`,
    ).join('\n    ')}
    vec2 on = at + push;
    float scale = 1.0 / (1.0 + max(on.y * uSea.w, -0.8));
    seat = vec2(0.5 * uView.x + on.x * uSea.z * scale, uSea.x + (uSea.y - uSea.x) * scale - rise * uSea.z * ${WATER.lift.toFixed(2)} * scale);
    // A ridge catches the light, and so does a face turned to the reader; a trough keeps little
    // of it. The far water, where the dots lie close, is thinner, and ends in haze.
    float crest = clamp(0.5 + rise * ${(0.5 / SWELLS.reduce((sum, swell) => sum + swell[4], 0)).toFixed(3)}, 0.0, 1.0);
    float lit = clamp(0.72 * smoothstep(0.12, 0.92, crest) + 0.28 * smoothstep(-0.05, 0.09, slope.y - 0.35 * slope.x), 0.0, 1.0);
    glint = mix(${WATER.trough.toFixed(2)}, 1.0, lit) * smoothstep(uReach, uReach * ${HAZE.toFixed(2)}, scale) * pow(scale, ${WATER.thin.toFixed(2)});
    girth = ${WATER.dot.toFixed(2)} * pow(scale, ${WATER.shrink.toFixed(2)}) * mix(0.7, 1.35, lit);
    // Out of focus, nearer or farther, it is softer.
    soft = scale > ${WATER.focus.toFixed(2)} ? (scale - ${WATER.focus.toFixed(2)}) * ${WATER.soft[0].toFixed(2)} : (${WATER.focus.toFixed(2)} - scale) * ${WATER.soft[1].toFixed(2)};
    // Its colours run from the first to the last: a ridge has the first and a trough the last, and
    // wide slow currents carry either a little way towards the other. Neighbours have nearly the
    // same one, and a dot changes as the swell passes under it.
    float flow = 0.5 + 0.5 * sin(at.x * 1.25 + at.y * 0.42 + 1.3 * sin(at.y * 0.36 - at.x * 0.62 + tt * 0.045) + tt * 0.03);
    float band = clamp((0.66 * (1.0 - lit) + 0.34 * flow) * 5.0, 0.0, 4.999);
    int step_ = int(floor(band));
    tone = mix(uTones[step_], uTones[min(step_ + 1, 4)], smoothstep(0.15, 0.85, fract(band)));
    // A few dots are stars: each has its place in the sky, the water's palest colour, and a slow light of its own.
    if (aDot.w > 1.0) {
      seat = aSeat;
      glint = (0.3 + 0.7 * fract(seed * 3.7)) * (0.62 + 0.38 * sin(tt * (0.5 + fract(seed * 9.1)) + turn * 7.0));
      // Fainter the lower it stands, and gone well before the water.
      glint *= 1.0 - smoothstep(${STARS.full.toFixed(2)}, ${STARS.none.toFixed(2)}, aSeat.y / (uView.y * ${WATER.horizon.toFixed(2)}));
      girth = ${STARS.radius[0].toFixed(2)} + ${(STARS.radius[1] - STARS.radius[0]).toFixed(2)} * pow(fract(seed * 13.7), 3.0);
      tone = mix(uTones[0], vec3(1.0), 0.4);
      soft = 0.0;
      // A star is drawn once.
      glint *= uLayer.z;
    }
  } else {
    // Scattered: a seat on the window, drifting, and falling behind the scroll by its depth.
    float depth = ${DEPTH[0].toFixed(3)} + ${DEPTH[1].toFixed(3)} * fract(seed * 7.31);
    float span = uView.y + ${(MARGIN * 2).toFixed(1)};
    seat = aSeat + vec2(sin(uTime * 0.21 + turn * 3.0), cos(uTime * 0.17 + turn * 5.0)) * ${DRIFT.toFixed(1)} * (1.0 - still);
    seat.y = mod(seat.y + ${MARGIN.toFixed(1)} - uFall * depth, span) - ${MARGIN.toFixed(1)};
  }

  // Each dot sets off at its own moment and eases at both ends.
  float f = clamp(uFree * ${(1 + STAGGER).toFixed(2)} - seed * ${STAGGER.toFixed(2)}, 0.0, 1.0);
  float e = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  // No journey then: the word fades where it is while the field comes up where it will be.
  float across = smoothstep(0.1, 0.9, uFree);
  float shown = mix(1.0, mix(1.0 - across, across, field), still);
  e = mix(e, field, still);

  if (uSeated > 0.5) {
    // Another scene: the dot goes to its seat there as it would to the water, and arrives where
    // the seat is this moment, its size and in its colour. One whose seat is off the window this
    // moment, or that has none yet, goes nowhere and grows smaller where it is.
    bool known = uSeated < 1.5 && aSeatAt.x > -1.0e4;
    vec2 to = known ? aSeatAt : home;
    vec2 way = to - home;
    vec2 p = mix(home, to, e) + normalize(vec2(-way.y, way.x) + 0.0001) * sin(3.14159 * e) * ${BEND.toFixed(1)} * aDot.w;
    float warm = known ? mix(smoothstep(0.0, 0.3, f), field, still) : 0.0;
    vec3 own = aSeatColour.rgb / max(aSeatColour.a, 1.0e-4);
    // A dot that shares its seat gives way to the first as it comes in.
    float share = known && aSeat.x < 0.5 ? 1.0 - smoothstep(0.55, 1.0, e) : 1.0;
    float alpha = shown * mix(uShow.x, uShow.z * aSeatColour.a, warm) * share * uLayer.z;
    vRadius = known ? mix(aDot.x * uSize * uRatio, aSeatSize, e) : aDot.x * (1.0 - e) * uSize * uRatio;
    vSoft = 0.0;
    vColour = vec4(mix(uInk, own, warm), 1.0) * alpha;
    gl_Position = place(p);
    gl_PointSize = vRadius * 2.0 + 2.0;
    return;
  }

  vec2 way = seat - home;
  vec2 p = mix(home, seat, e);
  p += normalize(vec2(-way.y, way.x) + 0.0001) * sin(3.14159 * e) * ${BEND.toFixed(1)} * (aDot.w - 2.0 * step(1.0, aDot.w));

  // Scattered: rings of colour that stay on the window; a dot takes the colour of the ring it is in.
  vec2 q = (p - 0.5 * uView) / (0.5 * uView);
  float out_ = length(q) / 1.25
    + 0.04 * sin(p.x * 0.004 + uTime * 0.11)
    + 0.04 * sin(p.y * 0.005 - uTime * 0.07);
  float band = clamp(out_ * 5.0, 0.0, 4.999);
  // Or each dot has a colour of its own, whichever the page asks for.
  if (uMixed > 0.5) band = fract(seed * 5.71) * 4.999;
  int ring = int(floor(band));
  vec3 tint = mix(uRings[ring], uRings[min(ring + 1, 4)], smoothstep(0.92, 1.0, fract(band)) * (1.0 - step(0.5, uMixed)));
  tint = mix(tint, tone, step(0.5, uWater));
  // It takes its colour as it sets off, well before it arrives.
  float warm = mix(smoothstep(0.0, 0.3, f), field, still);
  vec3 colour = mix(uInk, tint, warm);

  float loose = aDot.x * (${FREE_SIZE[0].toFixed(2)} + ${FREE_SIZE[1].toFixed(2)} * pow(fract(seed * 13.7), 2.0));
  float size = mix(aDot.x, mix(loose, girth, step(0.5, uWater)), e);
  // Quiet letters come up to the field's strength as they take their colour.
  float alpha = shown * mix(uShow.x, uShow.z * mix(1.0, mix(0.5 + 0.5 * fract(seed * 3.3), glint, step(0.5, uWater)), e), warm);
  // Only the first drawing is the word; the others come out of it as it lets go.
  alpha *= mix(uLayer.z, 1.0, e);
  // In the water a dot's light adds to what is under it, and a soft dot is spread thinner.
  float wet = e * step(0.5, uWater);
  vRadius = size * uSize * uRatio;
  vSoft = soft * wet * uRatio;
  float spread = vRadius / (vRadius + 0.6 * vSoft);
  vColour = vec4(colour, 1.0 - ${WATER.glow.toFixed(2)} * wet) * alpha * max(0.5, spread);
  gl_Position = place(p);
  gl_PointSize = (vRadius + vSoft) * 2.0 + 2.0;
}
`;

const AURA_VERTEX = `${COMMON}
in vec2 aFrom;
in vec2 aWay;
in vec4 aLife;
uniform vec3 uPace;
out vec4 vColour;
out float vRadius;
out float vSoft;

void main() {
  float far = aLife.x;
  // How far through its journey: quick away from the letter, slowing to a stop.
  float through = fract(aLife.z + uTime * uPace.x / far);
  float gone = far * through * (2.0 - through);
  vec2 p = aFrom + aWay * gone;
  // It grows as it leaves the edge, holds, then thins away.
  float size = aLife.y * min(1.0, through * 8.0) * (1.0 - through * through * through);
  int ring = int(min(4.0, floor(gone / uPace.y)));
  // The aura belongs to the word: it goes as the word lets go.
  float alpha = uShow.y * (1.0 - smoothstep(0.0, 0.45, uFree)) * step(uPace.z, size);
  vRadius = size * uSize * uRatio;
  vSoft = 0.0;
  vColour = vec4(uRings[ring], 1.0) * alpha;
  gl_Position = place(p);
  gl_PointSize = vRadius * 2.0 + 2.0;
}
`;

/** A shooting star: a line of dots, the head first, each smaller and fainter than the one before. */
const SHOOTING_VERTEX = `${COMMON}
in float aAlong;
// Where it sets off and the way it goes, in pixels. How far through it is, how long its tail
// is, and the radius of its head. Its colour, and how much light it has.
uniform vec4 uPath;
uniform vec3 uFlight;
uniform vec4 uLit;
out vec4 vColour;
out float vRadius;
out float vSoft;

void main() {
  float through = uFlight.x;
  float far = length(uPath.zw);
  // It slows a little as it burns out.
  float gone = far * through * (1.6 - 0.6 * through);
  // The tail comes out of where it began: it is no longer than the way gone.
  float tail = min(uFlight.y, gone);
  vec2 p = uPath.xy + uPath.zw / far * (gone - tail * aAlong);
  // It comes up quickly and goes out over the last half of its way. The tail fades from the head.
  float life = smoothstep(0.0, 0.12, through) * (1.0 - smoothstep(0.5, 1.0, through));
  float fade = (1.0 - aAlong) * (1.0 - aAlong);
  // Fainter the lower it is, as the stars are.
  float low = 1.0 - smoothstep(${STARS.full.toFixed(2)}, ${STARS.none.toFixed(2)}, p.y / (uView.y * ${WATER.horizon.toFixed(2)}));
  vRadius = uFlight.z * mix(1.0, 0.3, aAlong) * uSize * uRatio;
  vSoft = 0.0;
  vColour = vec4(uLit.rgb, 1.0) * uLit.a * life * fade * low;
  gl_Position = place(p);
  gl_PointSize = vRadius * 2.0 + 2.0;
}
`;

/** A round dot with an edge one pixel soft, or as soft as it is out of focus; one smaller than a pixel is as faint as it is small. */
const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColour;
in float vRadius;
in float vSoft;
out vec4 colour;

void main() {
  float d = length(gl_PointCoord - 0.5) * ((vRadius + vSoft) * 2.0 + 2.0);
  float edge = clamp((vRadius + vSoft + 0.5 - d) / (1.0 + 2.0 * vSoft), 0.0, 1.0);
  colour = vColour * edge * edge * (3.0 - 2.0 * edge) * min(1.0, vRadius * vRadius * 4.0);
}
`;

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Any colour CSS can write, as the three numbers the graphics card takes. A page may lend the word its own. */
const read = new Map<string, [number, number, number]>();
let probe: CanvasRenderingContext2D | null | undefined;

function rgb(colour: string): [number, number, number] {
  let found = read.get(colour);
  if (!found) {
    probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    found = [0, 0, 0];
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = colour;
      probe.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
      found = [r / 255, g / 255, b / 255];
    }
    read.set(colour, found);
  }
  return found;
}

interface Program {
  program: WebGLProgram;
  uniform: (name: string) => WebGLUniformLocation | null;
}

interface Dots {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

interface Stage {
  gl: WebGL2RenderingContext;
  ink: Program;
  aura: Program;
  /** The shooting star's program, where it could be made, and its line of dots. */
  shoot?: Program;
  shootDots?: Dots;
  /** The one crossing the sky now: where from, which way, since when and for how long. And when the next sets off. */
  shooting?: { from: [number, number]; way: [number, number]; began: number; lasts: number };
  shootNext?: number;
  inkDots?: Dots;
  auraDots?: Dots;
  /** What the buffers were built for, and what the word gave. */
  built: string;
  sway: [number, number];
  pace: [number, number, number];
  /** The water, where the dots settle into it: how it lies on the window, how far on its lines repeat, how far a pixel of scroll brings it on, and a step along a line. */
  sea: [number, number, number, number];
  lap: number;
  carry: number;
  step: [number, number];
  /** The water's colours as they are drawn, on their way to the page's, and when they were last moved on. */
  tones?: Float32Array;
  tonesAt: number;
  /** Whether anything is on the canvas: a page with no word is wiped once and left. */
  drawn: boolean;
  /** Where the dots go when free: the water, the scattered field, or another scene's seats; and whether that scene has given its seats. */
  mode: Mode;
  seated: boolean;
}

type Mode = 'water' | 'scatter' | 'seats';

/** One stage a canvas; none where the graphics card would not have it. */
const stages = new WeakMap<HTMLCanvasElement, Stage | null>();
/** What was last drawn, for the motion study's readouts. */
const told = { dots: 0, cost: 0, free: 0 };

function compile(gl: WebGL2RenderingContext, vertex: string): Program | undefined {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return undefined;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('dots:', gl.getShaderInfoLog(shader));
      return undefined;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('dots:', gl.getProgramInfoLog(program));
    return undefined;
  }
  const found = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    uniform: (name) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
      return found.get(name) ?? null;
    },
  };
}

function programs(gl: WebGL2RenderingContext): Stage | null {
  const ink = compile(gl, INK_VERTEX);
  const aura = compile(gl, AURA_VERTEX);
  const shoot = compile(gl, SHOOTING_VERTEX);
  return ink && aura ? { gl, ink, aura, shoot, built: '', sway: [0, 0], pace: [0, 1, 0], sea: [0, 1, 1, 1], lap: 1, carry: 0, step: [0, 0], tonesAt: 0, drawn: false, mode: 'water', seated: false } : null;
}

/** Whether this canvas can be drawn on. The first asking makes what it needs; a canvas that cannot stays that way. */
export function dotsReady(canvas: HTMLCanvasElement): boolean {
  if (!stages.has(canvas)) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    stages.set(canvas, gl ? programs(gl) : null);
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      if (gl) stages.set(canvas, programs(gl));
    });
  }
  const stage = stages.get(canvas);
  return Boolean(stage && !stage.gl.isContextLost());
}

/** Eight numbers a dot, in the order the program's attributes take them. */
function load(gl: WebGL2RenderingContext, to: Program, data: Float32Array, names: [string, number][]): Dots {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  let offset = 0;
  for (const [name, size] of names) {
    const at = gl.getAttribLocation(to.program, name);
    if (at >= 0) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 32, offset * 4);
    }
    offset += size;
  }
  gl.bindVertexArray(null);
  return { vao, buffer, count: data.length / 8 };
}

interface Surface {
  /** Each seat on the water: across, in half windows from the middle, and away, in the same measure. */
  ax: Float32Array;
  az: Float32Array;
  /** Where each is on the window with the water flat. */
  sx: Float32Array;
  sy: Float32Array;
  sea: [number, number, number, number];
  lap: number;
  carry: number;
  step: [number, number];
}

/** The water's lines lie across the view at this slant: one step away for two across. */
const SLANT = [2 / Math.sqrt(5), 1 / Math.sqrt(5)] as const;

/**
 * The water's seats, as many as there are dots: a square lattice on the surface, turned so that
 * its lines cross the view at a slant, from under the window's foot away to where the haze
 * ends. The same step everywhere on the water, so on the window the far water is fine and the
 * near water open. A lattice at this slant comes round every √5 steps towards the reader.
 */
function surface(n: number, w: number, h: number): Surface {
  const near = h + MARGIN;
  // The line the water runs away to lies a little over where the haze takes it.
  const seen = Math.sqrt(HAZE) * WATER.reach;
  const top = (WATER.horizon * h - seen * near) / (1 - seen);
  const half = w / 2 + MARGIN;
  const away = (WATER.lens * half) / (near - top);
  const deep = (1 / WATER.reach - 1) / away;
  const [c, d] = SLANT;
  const lay = (g: number, keep?: (x: number, z: number) => void): number => {
    const lap = g * Math.sqrt(5);
    // From a lap nearer than the foot, which the scroll brings on, to a lap past the end.
    const from = -lap - g;
    const to = deep + lap + g;
    const wide = 1 + Math.max(0, to) * away + 2 * g;
    let count = 0;
    // Every lattice point in the box the water lies in, and of those the ones on the water.
    const most = Math.ceil((wide + to - from) / g) + 1;
    for (let i = -most; i <= most; i++) {
      for (let j = -most; j <= most; j++) {
        const x = (i * c - j * d) * g;
        const z = (i * d + j * c) * g;
        if (z < from || z > to || Math.abs(x) > 1 + Math.max(0, z) * away + 2 * g) continue;
        count++;
        keep?.(x, z);
      }
    }
    return count;
  };
  // The widest step that still seats every dot.
  let fine = 0.014;
  let coarse = 0.6;
  for (let i = 0; i < 22; i++) {
    const mid = (fine + coarse) / 2;
    if (lay(mid) >= n) fine = mid;
    else coarse = mid;
  }
  const xs: number[] = [];
  const zs: number[] = [];
  lay(fine, (x, z) => {
    xs.push(x);
    zs.push(z);
  });
  // More seats than dots: the ones farthest off the window's sides go without.
  const out = (i: number): number => Math.abs(xs[i] ?? 0) / (1 + Math.max(0, zs[i] ?? 0) * away);
  const kept = Array.from(xs, (_, i) => i)
    .sort((a, b) => out(a) - out(b))
    .slice(0, n);
  const made: Surface = {
    ax: new Float32Array(n),
    az: new Float32Array(n),
    sx: new Float32Array(n),
    sy: new Float32Array(n),
    sea: [top, near, half, away],
    lap: fine * Math.sqrt(5),
    carry: WATER.follow / ((near - top) * away),
    step: [c * fine, d * fine],
  };
  kept.forEach((i, k) => {
    const x = xs[i] ?? 0;
    const z = zs[i] ?? 0;
    const scale = 1 / (1 + Math.max(z * away, -0.8));
    made.ax[k] = x;
    made.az[k] = z;
    made.sx[k] = w / 2 + x * half * scale;
    made.sy[k] = top + (near - top) * scale;
  });
  return made;
}

/**
 * Deal another scene's seats to the word's dots, as the water's are dealt: both in bands from the
 * top down, and in a band from left to right, so the word's top goes to the scene's top, left to
 * left, and no two paths cross far. Where the scene has more seats than the word has dots, the
 * dots take a share of them spread over the whole of it; where it has fewer, every seat is taken,
 * some by more than one dot, which lie together in the word. Gives each dot's seat, and whether
 * it is the first to that seat.
 */
function deal(hx: Float32Array, hy: Float32Array, n: number, seating: Seating): { seat: Int32Array; first: Uint8Array } {
  const m = seating.count;
  const spread = Array.from({ length: m }, (_, j) => j).sort((a, b) => hash(a, 61) - hash(b, 61));
  const slots = Array.from({ length: n }, (_, k) => spread[k % m] ?? 0);
  const dotRows = Array.from({ length: n }, (_, i) => i).sort((a, b) => (hy[a] ?? 0) - (hy[b] ?? 0));
  const seatRows = slots.sort((a, b) => (seating.y[a] ?? 0) - (seating.y[b] ?? 0));
  const seat = new Int32Array(n);
  const first = new Uint8Array(n);
  const taken = new Uint8Array(m);
  for (let slice = 0; slice < SLICES; slice++) {
    const lo = Math.floor((slice * n) / SLICES);
    const hi = Math.floor(((slice + 1) * n) / SLICES);
    const from = dotRows.slice(lo, hi).sort((a, b) => (hx[a] ?? 0) - (hx[b] ?? 0));
    const to = seatRows.slice(lo, hi).sort((a, b) => (seating.x[a] ?? 0) - (seating.x[b] ?? 0));
    from.forEach((i, k) => {
      const j = to[k] ?? 0;
      seat[i] = j;
      first[i] = taken[j] ? 0 : 1;
      taken[j] = 1;
    });
  }
  return { seat, first };
}

/** Which seating a stage was dealt, by a number: a scene gives a new object when its seats change. */
const seatings = new WeakMap<Seating, number>();
let seatingsMade = 0;
function seatingKey(seating: Seating | null): string {
  if (!seating) return 'none';
  if (!seatings.has(seating)) seatings.set(seating, ++seatingsMade);
  return String(seatings.get(seating));
}

/**
 * Put the word's dots on the graphics card for a window of this size. Each letter dot gets
 * a seat for when it is free. In the water, the seats are the surface's, and the word's dots
 * come down onto them row for row: its top to the far water, its foot to the near, left to left. Scattered,
 * seats fill the window evenly. Dots and seats are each ranked
 * by their bearing from the window's middle and then, slice by slice, by how far out they
 * are, and a dot takes the seat of its own rank. So the dots leave outwards, through the
 * rings, neighbours in the word are neighbours still when they are free, and no two paths
 * cross far. In another scene, the seats are that scene's (deal), and the scene writes where
 * each is as it moves.
 */
function build(s: Stage, w: number, h: number, mode: Mode, stand?: Stand | null, seating?: Seating | null): void {
  const water = mode === 'water';
  const { gl, ink, aura } = s;
  const word = wordDots(w, h);
  const x = (u: number, v: number): number => word.x0 + u * word.ux + v * word.vx;
  const y = (u: number, v: number): number => word.y0 + u * word.uy + v * word.vy;

  const n = word.ink.count;
  const hx = new Float32Array(n);
  const hy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    hx[i] = x(word.ink.u[i] ?? 0, word.ink.v[i] ?? 0);
    hy[i] = y(word.ink.u[i] ?? 0, word.ink.v[i] ?? 0);
  }
  // As many seats as dots, one to a cell of a grid over the window and a little beyond it.
  const wide = w + MARGIN * 2;
  const high = h + MARGIN * 2;
  const columns = Math.max(1, Math.round(Math.sqrt((n * wide) / high)));
  const rows = Math.ceil(n / columns);
  const spare = Array.from({ length: columns * rows }, (_, cell) => cell)
    .sort((a, b) => hash(a, 5) - hash(b, 5))
    .slice(n);
  const empty = new Set(spare);
  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  let seats = 0;
  for (let cell = 0; cell < columns * rows; cell++) {
    if (empty.has(cell)) continue;
    sx[seats] = -MARGIN + (((cell % columns) + 0.5 + (hash(cell, 11) - 0.5) * 0.9) * wide) / columns;
    sy[seats] = -MARGIN + ((Math.floor(cell / columns) + 0.5 + (hash(cell, 23) - 0.5) * 0.9) * high) / rows;
    seats++;
  }
  // Bearing and distance on a window squared up, so that its corners are as far as its sides.
  const ranked = (px: Float32Array, py: Float32Array): { order: number[]; out: Float32Array } => {
    const bearing = new Float32Array(n);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const qx = ((px[i] ?? 0) - w / 2) / (w / 2);
      const qy = ((py[i] ?? 0) - h / 2) / (h / 2);
      bearing[i] = Math.atan2(qy, qx);
      out[i] = Math.hypot(qx, qy);
    }
    return { order: Array.from({ length: n }, (_, i) => i).sort((a, b) => (bearing[a] ?? 0) - (bearing[b] ?? 0)), out };
  };
  const letters = new Float32Array(n * 8);
  /** Each dot's seat in another scene, when it has one. */
  let dealt: { seat: Int32Array; first: Uint8Array } | null = null;
  const seated = (i: number, px: number, py: number, when: number, star = false): void => {
    const at = i * 8;
    letters[at] = hx[i] ?? 0;
    letters[at + 1] = hy[i] ?? 0;
    letters[at + 2] = px;
    letters[at + 3] = py;
    letters[at + 4] = (word.ink.radius[i] ?? 0) * word.pitch;
    letters[at + 5] = word.ink.turn[i] ?? 0;
    letters[at + 6] = Math.min(0.999, when);
    // How far its path bends, to either side; a star is marked by two more.
    letters[at + 7] = hash(i, 53) - 0.5 + (star ? 2 : 0);
  };
  if (water) {
    // A few of the word's dots go up to be stars; the rest come down to the water. The stars are
    // spread evenly over the top of the sky and thin out below it, to none well above the water.
    const sky = WATER.horizon * h;
    const thinning = (STARS.none - STARS.full) / 2;
    const stars = Math.min(Math.round(n * 0.02), Math.max(0, Math.round((w * sky * (STARS.full + thinning)) / STARS.each)));
    const drawn = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a, 91) - hash(b, 91));
    const height = (k: number): number => {
      const pick = hash(k, 103) * (STARS.full + thinning);
      if (pick < STARS.full) return pick;
      return STARS.full + (STARS.none - STARS.full) * (1 - Math.sqrt(1 - (pick - STARS.full) / thinning));
    };
    drawn.slice(0, stars).forEach((i, k) => seated(i, hash(k, 101) * w, height(k) * sky, hash(i, 37), true));
    const rest = drawn.slice(stars);
    const m = rest.length;
    const sea = surface(m, w, h);
    s.sea = sea.sea;
    s.lap = sea.lap;
    s.carry = sea.carry;
    s.step = sea.step;
    // Both in bands from the top down, and in a band from left to right: no two paths cross far.
    const dotRows = [...rest].sort((a, b) => (hy[a] ?? 0) - (hy[b] ?? 0));
    const seatRows = Array.from({ length: m }, (_, i) => i).sort((a, b) => (sea.sy[a] ?? 0) - (sea.sy[b] ?? 0));
    for (let slice = 0; slice < SLICES; slice++) {
      const lo = Math.floor((slice * m) / SLICES);
      const hi = Math.floor(((slice + 1) * m) / SLICES);
      const from = dotRows.slice(lo, hi).sort((a, b) => (hx[a] ?? 0) - (hx[b] ?? 0));
      const to = seatRows.slice(lo, hi).sort((a, b) => (sea.sx[a] ?? 0) - (sea.sx[b] ?? 0));
      from.forEach((i, k) => {
        const seat = to[k] ?? 0;
        seated(i, sea.ax[seat] ?? 0, sea.az[seat] ?? 0, hash(i, 37));
      });
    }
  } else if (mode === 'seats') {
    // Another scene: where its seats are is the scene's to write; a dot keeps only whether it is the first to its seat.
    dealt = seating && seating.count > 0 ? deal(hx, hy, n, seating) : null;
    for (let i = 0; i < n; i++) seated(i, dealt ? (dealt.first[i] ?? 1) : 1, 0, hash(i, 37));
  } else {
    const dots = ranked(hx, hy);
    const places = ranked(sx, sy);
    for (let slice = 0; slice < SLICES; slice++) {
      const lo = Math.floor((slice * n) / SLICES);
      const hi = Math.floor(((slice + 1) * n) / SLICES);
      const inner = dots.order.slice(lo, hi).sort((a, b) => (dots.out[a] ?? 0) - (dots.out[b] ?? 0));
      const outer = places.order.slice(lo, hi).sort((a, b) => (places.out[a] ?? 0) - (places.out[b] ?? 0));
      inner.forEach((i, k) => {
        const seat = outer[k] ?? 0;
        // When it sets off: mostly its own moment, and the outermost of a slice a little sooner.
        seated(i, sx[seat] ?? 0, sy[seat] ?? 0, 0.75 * hash(i, 37) + 0.25 * (1 - k / inner.length));
      });
    }
  }

  const m = word.aura.count;
  const leaving = new Float32Array(m * 8);
  for (let i = 0; i < m; i++) {
    const at = i * 8;
    const du = word.aura.du[i] ?? 0;
    const dv = word.aura.dv[i] ?? 0;
    leaving[at] = x(word.aura.u[i] ?? 0, word.aura.v[i] ?? 0);
    leaving[at + 1] = y(word.aura.u[i] ?? 0, word.aura.v[i] ?? 0);
    leaving[at + 2] = du * word.ux + dv * word.vx;
    leaving[at + 3] = du * word.uy + dv * word.vy;
    leaving[at + 4] = word.aura.far[i] ?? 1;
    leaving[at + 5] = (word.aura.radius[i] ?? 0) * word.pitch;
    leaving[at + 6] = word.aura.start[i] ?? 0;
    leaving[at + 7] = hash(i, 71);
  }

  for (const old of [s.inkDots, s.auraDots]) {
    if (!old) continue;
    gl.deleteBuffer(old.buffer);
    gl.deleteVertexArray(old.vao);
  }
  s.inkDots = load(gl, ink, letters, [['aHome', 2], ['aSeat', 2], ['aDot', 4]]);
  s.auraDots = load(gl, aura, leaving, [['aFrom', 2], ['aWay', 2], ['aLife', 4]]);
  s.mode = mode;
  s.seated = false;
  // The seats, as the scene writes them each frame, read beside the dots.
  const written = dealt && stand ? stand.sit(dealt.seat) : null;
  if (written) {
    gl.bindVertexArray(s.inkDots.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, written);
    let offset = 0;
    for (const [name, size] of [
      ['aSeatAt', 2],
      ['aSeatSize', 1],
      ['aSeatColour', 4],
    ] as const) {
      const at = gl.getAttribLocation(ink.program, name);
      if (at >= 0) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, SEAT_FLOATS * 4, offset * 4);
      }
      offset += size;
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    s.seated = true;
  }
  s.sway = [word.pitch * word.sway, word.pitch * word.swell];
  s.pace = [word.pace * word.cell, word.reach / word.rings, word.least * word.pitch];
  told.dots = n + m;
}

/**
 * Draw the word across a canvas of this size (in CSS pixels; `ratio` device pixels to one).
 * `t` is seconds, and the same `t`, look and size draw the same picture. `still` is for
 * someone who has asked for less motion. `under` draws the page's scene, when it has one
 * other than the water, on the same canvas once it is cleared, so the word lies over it; `stand`
 * is that scene, which gives the dots their seats.
 */
export function drawDots(canvas: HTMLCanvasElement, w: number, h: number, ratio: number, t: number, dark: boolean, look: DotsLook, still: boolean, under?: () => void, stand?: Stand | null): void {
  const s = stages.get(canvas);
  if (!s || s.gl.isContextLost() || w === 0 || h === 0) return;
  const { gl } = s;
  const began = performance.now();
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    s.drawn = true;
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (look.strength <= 0 && !under) {
    // No word on this page: wipe what the last page left, once.
    if (s.drawn) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      s.drawn = false;
    }
    return;
  }
  // The dots are laid out for the water, for the scattered field, or for another scene's seats,
  // dealt again whenever the scene's seats change.
  const mode: Mode = look.seated ? 'seats' : document.documentElement.dataset.fxRelease !== 'scatter' ? 'water' : 'scatter';
  const water = mode === 'water';
  const seating = mode === 'seats' ? (stand?.seats() ?? null) : null;
  const key = `${w}x${h}:${mode}:${seatingKey(seating)}`;
  if (look.strength > 0 && s.built !== key) {
    build(s, w, h, mode, stand, seating);
    s.built = key;
  }
  // The water's colours come round to the page's over a moment, wherever they are on the way.
  const wanted = seaColours(dark).flatMap(rgb);
  const passed = Math.min(0.1, (began - s.tonesAt) / 1000);
  s.tonesAt = began;
  if (!s.tones || still) s.tones = new Float32Array(wanted);
  else {
    const k = 1 - Math.exp(-passed / WATER.turn);
    for (let i = 0; i < s.tones.length; i++) s.tones[i] = (s.tones[i] ?? 0) + ((wanted[i] ?? 0) - (s.tones[i] ?? 0)) * k;
  }

  // Quiet, the letters and the aura are a few shades off the page; the colours can be brought back up.
  const faint = 1 - look.quiet * (1 - (dark ? QUIET.dark : QUIET.light));
  const rings = new Float32Array(ringColours(dark).flatMap(rgb));
  // Colours a page has just lent arrive over a moment, each on its way from what it was.
  const turning = still ? null : ringsTurning();
  if (turning) {
    const from = turning.from.flatMap(rgb);
    const e = 1 - (1 - turning.k) ** 3;
    for (let i = 0; i < rings.length; i++) rings[i] = (from[i] ?? 0) + ((rings[i] ?? 0) - (from[i] ?? 0)) * e;
  }
  const size = dotSize();

  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  s.drawn = true;
  if (under) {
    under();
    // The scene's own drawing leaves the card as it likes; the word sets its own again.
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (look.strength <= 0) return;
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const shared = (p: Program): void => {
    gl.useProgram(p.program);
    gl.uniform2f(p.uniform('uView'), w, h);
    gl.uniform1f(p.uniform('uRatio'), ratio);
    gl.uniform1f(p.uniform('uTime'), t);
    gl.uniform1f(p.uniform('uFree'), look.free);
    gl.uniform1f(p.uniform('uStill'), still ? 1 : 0);
    gl.uniform1f(p.uniform('uFall'), still ? 0 : look.fall);
    gl.uniform1f(p.uniform('uSize'), size);
    gl.uniform1f(p.uniform('uMixed'), look.mixed ? 1 : 0);
    gl.uniform3f(p.uniform('uShow'), look.strength * faint, look.strength * (faint + (1 - faint) * look.colour), look.strength);
    gl.uniform3fv(p.uniform('uInk'), rgb(inkColour(dark)));
    gl.uniform3fv(p.uniform('uRings'), rings);
  };
  // All in another scene, the dots are its own, and it draws them.
  const seats = s.mode === 'seats';
  if (s.inkDots && !(seats && look.free >= 1)) {
    shared(s.ink);
    gl.uniform2f(s.ink.uniform('uSway'), s.sway[0], s.sway[1]);
    gl.uniform1f(s.ink.uniform('uWater'), water ? 1 : 0);
    gl.uniform1f(s.ink.uniform('uSeated'), seats ? (s.seated ? 1 : 2) : 0);
    gl.uniform4f(s.ink.uniform('uSea'), s.sea[0], s.sea[1], s.sea[2], s.sea[3]);
    gl.uniform2f(s.ink.uniform('uLap'), s.lap, (still ? 0 : look.fall) * s.carry);
    gl.uniform1f(s.ink.uniform('uReach'), WATER.reach);
    gl.uniform3fv(s.ink.uniform('uTones'), s.tones);
    gl.bindVertexArray(s.inkDots.vao);
    // Moving, one draw. Standing, the word and the field are each drawn while any of it shows;
    // in another scene, the scene is the field, and the word fades where it is.
    const passes = still ? [...(look.free < 1 ? [1] : []), ...(look.free > 0 && !seats ? [2] : [])] : [0];
    for (const pass of passes) {
      gl.uniform1f(s.ink.uniform('uStill'), pass);
      // In the water every dot is drawn more than once, each a part of a step on along its line.
      // The word is the first drawing alone; the others show as the dots let go.
      const drawings = water && look.free > 0 && pass !== 1 ? WATER.along : 1;
      for (let layer = 0; layer < drawings; layer++) {
        gl.uniform3f(s.ink.uniform('uLayer'), (s.step[0] * layer) / drawings, (s.step[1] * layer) / drawings, layer === 0 ? 1 : 0);
        gl.drawArrays(gl.POINTS, 0, s.inkDots.count);
      }
    }
  }
  if (s.auraDots && look.free < 0.45) {
    shared(s.aura);
    gl.uniform3f(s.aura.uniform('uPace'), s.pace[0], s.pace[1], s.pace[2]);
    gl.bindVertexArray(s.auraDots.vao);
    gl.drawArrays(gl.POINTS, 0, s.auraDots.count);
  }
  // A shooting star, while the sky is there and time is running.
  const sky = Math.max(0, Math.min(1, (look.free - 0.7) / 0.3)) * look.strength;
  const asked = document.documentElement.dataset.fxShoot;
  if (s.shoot && water && !still && asked !== 'off' && h >= 360) {
    const flight = shootingNow(s, w, h, t, sky, asked === 'often');
    if (flight && s.tones) {
      if (!s.shootDots) {
        const line = new Float32Array(SHOOTING.dots * 8);
        for (let i = 0; i < SHOOTING.dots; i++) line[i * 8] = i / (SHOOTING.dots - 1);
        s.shootDots = load(gl, s.shoot, line, [['aAlong', 1]]);
      }
      shared(s.shoot);
      const far = Math.hypot(flight.way[0], flight.way[1]);
      // The stars' colour, nearer white: the water's palest.
      const [r = 1, g = 1, b = 1] = s.tones;
      gl.uniform4f(s.shoot.uniform('uPath'), flight.from[0], flight.from[1], flight.way[0], flight.way[1]);
      gl.uniform3f(s.shoot.uniform('uFlight'), (t - flight.began) / flight.lasts, SHOOTING.tail * far, SHOOTING.radius);
      gl.uniform4f(s.shoot.uniform('uLit'), r + (1 - r) * 0.7, g + (1 - g) * 0.7, b + (1 - b) * 0.7, sky * SHOOTING.light);
      gl.bindVertexArray(s.shootDots.vao);
      gl.drawArrays(gl.POINTS, 0, s.shootDots.count);
    }
  } else {
    s.shooting = undefined;
    s.shootNext = undefined;
  }
  gl.bindVertexArray(null);
  s.drawn = true;
  told.free = look.free;
  told.cost += (performance.now() - began - told.cost) * 0.1;
}

const between = ([least, most]: readonly [number, number]): number => least + Math.random() * (most - least);

/**
 * The shooting star in the sky at this moment, if there is one. One sets off when its time
 * comes and the sky is there; with no sky the wait begins again, so none is owed when it shows.
 */
function shootingNow(s: Stage, w: number, h: number, t: number, sky: number, often: boolean): Stage['shooting'] {
  if (s.shooting && (t < s.shooting.began || t - s.shooting.began > s.shooting.lasts)) s.shooting = undefined;
  if (s.shooting) return s.shooting;
  if (sky < 0.6) {
    s.shootNext = undefined;
    return undefined;
  }
  const wait = often ? ([0.3, 1] as const) : SHOOTING.wait;
  // None waited for yet, or the clock has been moved under it.
  if (s.shootNext === undefined || s.shootNext - t > wait[1]) s.shootNext = t + between(often ? wait : SHOOTING.first);
  if (t < s.shootNext) return undefined;
  const far = Math.max(SHOOTING.span[0], Math.min(SHOOTING.span[1], w * between(SHOOTING.far)));
  const fall = (between(SHOOTING.fall) * Math.PI) / 180;
  const from: [number, number] = [w * between([0.1, 0.9]), WATER.horizon * h * between([0.04, 0.34])];
  let across = (Math.random() < 0.5 ? -1 : 1) * Math.cos(fall) * far;
  // One that would leave by the side goes the other way.
  if (from[0] + across < 0 || from[0] + across > w) across = -across;
  s.shooting = { from, way: [across, Math.sin(fall) * far], began: t, lasts: between(SHOOTING.lasts) };
  s.shootNext = t + s.shooting.lasts + between(wait);
  return s.shooting;
}

/** How many dots the last picture had, how free they were, and what a frame costs the script, smoothed. Milliseconds. */
export function dotsTold(): { dots: number; cost: number; free: number } {
  return told;
}
