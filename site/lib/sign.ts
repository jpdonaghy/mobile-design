/**
 * The name set in SignPainter, a brush script that comes with macOS, with one of several
 * treatments beside it. Demo only.
 *
 * The face is named, not loaded and not copied: the browser sets the word in the machine's
 * own copy. On a machine without it the word falls back to another cursive and the
 * treatments no longer fit its letter. What is written here from the face is measured from
 * it in Chrome at 1000px to the em: how far the word and its A reach, where its dash sits,
 * and a tracing of the A's left side.
 */

type Point = readonly [number, number];
/** A line beside the letter: how far from its side it runs, how thick it or its dots are, and which colour. */
type Line = readonly [reach: number, size: number, colour: number];
/** full: ten dots to a line. fine: twelve smaller ones, kept for comparison. small: for under 40px tall. */
export type Detail = 'full' | 'fine' | 'small';
/**
 * What goes with the word.
 * dots: lines of dots beside the A. lines: the same lines, drawn through. bare: nothing.
 * initial: the A in a colour. shade: the word again behind itself, down and to the left, as
 * a sign painter shades a letter. under: a brush stroke beneath. disc: a circle behind the
 * A. ground: the word in white on a panel of the colour.
 */
export type Treatment = 'dots' | 'lines' | 'bare' | 'initial' | 'shade' | 'under' | 'disc' | 'ground';

/**
 * How closely the lines keep to the letter's side. traced: every corner of it. smooth: its
 * hollows filled first and the line evened out. smoother: more of both.
 */
export type Flow = 'traced' | 'smooth' | 'smoother';

export interface SignOptions {
  treatment?: Treatment;
  detail?: Detail;
  /** One colour: the dots or the lines take the ink. The other treatments are nothing without their colour, and keep it. */
  plain?: boolean;
  /** For the lines. */
  flow?: Flow;
  /** Which of the five colours a treatment of one colour takes, from 0. */
  tone?: number;
  /** The first letter alone, as a mark. */
  alone?: boolean;
  /**
   * For a line of type: the word is lowered to stand on the line's baseline, and takes no
   * height in the line, so it can be taller than the type without moving it.
   */
  seated?: boolean;
}

const FACE = "'SignPainter', cursive";
const EM = 1000;
const INK = 'var(--logo-ink)';
/** Where the ink ends to the right and below the baseline, for the word and for its A. */
const WORD = { right: 1604, below: 21 };
const LETTER = { right: 468, below: 14 };
/** The top of the A, and the bottom of its left foot. Units have y upwards from the baseline. */
const TOP = 632;
const FOOT = -9;
/**
 * The A's left side, traced from its top to its foot: where its ink ends on the left at each
 * height, kept to the fifteen points that hold the shape to within 2.5 units. Down the
 * brush's long stroke, out along the top of the bar to its tip, back under it, and down the
 * leg to the foot.
 */
const SIDE: Point[] = [
  [417, 629], [406, 625], [374, 598], [324, 547], [271, 485], [171, 350], [80, 205], [17, 201],
  [18, 190], [26, 176], [52, 154], [24, 96], [11, 48], [13, 8], [26, -9],
];

/** The lines of dots, nearest the letter first. */
const TRAIL: Record<Detail, { count: number; lines: Line[] }> = {
  full: { count: 10, lines: [[49, 28, 0], [107, 23, 1], [157, 18.5, 2], [198, 14.5, 3], [231, 10.5, 4]] },
  fine: { count: 12, lines: [[43, 23, 0], [91, 19, 1], [132, 15.5, 2], [167, 12.5, 3], [196, 9.5, 4]] },
  small: { count: 5, lines: [[72, 44, 0], [160, 35, 2], [232, 25, 4]] },
};

const fix = (v: number): string => String(+v.toFixed(1));

