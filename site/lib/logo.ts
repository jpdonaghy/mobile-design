/**
 * Logo studies for the sandbox, drawn from numbers: no picture file and no font. Each mark
 * is the name's first letter and dots leaving it, smaller and further apart as they go: the
 * backdrop's word, down to one letter. The letter can be drawn four ways; see Form. Colours are custom properties (--logo-ink, --logo-1
 * to --logo-5), so a mark follows the theme it sits in. Demo only.
 *
 * Every function returns the inside of a 64 by 64 SVG.
 */

type Point = readonly [number, number];

/**
 * full: all five colours, for 48px and up. small: three columns or two rings of larger dots,
 * for under 48px. tiny: a few dots, for 16px, where a dot has to be two pixels wide to be a dot.
 */
export type Detail = 'full' | 'small' | 'tiny';

/**
 * How the letter is drawn. type: as the typeface draws it. open: the bar is gone, and two legs
 * and the top are left. dot: the bar is a dot, in the first of the five colours. cut: the bar
 * is a gap through a solid letter.
 */
export type Form = 'type' | 'open' | 'dot' | 'cut';

export interface MarkOptions {
  detail?: Detail;
  /** One colour: the dots take the ink. */
  plain?: boolean;
  form?: Form;
}

/** The form the studies are drawn in unless they are asked for another. */
export const FORM: Form = 'open';

/** A line of dots: how far from the letter it sits, the radius of its dots, and which colour it takes. */
type Ring = readonly [reach: number, radius: number, colour: number];

/** Where the letter sits in the box: its left, its top, how tall, and so how wide. */
export interface Seat {
  x: number;
  y: number;
  h: number;
  w: number;
}

const BOX = 64;
const MID = BOX / 2;
const INK = 'var(--logo-ink)';

/**
 * The capital A of the sandbox's bold face: twelve corners, read from the font once and
 * written here. Font units, y upwards. The hull is the same letter with the foot's notch
 * closed, from the top left, clockwise as the screen shows it: what a halo goes round.
 */
const OUTER: Point[] = [[561, 0], [711, 0], [441, 709], [281, 709], [9, 0], [155, 0], [214, 162], [502, 162]];
const COUNTER: Point[] = [[358, 556], [456, 288], [260, 288]];
const HULL: Point[] = [[281, 709], [441, 709], [711, 0], [9, 0]];
/**
 * The same letter, less literally. Open: the legs' inner edges carried up until they meet.
 * Dot: where the bar was, and as wide as a leg is thick. Cut: the top above the gap, and the
 * bar and the feet below it.
 */
const OPEN: Point[] = [[9, 0], [281, 709], [441, 709], [711, 0], [561, 0], [359, 531], [155, 0]];
const BAR_DOT = { at: [360, 232] as Point, radius: 74 };
const CUT_TOP: Point[] = [[281, 709], [441, 709], [582, 340], [140, 340]];
const CUT_FOOT: Point[] = [[9, 0], [112, 268], [610, 268], [711, 0], [561, 0], [502, 162], [214, 162], [155, 0]];
const LEFT = 9;
const WIDE = 702;
const TALL = 709;

const fix = (v: number): string => String(+v.toFixed(2));
const colour = (k: number, plain: boolean): string => (plain ? INK : `var(--logo-${k + 1})`);
const dot = (x: number, y: number, r: number, fill: string): string => `<circle cx="${fix(x)}" cy="${fix(y)}" r="${fix(r)}" fill="${fill}"/>`;

/** A seat for a letter this tall, its left at x, centred between the top and the bottom of the box. */
const seat = (x: number, h: number): Seat => ({ x, y: MID - h / 2, h, w: (h * WIDE) / TALL });
/** The same, centred from side to side as well. */
const middle = (h: number): Seat => seat(MID - (h * WIDE) / TALL / 2, h);

