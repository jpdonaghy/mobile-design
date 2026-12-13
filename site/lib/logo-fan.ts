/**
 * The logo, with no letter in it: a fan of dots. The owner's pick is an
 * abstract mark, a fan of coloured dots from 9 to 12 on the clock. The dots stand round a pivot at
 * the foot of the box's right side, and fan from nine o'clock up to twelve. Six ways of
 * drawing it; see Fan. Colours are the logo's custom properties (--logo-ink, --logo-1 to
 * --logo-5), so a mark follows the ground it is on.
 *
 * Every dot knows how far round from twelve it stands (--turn), and the drawing knows where
 * its pivot is (--fan-x, --fan-y), so a page can open the fan from closed.
 */

/**
 * even: five spokes, every dot the same. bloom: the dots grow as they leave the pivot.
 * leaving: they shrink and part as they leave it, as the backdrop's dots leave the word.
 * ramps: each spoke steps through its own colour's ramp. hours: four spokes, on the hours
 * from nine to twelve, with a dot at the pivot. arcs: the colours run round, a ring each.
 */
export type Fan = 'even' | 'bloom' | 'leaving' | 'ramps' | 'hours' | 'arcs';

/** full: 40px and up. small: under 40px, fewer and larger dots. tiny: 16px, five or six dots. */
export type Detail = 'full' | 'small' | 'tiny';

export interface FanOptions {
  detail?: Detail;
  /** One colour: every dot takes the ink. */
  plain?: boolean;
}

export const FANS: readonly Fan[] = ['even', 'bloom', 'leaving', 'ramps', 'hours', 'arcs'];

/**
 * The one in use, in the header. The owner approved bloom there.
 */
export const LOGO: Fan = 'bloom';

/** The ramps the five colours are steps of, in the logo's order. */
export const RAMPS = ['blue', 'red', 'amber', 'green', 'cool-neutral'] as const;
/** How many steps of a ramp a spoke runs through. */
export const STEPS = 4;

const BOX = 64;
/** The air left round the dots. */
const PAD = 4;
const INK = 'var(--logo-ink)';

/** A dot before it is fitted to the box: from the pivot, x to the left and y upwards. */
interface Dot {
  /** Degrees round from nine o'clock towards twelve. */
  at: number;
  /** How far from the pivot. */
  out: number;
  r: number;
  fill: string;
}

const colour = (index: number): string => `var(--logo-${index + 1})`;
/** A step of a colour's ramp, the first nearest the pivot. The page says which steps (--fan-<ramp>-<n>). */
const step = (index: number, n: number): string => `var(--fan-${RAMPS[index]}-${n + 1})`;

/** Angles spread evenly from nine to twelve, both ends included. */
const spread = (count: number): number[] => Array.from({ length: count }, (_, i) => (count === 1 ? 45 : (90 * i) / (count - 1)));

/** Which of the five colours a fan of fewer spokes takes. */
const PICK: Record<number, number[]> = { 3: [0, 1, 2], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4] };

/** Spokes: each a colour, each with the same dots at the same distances. */
function spokes(count: number, rows: readonly (readonly [out: number, r: number])[], fill: (spoke: number, row: number) => string): Dot[] {
  const picked = PICK[count] ?? [];
  return spread(count).flatMap((at, s) => rows.map(([out, r], row) => ({ at, out, r, fill: fill(picked[s] ?? s, row) })));
}

/** Dots that grow as they go: each a share of its distance wide, each distance a multiple of the last. */
function growing(from: number, share: number, ratio: number, count: number): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const out = from * ratio ** i;
    return [out, out * share];
  });
}

