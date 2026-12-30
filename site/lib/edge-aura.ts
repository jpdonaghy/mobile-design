/**
 * The light round a lit component, given off by the phone it is on (components/Room.astro).
 *
 * A phone's screen may draw a whole screen of real components with one of them lit and the
 * rest washed back. The phone's two side edges then give off the Color page's aura
 * (lib/color-aura.ts) along the stretch where the lit one stands: dots that grow as they leave
 * the edge, travel out, slow and thin away, and a soft light hugging the edge that breathes. It
 * lifts the lit one further off the rest, and says the rest is quiet on purpose.
 *
 * Both side edges are seeded with dots, each with its own place on the card's outline, round
 * corners included, and each leaves straight out from where it is. A soft window along the edge
 * says how much each stretch gives: the lit band, its ends feathered. When the band moves, the
 * old window fades as the new one comes up; no dot moves from one height to another. Round a
 * corner the edge gives less as it turns to face up or down. A tall band shows fewer of its dots,
 * so a long stretch never reads as a curtain.
 *
 * The band comes from the view's host: `data-lit="<top> <bottom> <left> <right>"`, shares of the
 * view's own box, top and bottom down from its top (left and right are not used yet). Without it
 * nothing is lit, and there is no light. The light comes up once the view is ready
 * (`data-aura-ready`) and has said where the lit one is.
 *
 * It is drawn on a canvas of its own behind the card, larger than the card by as far as the dots
 * reach, so it scrolls with the card. It rests out of the window and in a hidden tab, and stands
 * still for less motion. Where there is no graphics card there is none, and the page is whole
 * without it. `?edge=off` takes it away.
 */
import { AURA_DENSITY, AURA_DOT, AURA_DOT_FRAGMENT, AURA_GLOW_REACH, AURA_GLSL, AURA_REACH, hash } from './color-aura.ts';
import { linkPrograms } from './gl-programs.ts';
import { ringColours } from './particles.ts';

/**
 * The light, as shares of the card's width (the wheel's are shares of its radius): how far a dot
 * goes, and how far the soft light; how strong the light is at the edge, and how bright a dot is.
 * Where a stretch gives less, its dots and light reach less far, in the wheel's own proportion.
 */
const EDGE = { reach: 0.3, glowReach: 0.2, glow: 0.16, alpha: 0.55 } as const;
/** A lit band's ends are feathered over this share of the card's width, and over no more than this share of the band. */
const FEATHER = { width: 0.04, band: 0.3 } as const;
/** Round a corner, the edge gives all where it faces this far out, and none where it faces straight up or down. */
const CORNER = 0.85;
/** The light takes the colours of the dots this far either side, as a share of the card's width, so it reads as one light. */
const MIX = 0.14;
/**
 * The controls beside the card stand over the light: at their edge it changes over this many px,
 * and behind them the dots are this much fainter and the soft light this much (1: gone), so the
 * controls read cleanly and neither side of the card is left bare.
 */
const CLEAR = 4;
const KEEP = { dots: 0.5, light: 1 } as const;
/** A change to a band somewhere else, in ms: the old fades as the new comes up, in the time the wheel's aura changes in. */
const MS = 520;
/**
 * A band that overlaps the one lit is the same thing moved or grown: the window's ends slide to
 * it, from rest, with no overshoot, nearly there in half a second. A view that says a new band on
 * each frame while its scene arrives is followed smoothly, and never starts a fade per frame.
 */
const SLIDE = 9.5;
/**
 * A long band is no curtain. Each dot has a fixed rank, and shows while its rank is under its
 * band's share. A band up to `knee` of the card's width tall shows every dot; past that the dots
 * shown grow as its height to the power `grow` (the square root), so a band two thirds of a
 * screen tall carries a few times a short one's dots, not six. A dot whose rank the share crosses
 * fades over `soft` of the ranks. The rank under which dots show follows the band on a spring of
 * its own, softer than the band's (`ease`), so a dot takes a fifth of a second or more to come or
 * go and none blinks, however fast the band grows. The soft light falls a little with the share,
 * as the band moves: its power `light`.
 */
