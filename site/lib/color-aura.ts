/**
 * The aura of the Color page's wheel, drawn on the graphics card (lib/color-fan.ts asks for it).
 *
 * The wheel gives off what it holds. Round the rim there is a soft light in each blade's own
 * colour, and each blade throws dots off its edge: they grow as they leave, travel out, slow
 * and thin away, passing through the blade's colours as they go. A blade in hand gives off
 * more, and further; the others rest while it does.
 *
 * What a blade gives off comes in as a small picture, one column for each degree round the
 * wheel and one row for each stretch of a dot's journey: the colour there, and in its alpha
 * how strongly it gives. The wheel may turn under the aura; the picture turns with it.
 *
 * The blades' names stand just off the rim, set in dots of the blade's own colour. They come
 * up out of the wheel, go round with it, and go under the horizon with it.
 *
 * Someone who has asked for less motion gets it standing still. Where there is no graphics
 * card to draw on there is no aura, and the wheel is whole without it.
 */

/** The picture: a column a degree, and a row for each stretch of the journey out. */
export const AURA_COLUMNS = 360;
export const AURA_ROWS = 5;

/**
 * How far a dot travels, as a share of the wheel's radius: at rest, and what a blade in hand
 * adds. The light round a lit component (lib/edge-aura.ts) keeps the same proportion between
 * a stretch that gives little and one that gives all.
 */
export const AURA_REACH = [0.07, 0.36] as const;
/** The soft light: how far it reaches, as a share of the radius, and how strong it is at the rim. Each at rest, then what a blade in hand adds. */
export const AURA_GLOW_REACH = [0.1, 0.34] as const;
const GLOW = [0.06, 0.3] as const;
/** It is taken from this many degrees either side as well, so one blade's light runs softly into the next's. */
const GLOW_SPREAD = 7;
/** A dot's radius in px: the least, and what the largest add. lib/edge-aura.ts has the same dots. */
export const AURA_DOT = [0.5, 1.5] as const;
/** Dots for each px of the rim; and of a lit edge. */
export const AURA_DENSITY = 1.5;
/** Journeys a second, for a dot that goes the whole way. */
const PACE = 0.085;

/**
 * A dot's journey and the soft light's fall, as the graphics card has them. The wheel's aura
 * and the light round a lit component (lib/edge-aura.ts) are both drawn with these, so the two
 * cannot drift apart. Each sum is written in the order the wheel first had it.
 */
export const AURA_GLSL = `
// How far through its journey: quick away from the edge, slowing to a stop.
float auraThrough(float start, float far, float t) {
  return fract(start + t * ${PACE.toFixed(3)} / far);
}
// How far out it is, on a journey this long.
float auraGone(float reach, float through) {
  return reach * through * (2.0 - through);
}
// It wanders a little off its line as it goes: degrees round the wheel, at its rim.
float auraWander(float t, float seed, float through) {
  return sin(t * 0.31 + seed * 41.0) * 1.6 * through;
}
// It grows as it leaves the edge, holds, then thins away.
float auraSize(float largest, float through) {
  return largest * min(1.0, through * 8.0) * (1.0 - through * through * through);
}
float auraFade(float through) {
  return 1.0 - through * through;
}
// The soft light ends: strongest at the edge, and gone a set way out.
float auraFall(float d, float reach) {
  float near = max(0.0, 1.0 - max(d, 0.0) / reach);
  return near * near * near;
}
// It breathes, slowly, and not all of it at once: along is in degrees round the wheel.
float auraBreath(float t, float along) {
  return 0.9 + 0.1 * sin(t * 0.5 + along * 0.045);
}
// A grain finer than one step of the screen's colour, so the fall has no bands.
float auraGrain(vec2 p) {
  return (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}
`;

/** Places for a name, in two halves: one for each leaf of the wheel. */
export const AURA_SLOTS = 32;
/**
 * A name in dots: canvas px read for each px of it, rows of dots to its size and the least a
 * row may be in px, the least of a cell a letter must cover to get a dot, and a full dot's
 * radius as a share of its cell.
 */