/** A traced line with a point every few units along it. */
function close(line: Point[], step = 3): Point[] {
  const out: Point[] = [];
  let from = line[0];
  if (!from) return out;
  out.push(from);
  for (const to of line.slice(1)) {
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
    for (let i = 1; i <= steps; i++) out.push([from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
    from = to;
  }
  return out;
}

/**
 * The line that runs beside the letter, everywhere this far from its side: at each height,
 * the leftmost place that is within reach of the traced side. So it follows the stroke, goes
 * out round the tip of the bar, and comes back in under it.
 */
function beside(side: Point[], reach: number, top: number, bottom: number): Point[] {
  const out: Point[] = [];
  const steps = Math.ceil((top - bottom) / 2);
  for (let i = 0; i <= steps; i++) {
    const y = top - ((top - bottom) * i) / steps;
    let x = Infinity;
    for (const [sx, sy] of side) {
      const off = y - sy;
      if (Math.abs(off) <= reach) x = Math.min(x, sx - Math.sqrt(reach * reach - off * off));
    }
    if (x < Infinity) out.push([x, y]);
  }
  return out;
}

/**
 * The line beside the letter with the hollows of its side filled first: a circle of this
 * radius is rolled along the side, and where it cannot reach in, the line passes over. It is
 * the line this far out and the radius more, brought back in by the radius, so it is nowhere
 * nearer the letter than its reach.
 */
function rolled(side: Point[], reach: number, roll: number, top: number, bottom: number): Point[] {
  if (roll <= 0) return beside(side, reach, top, bottom);
  const far = beside(side, reach + roll, top + roll, bottom - roll);
  const out: Point[] = [];
  const steps = Math.ceil((top - bottom) / 2);
  for (let i = 0; i <= steps; i++) {
    const y = top - ((top - bottom) * i) / steps;
    let x = -Infinity;
    for (const [fx, fy] of far) {
      const off = y - fy;
      if (Math.abs(off) <= roll) x = Math.max(x, fx + Math.sqrt(roll * roll - off * off));
    }
    if (x > -Infinity) out.push([x, y]);
  }
  return out;
}

/** The same line with its points a fixed distance apart along it. */
function paced(line: Point[], step = 4): Point[] {
  let from = line[0];
  if (!from) return [];
  const out: Point[] = [from];
  let need = step;
  for (const to of line.slice(1)) {
    let [x, y] = from;
    let left = Math.hypot(to[0] - x, to[1] - y);
    while (left >= need) {
      const t = need / left;
      x += (to[0] - x) * t;
      y += (to[1] - y) * t;
      out.push([x, y]);
      left -= need;
      need = step;
    }
    need -= left;
    from = to;
  }
  out.push(from);
  return out;
}

/** Each point moved to the middle of those within `over` points of it along the line. The ends stay. */
function evened(line: Point[], over: number): Point[] {
  return line.map((point, i): Point => {
    const k = Math.min(over, i, line.length - 1 - i);
    let x = 0;
    let y = 0;
    for (let j = i - k; j <= i + k; j++) {
      const near = line[j] ?? point;
      x += near[0];
      y += near[1];
    }
    return [x / (2 * k + 1), y / (2 * k + 1)];
  });
}

/**
 * A line smoothed without coming nearer the letter: evened out, pushed back out to where it
 * was wherever that brought it nearer, and again until it settles. The line given has its
 * points at even heights, as beside() and rolled() make them.
 */
function eased(line: Point[], over: number): Point[] {
  const first = line[0];
  const last = line[line.length - 1];
  if (over <= 0 || !first || !last || line.length < 3) return line;
  const top = first[1];
  const bottom = last[1];
  /** Where the line was at a height. */
  const was = (y: number): number => {
    const t = ((top - y) / (top - bottom)) * (line.length - 1);
    const i = Math.max(0, Math.min(line.length - 2, Math.floor(t)));
    const a = line[i] ?? first;
    const b = line[i + 1] ?? last;
    return a[0] + (b[0] - a[0]) * (t - i);
  };
  let now = line;
  for (let round = 0; round < 30; round++) now = evened(paced(now), over).map(([x, y]): Point => [Math.min(x, was(y)), y]);
  return evened(paced(now), 2);
}

/** A line without the points it can do without: none left out was further than `slack` from the line that remains. */
function thinned(line: Point[], slack = 0.4): Point[] {
  if (line.length < 3) return line;
  const keep = new Set<number>([0, line.length - 1]);
  const spans: [number, number][] = [[0, line.length - 1]];
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [from, to] = span;
    const a = line[from];
    const b = line[to];
    if (!a || !b) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let worst = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const point = line[i];
      if (!point) continue;
      const off = Math.abs((b[0] - a[0]) * (a[1] - point[1]) - (a[0] - point[0]) * (b[1] - a[1])) / length;
      if (off > worst) {
        worst = off;
        at = i;
      }
    }
    if (worst > slack && at > 0) {
      keep.add(at);
      spans.push([from, at], [at, to]);
    }
  }
  return line.filter((_, i) => keep.has(i));
}