const DRAWN: Record<Fan, Record<Detail, () => Dot[]>> = {
  even: {
    full: () => spokes(5, [[22, 3], [32.5, 3], [43, 3], [53.5, 3]], colour),
    small: () => spokes(5, [[26, 4.3], [39, 4.3], [52, 4.3]], colour),
    tiny: () => spokes(3, [[24, 8], [48, 8]], colour),
  },
  bloom: {
    full: () => spokes(5, growing(15, 0.142, 1.47, 4), colour),
    small: () => spokes(5, growing(20, 0.155, 1.52, 3), colour),
    tiny: () => spokes(3, growing(18, 0.3, 2.1, 2), colour),
  },
  leaving: {
    full: () => spokes(5, [[24, 4], [35, 3.1], [46.5, 2.3], [58.5, 1.6]], colour),
    small: () => spokes(5, [[27, 4.7], [40, 3.6], [53.5, 2.6]], colour),
    tiny: () => spokes(3, [[25, 8.5], [49, 5.5]], colour),
  },
  ramps: {
    full: () => spokes(5, [[22, 3.2], [32.5, 3.2], [43, 3.2], [53.5, 3.2]], step),
    small: () => spokes(5, [[26, 4.3], [39, 4.3], [52, 4.3]], (s, row) => step(s, row === 0 ? 0 : row + 1)),
    tiny: () => spokes(3, [[24, 8], [48, 8]], (s, row) => step(s, row === 0 ? 1 : 3)),
  },
  hours: {
    full: () => [...spokes(4, [[22, 4.8], [37, 4.8], [52, 4.8]], colour), { at: 45, out: 0, r: 4.8, fill: colour(4) }],
    small: () => [...spokes(4, [[25, 5.6], [45, 5.6]], colour), { at: 45, out: 0, r: 5.6, fill: colour(4) }],
    tiny: () => [...spokes(4, [[44, 8.6]], colour), { at: 45, out: 0, r: 8.6, fill: colour(4) }],
  },
  arcs: {
    full: () => rings([14, 25, 36, 47, 58], 2.8, 8.5, [0, 1, 2, 3, 4]),
    small: () => rings([20, 36, 52], 4.2, 12, [0, 1, 2]),
    tiny: () => rings([24, 50], 8, 19, [0, 2]),
  },
};

/** Rings: each a colour, each with as many dots as keep them about one distance apart along it. */
function rings(outs: readonly number[], r: number, apart: number, colours: readonly number[]): Dot[] {
  return outs.flatMap((out, ring) => spread(1 + Math.round((out * Math.PI) / 2 / apart)).map((at) => ({ at, out, r, fill: colour(colours[ring] ?? ring) })));
}

const fix = (n: number): string => n.toFixed(2).replace(/\.?0+$/, '');

/** The inside of a 64 by 64 drawing, and where its pivot is. */
function drawn(fan: Fan, { detail = 'full', plain = false }: FanOptions): { inner: string; x: number; y: number } {
  const dots = DRAWN[fan][detail]().map((dot) => {
    const angle = (dot.at * Math.PI) / 180;
    return { ...dot, x: -dot.out * Math.cos(angle), y: -dot.out * Math.sin(angle) };
  });
  // Fitted: the dots' own box, scaled to the drawing less its air, and centred in it.
  const left = Math.min(...dots.map((d) => d.x - d.r));
  const right = Math.max(...dots.map((d) => d.x + d.r));
  const top = Math.min(...dots.map((d) => d.y - d.r));
  const bottom = Math.max(...dots.map((d) => d.y + d.r));
  const scale = (BOX - 2 * PAD) / Math.max(right - left, bottom - top);
  const x = BOX / 2 - ((left + right) / 2) * scale;
  const y = BOX / 2 - ((top + bottom) / 2) * scale;
  const inner = dots
    .map((d) => {
      const turn = d.out === 0 ? 0 : 90 - d.at;
      return `<circle cx="${fix(x + d.x * scale)}" cy="${fix(y + d.y * scale)}" r="${fix(d.r * scale)}" fill="${plain ? INK : d.fill}" style="--turn:${fix(turn)}deg"/>`;
    })
    .join('');
  return { inner, x, y };
}

/** The mark as a drawing of a given size. Named when it stands for the name, hidden when a name is beside it. */
export function fan(kind: Fan, size: number, options: FanOptions = {}, label?: string): string {
  const { inner, x, y } = drawn(kind, options);
  const name = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="demo-logo__mark fan-mark" viewBox="0 0 ${BOX} ${BOX}" width="${size}" height="${size}" style="--fan-x:${fix(x)}px;--fan-y:${fix(y)}px" ${name}>${inner}</svg>`;
}

/** The detail a size is drawn with. */
export const detailFor = (size: number): Detail => (size >= 40 ? 'full' : size >= 20 ? 'small' : 'tiny');