const NAME = { read: 4, rows: 13, pitch: 2, least: 0.2, fill: 0.5 } as const;

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform vec2 uCentre;
uniform float uR;
uniform float uTurn;
uniform float uTime;
uniform sampler2D uBlades;
${AURA_GLSL}
// What the wheel holds at this angle (degrees, clockwise from the horizon at the start), on this row.
vec4 blade(float phi, float row) {
  return texture(uBlades, vec2(fract((phi - uTurn) / ${AURA_COLUMNS}.0), (row + 0.5) / ${AURA_ROWS}.0));
}
`;

const GLOW_VERTEX = `#version 300 es
void main() {
  // One triangle over the whole view.
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const GLOW_FRAGMENT = `${COMMON}
out vec4 colour;

void main() {
  vec2 v = gl_FragCoord.xy - uCentre;
  if (v.y < 0.0) discard;
  float d = length(v) - uR;
  float phi = degrees(atan(v.y, -v.x));
  vec4 b = (blade(phi, 1.0) * 2.0
    + blade(phi - ${(GLOW_SPREAD / 2).toFixed(1)}, 1.0) + blade(phi + ${(GLOW_SPREAD / 2).toFixed(1)}, 1.0)
    + blade(phi - ${GLOW_SPREAD.toFixed(1)}, 1.0) + blade(phi + ${GLOW_SPREAD.toFixed(1)}, 1.0)) / 6.0;
  float reach = uR * (${AURA_GLOW_REACH[0].toFixed(3)} + ${AURA_GLOW_REACH[1].toFixed(3)} * b.a);
  float g = auraFall(d, reach) * (${GLOW[0].toFixed(3)} + ${GLOW[1].toFixed(3)} * b.a);
  g *= auraBreath(uTime, phi);
  g += auraGrain(gl_FragCoord.xy);
  colour = vec4(b.rgb, 1.0) * clamp(g, 0.0, 1.0);
}
`;

const DOT_VERTEX = `${COMMON}
uniform float uRatio;
in vec4 aDot;
in float aSeed;
out vec4 vColour;
out float vRadius;

void main() {
  float phi = aDot.x;
  float give = blade(phi, 0.0).a;
  float reach = uR * (${AURA_REACH[0].toFixed(3)} + ${AURA_REACH[1].toFixed(3)} * give) * aDot.z;
  float through = auraThrough(aDot.y, aDot.z, uTime);
  float gone = auraGone(reach, through);
  float at = radians(phi + auraWander(uTime, aSeed, through));
  vec2 p = uCentre + vec2(-cos(at), sin(at)) * (uR + gone);
  vec3 c = blade(phi, floor(clamp(through * ${AURA_ROWS}.0, 0.0, ${AURA_ROWS - 0.001}))).rgb;
  float size = auraSize(aDot.w, through);
  float alpha = (0.3 + 0.7 * give) * auraFade(through);
  vRadius = size * uRatio;
  vColour = vec4(c, 1.0) * alpha;
  gl_Position = vec4(p / uView * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = vRadius * 2.0 + 2.0;
}
`;

const NAME_VERTEX = `${COMMON}
uniform float uRatio;
uniform vec4 uSlot[${AURA_SLOTS}];
uniform vec4 uInk[${AURA_SLOTS}];
in vec4 aName;
in float aSeed;
out vec4 vColour;
out float vRadius;

void main() {
  int i = int(aName.x + 0.5);
  // Where its name stands: degrees round the wheel, the rim's radius there, how far up it has come.
  vec4 slot = uSlot[i];
  vec4 ink = uInk[i];
  // Each dot comes up off the rim in its own time, straight out, and stops.
  float e = clamp(slot.z * 1.6 - aSeed * 0.6, 0.0, 1.0);
  e = 1.0 - (1.0 - e) * (1.0 - e) * (1.0 - e);
  float foot = slot.y * uRatio;
  float home = foot + aName.z * uRatio;
  float a = radians(slot.x) + aName.y * uRatio / home;
  vec2 out_ = vec2(-cos(a), sin(a));
  // It stirs where it stands, by less than its own width.
  vec2 stir = vec2(sin(uTime * 0.9 + aSeed * 37.0), cos(uTime * 0.7 + aSeed * 53.0)) * 0.28 * uRatio * step(0.0001, uTime);
  vec2 p = uCentre + out_ * mix(foot, home, e) + stir;
  // Under the horizon it is gone, as the wheel is.
  float up = smoothstep(0.0, 0.03, out_.y);
  float alpha = ink.a * e * up * (0.88 + 0.12 * sin(uTime * (0.6 + aSeed) + aSeed * 61.0));
  vRadius = aName.w * uRatio;
  vColour = vec4(ink.rgb, 1.0) * alpha;
  gl_Position = vec4(p / uView * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = alpha > 0.0 ? vRadius * 2.0 + 2.0 : 0.0;
}
`;

/** A round dot with an edge one pixel soft; one smaller than a pixel is as faint as it is small. lib/edge-aura.ts draws its dots with it. */
export const AURA_DOT_FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColour;
in float vRadius;
out vec4 colour;

void main() {
  float d = length(gl_PointCoord - 0.5) * (vRadius * 2.0 + 2.0);
  colour = vColour * clamp(vRadius + 0.5 - d, 0.0, 1.0) * min(1.0, vRadius * vRadius * 4.0);
}
`;

/** A name to set in dots: the place it takes, and the face it is read in. */
export interface AuraName {
  slot: number;
  text: string;
  weight: number;
  family: string;
}

export interface Aura {
  /** The picture of what the wheel gives off: AURA_COLUMNS by AURA_ROWS, four bytes each. */
  blades(texels: Uint8Array): void;
  /**
   * The names of one leaf, set again: their size in px, and how far over the rim their line
   * stands. An empty list takes them away.
   */
  names(half: 0 | 1, size: number, gap: number, list: readonly AuraName[]): void;
  /**
   * Where each name stands now, four numbers a slot: degrees round the wheel, the rim's
   * radius there in px, how far it has come up (0 to 1); and its colour, 0 to 1, with alpha.
   */
  stand(slots: Float32Array, inks: Float32Array): void;
  /** Where the wheel's centre is on the canvas, and its radius, in CSS px. */
  place(x: number, y: number, r: number): void;
  /** How far the wheel has turned under it, in degrees. */
  turn(degrees: number): void;
}

/** A program from its two shaders; null where the graphics card will not have them. */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram | null {
  const made = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

/** A number from 0 to 1 that is the same for the same n. */
export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function startAura(canvas: HTMLCanvasElement, signal: AbortSignal): Aura | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const glow = program(gl, GLOW_VERTEX, GLOW_FRAGMENT);
  const dots = program(gl, DOT_VERTEX, AURA_DOT_FRAGMENT);
  const named = program(gl, NAME_VERTEX, AURA_DOT_FRAGMENT);
  const picture = gl.createTexture();
  const buffer = gl.createBuffer();
  const array = gl.createVertexArray();
  if (!glow || !dots || !named || !picture || !buffer || !array) return null;
  /** The names' dots, a leaf at a time. */
  const halves = [0, 1].map(() => ({ buffer: gl.createBuffer(), array: gl.createVertexArray(), count: 0 }));
  const slots = new Float32Array(AURA_SLOTS * 4);
  const inks = new Float32Array(AURA_SLOTS * 4);
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

  /**
   * A name as dots: it is written large, laid under a grid, and each cell a letter covers
   * gets a dot as large as its share of the cell. Three numbers a dot: px along the line from
   * the middle of the name, px above the line, and its radius.
   */
  const read = (text: string, weight: number, family: string, size: number): number[] => {
    if (!pen || !text) return [];
    const k = NAME.read;
    const face = `${weight} ${size * k}px ${family}`;
    pen.font = face;
    const wide = pen.measureText(text).width;
    const [w, over, under] = [Math.ceil(wide) + 2 * k, Math.ceil(size * k * 1.05), Math.ceil(size * k * 0.32)];
    const h = over + under;
    pen.canvas.width = w;
    pen.canvas.height = h;
    pen.font = face;
    pen.textBaseline = 'alphabetic';
    pen.fillStyle = '#000';
    pen.fillText(text, k, over);
    const data = pen.getImageData(0, 0, w, h).data;
    const pitch = Math.max(NAME.pitch, size / NAME.rows);
    const cell = pitch * k;
    const out: number[] = [];
    for (let gy = 0; gy * cell < h; gy++) {
      for (let gx = 0; gx * cell < w; gx++) {
        const [x0, y0] = [Math.floor(gx * cell), Math.floor(gy * cell)];
        const [x1, y1] = [Math.min(w, Math.floor((gx + 1) * cell)), Math.min(h, Math.floor((gy + 1) * cell))];
        if (x1 <= x0 || y1 <= y0) continue;
        let sum = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += data[(y * w + x) * 4 + 3] ?? 0;
        const cover = sum / (255 * (x1 - x0) * (y1 - y0));
        if (cover < NAME.least) continue;
        out.push(((x0 + x1) / 2 - k - wide / 2) / k, (over - (y0 + y1) / 2) / k, pitch * NAME.fill * Math.sqrt(Math.min(1, cover * 1.25)));
      }
    }
    return out;
  };

  gl.bindTexture(gl.TEXTURE_2D, picture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, AURA_COLUMNS, AURA_ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(AURA_COLUMNS * AURA_ROWS * 4));

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = (): boolean => calm.matches || document.documentElement.dataset.motion === 'reduced';
  const began = performance.now();
  const at = { x: 0, y: 0, r: 0, turn: 0 };
  let count = 0;
  let built = 0;
  let frame = 0;
  let seen = true;

  /** The dots for a rim this long: where on it each leaves, when, how far it goes, how large it is. */
  const build = (): void => {
    count = Math.max(300, Math.min(6000, Math.round(Math.PI * at.r * AURA_DENSITY)));
    const dot = new Float32Array(count * 5);
    for (let n = 0; n < count; n++) {
      const far = 0.35 + 0.65 * hash(n * 3.1 + 2);
      dot.set([180 * hash(n * 1.7 + 1), hash(n * 5.3 + 3), far, AURA_DOT[0] + AURA_DOT[1] * hash(n * 7.9 + 4) ** 2, hash(n * 11.3 + 5)], n * 5);
    }
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, dot, gl.STATIC_DRAW);
    const [aDot, aSeed] = [gl.getAttribLocation(dots, 'aDot'), gl.getAttribLocation(dots, 'aSeed')];
    gl.enableVertexAttribArray(aDot);
    gl.vertexAttribPointer(aDot, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(aSeed);
    gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 20, 16);
    gl.bindVertexArray(null);
    built = at.r;
  };

  const draw = (): void => {
    frame = 0;
    if (signal.aborted || gl.isContextLost()) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (w === 0 || h === 0 || at.r <= 0) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (Math.abs(built - at.r) > at.r * 0.08) build();
    const t = still() ? 0 : (performance.now() - began) / 1000;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, picture);
    for (const p of [glow, dots, named]) {
      gl.useProgram(p);
      gl.uniform2f(gl.getUniformLocation(p, 'uView'), w, h);
      // The canvas counts down from its top; the card counts up from its foot.
      gl.uniform2f(gl.getUniformLocation(p, 'uCentre'), at.x * ratio, h - at.y * ratio);
      gl.uniform1f(gl.getUniformLocation(p, 'uR'), at.r * ratio);
      gl.uniform1f(gl.getUniformLocation(p, 'uTurn'), at.turn);
      gl.uniform1f(gl.getUniformLocation(p, 'uTime'), t);
      gl.uniform1i(gl.getUniformLocation(p, 'uBlades'), 0);
    }
    gl.useProgram(glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(dots);
    gl.uniform1f(gl.getUniformLocation(dots, 'uRatio'), ratio);
    gl.bindVertexArray(array);
    gl.drawArrays(gl.POINTS, 0, count);
    if (halves.some((half) => half.count)) {
      gl.useProgram(named);
      gl.uniform1f(gl.getUniformLocation(named, 'uRatio'), ratio);
      gl.uniform4fv(gl.getUniformLocation(named, 'uSlot'), slots);
      gl.uniform4fv(gl.getUniformLocation(named, 'uInk'), inks);
      for (const half of halves) {
        if (!half.count) continue;
        gl.bindVertexArray(half.array);
        gl.drawArrays(gl.POINTS, 0, half.count);
      }
    }
    gl.bindVertexArray(null);
    if (!still() && seen && !document.hidden) frame = requestAnimationFrame(draw);
  };

  const ask = (): void => {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(draw);
  };

  // It rests while it is out of the window.
  const watch = new IntersectionObserver((entries) => {
    seen = entries.some((e) => e.isIntersecting);
    if (seen) ask();
  });
  watch.observe(canvas);
  document.addEventListener('visibilitychange', ask, { signal });
  calm.addEventListener('change', ask, { signal });
  addEventListener('resize', ask, { signal, passive: true });
  signal.addEventListener('abort', () => {
    watch.disconnect();
    cancelAnimationFrame(frame);
  });

  return {
    blades(texels) {
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AURA_COLUMNS, AURA_ROWS, gl.RGBA, gl.UNSIGNED_BYTE, texels);
      ask();
    },
    names(which, size, gap, list) {
      const half = halves[which];
      if (!half) return;
      const dot: number[] = [];
      let n = which * 4099;
      for (const name of list) {
        const read_ = size > 0 ? read(name.text, name.weight, name.family, size) : [];
        for (let i = 0; i + 2 < read_.length; i += 3) dot.push(name.slot, read_[i] ?? 0, gap + (read_[i + 1] ?? 0), read_[i + 2] ?? 0, hash(n++ * 2.3 + 7));
      }
      half.count = dot.length / 5;
      gl.bindVertexArray(half.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, half.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dot), gl.STATIC_DRAW);
      const [aName, aSeed] = [gl.getAttribLocation(named, 'aName'), gl.getAttribLocation(named, 'aSeed')];
      gl.enableVertexAttribArray(aName);
      gl.vertexAttribPointer(aName, 4, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(aSeed);
      gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 20, 16);
      gl.bindVertexArray(null);
      ask();
    },
    stand(where, colours) {
      slots.set(where.subarray(0, slots.length));
      inks.set(colours.subarray(0, inks.length));
      ask();
    },
    place(x, y, r) {
      Object.assign(at, { x, y, r });
      ask();
    },
    turn(degrees) {
      at.turn = degrees;
      ask();
    },
  };
}
