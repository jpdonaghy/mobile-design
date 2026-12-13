/**
 * Demo only: a third backdrop for a page, a black hole and its event horizon, drawn on the
 * graphics card in the house's dots, those of the word's backdrop at home (lib/dots.ts). The
 * study at lab/blackhole shows it behind a page.
 *
 * What is drawn is what the light does. The hole is the one place with no dots: a dark disc,
 * the shadow, whose edge is where light that comes too close is taken in. A wide disc of matter
 * orbits it. The eye is near the disc, a little above it and just outside its edge, and looks
 * past the hole: the hole sits high at the right, and the part of the disc nearest the eye
 * sweeps down and left across the whole window, thinner and thinner, to a point near the lower
 * left corner. Each dot is quicker the nearer it is to the hole, and the side coming towards the
 * eye, the side that sweeps across the window, is paler and larger than the side going away, which
 * is deeper and smaller. Light from the far side of the disc is bent over the top of the hole, so
 * the far half shows as a hump over the shadow, while the near half crosses in front. `?view=level`
 * puts back the first view, from far off, with the hole in the middle of a flat ellipse that
 * reaches most of the way across the window.
 *
 * The dots gather where the light does (LIGHT). There are most, and they are palest, at the knot:
 * where the disc's line meets the shadow's edge on the side coming towards the eye, at about nine
 * o'clock. From there they thin and deepen along the disc down to its end, and over the top of the
 * hole away from the shadow. Light that goes under the hole, or once round it, before it gets away
 * gathers at the shadow's edge: there it is a string of whole dots in a band kept clear round the
 * shadow (RIM), rows deep at the knot, fewer over the top, and one thin row round the rest. The
 * south is left clear (SOUTH): where the near half passes in front of the lower half of the shadow
 * and round its lower edge only a few of its dots are left, and of the light bent under the hole
 * only the string is drawn, so the shadow there is dark and its edge is one thin row. `?light=even`
 * puts back the disc as it was first drawn, packed with dots all over, with the light bent under
 * the hole showing through it. Behind it all are stars, one dot each,
 * and the hole bends their light too: those near it are pushed out round it. Every twelve seconds or so a little matter breaks off the disc's inner
 * edge, spirals in, reddens and is gone.
 *
 * The dots are the word's: round, with the page between them, in flat colours of the palette at
 * full strength, spaced and sized by the word's measure (particles.ts) and the size every scene
 * draws at (dots.ts). The disc's light shows in which colour a dot is (the ink for the hottest,
 * then two steps of a ramp) and in how many of the places for a dot have one; how large a dot is
 * says how far it is from the eye (DEPTH). The disc is laid in rings, closer than a place apart and each with more
 * dots round it than a place apart. On the card each dot works out how far apart the bent light
 * sets its ring and the next, and it and its neighbour on the ring, and shows only where its
 * share is under what is needed there; so wherever the hole spreads or squeezes the light, the
 * dots that show stay about a place apart, as the word's do. A dot comes and goes by growing and
 * shrinking. `?grain=fine` puts back the first drawing's finer dots, lit by how bright they are,
 * to compare.
 *
 * The inside of the shadow's edge is filled a few steps below the page's ground, with a soft
 * edge, so the hole reads as a hole: the one fill in the scene that is not dots, since it is no
 * light at all. `?shadow=page` leaves it the page's own colour.
 *
 * Where each dot is seen comes from exact light paths round a hole that does not spin, for an
 * eye at the near view's distance or, in the level view, far off. Once, on load, the path of
 * light is followed back from the eye for many aims past the hole (the orbit equation for light,
 * stepped with Runge-Kutta); from those a table says, for any distance from the hole and any
 * angle the light has to turn through, the light's aim, and so which way the eye looks to see
 * it. The camera's lens keeps round things round, so the shadow is round wherever it sits on the
 * window. The table goes to one and a half turns, which is enough for the light that goes under
 * the hole and the light that goes once round. The graphics card reads it for every dot, every
 * frame, with the dot's orbit worked out from its seed and the clock, so the arcs are continuous
 * and a dot moves smoothly along them. Lengths are in units of half the
 * horizon's radius: the horizon is at 2, light can circle at 3, the shadow's edge is at 5.2 and
 * the disc's inner edge, the last steady orbit, is at 6.
 *
 * Everything moves on one clock: the orbits and the falls at one pace, and a very slow drift of
 * the stars as if the eye were moving round the disc's axis (which leaves the disc as it is).
 * Nothing pulses, and the view itself holds still: no zoom, no shake. Someone who has asked for
 * less motion gets one still picture.
 *
 * Its colours are the palette's ramps and the word's ink, read from the page's custom properties
 * when it is laid out. `?view=level`, `?tilt=low|high`, `?hue=blue`, `?shadow=page`,
 * `?hole=small|large`, `?grain=fine` and `?light=even` try others.
 *
 * The study draws it on a canvas of its own (`canvas[data-blackhole]`), on a loop of its own.
 * Behind the site's pages it is one of the scenes in turn (lib/rotation.ts): `mountBlackHole` puts
 * it on the canvas the word is drawn on, and lib/canvases.ts draws it there on the page's one
 * loop, under the word, with as much of its light as the page wants and a grain of the page's.
 * There the word's dots come to sit in it as the hero scrolls out (lib/dots.ts). Its seats are a
 * share of the house's dots of the disc that show, spread over the whole of it: once it is laid
 * out it works them out on the card and reads them back, once. It writes where each seat is while
 * the word's dots are on their way, its seats wait for them, its other dots come up where they
 * are, and nothing falls in till the disc is whole.
 */

import { captureSeats, dotSize, markSeats, RISEN, SEAT_FLOATS, SEAT_VARYINGS, STAR_RADIUS, type Seating, type Stand } from './dots.ts';
import { houseDot, inkColour, type HouseDot } from './particles.ts';

const TAU = Math.PI * 2;
/** Where light that skims the hole is seen, from the shadow's middle: the shadow's edge. */
const SHADOW = 3 * Math.sqrt(3);

/** The table of light paths: how many distances, and from where to where; how many angles, up to how far round. */
const TABLE = { rows: 192, near: 2.02, far: 400, cols: 385, turn: 3 * Math.PI, steps: 4 } as const;

/**
 * The disc: its inner edge, and where it ends in the level view; and where its colours and its pace
 * are counted from. The edge was the last steady orbit round a hole that does not turn, at 6. The
 * dark between the shadow and the far side's light over the top is where the edge is seen, and the
 * horizon is to be clean; so the edge lies nearer, as round a hole that
 * turns, and the horizon reads as one thin ring (RIM). Past the edge, the colours and the pace run
 * as they did from 6.
 */
const DISC = { inner: 4.5, outer: 45, warm: 6 } as const;
/**
 * The disc's light as it was first drawn, when it ended at 21: where it started to thin away
 * and where it ended. The hole keeps its diameter while
 * the orbiting stars cover more of the screen. So its colours run as they did, with
 * every distance past the inner edge drawn out by one stretch, and the hole keeps its size: the
 * window gives the level view a span, and the span holds as many of the hole's units as it did then.
 */
const SHAPE = { fade: 11, outer: 21 } as const;
const SPAN = SHAPE.outer * 0.86;

/**
 * The view, after the owner's picture of the view he wants: the same offset, with the ring
 * stretching and thinning across the entire page. The eye is
 * near the disc, a little above it and just outside its edge, and looks past the hole: the hole
 * sits high at the right, the light from the far side is bent into a ring over and under it, and
 * the near side of the disc sweeps down and left across the whole window to a point. Near the
 * hole the light's paths are exact for an eye this close; the camera's lens keeps round things
 * round (it is stereographic), so the shadow is round wherever it sits. `?view=level` puts back
 * the first view: the eye far off, the hole in the middle of a flat ellipse.
 */
type View = 'near' | 'level';
const NEAR = {
  /** Where the hole's middle is, as shares of the window's width and height, on a wide window and on a narrow one. */
  wide: [0.84, 0.4],
  narrow: [0.7, 0.43],
  /** How far the picture is turned, in degrees, on a wide window and a narrow one: the disc's line climbs to the right. */
  roll: [18, 34],
  /**
   * How far the eye is from the hole, and where the disc ends, in the hole's units: the eye is
   * a little outside the disc's edge, so the near part of the disc comes close and sweeps across
   * the window, and its end comes to a point near the window's lower left corner.
   */
  eye: 80,
  outer: 66,
  /** How far above the disc's plane the eye is, in degrees, for each tilt. */
  tilts: { low: 2.5, mid: 4, high: 7 },
  /**
   * Which way the disc turns: so the side that sweeps across the window comes towards the eye,
   * and the heat runs from white by the hole to the deep colour at the point.
   */
  way: -1,
  /** The stars' sphere, round the hole and the eye. */
  sky: 300,
} as const;
/**
 * The level view: how far above the disc's plane the eye is, in degrees, for each tilt; and how
 * far the whole picture is turned, so the disc is not quite level.
 */
const TILTS = { low: 6, mid: 12, high: 22 } as const;
type Tilt = keyof typeof TILTS;
const ROLL = -7;
const TILTS_OF: Record<View, Record<Tilt, number>> = { near: NEAR.tilts, level: TILTS };
/** Where the disc ends in a view, and how far each distance past its inner edge is drawn out against the first drawing's. */
const outerOf = (view: View): number => (view === 'near' ? NEAR.outer : DISC.outer);
const stretchOf = (view: View): number => (outerOf(view) - DISC.inner) / (SHAPE.outer - DISC.warm);
/** How large the hole is drawn, against the size the window gives it. */
const HOLES = { small: 0.78, mid: 1, large: 1.22 } as const;
type Hole = keyof typeof HOLES;

/**
 * How fast the disc turns: seconds for one turn at its inner edge. Farther out a turn takes
 * longer, as the cube of the distance goes with the square of the time.
 */
const TURN = 26;
/**
 * Everything that orbits or falls goes at this share of that pace, on one clock, so the falls
 * keep in step with the disc. Slightly slower than first drawn.
 */
const PACE = 0.8;

/**
 * The grain. The house's is the dot of the word at home (particles.ts gives its spacing and
 * sizes, dots.ts the factor every scene draws at): round dots with the page between them, in flat
 * colours of the palette, the disc's light told by which colour a dot is, how large it is in its
 * range and how many of the places for one have one. The default mixes in smaller dots. The
 * owner's pick is a mix of smaller particles to achieve the effect. The
 * house's dots still carry the form; the first drawing's finer dots go among them and past them,
 * each in a flat colour too, as many as the light there would make bright, so the hot parts are
 * brighter, the bent ring finer and the thin end thins away. In every grain a dot is smaller the
 * farther it is from the eye (DEPTH). `?grain=house` leaves out the finer dots; `?grain=fine` puts
 * back the first drawing's finer dots alone, lit by how bright they are.
 */
type Grain = 'mix' | 'house' | 'fine';
/**
 * The mix: how many of the finer dots there are against the fine grain's; how much of the light
 * there one needs to be drawn (it shows more readily the higher this is); its radius against
 * the fine grain's.
 */
const MIX = { share: 1, gain: 0.7, size: 1 } as const;
/**
 * Depth, in the near view, in every grain. Larger dots are closer and smaller ones
 * further. So a dot's size says how far it is from the eye, and nothing else: the
 * band that sweeps across the window toward the eye is at the house's sizes, the word's own, and
 * nothing is larger; past a share of the hole's distance from the eye a dot shrinks smoothly with
 * distance, and lies closer to its neighbours, as the far water's do at home, so the far side and
 * the light bent over and under the hole are smaller. How far from the eye a dot is still its full
 * size, as a share of the hole's distance; how it shrinks beyond (a power of the distance); and how
 * small a dot of the bent ring at the shadow's edge is against one beside it.
 */
const DEPTH = { near: 0.75, shrink: 0.68, ring: 0.6 } as const;
/** How large a dot by the hole is against one at its full size: the hole's distance from the eye, by DEPTH. */
const holeAway = (view: View): number => (view === 'near' ? Math.min(1, DEPTH.near ** DEPTH.shrink) : 1);
/**
 * The horizon's edge, which was a little jagged. What made it so: the stars the hole bends pile up in a speckled ring a little
 * way out from the shadow; the light that goes under or round the hole crowds its edge in sparse
 * dots and fine streaks; the most bent of the light that comes over it straight lands at any
 * distance from it; and what falls in is last seen alone over the shadow. Now a ring round the
 * shadow is kept clear of the stars; a narrower one is kept clear of the light that goes under or
 * round; and a band narrower still is kept clear of the light that comes from behind the hole
 * straight, and of the glow far behind it. What lies in front
 * of the hole crosses them all; in the fine grain the light that goes under or round thins out
 * across its ring instead of stopping, so no edge shows. Over the top, the dark between the shadow
 * and the far side's light is where the disc's inner edge is seen, near the shadow all round (DISC),
 * so it is thin and meets the near side's light on the side going away without a point. In the band
 * lies one string of whole dots, evenly spaced, for the light that goes round: largest and palest
 * where the side coming toward the eye feeds it, smaller and smaller round to nothing on the other
 * side, flowing round at the pace of the disc's inner edge. In places for a dot by the
 * hole: how far out from the shadow's edge the string lies, how far apart its dots are (half that
 * in the fine grain), the largest radius of one, and how far out from the shadow's edge the band is
 * kept clear; and against the shadow's radius, how far out the stars are kept clear, and the light
 * that goes under or round, and where what falls in is gone: as it comes to where the disc's inner
 * edge is seen, so it is never seen alone in the dark.
 *
 * Where the dots gather (LIGHT) the string is the brightest thing after the knot and is fullest
 * there. It has more rows where it is lit most, each row's dots between the last's, as close as
 * whole dots lie: a row past the first shows where the string is lit more than its number in
 * `rows`, and grows to its full size halfway from there to the knot. So the string is a crescent
 * five rows deep at the knot and two over the top, down to one past it, and the band kept clear
 * widens with it. How lit it is falls from the knot round to nothing on the far side, as a power of
 * the way round: `over` the top, where it carries far, and `under`, where it is soon one row. That
 * row is never smaller than `thin` of the largest, so the shadow's lower edge is one thin, even
 * line. A dot's colour goes by the first of `ink` plus the second times how near the knot it is,
 * against the heats the disc's colours change at (HOUSE): the ink by the knot and over the top, the
 * first colour past it.
 */