const THIN = { knee: 0.25, grow: 0.5, soft: 0.2, light: 0.3, ease: 5 } as const;
/** Bands at once: the one lit and those still fading. */
const BANDS = 4;
/** How far a dot wanders off its line, at most, as a share of the card's width (the wheel's 1.6 degrees). */
const WANDER = (1.6 * Math.PI) / 180;

/** A stretch that gives nothing reaches this share of one that gives all, as on the wheel. */
const REST = AURA_REACH[0] / (AURA_REACH[0] + AURA_REACH[1]);
const GLOW_REST = AURA_GLOW_REACH[0] / (AURA_GLOW_REACH[0] + AURA_GLOW_REACH[1]);
const COLOURS = 5;

const f = (n: number): string => n.toFixed(4);

const CARD = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uRatio;
// The card on the canvas, in px down from its top: left, top, width, height; and its corners' radius.
uniform vec4 uCard;
uniform float uRound;
`;

const COMMON = `${CARD}
// The bands, in px down from the card's top: top, bottom, how much it gives, how far its ends are feathered.
uniform vec4 uBand[${BANDS}];
// Each band's thinning: the rank under which its dots show, and how strong its light is.
uniform vec2 uThin[${BANDS}];
// A box it keeps out of, on the canvas in px: left, top, right, bottom.
uniform vec4 uClear;
uniform float uTime;
${AURA_GLSL}
// A band's window at this height, its ends feathered.
float window_(vec4 b, float y) {
  return b.z * smoothstep(b.x - b.w, b.x + b.w, y) * (1.0 - smoothstep(b.y - b.w, b.y + b.w, y));
}

// How much the edge gives at this height: how far its dots and light reach.
float lit(float y) {
  float g = 0.0;
  for (int i = 0; i < ${BANDS}; i++) g += window_(uBand[i], y);
  return min(g, 1.0);
}

// How much a dot of this rank shows at this height: a long band shows fewer.
float shown(float y, float rank) {
  float g = 0.0;
  for (int i = 0; i < ${BANDS}; i++) g += window_(uBand[i], y) * clamp((uThin[i].x - rank) / ${f(THIN.soft)}, 0.0, 1.0);
  return min(g, 1.0);
}

// How strong the soft light is at this height: a long band's is a little fainter.
float light(float y) {
  float g = 0.0;
  for (int i = 0; i < ${BANDS}; i++) g += window_(uBand[i], y) * uThin[i].y;
  return min(g, 1.0);
}

// Near the box it keeps out of it fades, and in it there is none.
float clear(vec2 p) {
  vec2 k = max(uClear.xy - p, p - uClear.zw);
  return smoothstep(0.0, ${f(CLEAR)}, length(max(k, 0.0)) + min(max(k.x, k.y), 0.0));
}

// Round a corner it gives less as it turns to face up or down.
float facing(vec2 n) {
  return smoothstep(0.0, ${f(CORNER)}, abs(n.x));
}

// One side's outline, from where it leaves the top to where it meets the foot.
float arc() {
  return 1.5707963 * uRound;
}
float straight() {
  return uCard.w - 2.0 * uRound;
}
`;

const DOT_VERTEX = `${COMMON}
uniform vec3 uColours[${COLOURS}];
// Its share of the way along its side, where in its journey it starts, how far it goes, its largest radius.
layout(location=0) in vec4 aDot;
// Its seed, its side (0 the left, 1 the right), its colour, its rank.
layout(location=1) in vec4 aMore;
out vec4 vColour;
out float vRadius;