/** Points the same distance apart along a line, from its start to its end; or one fewer, each half a step further on. */
function spaced(line: Point[], count: number, between: boolean): Point[] {
  const out: Point[] = [];
  let last = line[0];
  if (!last) return out;
  /** How far along the line each of its points is. */
  const far: number[] = [];
  let run = 0;
  for (const point of line) {
    run += Math.hypot(point[0] - last[0], point[1] - last[1]);
    far.push(run);
    last = point;
  }
  let j = 1;
  for (let i = 0; i < count - (between ? 1 : 0); i++) {
    const want = ((i + (between ? 0.5 : 0)) * run) / (count - 1);
    while (j < line.length - 1 && (far[j] ?? run) < want) j++;
    const a = line[j - 1] ?? last;
    const b = line[j] ?? a;
    const start = far[j - 1] ?? 0;
    const length = (far[j] ?? start) - start;
    const t = length > 0 ? (want - start) / length : 0;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

interface Dot { x: number; y: number; radius: number; colour: number }

/**
 * The dots of one detail: each line runs beside the traced side from the A's top to its
 * foot, with its dots evenly along it, and every other line's dots sit between its
 * neighbours'.
 */
function trail(detail: Detail): Dot[] {
  const { count, lines } = TRAIL[detail];
  const side = close(SIDE);
  const lead = lines[0]?.[1] ?? 0;
  return lines.flatMap(([reach, radius, colour], i) =>
    spaced(beside(side, reach, TOP - lead, FOOT + lead), count, i % 2 === 1).map(([x, y]) => ({ x, y, radius, colour })),
  );
}

const DOTS: Record<Detail, Dot[]> = { full: trail('full'), fine: trail('fine'), small: trail('small') };

/** The same lines drawn through, each a little shorter than the one before it, so that together they taper away from the letter. */
const STROKES: Record<'full' | 'small', readonly (readonly [...Line, cut: number])[]> = {
  full: [[40, 30, 0, 0], [88, 25, 1, 0.08], [130, 20, 2, 0.16], [166, 16, 3, 0.24], [196, 12, 4, 0.32]],
  small: [[62, 44, 0, 0], [142, 34, 2, 0.14], [206, 24, 4, 0.28]],
};

/** For each flow: the radius of the circle rolled along the side, and over how many points, four units apart, the line is evened out. */
const FLOW: Record<Flow, { roll: number; ease: number }> = {
  traced: { roll: 0, ease: 0 },
  smooth: { roll: 200, ease: 8 },
  smoother: { roll: 320, ease: 14 },
};

/** The circle behind the A: its centre, in units with y upwards, and its radius. It tops out where the A does. */
const HALO = { x: 228, y: 376, radius: 258 };
/** How far down and to the left the shade is thrown. */
const SHADE = { full: 22, small: 36 };
/**
 * The face's own dash, to be drawn out into a stroke under the word: where its ink is at
 * 1000px. Stretching a glyph is not good type, but it is a brush's mark and nothing drawn
 * here by hand would be.
 */
const DASH = { left: 44, right: 451, middle: 240, thick: 79 };
const UNDER = { from: 40, to: 1570, below: 124, thick: 66, lone: { from: 20, to: 480 } };
/** The panel behind the word: how far past the word's ink it goes to the sides, and above and below, and how round its corners are as a share of its height. */
const PANEL = { beside: 132, over: 112, round: 0.2 };
const PAPER = '#ffffff';

/** What a treatment adds: what is drawn behind the word, a colour for the first letter, and how far it reaches past the word's own box. */
interface Parts { back?: string; first?: string; ink?: string; left?: number; right?: number; up?: number; down?: number }

const colour = (k: number, plain: boolean): string => (plain ? INK : `var(--logo-${k + 1})`);
/**
 * How the face is set, said in full on every word: the logo is put inside other type (a
 * bold header title, say), and must not take that type's weight, slant or tracking.
 */
const SET = `font-family="${FACE}" font-size="${EM}" font-weight="400" font-style="normal" letter-spacing="0"`;
const letters = (word: string, fill: string, more = ''): string => `<text x="0" y="0" ${SET} fill="${fill}"${more}>${word}</text>`;
const path = (line: Point[]): string => line.map(([x, y], i) => `${i ? 'L' : 'M'}${fix(x)} ${fix(-y)}`).join('');

interface Stroke { d: string; thick: number; colour: number; left: number }
const DRAWN = new Map<string, Stroke[]>();

/** The lines of one size and flow, drawn once: each runs beside the side from the A's top to its foot, less what its taper takes off. */
function strokes(small: boolean, flow: Flow): Stroke[] {
  const key = `${small}:${flow}`;
  const had = DRAWN.get(key);
  if (had) return had;
  const set = STROKES[small ? 'small' : 'full'];
  const side = close(SIDE);
  const lead = (set[0]?.[1] ?? 0) / 2;
  const { roll, ease } = FLOW[flow];
  const made = set.map(([reach, thick, colour, cut]): Stroke => {
    const whole = paced(eased(rolled(side, reach, roll, TOP - lead, FOOT + lead), ease));
    const line = thinned(whole.slice(Math.round(whole.length * cut * 0.4), Math.round(whole.length * (1 - cut))));
    return { d: path(line), thick, colour, left: Math.min(...line.map(([x]) => x - thick / 2)) };
  });
  DRAWN.set(key, made);
  return made;
}

function parts(treatment: Treatment, detail: Detail, plain: boolean, tone: number, flow: Flow, word: string): Parts {
  const small = detail === 'small';
  switch (treatment) {
    case 'dots': {
      const dots = DOTS[detail];
      return {
        back: dots.map((dot) => `<circle cx="${fix(dot.x)}" cy="${fix(-dot.y)}" r="${fix(dot.radius)}" fill="${colour(dot.colour, plain)}"/>`).join(''),
        left: Math.min(0, ...dots.map((dot) => dot.x - dot.radius)),
      };
    }
    case 'lines': {
      const set = strokes(small, flow);
      return {
        back: set
          .map((line) => `<path d="${line.d}" fill="none" stroke="${colour(line.colour, plain)}" stroke-width="${line.thick}" stroke-linecap="round" stroke-linejoin="round"/>`)
          .join(''),
        left: Math.min(0, ...set.map((line) => line.left)),
      };
    }
    case 'initial':
      return { first: colour(tone, false) };
    case 'shade': {
      const by = SHADE[small ? 'small' : 'full'];
      return { back: `<g transform="translate(${-by} ${by})">${letters(word, colour(tone, false))}</g>`, left: -4 - by, down: by };
    }
    case 'under': {
      const { from, to } = word === 'A' ? UNDER.lone : UNDER;
      const sx = (to - from) / (DASH.right - DASH.left);
      const sy = (UNDER.thick * (small ? 1.5 : 1)) / DASH.thick;
      const below = UNDER.below + (small ? 20 : 0);
      return {
        back: `<g transform="translate(${fix(from - DASH.left * sx)} ${fix(below + DASH.middle * sy)}) scale(${+sx.toFixed(3)} ${+sy.toFixed(3)})">${letters('—', colour(tone, false))}</g>`,
        down: below + (UNDER.thick * (small ? 1.5 : 1)) / 2,
      };
    }
    case 'disc':
      return { back: `<circle cx="${HALO.x}" cy="${-HALO.y}" r="${HALO.radius}" fill="${colour(tone, false)}"/>`, left: HALO.x - HALO.radius };
    case 'ground': {
      const ink = word === 'A' ? LETTER : WORD;
      const tall = TOP + ink.below + 2 * PANEL.over;
      // The letter alone sits in a square, as an app's icon does.
      const wide = word === 'A' ? tall : ink.right + 4 + 2 * PANEL.beside;
      const x = (ink.right - 4 - wide) / 2;
      return {
        back: `<rect x="${fix(x)}" y="${-TOP - PANEL.over}" width="${fix(wide)}" height="${tall}" rx="${fix(tall * PANEL.round)}" fill="${colour(tone, false)}"/>`,
        ink: PAPER,
        left: x,
        right: x + wide - ink.right,
        up: PANEL.over,
        down: ink.below + PANEL.over,
      };
    }
    default:
      return {};
  }
}

/**
 * The name, or its first letter, with a treatment, as a whole SVG. The height is that of
 * the word in its own box, so two treatments at one height set the word at one size; a
 * treatment that reaches below the word makes the picture that much taller. With a label it
 * is a picture with that name; without, it is decoration.
 */
export function sign(height: number, { treatment = 'dots', detail = 'full', plain = false, flow = 'smooth', tone = 0, alone = false, seated = false }: SignOptions = {}, label?: string): string {
  const word = alone ? 'A' : 'Aura';
  const { back = '', first, ink: fill = INK, left = 0, right = 0, up = 0, down = 0 } = parts(treatment, detail, plain, tone, flow, word);
  const ink = alone ? LETTER : WORD;
  const pad = 14;
  const x0 = Math.min(-4, left) - pad;
  const y0 = -TOP - up - pad;
  const wide = ink.right + right + pad - x0;
  const tall = Math.max(ink.below, down) + pad - y0;
  const scale = height / (TOP + ink.below + 2 * pad);
  const name = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  const px = (v: number): string => `${+(v * scale).toFixed(2)}px`;
  const seat = seated ? ` style="vertical-align:-${px(tall + y0)};margin-block-start:-${px(tall)}"` : '';
  const text = first
    ? `<text x="0" y="0" ${SET}><tspan fill="${first}">A</tspan>${alone ? '' : `<tspan fill="${INK}">ura</tspan>`}</text>`
    : letters(word, fill);
  // The word is Latin script whichever way the page reads: on a right-to-left page it would otherwise be set leftwards from its start.
  return `<svg class="demo-logo__mark demo-logo__script" direction="ltr" viewBox="${fix(x0)} ${fix(y0)} ${fix(wide)} ${fix(tall)}" width="${fix(wide * scale)}" height="${fix(tall * scale)}"${seat} ${name}>${back}${text}</svg>`;
}