const place = ({ x, y, h }: Seat) => ([px, py]: Point): Point => [x + ((px - LEFT) * h) / TALL, y + ((TALL - py) * h) / TALL];
const line = (points: Point[]): string => `M${points.map(([x, y]) => `${fix(x)} ${fix(y)}`).join('L')}Z`;

function letter(at: Seat, form: Form, plain: boolean): string {
  const put = place(at);
  const shapes = { type: [OUTER, COUNTER], open: [OPEN], dot: [OPEN], cut: [CUT_TOP, CUT_FOOT] }[form];
  const ink = `<path fill-rule="evenodd" d="${shapes.map((shape) => line(shape.map(put))).join('')}" fill="${INK}"/>`;
  if (form !== 'dot') return ink;
  const [x, y] = put(BAR_DOT.at);
  return ink + dot(x, y, (BAR_DOT.radius * at.h) / TALL, colour(0, plain));
}

/**
 * Drift. One leg's outer edge, repeated sideways in dots: each column stands further off and
 * is smaller, and alternate columns sit between the rows. Every dot stays between the letter's
 * baseline and its top, so the mark keeps the two lines a line of type keeps.
 * `side` is 1 for dots leaving to the right, -1 to the left.
 */
function drift(at: Seat, side: 1 | -1, rows: number, columns: readonly Ring[], plain: boolean, between = true): string {
  const hull = HULL.map(place(at));
  const [top, foot] = side === 1 ? [hull[1], hull[2]] : [hull[0], hull[3]];
  if (!top || !foot) return '';
  const first = columns[0]?.[1] ?? 0;
  const from = top[1] + first;
  const pitch = rows > 1 ? (foot[1] - first - from) / (rows - 1) : 0;
  const edge = (y: number): number => top[0] + ((foot[0] - top[0]) * (y - top[1])) / (foot[1] - top[1]);
  let out = '';
  columns.forEach(([reach, radius, k], i) => {
    const odd = between && i % 2 === 1;
    for (let row = 0; row < rows - (odd ? 1 : 0); row++) {
      const y = rows > 1 ? from + (row + (odd ? 0.5 : 0)) * pitch : (top[1] + foot[1]) / 2;
      out += dot(edge(y) + side * reach, y, radius, colour(k, plain));
    }
  });
  return out;
}

/** The hull pushed outward by `reach`: straight along its sides, round at its corners. A closed, fine line from the top's middle. */
function pushed(hull: Point[], reach: number): Point[] {
  const n = hull.length;
  const at = (i: number): Point => hull[((i % n) + n) % n] ?? [MID, MID];
  // The hull runs clockwise on the screen, so its outward side is to the left of its direction.
  const out = (a: Point, b: Point): number => Math.atan2(-(b[0] - a[0]), b[1] - a[1]);
  const start = out(at(0), at(1));
  const points: Point[] = [[(at(0)[0] + at(1)[0]) / 2 + Math.cos(start) * reach, (at(0)[1] + at(1)[1]) / 2 + Math.sin(start) * reach]];
  for (let i = 1; i <= n; i++) {
    const corner = at(i);
    const a = out(at(i - 1), corner);
    let b = out(corner, at(i + 1));
    while (b < a) b += Math.PI * 2;
    const steps = Math.max(2, Math.ceil((b - a) / 0.02));
    for (let s = 0; s <= steps; s++) {
      const angle = a + ((b - a) * s) / steps;
      points.push([corner[0] + Math.cos(angle) * reach, corner[1] + Math.sin(angle) * reach]);
    }
  }
  points.push(points[0] ?? [MID, MID]);
  return points;
}