void main() {
  float r = uRound;
  float u = aDot.x * (straight() + 2.0 * arc());
  // Where on the outline it leaves, and which way is out there.
  vec2 n;
  vec2 p;
  if (u < arc()) {
    float a = u / max(r, 0.001);
    n = vec2(-sin(a), -cos(a));
    p = vec2(r) + r * n;
  } else if (u < arc() + straight()) {
    n = vec2(-1.0, 0.0);
    p = vec2(0.0, r + u - arc());
  } else {
    float a = (u - arc() - straight()) / max(r, 0.001);
    n = vec2(-cos(a), sin(a));
    p = vec2(r, uCard.w - r) + r * n;
  }
  if (aMore.y > 0.5) {
    p.x = uCard.z - p.x;
    n.x = -n.x;
  }
  float give = lit(p.y) * facing(n);
  float show = shown(p.y, aMore.w) * facing(n);
  if (show < 0.002) {
    vColour = vec4(0.0);
    vRadius = 0.0;
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  float reach = uCard.z * ${f(EDGE.reach)} * (${f(REST)} + ${f(1 - REST)} * give) * aDot.z;
  float through = auraThrough(aDot.y, aDot.z, uTime);
  float gone = auraGone(reach, through);
  // It wanders off its line as far as it would round a wheel whose radius is the card's width.
  float aside = radians(auraWander(uTime, aMore.x, through)) * uCard.z;
  vec2 css = uCard.xy + p + n * gone + vec2(-n.y, n.x) * aside;
  vec2 at = css * uRatio;
  vRadius = auraSize(aDot.w, through) * uRatio;
  vColour = vec4(uColours[int(aMore.z + 0.5)], 1.0) * ${f(EDGE.alpha)} * show * auraFade(through) * (1.0 - ${f(KEEP.dots)} * (1.0 - clear(css)));
  gl_Position = vec4(at.x / uView.x * 2.0 - 1.0, 1.0 - at.y / uView.y * 2.0, 0.0, 1.0);
  gl_PointSize = vRadius * 2.0 + 2.0;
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
// The dots' colours, softly mixed along each side: a row a side.
uniform sampler2D uMix;
out vec4 colour;

void main() {
  vec2 q = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) / uRatio - uCard.xy;
  vec2 half_ = uCard.zw * 0.5;
  vec2 c = q - half_;
  vec2 k = abs(c) - (half_ - uRound);
  float d = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - uRound;
  // Never on the card, and none over its top or under its foot.
  if (d <= 0.0 || k.x <= 0.0) discard;
  float r = uRound;
  // The nearest place on the outline: its height, how far along its side, which way it faces.
  vec2 n;
  float y;
  float u;
  if (k.y > 0.0) {
    vec2 m = normalize(k);
    n = m * sign(c);
    y = half_.y + sign(c.y) * (half_.y - r + r * m.y);
    float a = atan(m.x, m.y);
    u = c.y < 0.0 ? a * r : arc() + straight() + (1.5707963 - a) * r;
  } else {
    n = vec2(sign(c.x), 0.0);
    y = q.y;
    u = arc() + y - r;
  }
  float give = lit(y) * facing(n);
  if (give < 0.002) discard;
  float reach = uCard.z * ${f(EDGE.glowReach)} * (${f(GLOW_REST)} + ${f(1 - GLOW_REST)} * give);
  float g = auraFall(d, reach);
  if (g <= 0.0) discard;
  g *= ${f(EDGE.glow)} * light(y) * facing(n);
  // Along the edge it breathes as the wheel's rim does, the card's width for the wheel's radius.
  g *= auraBreath(uTime, degrees(u / uCard.z));
  g += auraGrain(gl_FragCoord.xy);
  g *= 1.0 - ${f(KEEP.light)} * (1.0 - clear(q + uCard.xy));
  vec3 mixed = texture(uMix, vec2(u / (straight() + 2.0 * arc()), c.x < 0.0 ? 0.25 : 0.75)).rgb;
  colour = vec4(mixed, 1.0) * clamp(g, 0.0, 1.0);
}
`;

/**
 * The canvas stands over the card, so last of all whatever lies inside the card's outline is
 * taken away: a dot leaving the edge comes out from behind it. Across the outline as much is taken
 * as the card's own edge covers.
 */
const CUT_FRAGMENT = `${CARD}
out vec4 colour;

void main() {
  vec2 q = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) / uRatio - uCard.xy;
  vec2 half_ = uCard.zw * 0.5;
  vec2 k = abs(q - half_) - (half_ - uRound);
  float d = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - uRound;
  float inside = clamp(0.5 - d * uRatio, 0.0, 1.0);
  if (inside <= 0.0) discard;
  colour = vec4(inside);
}
`;

/** Eased in and out: slow away, slow to arrive. */
const inOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

/**
 * A lit band: its top and bottom as shares of the view's height, where they are going and how
 * fast; and how much it gives, on its way from one amount to another.
 */
interface Band {
  top: number;
  bottom: number;
  goTop: number;
  goBottom: number;
  vTop: number;
  vBottom: number;
  from: number;
  to: number;
  since: number;
  /** The rank under which its dots show, and how fast it is moving; NaN until first drawn. */
  thin: number;
  vThin: number;
}

const bandAt = ([top, bottom]: [number, number], from: number, since: number): Band => ({ top, bottom, goTop: top, goBottom: bottom, vTop: 0, vBottom: 0, from, to: 1, since, thin: Number.NaN, vThin: 0 });

/** One end of a band, a step of dt seconds nearer where it is going: a spring with critical damping. */
function slide(at: number, go: number, v: number, dt: number, stiff: number = SLIDE): [number, number] {
  const e = at - go;
  const c = v + stiff * e;
  const k = Math.exp(-stiff * dt);
  const [next, speed] = [go + (e + c * dt) * k, (v - stiff * c * dt) * k];
  return Math.abs(next - go) < 1e-5 && Math.abs(speed) < 1e-4 ? [go, 0] : [next, speed];
}

/**
 * The rank under which a band's dots show, for a share of them to be seen: those well under it
 * show whole, those within `soft` of it in part. A share of one shows every dot whole.
 */
function threshold(share: number): number {
  const s = THIN.soft;
  if (share >= 1) return 1 + s;
  if (share >= 1 - s / 2) return 1 + s - Math.sqrt(2 * s * (1 - share));
  if (share >= s / 2) return share + s / 2;
  return Math.sqrt(2 * s * Math.max(0, share));
}

/** Whether a band's ends are still on their way. */
const sliding = (b: Band): boolean => b.top !== b.goTop || b.bottom !== b.goBottom;

/** Any colour CSS can write, as three numbers from 0 to 1. */
let probe: CanvasRenderingContext2D | null | undefined;
function rgb(colour: string): [number, number, number] {
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!probe) return [0, 0, 0];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/** The band a host says is lit, as shares of its height; null when it says none. */
function litOf(view: HTMLElement): [number, number] | null {
  const said = (view.dataset.lit ?? '').trim().split(/\s+/).map(Number);
  const [top, bottom] = said;
  if (top === undefined || bottom === undefined || !Number.isFinite(top) || !Number.isFinite(bottom)) return null;
  const [t, b] = [Math.max(0, Math.min(1, top)), Math.max(0, Math.min(1, bottom))];
  return b > t ? [t, b] : null;
}

/**
 * Light the edges of a phone card round what its view has lit. The canvas stands in the card's
 * containing block, before the card; this places it. False where it cannot be drawn.
 */
export function startEdgeAura(canvas: HTMLCanvasElement, card: HTMLElement, view: HTMLElement, signal: AbortSignal, clear?: HTMLElement | null): boolean {
  const root = document.documentElement;
  if (signal.aborted || root.dataset.fxEdge === 'off') return false;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return false;
  const batch = linkPrograms(gl, [
    [GLOW_VERTEX, GLOW_FRAGMENT],
    [DOT_VERTEX, AURA_DOT_FRAGMENT],
    [GLOW_VERTEX, CUT_FRAGMENT],
  ]);
  if (!batch) return false;
  const [glow, dots, cut] = batch.programs;
  const mix = gl.createTexture();
  const buffer = gl.createBuffer();
  const array = gl.createVertexArray();
  const dispose = () => {
    batch.dispose();
    gl.deleteTexture(mix);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(array);
  };
  if (!glow || !dots || !cut || !mix || !buffer || !array) {
    dispose();
    return false;
  }
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  const where = (p: WebGLProgram, name: string): WebGLUniformLocation | null => {
    const key = `${p === glow ? 'g' : p === dots ? 'd' : 'c'}${name}`;
    if (!uniforms.has(key)) uniforms.set(key, gl.getUniformLocation(p, name));
    return uniforms.get(key) ?? null;
  };

  gl.bindTexture(gl.TEXTURE_2D, mix);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = (): boolean => calm.matches || root.dataset.motion === 'reduced';
  const began = performance.now();
  /** The card on the canvas, in CSS px; and where the view stands on it. */
  const at = { x: 0, y: 0, w: 0, h: 0, r: 0, viewTop: 0, viewH: 0 };
  /** The box it keeps out of, on the canvas in CSS px; far away when there is none. */
  const keep = [-1e5, -1e5, -1e5, -1e5];
  let bands: Band[] = [];
  let count = 0;
  let built = 0;
  /** Each side's dots by colour, a column for each stretch of it: what the light's mix is made from. */
  let tally: Float32Array = new Float32Array(0);
  let columns = 0;
  let colours: [number, number, number][] = [];
  let blendedAt = 0;
  let frame = 0;
  let last = 0;
  let seen = true;
  let cleared = true;

  /** The length of one side's outline, in CSS px. */
  const side = (): number => at.h - 2 * at.r + Math.PI * at.r;

  /** The dots for edges this long: where each leaves, when, how far it goes, how large it is, its colour. */
  const build = (): void => {
    const each = Math.max(60, Math.min(4000, Math.round(side() * AURA_DENSITY)));
    count = each * 2;
    const dot = new Float32Array(count * 8);
    columns = Math.max(8, Math.min(1024, Math.ceil(side() / 2)));
    tally = new Float32Array(2 * columns * COLOURS);
    for (let n = 0; n < count; n++) {
      const s = hash(n * 1.7 + 1);
      const right = n % 2;
      const colour = Math.min(COLOURS - 1, Math.floor(hash(n * 13.7 + 6) * COLOURS));
      dot.set([s, hash(n * 5.3 + 3), 0.35 + 0.65 * hash(n * 3.1 + 2), AURA_DOT[0] + AURA_DOT[1] * hash(n * 7.9 + 4) ** 2, hash(n * 11.3 + 5), right, colour, hash(n * 17.3 + 7)], n * 8);
      const column = Math.min(columns - 1, Math.floor(s * columns));
      tally[(right * columns + column) * COLOURS + colour] = (tally[(right * columns + column) * COLOURS + colour] ?? 0) + 1;
    }
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, dot, gl.STATIC_DRAW);
    // DOT_VERTEX assigns these locations so the geometry need not wait for linking.
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
    built = side();
    blend();
  };

  const spread = () => Math.max(1, (MIX * at.w * columns) / Math.max(1, side()));

  /** The light's colour along each side: the dots' colours near each stretch, mixed wide and soft. */
  const blend = (): void => {
    if (!columns || colours.length < COLOURS) return;
    const sigma = spread();
    const span = Math.ceil(sigma * 2.5);
    const weights = Array.from({ length: span * 2 + 1 }, (_, i) => Math.exp(-((i - span) ** 2) / (2 * sigma * sigma)));
    const texels = new Uint8Array(columns * 2 * 4);
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < columns; c++) {
        const sum = [0, 0, 0];
        let total = 0;
        for (let i = -span; i <= span; i++) {
          const from = c + i;
          if (from < 0 || from >= columns) continue;
          const w = weights[i + span] ?? 0;
          for (let k = 0; k < COLOURS; k++) {
            const n = (tally[(row * columns + from) * COLOURS + k] ?? 0) * w;
            const tone = colours[k] ?? [0, 0, 0];
            sum[0] = (sum[0] ?? 0) + tone[0] * n;
            sum[1] = (sum[1] ?? 0) + tone[1] * n;
            sum[2] = (sum[2] ?? 0) + tone[2] * n;
            total += n;
          }
        }
        texels.set([...sum.map((v) => Math.round((255 * v) / Math.max(total, 1e-6))), 255], (row * columns + c) * 4);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, mix);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels);
    blendedAt = sigma;
  };

  /** The five colours the site's dots take, as the page has them now. */
  const recolour = (): void => {
    const dark = (root.dataset.chromeTheme ?? root.dataset.theme) === 'dark';
    const rings = ringColours(dark);
    const next = Array.from({ length: COLOURS }, (_, i) => rgb(rings[i] ?? ''));
    // The page chrome can stay dark while the phone changes theme. Reuse
    // the exact texture when both the light's spread and its colours match.
    // A new dot distribution always rebuilds the texture in build().
    if (blendedAt === spread() && next.every((tone, i) => tone.every((v, j) => v === colours[i]?.[j]))) return;
    colours = next;
    blend();
    ask();
  };

  /** Where the card is, and the view on it; the canvas is set round the card, as far out as the dots go. */
  const place = (): void => {
    const [w, h] = [card.offsetWidth, card.offsetHeight];
    if (!w || !h) return;
    const reach = Math.ceil(w * (Math.max(EDGE.reach, EDGE.glowReach) + WANDER) + AURA_DOT[0] + AURA_DOT[1] + 2);
    Object.assign(canvas.style, { left: `${card.offsetLeft - reach}px`, top: `${card.offsetTop - reach}px`, width: `${w + 2 * reach}px`, height: `${h + 2 * reach}px` });
    const box = card.getBoundingClientRect();
    const screen = view.getBoundingClientRect();
    const scale = box.width / w || 1;
    const r = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
    Object.assign(at, { x: reach, y: reach, w, h, r: Math.min(r, w / 2, h / 2), viewTop: (screen.top - box.top) / scale, viewH: screen.height / scale });
    const out = clear?.getBoundingClientRect();
    if (out?.width && out.height) {
      const [x0, y0] = [box.left / scale - reach, box.top / scale - reach];
      keep.splice(0, 4, out.left / scale - x0, out.top / scale - y0, out.right / scale - x0, out.bottom / scale - y0);
    } else keep.splice(0, 4, -1e5, -1e5, -1e5, -1e5);
    if (!built || Math.abs(built - side()) > side() * 0.08) build();
    ask();
  };

  /** How much a band gives now; a change that has arrived is put to rest. */
  const amount = (band: Band, now: number): number => {
    if (!band.since) return band.to;
    const k = (now - band.since) / MS;
    if (k >= 1) {
      band.since = 0;
      band.from = band.to;
      return band.to;
    }
    return band.from + (band.to - band.from) * inOut(Math.max(0, k));
  };

  /**
   * What the view says is lit, once it is ready. A band over the one lit is that one moved: its
   * ends slide there. One somewhere else comes up as the old one fades.
   */
  const read = (): void => {
    const now = performance.now();
    const want = view.hasAttribute('data-aura-ready') ? litOf(view) : null;
    if (still()) {
      bands = want ? [bandAt(want, 1, 0)] : [];
      ask();
      return;
    }
    const lit = bands.find((b) => b.to > 0);
    if (want && lit && want[0] < lit.goBottom && lit.goTop < want[1]) {
      [lit.goTop, lit.goBottom] = want;
    } else {
      if (lit) {
        lit.from = amount(lit, now);
        lit.to = 0;
        lit.since = now;
      }
      if (want) bands.push(bandAt(want, 0, now));
    }
    // More than are drawn at once: the faintest go.
    if (bands.length > BANDS) bands = bands.sort((a, b) => amount(b, now) - amount(a, now)).slice(0, BANDS);
    ask();
  };

  const uBand = new Float32Array(BANDS * 4);
  const uThin = new Float32Array(BANDS * 2);
  const draw = (): void => {
    frame = 0;
    if (signal.aborted || gl.isContextLost()) return;
    const now = performance.now();
    // The ends of a band that is moving go a step nearer, by the time since the last frame.
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    for (const band of bands) {
      [band.top, band.vTop] = slide(band.top, band.goTop, band.vTop, dt);
      [band.bottom, band.vBottom] = slide(band.bottom, band.goBottom, band.vBottom, dt);
    }
    const given = bands.map((band) => amount(band, now));
    bands = bands.filter((band, i) => (given[i] ?? 0) > 0 || band.since !== 0 || band.to > 0);
    const shown = bands.map((band) => amount(band, now));
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (w === 0 || h === 0 || at.w === 0 || !count) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      cleared = false;
    }
    const moving = bands.some((band) => band.since !== 0 || sliding(band));
    if (!moving && !shown.some((g) => g > 0)) {
      // Nothing lit: the canvas is left empty, and nothing more is drawn until something is.
      if (!cleared) {
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        cleared = true;
      }
      return;
    }
    if (!batch.ready()) return;
    cleared = false;
    uBand.fill(0);
    uThin.fill(0);
    let [high, low] = [Infinity, -Infinity];
    bands.forEach((band, i) => {
      if (i >= BANDS) return;
      const [top, bottom] = [at.viewTop + band.top * at.viewH, at.viewTop + band.bottom * at.viewH];
      const feather = Math.max(0.5, Math.min(FEATHER.width * at.w, FEATHER.band * (bottom - top)));
      uBand.set([top, bottom, shown[i] ?? 0, feather], i * 4);
      // Its share of dots, from its height now; the rank they show under follows it softly.
      const share = Math.min(1, (THIN.knee * at.w) / Math.max(1e-3, bottom - top)) ** (1 - THIN.grow);
      const want = threshold(share);
      if (Number.isNaN(band.thin) || still()) [band.thin, band.vThin] = [want, 0];
      else [band.thin, band.vThin] = slide(band.thin, want, band.vThin, dt, THIN.ease);
      uThin.set([band.thin, share ** THIN.light], i * 2);
      high = Math.min(high, top - feather);
      low = Math.max(low, bottom + feather);
    });
    // Bands not in use are empty, with a feather, so the window over them is never undefined.
    for (let i = bands.length; i < BANDS; i++) uBand[i * 4 + 3] = 1;
    const t = still() ? 0 : (now - began) / 1000;
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const p of [glow, dots, cut]) {
      gl.useProgram(p);
      gl.uniform2f(where(p, 'uView'), w, h);
      gl.uniform1f(where(p, 'uRatio'), ratio);
      gl.uniform4f(where(p, 'uCard'), at.x, at.y, at.w, at.h);
      gl.uniform1f(where(p, 'uRound'), at.r);
      gl.uniform4fv(where(p, 'uBand'), uBand);
      gl.uniform2fv(where(p, 'uThin'), uThin);
      gl.uniform4f(where(p, 'uClear'), keep[0] ?? 0, keep[1] ?? 0, keep[2] ?? 0, keep[3] ?? 0);
      gl.uniform1f(where(p, 'uTime'), t);
    }
    // The light is worked out only over the rows it can reach.
    const reach = at.w * EDGE.glowReach + at.r;
    const [y0, y1] = [Math.max(0, Math.floor((at.y + high - reach) * ratio)), Math.min(h, Math.ceil((at.y + low + reach) * ratio))];
    if (y1 > y0) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, h - y1, w, y1 - y0);
      gl.useProgram(glow);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, mix);
      gl.uniform1i(where(glow, 'uMix'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
    }
    gl.useProgram(dots);
    gl.uniform3fv(where(dots, 'uColours'), new Float32Array(colours.flat()));
    gl.bindVertexArray(array);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.bindVertexArray(null);
    // Nothing is left on the card: the dots come out from behind its edge. Only a strip along each
    // side, as wide as the corners and a dot, and only over the rows the dots leave from, can have any.
    const edge = Math.ceil((at.r + AURA_DOT[0] + AURA_DOT[1] + 2) * ratio);
    const [c0, c1] = [Math.max(0, Math.floor((at.y + high - 4) * ratio)), Math.min(h, Math.ceil((at.y + low + 4) * ratio))];
    if (c1 > c0) {
      gl.useProgram(cut);
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      for (const x of [Math.floor(at.x * ratio), Math.ceil((at.x + at.w) * ratio) - edge]) {
        gl.scissor(x, h - c1, edge, c1 - c0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (seen && !document.hidden && (moving || !still())) frame = requestAnimationFrame(draw);
  };

  function ask(): void {
    if (frame || signal.aborted) return;
    // From rest the first step is a frame's, however long it rested.
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  // What is lit, and when the view is ready to say.
  const said = new MutationObserver(read);
  said.observe(view, { attributes: true, attributeFilter: ['data-lit', 'data-aura-ready'] });
  // The five colours follow the page's brightness and the owner's pick.
  const settings = new MutationObserver(recolour);
  settings.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-chrome-theme', 'data-dot-picked'] });
  const sized = new ResizeObserver(place);
  sized.observe(card);
  if (clear) sized.observe(clear);
  // It rests while it is out of the window.
  const watch = new IntersectionObserver((entries) => {
    seen = entries.some((e) => e.isIntersecting);
    if (seen) ask();
  });
  watch.observe(canvas);
  document.addEventListener('visibilitychange', ask, { signal });
  calm.addEventListener('change', ask, { signal });
  addEventListener('resize', place, { signal, passive: true });
  signal.addEventListener('abort', () => {
    said.disconnect();
    settings.disconnect();
    sized.disconnect();
    watch.disconnect();
    cancelAnimationFrame(frame);
    dispose();
  });

  place();
  recolour();
  read();
  return true;
}