const RIM = {
  gap: 0.95,
  apart: 1.3,
  size: 0.4,
  clear: 1.9,
  stars: 1.3,
  bent: 1.15,
  falls: 1.14,
  rows: [0, 0.5, 0.8, 0.9, 0.96],
  over: 0.4,
  under: 4,
  thin: 0.5,
  ink: [0.7, 0.7],
} as const;
/**
 * The house's disc: a field, every place packed with a dot over most of it, thinning only
 * towards its end. That is how it is laid; of those dots only a share show, more the nearer the
 * hole, where the dots gather (LIGHT). How far out it is packed, as a share of the way from its
 * inner edge to its end. Where the hole spreads the light, how many rings are laid to a place's width and how many
 * dots to a place along a ring, each at the inner edge and far out; elsewhere, how many more than
 * the window needs at most where a ring is seen largest, and the most a place is counted as,
 * against the size of one at the hole. The heat over which a dot is the ink, and over which it
 * is the first of the two colours, and over which it is where nearest the eye; and how wide the band
 * is over which each dot takes one or the other by its own chance. The dots are sized by depth,
 * with a little more colour and no change of hue: with the nearest dots now
 * the largest, the first colour reaches farther out along the near side, so its share of the
 * picture's light stays about as it was.
 */
const HOUSE = {
  full: 0.88,
  rings: [2.6, 1.3],
  along: [4.5, 1.5],
  spare: 1.15,
  most: 2.4,
  ink: 0.97,
  first: 0.61,
  near: 0.56,
  soft: 0.2,
} as const;
/**
 * Where the dots gather. Density and intensity both increase toward the event horizon, and peak
 * at about the 9 o'clock position of the horizon, where the orbital ring field intersects. So the disc is no longer
 * packed all over. A dot has a light, and the light says both which colour the dot is and how many
 * of the places for a dot there have one.
 *
 * The light is how near the hole the dot counts as (the inner edge's distance over its own, to the
 * power `fall`) times how much its speed toward the eye gathers its light forward (to the power
 * `beam`: 1 for a dot crossing the line of sight, more coming, less going). Beside the hole and
 * behind it a dot counts as far as it is, so the far side's light, bent over the top, thins away
 * from the shadow. In front of the hole, toward the eye, a dot counts as far as it is seen from the
 * knot, where the disc's line meets the shadow's edge on the side coming toward the eye: along the
 * line as it is seen, `lee` times that on the hole's other side, and `wide` times that below the
 * line. So the near side thins away from the knot down its sweep, and faster below the line and
 * past the hole. A brighter patch has its own light times over, to the power `patch`.
 *
 * Every place has a dot where the light is `full` or more; below that the share falls with the
 * light, to `floor` of the places where there is none. A dot is the ink over `ink`, the first of
 * the two colours over `first`; each dot's own chance moves its light by up to `soft` of it, so a
 * colour gives way to the next through a band. The light is fullest, and most of it ink, at the
 * knot. `?light=even` puts back the disc packed all over, coloured by its heat (HOUSE).
 */
const LIGHT = { fall: 0.8, beam: 1.8, full: 1, floor: 0.04, patch: 2, ink: 1, first: 0.3, soft: 0.35, wide: 2.5, lee: 3 } as const;
type Light = 'gathered' | 'even';
/**
 * The south. At the bottom of the event horizon the ring field is thinned, or the particles
 * on the horizon there are, so its contrast shows through; they had bled through the ring plane
 * and muddied the area. In the owner's reference picture the contrasts are more stark and the
 * southern part of the hole and horizon are mostly unobstructed. Both,
 * where the dots gather. The near side of the disc is thinned where it passes in front of the lower
 * half of the shadow and round its lower edge: `left` of its dots there are left, and those are
 * `deep` of their light, so deeper in colour. That holds below the disc's line (setting in between
 * the two sines in `below` of the angle from the line) out to `full` of the shadow's radius from
 * its middle, and is over by `ends`; and for all that is seen against the shadow but a little by the
 * knot (from the first to the second of `knot`, in the shadow's radii from it), so the disc's line
 * crosses the shadow as a few dots that thin away from the knot. And the light bent under the hole,
 * which lies behind the near side there and showed between its dots, is not drawn: the shadow's
 * lower edge is the one thin string (RIM).
 */
const SOUTH = { left: 0.08, deep: 0.45, full: 1.25, ends: 1.9, below: [0.03, 0.3], knot: [0.12, 0.55] } as const;
/** One over the golden ratio: a share of a list picked by it is spread evenly through it. */
const GOLD = (Math.sqrt(5) - 1) / 2;

/**
 * The fine grain's disc: how many dots on a wide window when it ended at 21, how many times that
 * it takes now it is drawn out, and how many of them lie in streaks.
 */
const DOTS = { disc: 34000, more: 3, streaks: 0.55 } as const;
/**
 * How many of the dots show where the light of the disc is squeezed or spread: the dots are
 * thinned where their light is squeezed, so the disc reads as evenly bright, for each order of
 * image (straight, once under, once round).
 */
const SHOWN = [0.55, 0.6, 1.3] as const;
/**
 * The thin ring of light at the shadow's edge: what share of its dots are kept, how much brighter
 * each kept one is, and how steeply its light falls away from the side coming towards you.
 */
const RING = { keep: 0.22, light: 2.2, lean: 2.2 } as const;
/**
 * Of the disc's dots, the share each image can ever show. The dots are laid out in the order
 * they come to show as the light is spread, so the drawings of the light that goes under and
 * round the hole, which is squeezed thin, need only the first of them. It also keeps the arc
 * under the hole a little quieter than the one over it, which suits a backdrop.
 */
const REACH = [1, 0.5, 0.2] as const;
/** How much a dot's light grows with its speed towards the eye: a power of the shift. */
const BEAM = 1.7;
/** In the fine grain, how much of a dot's light adds to what is under it, where the rest covers it. */
const GLOW = 0.7;

/**
 * The stars behind: on a sphere this far out. How many square pixels to a star; how far they
 * drift each second, in the hole's units. In the fine grain, how many dots draw one, and how far
 * apart those are at the star, so a star drawn round the hole is an arc; and a faint glow behind
 * the hole, farther off, still, and only seen where the hole brings it up. In the house's grain
 * a star is one dot, as the sky's at home, and there is no glow.
 */
const SKY = { sphere: 90, each: 4600, drift: 0.22, dots: 5, spread: 0.018 } as const;
const GLOWING = { count: 110, reach: 9, dots: 16, spread: 0.11 } as const;

/**
 * What falls in: one clump about every `every` seconds, give or take `wander`, so the gap between
 * two is never much shorter or longer; a few clumps take turns. How long a fall takes, least and most.
 */
const FALLS = { every: 10, wander: 1, clumps: 3, takes: [5.5, 7.5] } as const;
/**
 * The shadow is made a hole: this much of the light is taken from inside its edge, with an edge
 * this many pixels soft. It is the one fill in the scene, and it is an absence of light.
 * `?shadow=page` leaves the shadow the page's own colour.
 */
const DEEP = { take: 0.62, soft: 3 } as const;
type Shadow = 'page' | 'deep';

/** The moment the still picture shows. */
const STILL = 31.4;
/** Seconds the clock has run when the scene first shows. */
const WARM = 12;
/** While the window changes size, the least time between two layings of the dots, in milliseconds. */
const RELAY = 250;

/** Twelve numbers a dot. */
const STRIDE = 12;

type Ramp = 'amber' | 'red' | 'blue' | 'cool-neutral';
type Shade = readonly [Ramp, number];

/** The disc's colours, from the hottest to the coolest: a narrow family. */
const HUES = {
  amber: [
    ['amber', 50],
    ['amber', 100],
    ['amber', 200],
    ['amber', 300],
    ['amber', 400],
    ['amber', 500],
    ['red', 500],
    ['red', 600],
    ['red', 700],
    ['red', 800],
  ],
  blue: [
    ['blue', 50],
    ['blue', 100],
    ['blue', 200],
    ['blue', 200],
    ['blue', 300],
    ['blue', 400],
    ['blue', 500],
    ['blue', 600],
    ['blue', 700],
    ['blue', 800],
  ],
} as const satisfies Record<string, readonly Shade[]>;
type Hue = keyof typeof HUES;
/** The house's colours: the word's ink for the hottest, then two of the palette at full strength. */
const FLAT = {
  amber: [
    ['amber', 400],
    ['red', 400],
  ],
  blue: [
    ['blue', 300],
    ['blue', 400],
  ],
} as const satisfies Record<Hue, readonly Shade[]>;
/** The stars: the cool neutral, near white and a little deeper. */
const STARS: readonly Shade[] = [
  ['cool-neutral', 100],
  ['cool-neutral', 300],
];

const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
const smooth = (a: number, b: number, v: number): number => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** One stream of numbers from a seed: the same seed, the same numbers. */
function random(seed: number): () => number {
  let a = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ the light's paths */

interface Paths {
  /** Four numbers for each distance and angle: where it is seen, which way the light leaves, and how fast the first changes with each. */
  data: Float32Array;
}

const traced = new Map<number, Paths>();

/**
 * Follow light back from the eye past the hole, for many aims, and turn that round: for a
 * point at a given distance, and an angle the light has to turn through to reach the eye, the
 * light's aim (how far from the hole it would pass were there no pull). Light is followed with
 * the orbit equation for light round a hole that does not spin, u'' = 3u² − u, where u is one
 * over the distance and ' is a step in the angle. From an eye far off it comes in with u = 0 and
 * u' = one over its aim; from an eye at a distance it sets off from there, inwards, as steeply
 * as its aim allows, and an aim wider than the eye's distance (a little more, for the pull) does
 * not reach it. The angle is counted from the eye, round the hole.
 *
 * Each place in the table holds where the point is seen; how the light leaves it (the cosine
 * of its angle from straight out, below zero where it set off inwards and came round); and
 * how fast the first changes with the distance (as a share of it) and with the angle. The
 * graphics card needs the last two for how squeezed the light is.
 */
function trace(eye: number): Paths {
  const known = traced.get(eye);
  if (known) return known;
  const { rows, near, far, cols, turn, steps } = TABLE;
  // Where the eye is, as one over its distance; and the widest aim that reaches it there.
  const u0 = Number.isFinite(eye) ? 1 / eye : 0;
  const widest = u0 > 0 ? 1 / Math.sqrt(u0 * u0 * (1 - 2 * u0)) : Infinity;
  // Aims: crowded where they skim the shadow's edge, where a little changes a lot, and near the
  // widest, where the light sets off from the eye almost round the hole.
  const aims: number[] = [];
  const inside: number[] = [];
  for (let d = 1e-5; d < SHADOW - 0.02; d += Math.min(d * 0.06, 0.08)) inside.push(SHADOW - d);
  inside.push(0.02);
  aims.push(...inside.reverse());
  for (let d = 1e-5; d < 640 && SHADOW + d < widest * 0.94; d += d < 40 ? Math.min(d * 0.045, 0.15) : d * 0.02) aims.push(SHADOW + d);
  if (u0 > 0) for (const share of [0.95, 0.97, 0.98, 0.99, 0.995, 0.998, 0.9995]) aims.push(widest * share);
  const n = aims.length;
  // How close each comes, at each angle; and the angle at which it is closest. Taken in, it is
  // as near as can be from then on; gone off, as far.
  const reach = new Float32Array(n * cols);
  const closest = new Float64Array(n);
  const h = turn / (cols - 1) / steps;
  const pull = (u: number): number => 3 * u * u - u;
  for (let k = 0; k < n; k++) {
    let u = u0;
    let v = Math.sqrt(Math.max(0, 1 / aims[k]! ** 2 - u0 * u0 * (1 - 2 * u0)));
    let at = 0;
    let state = 0;
    closest[k] = Infinity;
    for (let j = 1; j < cols; j++) {
      for (let s = 0; s < steps && state === 0; s++) {
        const a1 = v;
        const b1 = pull(u);
        const a2 = v + 0.5 * h * b1;
        const b2 = pull(u + 0.5 * h * a1);
        const a3 = v + 0.5 * h * b2;
        const b3 = pull(u + 0.5 * h * a2);
        const a4 = v + h * b3;
        const b4 = pull(u + h * a3);
        const nu = u + (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
        const nv = v + (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
        if (v > 0 && nv <= 0 && closest[k] === Infinity) closest[k] = at + (h * v) / (v - nv);
        u = nu;
        v = nv;
        at += h;
        if (u > 0.5) state = 1;
        else if (u < 0) state = 2;
      }
      reach[k * cols + j] = state === 1 ? 1e9 : state === 2 ? -1e9 : u;
    }
  }
  // Turned round: for each distance and angle, the aim whose light is that close at that angle.
  // A wider aim is never closer at the same angle, so the search can halve.
  const data = new Float32Array(rows * cols * 4);
  const lo0 = Math.log(near);
  const step = (Math.log(far) - lo0) / (rows - 1);
  for (let i = 0; i < rows; i++) {
    const u = 1 / Math.exp(lo0 + step * i);
    for (let j = 0; j < cols; j++) {
      const at = (i * cols + j) * 4;
      if (j === 0) {
        data[at + 1] = 1;
        continue;
      }
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (reach[mid * cols + j]! >= u) lo = mid;
        else hi = mid;
      }
      const ua = reach[lo * cols + j]!;
      const ub = reach[hi * cols + j]!;
      const k = ua > 1e8 ? 1 : ub < -1e8 ? 0 : (ua - u) / (ua - ub);
      const b = aims[lo]! + k * (aims[hi]! - aims[lo]!);
      const out = (turn * j) / (cols - 1) < Math.min(closest[lo]!, closest[hi]!) ? 1 : -1;
      data[at] = b;
      data[at + 1] = out * Math.sqrt(Math.max(0, 1 - b * b * u * u * (1 - 2 * u)));
    }
  }
  // How fast where it is seen changes: with the distance, as a share of it, and with the angle.
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const at = (i * cols + j) * 4;
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(rows - 1, i + 1);
      const j0 = Math.max(0, j - 1);
      const j1 = Math.min(cols - 1, j + 1);
      data[at + 2] = (data[(i1 * cols + j) * 4]! - data[(i0 * cols + j) * 4]!) / ((i1 - i0) * step);
      data[at + 3] = (data[(i * cols + j1) * 4]! - data[(i * cols + j0) * 4]!) / (((j1 - j0) * turn) / (cols - 1));
    }
  }
  const paths = { data };
  traced.set(eye, paths);
  return paths;
}