/** `count` points evenly spaced along a closed line; `turn` slides them on by that share of one space. */
function along(path: Point[], count: number, turn: number): Point[] {
  const far = [0];
  for (let i = 1; i < path.length; i++) {
    const [x1, y1] = path[i - 1] ?? [0, 0];
    const [x2, y2] = path[i] ?? [0, 0];
    far.push((far[i - 1] ?? 0) + Math.hypot(x2 - x1, y2 - y1));
  }
  const total = far[far.length - 1] ?? 0;
  const points: Point[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const d = ((k + turn) / count) * total;
    while (seg < path.length - 2 && (far[seg + 1] ?? 0) < d) seg++;
    const before = far[seg] ?? 0;
    const share = (d - before) / (((far[seg + 1] ?? before) - before) || 1);
    const [x1, y1] = path[seg] ?? [0, 0];
    const [x2, y2] = path[seg + 1] ?? [0, 0];
    points.push([x1 + (x2 - x1) * share, y1 + (y2 - y1) * share]);
  }
  return points;
}

/**
 * Halo. Rings of dots round the letter, each following its outline further out, so the halo
 * starts in the letter's shape and leaves round. Alternate rings sit between the last one's dots.
 */
function halo(at: Seat, rings: readonly Ring[], count: number, plain: boolean): string {
  const hull = HULL.map(place(at));
  let out = '';
  rings.forEach(([reach, radius, k], i) => {
    for (const [x, y] of along(pushed(hull, reach), count, i % 2 ? 0.5 : 0)) out += dot(x, y, radius, colour(k, plain));
  });
  return out;
}

/** What each mark is made of at each size. */
const SIDE: Record<Detail, { at: Seat; rows: number; columns: Ring[] }> = {
  full: { at: seat(3, 34), rows: 6, columns: [[5.6, 2.6, 0], [11.4, 2.1, 1], [16.3, 1.65, 2], [20.3, 1.25, 3], [23.4, 0.9, 4]] },
  small: { at: seat(3, 36), rows: 4, columns: [[6.6, 3.4, 0], [14.3, 2.6, 2], [20.4, 1.9, 4]] },
  tiny: { at: seat(2, 40), rows: 3, columns: [[8.6, 4.4, 0], [17.6, 3, 2]] },
};

const ROUND: Record<Detail, { at: Seat; count: number; rings: Ring[] }> = {
  full: { at: middle(24), count: 18, rings: [[4.9, 2.4, 0], [9.6, 1.95, 1], [13.5, 1.55, 2], [16.6, 1.15, 3], [18.9, 0.8, 4]] },
  small: { at: middle(28), count: 12, rings: [[7, 3.4, 0], [14.3, 2.3, 2]] },
  tiny: { at: middle(31), count: 10, rings: [[10.2, 4.3, 0]] },
};

/** The same seat, seen from the other side of the box. */
const mirror = ({ x, y, h, w }: Seat): Seat => ({ x: BOX - x - w, y, h, w });

/** Where the letter sits in each mark, drawn in full: for setting type beside it. */
export const SEATS = { left: SIDE.full.at, centre: ROUND.full.at, right: mirror(SIDE.full.at) } as const;

/** Left. The letter stands at the left and its right edge leaves in dots. */
export function left({ detail = 'full', plain = false, form = FORM }: MarkOptions = {}): string {
  const { at, rows, columns } = SIDE[detail];
  return drift(at, 1, rows, columns, plain) + letter(at, form, plain);
}

/** Right. The letter stands at the right and the dots trail it. */
export function right({ detail = 'full', plain = false, form = FORM }: MarkOptions = {}): string {
  const { at, rows, columns } = SIDE[detail];
  const there = mirror(at);
  return drift(there, -1, rows, columns, plain) + letter(there, form, plain);
}

/** Centre. The letter in the middle and its halo all the way round. */
export function centre({ detail = 'full', plain = false, form = FORM }: MarkOptions = {}): string {
  const { at, count, rings } = ROUND[detail];
  return halo(at, rings, count, plain) + letter(at, form, plain);
}

/** The mark as a whole SVG. With a label it is a picture with that name; without, it is decoration. */
export function svg(inner: string, size: number, label?: string): string {
  const name = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="demo-logo__mark" viewBox="0 0 ${BOX} ${BOX}" width="${size}" height="${size}" ${name}>${inner}</svg>`;
}