/* ------------------------------------------------------------------ the graphics card */

const VERTEX = `#version 300 es
precision highp float;
uniform highp sampler2D uPaths;
uniform vec2 uView;
uniform float uRatio;
uniform float uTime;
uniform float uStill;
// The eye: how far it is from the hole, in the hole's units, and how much slower a clock goes
// there than far off (1 in the level view, where the eye is as good as far off).
uniform vec2 uEye;
// The camera: its right, up and forward, in the hole's frame, where the eye is along z; how
// many pixels a radian is at the window's middle; and the window's middle. Its lens is
// stereographic: it keeps round things round, so the shadow is round wherever it sits.
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uAhead;
uniform float uFocal;
uniform vec2 uMiddle;
// How far above the disc's plane the eye is: cosine and sine.
uniform vec2 uTilt;
// Which image this drawing is: 0 straight, 1 under the hole, 2 once round it.
uniform float uOrder;
// How fast the disc turns, in radians a second at a distance of 1.
uniform float uSpin;
// How far each distance past the inner edge is drawn out against the first drawing's.
uniform float uStretch;
// The stars' sphere. In the near view, how fast they turn round the disc's axis, in radians a
// second; in the level view, how far they drift each second and the stretch of sky they come
// round in, where it starts and how wide it is.
uniform vec4 uSky;
uniform float uNear;
uniform vec3 uTones[10];
uniform vec3 uStars[2];
// The grain: 0 the house's, 1 the fine, 2 the mix of the two. The house's dot: the spacing of its places in pixels,
// the size every scene draws at, the radius range of a dot of a body and of a loose one (in
// places), the least radius drawn, how far a dot strays from its place (a share of one), and
// its three colours from the hottest.
uniform float uGrain;
uniform float uPitch;
uniform float uSize;
uniform vec2 uBody;
uniform vec2 uLoose;
uniform float uLeast;
uniform float uStray;
uniform vec3 uFlat[3];
// How much of its light the scene has: all of it on the study, less behind a page.
uniform float uStrength;
// The string round the shadow (RIM): the shadow's middle, the string's radius and the clear band's,
// in pixels; on the window, the way to the side that feeds it most, how fast it flows round in
// radians a second, and the largest radius of one of its dots, in places; and in pixels, how far
// out the stars are kept clear, and the light that goes under or round, and where what falls in is gone.
uniform vec4 uRim;
uniform vec4 uRimWay;
uniform vec3 uGap;
// How far apart the string's rows are, in pixels.
uniform float uRow;
// Where the dots gather (LIGHT): 1 by the hole, 0 evenly, as the disc was first packed.
uniform float uLight;
// The south (SOUTH): on the window, the way from the shadow's middle to where the near side of the
// disc is seen, and the shadow's radius in pixels.
uniform vec3 uSouth;
// Behind a page the word's dots come to sit in the disc (lib/dots.ts): whether they do, and how
// far the word has let go (uRise). A seat (aSeat) waits for its dot.
uniform float uSeated;
${RISEN}
in vec4 aA;
in vec4 aB;
in vec4 aC;
in float aSeat;
out vec4 vColour;
out float vRadius;
// Where it is, for a dot of the word on its way to it; far off where it is not on the window.
out vec2 vSeat;

const float TAU = 6.2831853;

// The table of light's paths, read between its places.
vec4 bend(float r, float turn) {
  float x = clamp((log(r) - ${Math.log(TABLE.near).toFixed(6)}) * ${((TABLE.rows - 1) / Math.log(TABLE.far / TABLE.near)).toFixed(6)}, 0.0, ${(TABLE.rows - 1.001).toFixed(3)});
  float y = clamp(turn * ${((TABLE.cols - 1) / TABLE.turn).toFixed(6)}, 0.0, ${(TABLE.cols - 1.001).toFixed(3)});
  ivec2 c = ivec2(int(y), int(x));
  vec2 f = vec2(y, x) - vec2(c);
  vec4 a = texelFetch(uPaths, c, 0);
  vec4 b = texelFetch(uPaths, c + ivec2(1, 0), 0);
  vec4 d = texelFetch(uPaths, c + ivec2(0, 1), 0);
  vec4 e = texelFetch(uPaths, c + ivec2(1, 1), 0);
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

// The light from a point at distance R, in the direction n from the hole (the eye is along z),
// reaches the eye having turned through an angle, and the eye sees it that far from the hole as
// the light's aim says, towards the point, or, gone under the hole, on the other side of it.
struct Seen {
  vec4 path;
  float psi;
  float turn;
  vec3 side;
  // Which way the eye looks to see it; the sine and cosine of that from the way to the hole.
  vec3 dir;
  float sa;
  float ca;
};

Seen see(vec3 n, float R) {
  Seen s;
  s.psi = acos(clamp(n.z, -1.0, 1.0));
  vec2 e = n.xy / max(length(n.xy), 1e-6);
  float under = uOrder > 0.5 && uOrder < 1.5 ? -1.0 : 1.0;
  s.turn = uOrder < 0.5 ? s.psi : (uOrder < 1.5 ? TAU - s.psi : TAU + s.psi);
  s.path = bend(R, s.turn);
  s.side = vec3(e * under, 0.0);
  s.sa = clamp(s.path.x * uEye.y / uEye.x, 0.0, 0.9999);
  s.ca = sqrt(1.0 - s.sa * s.sa);
  s.dir = vec3(0.0, 0.0, -s.ca) + s.sa * s.side;
  return s;
}

// The light's aim from a point were there no hole, and how fast it changes with the distance
// (as a share of it) and with the angle.
vec3 unbent(float R, float psi) {
  float D = uEye.x;
  float c = cos(psi);
  float sn = max(sin(psi), 1e-4);
  float L2 = R * R + D * D - 2.0 * R * D * c;
  float b = R * D * sn * inversesqrt(L2);
  return vec3(b, b * (1.0 - R * (R - D * c) / L2), b * (c / sn - R * D * sn / L2));
}

vec3 camera(vec3 d) {
  return vec3(dot(d, uRight), dot(d, uUp), dot(d, uAhead));
}

// Where on the window the eye sees along d; false if behind the camera or well off the window.
bool placed(vec3 d, out vec2 at) {
  vec3 c = camera(d);
  at = vec2(0.0);
  if (1.0 + c.z < 0.15) return false;
  at = uMiddle + 2.0 * uFocal * vec2(c.x, -c.y) / (1.0 + c.z);
  return all(greaterThan(at, vec2(-40.0))) && all(lessThan(at, uView + 40.0));
}

// How far on the window a small turn dd of the way the eye looks moves what it sees.
vec2 moved(vec3 d, vec3 dd) {
  vec3 c = camera(d);
  vec3 dc = camera(dd);
  float k = 1.0 + c.z;
  return 2.0 * uFocal / k * (vec2(dc.x, -dc.y) - vec2(c.x, -c.y) * dc.z / k);
}

// How far on the window a point is seen to move when it moves dR out from the hole, or across
// so that its direction from the hole turns by dn: from the paths of the light.
vec2 shifted(Seen s, vec3 n, float R, float dR, vec3 dn) {
  float wide = max(length(n.xy), 1e-5);
  vec2 e = n.xy / wide;
  float under = dot(s.side.xy, e);
  float dpsi = -dn.z / max(sin(s.psi), 1e-4);
  float db = s.path.z * dR / R + s.path.w * dpsi * (uOrder > 0.5 && uOrder < 1.5 ? -1.0 : 1.0);
  float dalpha = uEye.y / uEye.x * db / max(s.ca, 1e-3);
  vec3 dside = vec3((dn.xy - e * dot(e, dn.xy)) / wide * under, 0.0);
  vec3 dd = (vec3(0.0, 0.0, s.sa) + s.ca * s.side) * dalpha + s.sa * dside;
  return moved(s.dir, dd);
}

// Hot is pale, cool is deep.
vec3 tint(float heat) {
  float i = clamp((1.28 - heat) * 8.2, 0.0, 8.999);
  int k = int(i);
  return mix(uTones[k], uTones[k + 1], fract(i));
}

float hash(float a, float b) {
  return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453);
}

// How much bluer the light of a dot moving at speed beta along v is when it reaches the eye,
// and how much redder for the climb out of the hole: the light leaves in the direction k.
float shift(vec3 v, float beta, vec3 k, float R) {
  return sqrt(max(1.0 - 2.0 / R, 0.0)) * sqrt(1.0 - beta * beta) / (1.0 - beta * dot(v, k)) / uEye.y;
}

// The way light leaves a point to reach the eye: out from the hole, and round towards the eye.
vec3 leaving(Seen s, vec3 n, float R) {
  vec3 round_ = -sin(s.turn) * vec3(0.0, 0.0, 1.0) + cos(s.turn) * s.side;
  float u = 1.0 / R;
  float across = clamp(s.path.x * u * sqrt(max(1.0 - 2.0 * u, 0.0)), 0.0, 1.0);
  return s.path.y * n - across * round_;
}

// A dot's flat colour: the ink for the hottest, then the two colours. Between two each dot takes one
// or the other by its own chance, the share of each shifting across a band, so the heat reads as
// heat and not as a shape. By its light where the dots gather (LIGHT); by its heat, as first drawn,
// where they are packed evenly, and for what falls in.
vec3 flat_(float heat, float light, float amber, float own, float kind) {
  if (uLight > 0.5 && kind < 0.5) {
    float lit = light * (1.0 + (own - 0.5) * ${(2 * LIGHT.soft).toFixed(3)});
    return lit > ${LIGHT.ink.toFixed(2)} ? uFlat[0] : (lit > ${LIGHT.first.toFixed(2)} ? uFlat[1] : uFlat[2]);
  }
  float chance = heat + (own - 0.5) * ${(2 * HOUSE.soft).toFixed(3)};
  return chance > ${HOUSE.ink.toFixed(2)} ? uFlat[0] : (chance > amber ? uFlat[1] : uFlat[2]);
}

// How lit the string round the shadow is, a way round it from the shadow's middle: all of it on the
// side that feeds it, less and less round to none on the other side; it carries farther over the
// top, where the far side's light comes over, than under, where the string is one thin line (RIM).
float fed(vec2 dir) {
  float lean = mix(${RIM.over.toFixed(2)}, ${RIM.under.toFixed(2)}, smoothstep(-0.25, 0.25, dot(dir, uSouth.xy)));
  return pow(0.5 + 0.5 * dot(dir, uRimWay.xy), lean);
}

// How much of a dot of the string's row shows where the string is lit this much: the first row all
// round, each row past it only where the string is lit more, shrinking away before its end (RIM).
float rowed(float row, float lit) {
  if (row < 0.5) return 1.0;
  float from = row < 1.5 ? ${RIM.rows[1].toFixed(3)} : (row < 2.5 ? ${RIM.rows[2].toFixed(3)} : (row < 3.5 ? ${RIM.rows[3].toFixed(3)} : ${RIM.rows[4].toFixed(3)}));
  return smoothstep(from, from + (1.0 - from) * 0.5, lit);
}

void hide() {
  vColour = vec4(0.0);
  vRadius = 0.0;
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  gl_PointSize = 0.0;
}

void main() {
  float kind = aA.w;
  vSeat = vec2(-1.0e5);
  // As the word lets go a seat waits for its dot, the other dots come up where they are, each at
  // its own moment, and what falls in comes once the disc is whole.
  float grown = kind > 0.5 && kind < 1.5 ? smoothstep(0.8, 1.0, uRise) : (uSeated > 0.5 && aSeat > 0.5 && uOrder < 0.5 ? step(1.0, uRise) : risen(aB.x));
  if (grown <= 0.0) { hide(); return; }
  vec3 u1 = vec3(1.0, 0.0, 0.0);
  vec3 u2 = vec3(0.0, -uTilt.y, uTilt.x);
  vec3 up = vec3(0.0, uTilt.x, uTilt.y);
  bool fine = uGrain > 0.5 && uGrain < 1.5;
  // In the mix, the finer dots among the house's.
  bool mixed = uGrain > 1.5;
  bool small = mixed && aC.w > 0.5;
  // Which way the disc turns, seen from above.
  float way = sign(uSpin);
  // The disc's clock: what orbits and what falls go by it.
  float clock = uTime * ${PACE.toFixed(3)};
  float alpha;
  float radius = aB.y;
  vec3 colour;
  vec2 at;
  vec2 nudge = vec2(0.0);

  if (kind > 3.5) {
    // A dot of the string round the shadow: evenly round it, flowing round on the disc's clock,
    // whole, and smaller the farther it is round from the side that feeds it.
    float th = aA.x + uRimWay.z * clock;
    vec2 dir = vec2(cos(th), sin(th));
    at = uRim.xy + dir * (uRim.z + aA.y * uRow);
    float lit = uLight > 0.5 && !fine ? fed(dir) : pow(0.5 + 0.5 * dot(dir, uRimWay.xy), ${RING.lean.toFixed(2)});
    if (fine) {
      radius = 0.75 * mix(0.6, 1.0, lit);
      alpha = lit;
      colour = tint(0.85 + 0.45 * lit);
    } else {
      float cells = uRimWay.w * sqrt(lit) * rowed(aA.y, lit);
      float chance = 0.45 + 0.75 * lit + (hash(aB.z * 71.3, 5.9) - 0.5) * ${(2 * HOUSE.soft).toFixed(3)};
      if (uLight > 0.5) {
        // The first row is a thin line all round, and gone only on the side going away.
        float round_ = 0.5 + 0.5 * dot(dir, uRimWay.xy);
        if (aA.y < 0.5) cells = uRimWay.w * max(sqrt(lit), ${RIM.thin.toFixed(2)} * smoothstep(0.0, 0.3, round_));
        chance = ${RIM.ink[0].toFixed(2)} + ${RIM.ink[1].toFixed(2)} * round_ + (hash(aB.z * 71.3, 5.9) - 0.5) * ${(2 * HOUSE.soft).toFixed(3)};
      }
      if (cells < uLeast) { hide(); return; }
      radius = cells * uPitch * uSize;
      colour = chance > ${HOUSE.ink.toFixed(2)} ? uFlat[0] : (chance > ${HOUSE.first.toFixed(2)} ? uFlat[1] : uFlat[2]);
      alpha = 1.0;
    }
  } else if (kind < 1.5) {
    // The disc, and what falls in from it.
    float r;
    float phi;
    float fade = 1.0;
    if (kind < 0.5) {
      r = aA.x;
      phi = aA.y + uSpin * clock * pow(r + ${(DISC.warm - DISC.inner).toFixed(2)}, -1.5);
    } else {
      // A clump that breaks off the inner part of the disc, now and then, and spirals in. It sets off with
      // the disc's speed, goes in quicker, and slows as it comes to the horizon, as seen from far off.
      // The falls come one after another, about the same time apart, and the clumps take turns.
      if (uStill > 0.5) { hide(); return; }
      float turns = aC.y;
      float round_ = floor((clock / ${FALLS.every.toFixed(1)} - aC.x) / turns) * turns + aC.x;
      float began = round_ * ${FALLS.every.toFixed(1)} + (hash(round_, 3.1) - 0.5) * ${(2 * FALLS.wander).toFixed(2)};
      if (clock < began) {
        round_ -= turns;
        began = round_ * ${FALLS.every.toFixed(1)} + (hash(round_, 3.1) - 0.5) * ${(2 * FALLS.wander).toFixed(2)};
      }
      float takes = mix(${FALLS.takes[0].toFixed(2)}, ${FALLS.takes[1].toFixed(2)}, hash(round_, 7.7));
      float w = (clock - began) / takes;
      if (w > 1.0) { hide(); return; }
      float ease = w * w * (3.0 - 2.0 * w);
      float from = ${(DISC.warm + 0.3).toFixed(2)} + aA.x;
      r = 2.02 + (from - 2.02) * (1.0 - ease);
      // How far round it has gone since it set off, now and when it is lost to sight: it is lost
      // on the far side of the hole, where its last light comes over the top of the shadow, and
      // so never seen against the shadow itself.
      float spin = abs(uSpin) * pow(from + ${(DISC.warm - DISC.inner).toFixed(2)}, -1.5) * takes;
      float gone = spin * (w - w * w * w / 3.0) + 2.6 * ease;
      const float LOST = 0.62;
      float lost = spin * (LOST - LOST * LOST * LOST / 3.0) + 2.6 * LOST * LOST * (3.0 - 2.0 * LOST);
      // In the near view, where the eye is low, it sets off from the side going away and is lost
      // past the far side, where it is seen to swing over the top of the shadow; so it is never
      // seen against the shadow, where the near side of the disc crosses it.
      float end = (hash(round_, aA.z) - 0.5) * (2.4 - 1.2 * uNear) + way * uNear;
      phi = TAU * 0.75 + end + way * (gone - lost) + aA.y;
      // It reddens as it climbs less and less out of the hole's pull, and is gone before it
      // reaches the horizon.
      fade = smoothstep(0.0, 0.14, w) * smoothstep(2.9, 4.4, r);
    }
    vec3 P = r * (cos(phi) * u1 + sin(phi) * u2) + aA.z * up * step(kind, 0.5);
    float R = length(P);
    vec3 n = P / R;
    Seen s = see(n, R);
    if (!placed(s.dir, at)) { hide(); return; }
    // A ring round the shadow is kept clear of what has gone under or round the hole, and a band in
    // it of light from behind the hole (RIM); what lies in front of the hole
    // crosses them all. In the fine grain, where a dot is lit by how bright it is, the light that has
    // gone under or round fades out across the ring instead, so no edge shows. What falls in is gone
    // as it comes to where the disc's inner edge is seen: it shrinks away over two places.
    float off = length(at - uRim.xy);
    vec2 bearing = (at - uRim.xy) / max(off, 1e-3);
    float bent = uOrder > 0.5 && fine ? smoothstep(uRim.w, uGap.y, off) : 1.0;
    // Where the dots gather the band is as much wider as the string has rows there, and the light
    // that has gone under or round the hole is not drawn at all (SOUTH).
    float rows = fed(bearing);
    float clearTo = uRim.w + (uLight > 0.5 && !fine && kind < 0.5 ? uRow * (rowed(1.0, rows) + rowed(2.0, rows) + rowed(3.0, rows) + rowed(4.0, rows)) : 0.0);
    if ((uOrder > 0.5 && !fine && (off < uGap.y || uLight > 0.5)) || (s.psi > 1.5708 && off < clearTo) || bent <= 0.0) { hide(); return; }
    if (kind > 0.5) fade *= smoothstep(uGap.z, uGap.z + 2.0 * uPitch, off);
    // In the near view a dot of the disc, or of what falls from it, is smaller the farther it is
    // from the eye (DEPTH).
    float away = uNear > 0.5 ? min(1.0, pow(${DEPTH.near.toFixed(2)} * uEye.x / length(P - vec3(0.0, 0.0, uEye.x)), ${DEPTH.shrink.toFixed(2)})) : 1.0;
    // The heat over which a dot of the disc is the first colour: lower nearest the eye (HOUSE).
    float amber = mix(${HOUSE.first.toFixed(2)}, ${HOUSE.near.toFixed(2)}, uNear > 0.5 && kind < 0.5 ? smoothstep(0.8, 1.0, away) : 0.0);
    // Doppler and the climb out: the dot moves round the hole, at the speed of an orbit there.
    vec3 v = way * (-sin(phi) * u1 + cos(phi) * u2);
    float beta = min(inversesqrt(max(r - 2.0, 0.5)), 0.62);
    float g = shift(v, beta, leaving(s, n, R), R);
    // Where the dots gather (LIGHT): a dot's light, and of the places for a dot there the share
    // that has one. In the house's grains only; the fine grain is lit by how bright it is, as it was.
    float light = 0.0;
    float gather = 1.0;
    if (uLight > 0.5 && kind < 0.5 && !fine) {
      // How much its speed toward the eye gathers its light forward: the shift without the climb
      // out of the hole and without the slowing of its clock, which would dim the inner edge.
      float toward = g * uEye.y * inversesqrt(max(1.0 - 2.0 / R, 0.05) * (1.0 - beta * beta));
      // How far from the hole it counts as: beside the hole and behind it, as far as it is; in
      // front of it, toward the eye, as far as it is seen from the knot.
      vec2 seenAt = (at - uRim.xy) / uSouth.z;
      float alongLine = dot(seenAt, uRimWay.xy) - 1.0;
      float seenFar = ${DISC.inner.toFixed(1)} + ${SHADOW.toFixed(3)} * length(vec2(alongLine * (alongLine < 0.0 ? ${LIGHT.lee.toFixed(2)} : 1.0), ${LIGHT.wide.toFixed(2)} * dot(seenAt, uSouth.xy)));
      float far = mix(r, seenFar, smoothstep(0.0, 0.5, n.z));
      light = pow(${DISC.inner.toFixed(1)} / max(far, ${DISC.inner.toFixed(1)}), ${LIGHT.fall.toFixed(2)}) * pow(toward, ${LIGHT.beam.toFixed(2)});
      if (!small) light *= pow(aB.z / 0.85, ${LIGHT.patch.toFixed(2)});
      gather = mix(${LIGHT.floor.toFixed(3)}, 1.0, clamp(light / ${LIGHT.full.toFixed(2)}, 0.0, 1.0));
      // The south (SOUTH): below the disc's line out to a little past the shadow's edge, and all
      // that is seen against the shadow but a little by the knot, few are left, and those deeper.
      float out_ = off / uSouth.z;
      float below = (1.0 - smoothstep(${SOUTH.full.toFixed(2)}, ${SOUTH.ends.toFixed(2)}, out_)) * smoothstep(${SOUTH.below[0].toFixed(2)}, ${SOUTH.below[1].toFixed(2)}, dot(bearing, uSouth.xy));
      float against = (1.0 - smoothstep(0.92, 1.06, out_)) * smoothstep(${SOUTH.knot[0].toFixed(2)}, ${SOUTH.knot[1].toFixed(2)}, length(seenAt - uRimWay.xy));
      float south = max(below, against);
      gather *= mix(1.0, ${SOUTH.left.toFixed(3)}, south);
      light *= mix(1.0, ${SOUTH.deep.toFixed(2)}, south);
    }
    // How much the hole spreads or squeezes its light, against where it would be seen with no
    // hole there: where it is squeezed, the fine dots thin, so the picture keeps the disc's own brightness.
    vec3 straight = unbent(R, s.psi);
    float spread = abs(s.path.z) * s.path.x / max(straight.x * abs(straight.y), 1e-6);
    float shown = uOrder < 0.5 ? ${SHOWN[0].toFixed(3)} : (uOrder < 1.5 ? ${SHOWN[1].toFixed(3)} : ${SHOWN[2].toFixed(3)});
    float most = uOrder < 0.5 ? 10.0 : (uOrder < 1.5 ? ${(REACH[1] - 0.09).toFixed(2)} : ${(REACH[2] - 0.09).toFixed(2)});
    float seen = kind < 0.5 ? smoothstep(aB.w - 0.08, aB.w + 0.08, min(spread * shown, most)) : 1.0;
    // Its distance as the first drawing had it, for its light and colour.
    float first = ${DISC.warm.toFixed(1)} + (r - ${DISC.inner.toFixed(1)}) / uStretch;
    // The light that has gone round the hole gathers in a ring at the shadow's edge. It is
    // brightest where the disc's approaching side feeds it and all but gone where the side going
    // away does; only a few of its dots are kept.
    float ring = uOrder > 0.5 ? 1.0 - smoothstep(${(SHADOW + 0.2).toFixed(3)}, ${(SHADOW + 0.6).toFixed(3)}, s.path.x) : 0.0;
    float along = pow(0.5 + 0.5 * way * s.side.x, ${RING.lean.toFixed(2)});
    if (fine || small) {
      float keep = mix(1.0, ${RING.keep.toFixed(2)}, ring);
      float kept = 1.0 - smoothstep(keep - 0.04, keep + 0.04, hash(aB.w * 977.0, aA.z));
      // Light from the hottest, nearest matter; the light of the dots coming towards the eye is
      // gathered forward, and the light of the dots going away is spread thin.
      alpha = aB.z * pow(g, ${BEAM.toFixed(2)}) * seen * fade * bent;
      // Light that has gone round the hole comes mostly from the inner edge: it is paler.
      colour = tint(pow(g, 0.7) * pow(${DISC.warm.toFixed(1)} / first, 0.75) + 0.22 * min(uOrder, 1.5));
      // What falls in takes the colour of its light's shift alone: deeper the nearer the horizon.
      if (kind > 0.5) {
        colour = tint(1.15 * pow(g, 1.4));
        alpha *= 1.5;
      }
      alpha *= mix(1.0, along * ${RING.light.toFixed(2)}, ring) * kept;
      // Smaller the farther from the eye, and smaller still in the light that has gone round. In
      // the fine grain, where a dot is lit by how bright it is, it keeps its light as it shrinks.
      radius *= mix(uOrder > 0.5 ? 0.8 : 1.0, 0.6, ring) * away;
      if (fine) alpha *= min(1.0 / (away * away), 4.0);
      if (small) {
        // A finer dot of the mix is drawn whole, in a flat colour as the house's are, where the
        // light there is enough by its own chance: the brighter the disc, the more of them.
        if (hash(aB.x * 91.7, 4.3) > alpha * ${MIX.gain.toFixed(2)} * gather) { hide(); return; }
        float heat = pow(g, 0.7) * pow(${DISC.warm.toFixed(1)} / first, 0.75) + 0.22 * min(uOrder, 1.5);
        colour = flat_(heat, light, amber, hash(aB.x * 71.3, 5.9), kind);
        alpha = 1.0;
        radius *= ${MIX.size.toFixed(2)};
      }
    } else {
      // The house's dots lie on rings that each turn as one, so a ring's dots keep their places
      // to one another. Each dot works out how far apart on the window its ring and the next
      // are, and it and the next on its ring, from the paths of the light and the camera; and of
      // the rings, and of the dots on a ring, it shows an even share, so the dots that show lie
      // about one to a place for a dot, as the word's do, however near the eye or the hole they are.
      // A place is smaller the farther it is from the eye, as a dot is (DEPTH): the far side's
      // dots are smaller and lie closer, as the far water's do at home.
      float place = uPitch * away;
      vec2 outward = shifted(s, n, R, aC.y, vec3(0.0));
      vec2 onward = shifted(s, n, R, 0.0, v * (aC.z / R));
      float alongRing = length(onward) / place;
      float acrossRings = abs(onward.x * outward.y - onward.y * outward.x) / max(length(onward), 1e-6) / place;
      // A ring's dots do not all show or go at one place on it: each takes its ring's key give or
      // take a little of it, so where a ring is coming or going its dots are some there and some
      // not, and not a line of small ones.
      float ringKey = aB.w * (1.0 + (hash(aB.x * 17.3, 2.9) - 0.5) * 0.3);
      // Where the dots gather, and the hole draws a ring's dots farther apart than a place, more of
      // the rings show, so as many of the places there have a dot.
      if (uLight > 0.5) acrossRings *= clamp(alongRing, 1.0, 4.0);
      // The light that has gone round needs only the first of the rings: see REACH.
      if (uOrder > 0.5) acrossRings = min(acrossRings, uOrder < 1.5 ? ${((REACH[1] - 0.02) / 1.15).toFixed(2)} : ${((REACH[2] - 0.02) / 1.15).toFixed(2)});
      // A dot's light shows in its colour: the side coming towards the eye, its light gathered
      // forward, paler; the side going away as full and deeper.
      float heat = pow(g, 0.7) * pow(${DISC.warm.toFixed(1)} / first, 0.75) * sqrt(aB.z) + 0.22 * min(uOrder, 1.5);
      float fill = aC.x * gather * mix(1.0, along * ${RING.keep.toFixed(2)}, ring);
      vec2 range = mix(uLoose, uBody, smoothstep(0.2, 0.8, aC.x));
      // A dot comes and goes by growing and shrinking, as the word's do, over a little of its own
      // share, so where few show few are caught small; one too small is not drawn.
      vec2 band = vec2(ringKey, aB.y) * 0.03 + 0.0002;
      float grow = smoothstep(ringKey - band.x, ringKey + band.x, min(acrossRings, 1.0)) * smoothstep(aB.y - band.y, aB.y + band.y, min(alongRing, 1.0) * fill);
      // The middle of a clump is a body, at least as large as most of a body's dots, so a fall can
      // be seen; its stragglers are loose.
      float least = 0.0;
      if (kind > 0.5) {
        heat = 1.15 * pow(g, 1.4);
        range = aC.z > 0.5 ? uBody : uLoose;
        least = aC.z > 0.5 ? 0.7 : 0.0;
        grow = 1.0;
      }
      grow *= fade;
      // Its size in its range is its own chance, as each of the word's dots has; its distance
      // from the eye then makes it smaller (below).
      float cells = mix(range.x, range.y, max(hash(aB.x * 37.7, 6.1), least)) * grow;
      // Each strays from its place on the ring by a little of a place, as the word's dots stray from their cells.
      nudge = (vec2(hash(aB.x * 53.1, 1.7), hash(aB.x * 29.3, 8.1)) - 0.5) * uStray * place;
      vSeat = at + nudge;
      if (cells < uLeast) { hide(); return; }
      // The least size holds only for a dot coming or going; it is then smaller with distance, and
      // smaller still in the bent ring at the shadow's edge.
      radius = cells * uPitch * uSize * away * mix(1.0, ${DEPTH.ring.toFixed(2)}, ring);
      // Between two colours each dot takes one or the other by its own chance, the share of each
      // shifting across the band, so the heat reads as heat and not as a shape.
      colour = flat_(heat, light, amber, hash(aB.x * 71.3, 5.9), kind);
      alpha = 1.0;
    }
  } else {
    // A star, or the faint glow far behind the hole: drawn on a sphere round the hole, where it
    // would be with no hole there, and then where the hole puts it. A star drifts; the glow, much
    // farther off, does not. In the near view a star is a direction from the hole, turned slowly
    // round the disc's axis; in the level view a place on the picture, drifting across it.
    float Rs = uSky.x;
    vec3 n;
    float many = aC.x;
    if (uNear > 0.5) {
      float a = uSky.y * uTime;
      vec3 w = aA.xyz;
      n = w * cos(a) + cross(up, w) * sin(a) + up * dot(up, w) * (1.0 - cos(a));
    } else {
      vec2 q = aA.xy;
      if (kind < 2.5) q.x = uSky.z + mod(q.x - uSky.z + uSky.y * uTime, uSky.w);
      float rho = length(q);
      q += vec2(-q.y, q.x) / max(rho, 1e-4) * aA.z;
      rho = length(q);
      if (rho > Rs * 0.95) { hide(); return; }
      n = vec3(q / Rs, -sqrt(1.0 - rho * rho / (Rs * Rs)));
    }
    Seen s = see(n, Rs);
    if (!placed(s.dir, at)) { hide(); return; }
    // A ring round the shadow is kept clear of the stars, and the band in it of the glow (RIM).
    if (length(at - uRim.xy) < (kind < 2.5 ? uGap.x : uRim.w)) { hide(); return; }
    // How much the hole draws it out round itself, and how much it squeezes it across that.
    vec3 straight = unbent(Rs, s.psi);
    float round_ = s.path.x / max(straight.x, 1e-4);
    float across = abs(s.path.w) / max(abs(straight.z), 1e-4);
    float twinkle = sin(uTime * (0.4 + aB.x) * (1.0 - uStill) + aB.x * 40.0);
    if (fine) {
      // Its dots lie on one another when it is far from the hole, and spread into an arc near it.
      float far = 1.0 - pow(1.0 - aB.z, 1.0 / many);
      alpha = mix(far, aB.z, clamp((round_ - 1.0) / max(many - 1.0, 1e-3), 0.0, 1.0)) * min(1.0, across);
      // The glow is too faint to see except where the hole brings it up.
      if (kind > 2.5) alpha *= smoothstep(2.0, 9.0, round_ * across);
      else alpha *= 0.86 + 0.14 * twinkle;
    } else {
      // One dot, as the sky's at home: its own light and a slow twinkle of its own, and fainter
      // where the hole squeezes it.
      alpha = aB.z * (0.62 + 0.38 * twinkle) * min(1.0, across);
      radius *= uSize;
    }
    colour = mix(uStars[0], uStars[1], aC.y);
  }

  if (alpha < 0.002) { hide(); return; }
  alpha = min(alpha, 1.0);
  vRadius = radius * uRatio * grown;
  vColour = vec4(colour, fine ? ${(1 - GLOW).toFixed(2)} : 1.0) * alpha * uStrength;
  vec2 p = at + nudge;
  vSeat = p;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  gl_PointSize = vRadius * 2.0 + 2.0;
}
`;

/** A round dot with an edge one pixel soft; one smaller than a pixel is as faint as it is small. */
const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColour;
in float vRadius;
out vec4 colour;

void main() {
  float d = length(gl_PointCoord - 0.5) * (vRadius * 2.0 + 2.0);
  float edge = clamp(vRadius + 0.5 - d, 0.0, 1.0);
  colour = vColour * edge * edge * (3.0 - 2.0 * edge) * min(1.0, vRadius * vRadius * 4.0);
}
`;

/**
 * The deep shadow: a square round the hole, of which only the inside of the shadow's edge is
 * drawn, as the dark of no light at all. It is drawn before the dots, so the near side of the
 * disc still crosses in front of it.
 */
const SHADE_VERTEX = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform vec3 uPlace;
// The shadow's radius in pixels, how soft its edge is, and how much of the light it takes.
uniform vec3 uShade;
out vec2 vAt;

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vAt = corner * (uShade.x + 2.0);
  vec2 p = uPlace.xy + vAt;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}
`;

const SHADE_FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 uShade;
in vec2 vAt;
out vec4 colour;

void main() {
  float d = length(vAt);
  colour = vec4(0.0, 0.0, 0.0, uShade.z * (1.0 - smoothstep(uShade.x - uShade.y, uShade.x + 0.5, d)));
}
`;

interface Program {
  program: WebGLProgram;
  uniform: (name: string) => WebGLUniformLocation | null;
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string, writes?: string[]): Program | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error('blackhole:', gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  if (writes) gl.transformFeedbackVaryings(program, writes, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error('blackhole:', gl.getProgramInfoLog(program));
    return null;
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

/* ------------------------------------------------------------------ the dots */

type Vec = [number, number, number];
const dot3 = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * The camera. The hole is at the middle of its frame and the eye along z from it: in the level
 * view as good as far off, in the near view at NEAR.eye. Its right, up and forward in that frame;
 * how many pixels a radian is at the window's middle; the window's point it looks at; how far
 * the eye is and how much slower a clock goes there; and where the shadow is on the window, its
 * middle and radius in pixels.
 */
interface Camera {
  right: Vec;
  up: Vec;
  ahead: Vec;
  focal: number;
  middle: [number, number];
  eye: number;
  slow: number;
  shade: [number, number, number];
}

interface Laid {
  data: Float32Array;
  /** How many of each kind there are, in order: the sky, the finer dots of the mix, the disc, what falls, the string round the shadow. */
  sky: number;
  small: number;
  disc: number;
  falls: number;
  rim: number;
  /** The string round the shadow and the rings kept clear (RIM), as the program reads them: uRim, uRimWay and uGap. */
  rimAt: [number, number, number, number];
  rimWay: [number, number, number, number];
  gap: [number, number, number];
  /** How far apart the string's rows are, in pixels; and the south (SOUTH), as the program reads it: uSouth. */
  row: number;
  south: [number, number, number];
  /** The stretch of sky the level view's stars come round in. */
  tile: [number, number];
  /** The house's dot on this window. */
  dot: HouseDot;
  size: number;
  camera: Camera;
}

/**
 * Where the hole sits and how large. In the level view, on a wide window towards the right and a
 * little above the middle; on a narrow one in the middle of its upper part, and smaller against
 * the page. In the near view, high at the right, as NEAR has it. The same size in both: its
 * middle on the window, and pixels to one of its units there.
 */
function placing(w: number, h: number, hole: Hole, view: View): [number, number, number] {
  const narrow = 1 - smooth(560, 1040, w);
  const across = (0.205 + 0.17 * narrow) * w;
  // The Size card scales what the window allows, so it changes the hole on any window.
  const unit = (Math.min(across, h * (0.34 - 0.1 * narrow)) / SPAN) * HOLES[hole];
  if (view === 'near') {
    return [w * (NEAR.wide[0] + (NEAR.narrow[0] - NEAR.wide[0]) * narrow), h * (NEAR.wide[1] + (NEAR.narrow[1] - NEAR.wide[1]) * narrow), unit];
  }
  return [w * (0.665 - 0.165 * narrow), h * (0.46 - 0.055 * narrow), unit];
}

/**
 * The camera for a window. The level view's looks straight at the hole from far off, turned by
 * ROLL. The near view's is turned so that the hole falls where placing puts it and the disc's
 * line there climbs at NEAR.roll, and it takes in as much of the sky as keeps the shadow the size
 * it has in the level view.
 */
function aim(w: number, h: number, hole: Hole, view: View): Camera {
  const [x, y, unit] = placing(w, h, hole, view);
  if (view === 'level') {
    const roll = (ROLL * Math.PI) / 180;
    const far = 1e6;
    return {
      right: [Math.cos(roll), -Math.sin(roll), 0],
      up: [Math.sin(roll), Math.cos(roll), 0],
      ahead: [0, 0, -1],
      focal: unit * far,
      middle: [x, y],
      eye: far,
      slow: 1,
      shade: [x, y, SHADOW * unit],
    };
  }
  const eye = NEAR.eye;
  const slow = Math.sqrt(1 - 2 / eye);
  // The hole's place from the window's middle, up being up; and the shadow's angle at the eye.
  const o: [number, number] = [x - w / 2, h / 2 - y];
  const off = Math.hypot(o[0], o[1]);
  const alpha = Math.asin((SHADOW * slow) / eye);
  const want = SHADOW * unit;
  const sized = (f: number): number => {
    const th = 2 * Math.atan(off / (2 * f));
    return f * (Math.tan((th + alpha) / 2) - Math.tan((th - alpha) / 2));
  };
  let focal = want / alpha;
  for (let i = 0; i < 8; i++) focal *= want / sized(focal);
  // The way to the hole, in the camera's frame.
  const q: [number, number] = [o[0] / (2 * focal), o[1] / (2 * focal)];
  const qq = q[0] * q[0] + q[1] * q[1];
  const to: Vec = [(2 * q[0]) / (1 + qq), (2 * q[1]) / (1 + qq), (1 - qq) / (1 + qq)];
  const th = Math.acos(clamp(to[2], -1, 1));
  const ph = Math.atan2(to[1], to[0]);
  // The disc's line at the hole, in the camera's frame: on the window it climbs at the roll. The
  // lens keeps angles, so that is the way out from the window's middle turned by the difference.
  const outward: Vec = [Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph), -Math.sin(th)];
  const round: Vec = [-Math.sin(ph), Math.cos(ph), 0];
  const narrow = 1 - smooth(560, 1040, w);
  const turn = ((NEAR.roll[0] + (NEAR.roll[1] - NEAR.roll[0]) * narrow) * Math.PI) / 180 - ph;
  const line: Vec = [0, 1, 2].map((i) => Math.cos(turn) * outward[i]! + Math.sin(turn) * round[i]!) as Vec;
  // The hole's frame to the camera's: the disc's line (x) to that line, the way to the hole (-z)
  // to `to`, and the hole's up (y) to the camera's up, as in the level view.
  const third = cross3(to, line);
  const right: Vec = [line[0], third[0], -to[0]];
  const up: Vec = [line[1], third[1], -to[1]];
  const ahead: Vec = [line[2], third[2], -to[2]];
  // The shadow: a circle on the sky, so a circle on the window, a little off from the hole's middle.
  const thh = 2 * Math.atan(off / (2 * focal));
  const inner = 2 * focal * Math.tan((thh - alpha) / 2);
  const outer = 2 * focal * Math.tan((thh + alpha) / 2);
  const way = off > 0 ? [o[0] / off, o[1] / off] : [0, 0];
  const mid = (inner + outer) / 2;
  return { right, up, ahead, focal, middle: [w / 2, h / 2], eye, slow, shade: [w / 2 + way[0]! * mid, h / 2 - way[1]! * mid, (outer - inner) / 2] };
}

/** Where a point in the hole's frame is seen on the window, by the straight line to the eye. */
function project(c: Camera, p: Vec): [number, number] | null {
  const d: Vec = [p[0], p[1], p[2] - c.eye];
  const l = Math.hypot(d[0], d[1], d[2]);
  const k = [dot3(c.right, d) / l, dot3(c.up, d) / l, dot3(c.ahead, d) / l] as const;
  if (1 + k[2] < 0.15) return null;
  const s = (2 * c.focal) / (1 + k[2]);
  return [c.middle[0] + s * k[0], c.middle[1] - s * k[1]];
}

/** A distance from the hole as the first drawing had it, when the disc ended at 21. */
const firstOf = (r: number, stretch: number): number => DISC.warm + (r - DISC.inner) / stretch;
/** The first drawing's light at a distance: brightest at the inner edge, thinning out to its end. */
const glow = (e: number): number => (DISC.warm / e) ** 1.25 * (1 - smooth(SHAPE.fade, SHAPE.outer, e)) * smooth(DISC.warm - 0.01, DISC.warm + 0.35, e);
/**
 * The house's disc: of the places for a dot at a distance, the share that has one. Every place
 * has one out to HOUSE.full of the way; past it, fewer and fewer to none at its end.
 */
const packing = (r: number, outer: number): number => 1 - smooth(DISC.inner + HOUSE.full * (outer - DISC.inner), outer, r);

/** Lay out the dots for a window of this size: the same seed, the same dots. */
function lay(w: number, h: number, hole: Hole, tilt: Tilt, grain: Grain, view: View, light: Light): Laid {
  const rand = random(20261210);
  const between = (lo: number, hi: number): number => lo + rand() * (hi - lo);
  const camera = aim(w, h, hole, view);
  const [cx, cy, unit] = placing(w, h, hole, view);
  const outer = outerOf(view);
  const stretch = stretchOf(view);
  const houseDots = houseDot(w, h);
  const factor = dotSize();
  const out: number[] = [];
  const dot = (a: readonly number[], b: readonly number[], c: readonly number[], into: number[] = out): void => {
    into.push(a[0]!, a[1]!, a[2]!, a[3]!, b[0]!, b[1]!, b[2]!, b[3]!, c[0]!, c[1]!, c[2]!, c[3]!);
  };

  // The sky, behind everything. In the level view the stars lie over the window and a little
  // past it, where the drift brings them round, and in the fine grain the glow lies close behind
  // the hole, where it can be brought up. In the near view the stars lie all round the sphere, as
  // many to the window as in the level view, and turn through it.
  const margin = 10;
  const left = -cx / unit - margin;
  const right = (w - cx) / unit + margin;
  const top = cy / unit + margin;
  const bottom = -(h - cy) / unit - margin;
  const stars = view === 'near' ? Math.round((4 * Math.PI * camera.focal ** 2) / SKY.each) : Math.round(((right - left) * (top - bottom) * unit * unit) / SKY.each);
  for (let k = 0; k < stars; k++) {
    let place: [number, number, number];
    if (view === 'near') {
      const z = 2 * rand() - 1;
      const a = rand() * TAU;
      place = [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z];
    } else {
      place = [between(left, right), between(bottom, top), 0];
    }
    const light = 0.12 + 0.62 * rand() ** 3;
    const size = 0.45 + 0.75 * rand() ** 3;
    const seed = rand();
    const tone = rand();
    if (grain !== 'fine') {
      // As the sky's at home: a radius from its range, most of them small, and a light of its own.
      const glint = 0.3 + 0.7 * rand();
      dot([place[0], place[1], place[2], 2], [seed, STAR_RADIUS[0] + (STAR_RADIUS[1] - STAR_RADIUS[0]) * rand() ** 3, glint, 0], [1, tone, 0, 0]);
      continue;
    }
    if (view === 'near') {
      dot([place[0], place[1], place[2], 2], [seed, size, light, 0], [1, tone, 0, 0]);
      continue;
    }
    for (let j = 0; j < SKY.dots; j++) {
      dot([place[0], place[1], (j / (SKY.dots - 1) - 0.5) * 2 * SKY.spread * (0.6 + size), 2], [seed, size, light, 0], [SKY.dots, tone, 0, 0]);
    }
  }
  if (grain === 'fine' && view === 'level') {
    for (let k = 0; k < GLOWING.count; k++) {
      // Gathered behind the hole, as the core of something far off would be.
      const r = GLOWING.reach * rand() ** 1.3;
      const a = rand() * TAU;
      const light = between(0.14, 0.4);
      const size = between(0.45, 0.7);
      const tone = 0.4 + 0.6 * rand();
      const spread = GLOWING.spread * between(0.5, 1.5);
      for (let j = 0; j < GLOWING.dots; j++) {
        dot([r * Math.cos(a), r * Math.sin(a), (j / (GLOWING.dots - 1) - 0.5) * 2 * spread, 3], [rand(), size, light, 0], [GLOWING.dots, tone, 0, 0]);
      }
    }
  }
  const sky = out.length / STRIDE;
  // The parts of the data, in order: the sky, the finer dots, the house's rings, and what falls.
  const parts: number[][] = [out];

  const house: number[][] = [];
  if (grain !== 'fine') {
    // The house's disc: rings, each with its dots evenly round it. Each ring has a key, and each
    // dot a key on its ring, spread evenly by the golden ratio: a dot shows where its keys are
    // under the shares the window needs there. So the rings lie as close as the window needs
    // where it sees them largest: near the hole, where it spreads the light, and in the near view
    // where they come close to the eye. A dot that could never show, past where the disc thins,
    // is not laid.
    const closer = (r: number, [inner, far]: readonly [number, number]): number => far + (inner - far) * (DISC.inner / r) ** 1.5;
    const t = (TILTS_OF[view][tilt] * Math.PI) / 180;
    const at = (r: number, phi: number): Vec => [r * Math.cos(phi), -r * Math.sin(phi) * Math.sin(t), r * Math.sin(phi) * Math.cos(t)];
    // How many pixels a step across the rings and a step round one take, at most, where a ring is
    // on the window, with no hole there; no more than HOUSE.most of a step at the hole.
    const seen = (r: number): [number, number] => {
      let across = 0;
      let round = 0;
      const steps = 240;
      for (let i = 0; i < steps; i++) {
        const phi = (i / steps) * TAU;
        const p = project(camera, at(r, phi));
        if (!p || p[0] < -20 || p[1] < -20 || p[0] > w + 20 || p[1] > h + 20) continue;
        const pr = project(camera, at(r + 0.02, phi));
        const pp = project(camera, at(r, phi + 0.02 / r));
        if (!pr || !pp) continue;
        const sr = [(pr[0] - p[0]) / 0.02, (pr[1] - p[1]) / 0.02] as const;
        const sp = [(pp[0] - p[0]) / 0.02, (pp[1] - p[1]) / 0.02] as const;
        const length = Math.hypot(sp[0], sp[1]);
        round = Math.max(round, length);
        across = Math.max(across, Math.abs(sr[0] * sp[1] - sr[1] * sp[0]) / Math.max(length, 1e-9));
      }
      return [Math.min(across, unit * HOUSE.most), Math.min(round, unit * HOUSE.most)];
    };
    // Brighter patches: the dots in one are hotter, and as the disc turns, quicker inside than
    // out, each is drawn out into an arc.
    const patches = Array.from({ length: 90 }, () => {
      let r: number = DISC.inner;
      do r = Math.sqrt(DISC.inner ** 2 + rand() * (outer ** 2 - DISC.inner ** 2));
      while (rand() > packing(r, outer));
      return { r, phi: rand() * TAU, wide: between(0.4, 1.4), long: between(0.15, 0.5) * Math.sqrt(DISC.warm / firstOf(r, stretch)), lit: between(0.35, 0.6) };
    });
    const rings: { key: number; data: number[] }[] = [];
    for (let j = 0, r = DISC.inner + houseDots.pitch / (2 * unit * HOUSE.rings[0]); r < outer; j++) {
      const [across, round] = seen(r);
      const apart = houseDots.pitch / Math.max(across * HOUSE.spare, unit * closer(r, HOUSE.rings));
      const near = houseDots.pitch / Math.max(round * HOUSE.spare, unit * closer(r, HOUSE.along));
      const shared = packing(r, outer);
      const count = Math.round((TAU * r) / near);
      const step = TAU / count;
      const start = rand() * TAU;
      const ring = { key: (j * GOLD) % 1, data: [] as number[] };
      const close = patches.filter((patch) => Math.abs(r - patch.r) < 3 * patch.wide);
      for (let i = 0; i < count; i++) {
        const key = (i * GOLD + j * 0.31) % 1;
        if (key > shared) continue;
        const phi = start + i * step;
        let lit = 0;
        for (const patch of close) {
          const off = (r - patch.r) / patch.wide;
          const along = ((((phi - patch.phi) % TAU) + TAU * 1.5) % TAU - Math.PI) / patch.long;
          if (Math.abs(along) > 3) continue;
          lit = Math.max(lit, patch.lit * Math.exp(-off * off - along * along));
        }
        dot([r, phi, 0, 0], [rand(), key, 0.85 + lit, ring.key], [shared, apart, step * r, 0], ring.data);
      }
      rings.push(ring);
      r += apart;
    }
    // In the order they come to show as the light is spread: see REACH.
    rings.sort((a, b) => a.key - b.key);
    for (const ring of rings) house.push(ring.data);
  }
  // The finer dots, alone or among the house's, which they lie under.
  let small = 0;
  if (grain !== 'house') {
    // The fine disc, as first drawn and drawn out. More dots near the inner edge, where it is
    // hottest; some loose, the rest in streaks that lie along an orbit and keep together as they go round.
    const fine: number[] = [];
    const mark = grain === 'mix' ? 1 : 0;
    const share = clamp((unit / 15) ** 2, 0.32, 1.25) * (view === 'near' ? 1.4 : 1) * (grain === 'mix' ? MIX.share : 1);
    const many = Math.round(DOTS.disc * DOTS.more * share);
    const sample = (): number => {
      const a = Math.sqrt(DISC.warm);
      const b = Math.sqrt(SHAPE.outer);
      return (a + rand() * (b - a)) ** 2;
    };
    const out_ = (e: number): number => DISC.inner + (e - DISC.warm) * stretch;
    let made = 0;
    while (made < many) {
      if (rand() < DOTS.streaks) {
        const centre = sample();
        // As long round as it was, so drawn out it is no longer than it was.
        const long = (between(0.3, 1.3) * Math.sqrt(DISC.warm / centre) * centre) / out_(centre);
        const count = Math.round(between(10, 32));
        const phi = rand() * TAU;
        const wide = out_(centre) * between(0.004, 0.014);
        const lit = between(0.85, 1.3);
        for (let j = 0; j < count && made < many; j++, made++) {
          const r = Math.max(DISC.inner, out_(centre) + (rand() + rand() - 1) * wide);
          const along = (rand() - 0.5) * long;
          // Brighter in its middle than at its ends.
          const mid = 1 - 0.5 * Math.abs((2 * along) / long);
          dot([r, phi + along, (rand() - 0.5) * 0.018 * r, 0], [rand(), between(0.55, 0.95), clamp(glow(firstOf(r, stretch)) * lit * mid * between(0.75, 1)), rand()], [0, 0, 0, mark], fine);
        }
      } else {
        const r = out_(sample());
        dot([r, rand() * TAU, (rand() - 0.5) * 0.024 * r, 0], [rand(), between(0.5, 0.9), clamp(glow(firstOf(r, stretch)) * between(0.5, 0.95)), rand()], [0, 0, 0, mark], fine);
        made++;
      }
    }
    // In the order they come to show as the light is spread (see REACH): shuffled, each dot's key
    // its place in the shuffle. It draws on its own seed, so what is laid after it is as it was.
    const count = fine.length / STRIDE;
    const order = Array.from({ length: count }, (_, i) => i);
    const deal = random(20261211);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(deal() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const sorted = new Array<number>(fine.length);
    order.forEach((from, i) => {
      for (let k = 0; k < STRIDE; k++) sorted[i * STRIDE + k] = fine[from * STRIDE + k]!;
      sorted[i * STRIDE + 7] = (i + 0.5) / count;
    });
    parts.push(sorted);
    if (grain === 'mix') small = count;
  }
  parts.push(...house);
  const disc = parts.reduce((sum, part) => sum + part.length, 0) / STRIDE - sky - small;

  // What falls in: a few clumps of three to seven dots, which take turns. The first of each, and a
  // second in a large one, is its middle.
  const tail: number[] = [];
  parts.push(tail);
  for (let k = 0; k < FALLS.clumps; k++) {
    const count = 3 + Math.floor(rand() * 5);
    const seed = rand() * 100;
    for (let j = 0; j < count; j++) {
      const middle = j < Math.max(1, Math.floor(count / 3));
      const spread = middle ? 0.35 : 1;
      dot([(rand() - 0.5) * 0.4 * spread, (rand() - 0.5) * 0.12 * spread, seed, 1], [rand(), between(0.95, 1.25), between(0.8, 1), 0], [k, FALLS.clumps, middle ? 1 : 0, 0], tail);
    }
  }
  const falls = tail.length / STRIDE;

  // The string round the shadow (RIM): evenly round it, each dot with its place on it and a chance
  // of its own. On the window: the side of the hole that feeds it, where the side of the disc
  // coming toward the eye is seen, and which way it flows, as the disc goes from that side to the
  // side nearest the eye.
  const placeHole = houseDots.pitch * holeAway(view);
  const [sx, sy, sr] = camera.shade;
  const ringR = sr + RIM.gap * placeHole;
  const rim = Math.max(12, Math.round((TAU * ringR) / (RIM.apart * placeHole * (grain === 'fine' ? 0.5 : 1))));
  // Where the dots gather (LIGHT) the string has more rows where it is lit most, each row's dots
  // between the last's, so by the side that feeds it the band is as full as dots can lie.
  const rows = light === 'gathered' && grain !== 'fine' ? RIM.rows.length : 1;
  const rimDots: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < rim; k++) dot([((k + (row % 2) / 2) / rim) * TAU, row, 0, 4], [rand(), 0, rand(), 0], [0, 0, 0, 0], rimDots);
  }
  parts.push(rimDots);
  const way = view === 'near' ? NEAR.way : 1;
  const lean = (TILTS_OF[view][tilt] * Math.PI) / 180;
  const middle = project(camera, [0, 0, 0]);
  const feeds = project(camera, [DISC.inner * way, 0, 0]);
  const nearest = project(camera, [0, -DISC.inner * Math.sin(lean), DISC.inner * Math.cos(lean)]);
  let lit: [number, number] = [-1, 0];
  let south: [number, number] = [0, 1];
  let flow = 0;
  if (middle && feeds && nearest) {
    const a = [feeds[0] - middle[0], feeds[1] - middle[1]] as const;
    const b = [nearest[0] - middle[0], nearest[1] - middle[1]] as const;
    const long = Math.hypot(a[0], a[1]) || 1;
    const down = Math.hypot(b[0], b[1]) || 1;
    lit = [a[0] / long, a[1] / long];
    south = [b[0] / down, b[1] / down];
    // From the side that feeds it on towards the near side; on the window angles grow clockwise.
    flow = Math.sign(a[0] * b[1] - a[1] * b[0]) * (TAU / TURN) * PACE;
  }

  const data = new Float32Array((sky + small + disc + falls + rim * rows) * STRIDE);
  let offset = 0;
  for (const part of parts) {
    data.set(part, offset);
    offset += part.length;
  }
  return {
    data,
    sky,
    small,
    disc,
    falls,
    rim: rim * rows,
    rimAt: [sx, sy, ringR, sr + RIM.clear * placeHole],
    rimWay: [lit[0], lit[1], flow, RIM.size * holeAway(view)],
    gap: [sr * RIM.stars, sr * RIM.bent, sr * RIM.falls],
    row: (Math.sqrt(3) / 2) * RIM.apart * placeHole,
    south: [south[0], south[1], sr],
    tile: [left, right - left],
    dot: houseDots,
    size: factor,
    camera,
  };
}

/* ------------------------------------------------------------------ the scene */

interface Dots {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
}

interface Scene {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  program: Program | null;
  shade: Program | null;
  texture: WebGLTexture | null;
  dots: Dots | null;
  laid: Laid | null;
  built: string;
  /** When the dots were last laid. */
  laidAt: number;
  tilt: Tilt;
  hue: Hue;
  hole: Hole;
  shadow: Shadow;
  grain: Grain;
  view: View;
  light: Light;
  tones: Float32Array;
  flat: Float32Array;
  stars: Float32Array;
  started: number;
  frame: number;
  lost: boolean;
  /** What a frame costs the script, smoothed, in milliseconds; and how many frames since it was told. */
  cost: number;
  frames: number;
  /** How much of its light it has, 0 to 1. */
  strength: number;
  /** Whether the canvas is its own: the study's is; behind a page it shares the word's, which the page clears. */
  own: boolean;
  /** Lets go of what it listens to on the window and the canvas. */
  controller: AbortController;
  /** How far the word behind a page has let go, 0 to 1: 1 on the study. */
  rise: number;
  /** The disc's dots as seats for the word's: being worked out on the card, known (with which of the dots each is), and the word's dots seated in them. */
  finding: Finding | null;
  seating: (Seating & { ids: Int32Array }) | null;
  sitting: Sitting | null;
}

/**
 * How many of the disc's dots are looked at for seats: a share of them spread through it, of which
 * those that show on the window are kept. Enough that the word's dots on a large window each have
 * one of their own; few enough to read back at once. Where the dots gather (LIGHT) about a third as
 * many of the disc's dots show as when it was packed all over, so about three times as many are
 * looked at, and about as many seats are kept as were.
 */
const LOOKED = 330_000;

/** Seats being worked out: which dots, a copy of their numbers, where the program wrote them, and the fence that says it has. */
interface Finding {
  ids: Int32Array;
  seats: Dots;
  out: WebGLBuffer;
  count: number;
  sync: WebGLSync | null;
}

/**
 * The word's dots seated in the disc: for each, in the word's order, a copy of its seat's numbers;
 * where the program writes where each seat is; which of the disc's dots are seats. Stale once the
 * dots are laid out again, till the word is dealt the new seats.
 */
interface Sitting {
  seats: Dots;
  out: WebGLBuffer;
  marks: WebGLBuffer;
  count: number;
  stale: boolean;
}

/** Dots on the card as the program reads them: twelve numbers each. */
function dotsOf(gl: WebGL2RenderingContext, program: WebGLProgram, data: Float32Array): Dots {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  ['aA', 'aB', 'aC'].forEach((name, i) => {
    const at = gl.getAttribLocation(program, name);
    if (at < 0) return;
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
  });
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  return { vao, buffer };
}

/** Any colour CSS can write, as the three numbers the graphics card takes. */
let probe: CanvasRenderingContext2D | null | undefined;
function rgb(colour: string): [number, number, number] {
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!probe || !colour) return [0, 0, 0];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

function shades(list: readonly Shade[]): Float32Array {
  const css = getComputedStyle(document.documentElement);
  const tones = new Float32Array(list.length * 3);
  list.forEach(([ramp, step], i) => tones.set(rgb(css.getPropertyValue(`--aura-ramp-${ramp}-${step}`).trim()), i * 3));
  return tones;
}

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';

function read(): { tilt: Tilt; hue: Hue; hole: Hole; shadow: Shadow; grain: Grain; view: View; light: Light } {
  const q = new URLSearchParams(location.search);
  const tilt = q.get('tilt');
  const hue = q.get('hue');
  const hole = q.get('hole');
  return {
    tilt: tilt === 'low' || tilt === 'high' ? tilt : 'mid',
    hue: hue === 'blue' ? 'blue' : 'amber',
    hole: hole === 'small' || hole === 'large' ? hole : 'mid',
    shadow: q.get('shadow') === 'page' ? 'page' : 'deep',
    grain: q.get('grain') === 'fine' ? 'fine' : q.get('grain') === 'house' ? 'house' : 'mix',
    view: q.get('view') === 'level' ? 'level' : 'near',
    light: q.get('light') === 'even' ? 'even' : 'gathered',
  };
}

/** The study's scene, on its own canvas and loop. */
let current: Scene | null = null;

function prepare(s: Scene): boolean {
  const { gl } = s;
  // Behind a page it writes where its seats are, for the word's dots.
  s.program = compile(gl, VERTEX, FRAGMENT, SEAT_VARYINGS);
  if (!s.program) return false;
  s.shade = s.shadow === 'deep' ? compile(gl, SHADE_VERTEX, SHADE_FRAGMENT) : null;
  // The table of light's paths: four numbers a place, read exactly, between places by hand.
  const { data } = trace(s.view === 'near' ? NEAR.eye : Infinity);
  s.texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, s.texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TABLE.cols, TABLE.rows, 0, gl.RGBA, gl.FLOAT, data);
  s.dots = null;
  s.built = '';
  return true;
}

function layOut(s: Scene, w: number, h: number): void {
  const { gl } = s;
  s.laid = lay(w, h, s.hole, s.tilt, s.grain, s.view, s.light);
  s.tones = shades(HUES[s.hue]);
  s.flat = new Float32Array([...rgb(inkColour(true)), ...shades(FLAT[s.hue])]);
  s.stars = shades(STARS);
  if (s.dots) {
    gl.deleteBuffer(s.dots.buffer);
    gl.deleteVertexArray(s.dots.vao);
  }
  s.dots = dotsOf(gl, s.program!.program, s.laid.data);
  // The word's dots sat in the last laying: it is dealt this one's seats, once they are found.
  s.seating = null;
  if (s.sitting) s.sitting.stale = true;
  dropFinding(s);
  s.built = `${w}x${h}`;
  s.laidAt = performance.now();
  s.canvas.dataset.dots = String(s.laid.sky + s.laid.small + s.laid.disc + s.laid.falls + s.laid.rim);
  s.canvas.dataset.pitch = s.laid.dot.pitch.toFixed(3);
}

function draw(s: Scene, t: number, still: boolean): void {
  const { gl, canvas } = s;
  if (s.lost || gl.isContextLost() || !s.program) return;
  const began = performance.now();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w === 0 || h === 0) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  // While the window is dragged to a new size, the dots are laid again at most every RELAY
  // milliseconds; in between, the last laying is drawn.
  if (s.built !== `${w}x${h}` && (!s.dots || began - s.laidAt > RELAY)) layOut(s, w, h);
  const laid = s.laid!;
  const p = s.program;

  gl.viewport(0, 0, canvas.width, canvas.height);
  // On a canvas it shares with the word, the page has cleared it already.
  if (s.own) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const cam = laid.camera;
  // The deep shadow first, so the dots lie over it. It is as deep as the scene is strong, and
  // behind a page comes as the disc does.
  if (s.shade) {
    const up = s.rise * s.rise * (3 - 2 * s.rise);
    gl.useProgram(s.shade.program);
    gl.uniform2f(s.shade.uniform('uView'), w, h);
    gl.uniform3f(s.shade.uniform('uPlace'), cam.shade[0], cam.shade[1], 0);
    gl.uniform3f(s.shade.uniform('uShade'), cam.shade[2], DEEP.soft, DEEP.take * s.strength * up);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.useProgram(p.program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, s.texture);
  gl.uniform1i(p.uniform('uPaths'), 0);
  gl.uniform2f(p.uniform('uView'), w, h);
  gl.uniform1f(p.uniform('uRatio'), ratio);
  gl.uniform1f(p.uniform('uTime'), t);
  gl.uniform1f(p.uniform('uStill'), still ? 1 : 0);
  gl.uniform1f(p.uniform('uStrength'), s.strength);
  gl.uniform2f(p.uniform('uEye'), cam.eye, cam.slow);
  gl.uniform3f(p.uniform('uRight'), ...cam.right);
  gl.uniform3f(p.uniform('uUp'), ...cam.up);
  gl.uniform3f(p.uniform('uAhead'), ...cam.ahead);
  gl.uniform1f(p.uniform('uFocal'), cam.focal);
  gl.uniform2f(p.uniform('uMiddle'), cam.middle[0], cam.middle[1]);
  const tilt = (TILTS_OF[s.view][s.tilt] * Math.PI) / 180;
  gl.uniform2f(p.uniform('uTilt'), Math.cos(tilt), Math.sin(tilt));
  gl.uniform1f(p.uniform('uStretch'), stretchOf(s.view));
  gl.uniform1f(p.uniform('uNear'), s.view === 'near' ? 1 : 0);
  // A turn at the inner edge takes TURN seconds; the angle a second goes as one over the distance, counted as from 6 (DISC), to the power of one and a half.
  gl.uniform1f(p.uniform('uSpin'), (s.view === 'near' ? NEAR.way : 1) * (TAU / TURN) * DISC.warm ** 1.5);
  gl.uniform1f(p.uniform('uGrain'), s.grain === 'fine' ? 1 : s.grain === 'mix' ? 2 : 0);
  gl.uniform1f(p.uniform('uPitch'), laid.dot.pitch);
  gl.uniform1f(p.uniform('uSize'), laid.size);
  gl.uniform2f(p.uniform('uBody'), laid.dot.body[0], laid.dot.body[1]);
  gl.uniform2f(p.uniform('uLoose'), laid.dot.loose[0], laid.dot.loose[1]);
  gl.uniform1f(p.uniform('uLeast'), laid.dot.least);
  gl.uniform1f(p.uniform('uStray'), laid.dot.stray);
  gl.uniform3fv(p.uniform('uFlat'), s.flat);
  if (s.view === 'near') gl.uniform4f(p.uniform('uSky'), NEAR.sky, SKY.drift / SKY.sphere, 0, 0);
  else gl.uniform4f(p.uniform('uSky'), SKY.sphere, SKY.drift, laid.tile[0], laid.tile[1]);
  gl.uniform3fv(p.uniform('uTones'), s.tones);
  gl.uniform3fv(p.uniform('uStars'), s.stars);
  gl.uniform4f(p.uniform('uRim'), ...laid.rimAt);
  gl.uniform4f(p.uniform('uRimWay'), ...laid.rimWay);
  gl.uniform3f(p.uniform('uGap'), ...laid.gap);
  gl.uniform1f(p.uniform('uRow'), laid.row);
  gl.uniform1f(p.uniform('uLight'), s.light === 'gathered' ? 1 : 0);
  gl.uniform3f(p.uniform('uSouth'), ...laid.south);
  const sitting = s.sitting && !s.sitting.stale ? s.sitting : null;
  gl.uniform1f(p.uniform('uRise'), s.rise);
  gl.uniform1f(p.uniform('uSeated'), sitting ? 1 : 0);
  if (s.dots) {
    gl.bindVertexArray(s.dots.vao);
    // The sky first, under the hole and straight. Then the finer dots, so the house's lie over
    // them, and then the house's: each time the light that has gone round, then under, then
    // straight, and of the first two only the first share (see REACH). What falls in only straight.
    const draw = (order: number, first: number, count: number): void => {
      gl.uniform1f(p.uniform('uOrder'), order);
      if (count > 0) gl.drawArrays(gl.POINTS, first, count);
    };
    draw(1, 0, laid.sky);
    draw(0, 0, laid.sky);
    // The string round the shadow, behind the disc.
    draw(0, laid.sky + laid.small + laid.disc + laid.falls, laid.rim);
    // In the house's grains the light that has gone once round lies wholly in the ring kept clear
    // (RIM), and where the dots gather the light that has gone under is not drawn (SOUTH): neither
    // is sent to the card.
    const round = s.grain === 'fine';
    const under = round || s.light === 'even';
    for (const [first, count, tail] of [
      [laid.sky, laid.small, 0],
      [laid.sky + laid.small, laid.disc, laid.falls],
    ] as const) {
      if (round) draw(2, first, Math.ceil(count * REACH[2]));
      if (under) draw(1, first, Math.ceil(count * REACH[1]));
      draw(0, first, count + tail);
    }
  }
  gl.bindVertexArray(null);
  // Behind a page: its seats, found once it is laid out; and while the word's dots are on their
  // way, where each one's seat is now, whole and straight.
  if (!s.own && s.dots) {
    if (s.finding) found(s, w, h);
    else if (!s.seating && s.grain !== 'fine') find(s);
    if (sitting && s.rise > 0 && s.rise < 1) {
      gl.uniform1f(p.uniform('uOrder'), 0);
      gl.uniform1f(p.uniform('uRise'), 1);
      gl.uniform1f(p.uniform('uSeated'), 0);
      captureSeats(gl, sitting.seats.vao, sitting.out, sitting.count);
    }
  }
  s.cost += (performance.now() - began - s.cost) * 0.05;
  // Told on the canvas now and then, for whoever is measuring.
  if (++s.frames >= 30 || still) {
    s.frames = 0;
    canvas.dataset.cost = s.cost.toFixed(3);
  }
}

/**
 * Start working out the seats: a share of the house's dots of the disc, spread through it, run
 * through the program as they are now, whole and straight, and kept where the card can be asked
 * for them once it has done. The program is in use with this frame's uniforms.
 */
function find(s: Scene): void {
  const { gl } = s;
  const laid = s.laid!;
  const p = s.program!;
  const first = laid.sky + laid.small;
  const count = Math.min(laid.disc, LOOKED);
  if (count <= 0) {
    s.seating = { x: new Float32Array(0), y: new Float32Array(0), count: 0, ids: new Int32Array(0) };
    return;
  }
  const ids = new Int32Array(count);
  const copy = new Float32Array(count * STRIDE);
  const jitter = random(20261212);
  for (let k = 0; k < count; k++) {
    const id = first + Math.min(laid.disc - 1, Math.floor(((k + jitter()) * laid.disc) / count));
    ids[k] = id;
    copy.set(laid.data.subarray(id * STRIDE, (id + 1) * STRIDE), k * STRIDE);
  }
  const seats = dotsOf(gl, p.program, copy);
  const out = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, out);
  gl.bufferData(gl.ARRAY_BUFFER, count * SEAT_FLOATS * 4, gl.STREAM_READ);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.uniform1f(p.uniform('uOrder'), 0);
  gl.uniform1f(p.uniform('uRise'), 1);
  gl.uniform1f(p.uniform('uSeated'), 0);
  captureSeats(gl, seats.vao, out, count);
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  s.finding = { ids, seats, out, count, sync };
}

/** Once the card has done, keep as seats those of the dots looked at that show on the window. */
function found(s: Scene, w: number, h: number): void {
  const { gl } = s;
  const f = s.finding!;
  if (f.sync && gl.getSyncParameter(f.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return;
  const back = new Float32Array(f.count * SEAT_FLOATS);
  gl.bindBuffer(gl.COPY_READ_BUFFER, f.out);
  gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, back);
  gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  const kept: number[] = [];
  for (let k = 0; k < f.count; k++) {
    const x = back[k * SEAT_FLOATS]!;
    const y = back[k * SEAT_FLOATS + 1]!;
    if (back[k * SEAT_FLOATS + 2]! > 0 && x >= 0 && y >= 0 && x <= w && y <= h) kept.push(k);
  }
  s.seating = {
    x: Float32Array.from(kept, (k) => back[k * SEAT_FLOATS]!),
    y: Float32Array.from(kept, (k) => back[k * SEAT_FLOATS + 1]!),
    count: kept.length,
    ids: Int32Array.from(kept, (k) => f.ids[k]!),
  };
  s.canvas.dataset.seats = String(kept.length);
  dropFinding(s);
}

function dropFinding(s: Scene): void {
  const f = s.finding;
  s.finding = null;
  if (!f || s.gl.isContextLost()) return;
  const { gl } = s;
  if (f.sync) gl.deleteSync(f.sync);
  gl.deleteBuffer(f.seats.buffer);
  gl.deleteVertexArray(f.seats.vao);
  gl.deleteBuffer(f.out);
}

/** Let the word's dots' seats go. */
function unsit(s: Scene): void {
  const sitting = s.sitting;
  s.sitting = null;
  if (!sitting || s.gl.isContextLost()) return;
  const { gl } = s;
  gl.deleteBuffer(sitting.seats.buffer);
  gl.deleteVertexArray(sitting.seats.vao);
  gl.deleteBuffer(sitting.out);
  gl.deleteBuffer(sitting.marks);
}

/**
 * Seat the word's dots in the disc: `seats` gives, for each in the word's order, which of the
 * seats found it takes. Those wait for them; the buffer given is where the program writes, each
 * frame the dots are on their way, where each seat is.
 */
function sit(s: Scene, seats: Int32Array): WebGLBuffer | null {
  unsit(s);
  const { gl } = s;
  const laid = s.laid;
  const seating = s.seating;
  if (!laid || !seating || !s.program || !s.dots || s.lost || gl.isContextLost()) return null;
  const count = seats.length;
  const copy = new Float32Array(count * STRIDE);
  const marks = new Float32Array(laid.sky + laid.small + laid.disc + laid.falls + laid.rim);
  for (let k = 0; k < count; k++) {
    const id = seating.ids[seats[k]!]!;
    copy.set(laid.data.subarray(id * STRIDE, (id + 1) * STRIDE), k * STRIDE);
    marks[id] = 1;
  }
  const out = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, out);
  gl.bufferData(gl.ARRAY_BUFFER, count * SEAT_FLOATS * 4, gl.DYNAMIC_COPY);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  s.sitting = { seats: dotsOf(gl, s.program.program, copy), out, marks: markSeats(gl, s.program.program, s.dots.vao, marks), count, stale: false };
  return out;
}

function run(now: number): void {
  const s = current;
  if (!s) return;
  s.frame = 0;
  if (calm()) {
    draw(s, STILL, true);
    return;
  }
  draw(s, (now - s.started) / 1000 + WARM, false);
  if (!document.hidden) s.frame = requestAnimationFrame(run);
}

function wake(): void {
  const s = current;
  if (!s || s.frame || s.lost) return;
  if (calm()) {
    draw(s, STILL, true);
    return;
  }
  s.frame = requestAnimationFrame(run);
}

/** Let go of everything a scene made on its canvas's context, and of what it listens to. */
function release(s: Scene): void {
  s.controller.abort();
  cancelAnimationFrame(s.frame);
  s.frame = 0;
  const { gl } = s;
  if (gl.isContextLost()) return;
  unsit(s);
  dropFinding(s);
  if (s.dots) {
    gl.deleteBuffer(s.dots.buffer);
    gl.deleteVertexArray(s.dots.vao);
  }
  if (s.texture) gl.deleteTexture(s.texture);
  if (s.program) gl.deleteProgram(s.program.program);
  if (s.shade) gl.deleteProgram(s.shade.program);
  s.dots = null;
  s.texture = null;
  s.program = null;
  s.shade = null;
  // The study's canvas goes with the page: let its context go now, not when it is collected. A
  // canvas shared with the word stays, and so does its context.
  if (s.own) gl.getExtension('WEBGL_lose_context')?.loseContext();
}

function stop(): void {
  const s = current;
  current = null;
  if (s) release(s);
}

/**
 * A scene on a canvas, ready to be laid out, or null where the graphics card will not have it.
 * On a lost context it lets go of what it had; when the context comes back it makes it again,
 * and the study's loop picks up. `grain` is the page's, where the address does not ask for one.
 */
function create(canvas: HTMLCanvasElement, own: boolean, grain?: Grain): Scene | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const knobs = read();
  const { tilt, hue, hole, shadow, view, light } = knobs;
  const s: Scene = {
    canvas,
    gl,
    program: null,
    texture: null,
    dots: null,
    laid: null,
    built: '',
    laidAt: -Infinity,
    tilt,
    hue,
    hole,
    shadow,
    grain: grain && !new URLSearchParams(location.search).has('grain') ? grain : knobs.grain,
    view,
    light,
    shade: null,
    tones: new Float32Array(30),
    flat: new Float32Array(9),
    stars: new Float32Array(6),
    started: performance.now(),
    frame: 0,
    lost: gl.isContextLost(),
    cost: 0,
    frames: 0,
    strength: 1,
    own,
    controller: new AbortController(),
    rise: 1,
    finding: null,
    seating: null,
    sitting: null,
  };
  const { signal } = s.controller;
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      s.lost = true;
      cancelAnimationFrame(s.frame);
      s.frame = 0;
      s.dots = null;
      s.texture = null;
      s.program = null;
      s.shade = null;
      s.finding = null;
      s.seating = null;
      s.sitting = null;
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      s.lost = false;
      if (prepare(s) && current === s) wake();
    },
    { signal },
  );
  return s;
}

function start(): void {
  stop();
  const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-blackhole]');
  if (!canvas) return;
  const s = create(canvas, true);
  if (!s) return;
  current = s;
  const { signal } = s.controller;
  // A still picture is drawn again when the window changes, and once more when it has settled; a
  // moving one sees it on its next frame.
  let settle = 0;
  signal.addEventListener('abort', () => clearTimeout(settle));
  addEventListener(
    'resize',
    () => {
      if (current === s && !s.frame) wake();
      clearTimeout(settle);
      settle = setTimeout(() => current === s && !s.frame && wake(), RELAY + 20);
    },
    { signal, passive: true },
  );
  if (!s.lost && prepare(s)) wake();
  marks({ ...read() });
}

/**
 * Put the black hole on a canvas the page draws on already (the word's, lib/dots.ts), to be
 * drawn on the page's own loop: no loop, clearing or context of its own; the word's dots come to
 * sit in it (Stand). Its knobs are read from the page's address as the study reads them; `grain`
 * is the page's own, unless the address asks for one. Null where the graphics card will not have it.
 */
export function mountBlackHole(canvas: HTMLCanvasElement, options: { grain?: Grain } = {}): Stand | null {
  const s = create(canvas, false, options.grain);
  if (!s) return null;
  if (!s.lost && !prepare(s)) {
    release(s);
    return null;
  }
  return {
    frame(now, still, strength, rise) {
      s.strength = strength;
      s.rise = rise;
      draw(s, still ? STILL : (now - s.started) / 1000 + WARM, still);
    },
    seats: () => (s.lost ? null : s.seating),
    sit: (seats) => sit(s, seats),
    stop: () => release(s),
  };
}

/** The study's switches: each link keeps the others' settings and changes its own; the one in use is marked. */
function marks(now: Record<string, string>): void {
  const plain: Record<string, string> = { tilt: 'mid', hue: 'amber', hole: 'mid', shadow: 'deep', grain: 'mix', view: 'near', light: 'gathered' };
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-blackhole-set]')) {
    const [key = '', value = ''] = (link.dataset.blackholeSet ?? '').split(':');
    const url = new URL(location.href);
    if (value === plain[key]) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
    link.href = url.pathname + url.search;
    link.setAttribute('aria-current', now[key] === value ? 'true' : 'false');
  }
}

document.addEventListener('astro:page-load', start);
document.addEventListener('astro:before-swap', stop);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) wake();
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
  const s = current;
  if (!s) return;
  cancelAnimationFrame(s.frame);
  s.frame = 0;
  wake();
});

export {};
