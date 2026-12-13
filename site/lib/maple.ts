/**
 * Demo only: a second backdrop for a page, a Japanese maple in the wind, drawn in the house's
 * dots, the same dots the word on the home page is made of (lib/particles.ts gives their
 * spacing and sizes, lib/dots.ts the size every scene draws them at). The tree stands at the
 * window's left edge with part of it past the edge, and the wind blows to the right in gusts
 * that come and pass. Leaves let go from the crown's edge and are carried right across the page
 * and out past its right edge, or sink and land on the ground along the way. A pale moon can
 * stand behind the tree. The study at lab/maple shows it behind a page.
 *
 * The tree is grown, not drawn, from a seed: the same seed grows the same tree. It grows in one
 * of two habits.
 *
 * - Windswept, the one shown first. A short thick trunk twists up in an S from roots that grip
 *   the ground, leaning with the wind, and forks low into a few crooked limbs. The wind has
 *   pulled every shoot over to the right as it grew, so the crown is long on the side the wind
 *   blows to and short on the side it comes from. Most twigs end in a clump of leaves, and the
 *   clumps on one branch lie together as a pad, with sky between the pads.
 * - Tiers. A slender trunk forks low into leaders that put out limbs reaching wide and level,
 *   so the leaves lie in flat sprays in tiers, as a maple grows where the wind is gentle.
 *
 * How thick the wood is comes from how many leaves it carries. It grows in three dimensions and
 * is seen from a little above.
 *
 * It is drawn as the word is: the window is a grid of cells the house's pitch apart, and a cell
 * whose point (strayed a little from its middle) lies in the wood or in a clump of leaves holds
 * one round dot, of one flat colour. A dot near an outline is small enough to stay inside it.
 * Where leaves lie over wood the dot is a leaf, unless the wood is a limb nearer the eye. Round a
 * pad that lies over something farther off, and round a limb that lies over leaves, a cell or
 * two is left empty, so the one stands off the other. Wood too thin to fill a cell and a half
 * across, and the roots, are files of dots a cell apart along them. Leaves in the air and on
 * the ground are dots too, the size of the dots that leave the word, at full strength from the
 * crown till they go out past the right edge. One that lands lies a while, then grows smaller
 * till it is gone.
 *
 * Everything moves on one clock, and nothing overshoots or stretches: each dot moves with the
 * branch it is on, each branch sways on the one it grows from, and on top of that each dot of
 * the tree sways about its own place as the word's dots do. Someone who has asked for less
 * motion gets one still picture.
 *
 * Its colours are the palette's, read from the page when it is laid out. `?habit=windswept|tiers`,
 * `?wind=calm|breeze|gusty`, `?leaves=red|amber|both`, `?wood=neutral|ink`, `?moon=on|off` and
 * `?seed=<n>` try others.
 *
 * The study draws it on a canvas of its own (`canvas[data-maple]`), on a loop of its own. Behind
 * the site's pages it is one of the scenes in turn (lib/rotation.ts): `mountMaple` puts it on the
 * canvas the word is drawn on, and lib/canvases.ts draws it there on the page's one loop, under
 * the word, with as much of its light as the page wants. There the word's dots come to sit in
 * it as the hero scrolls out (lib/dots.ts): the tree offers its dots as seats and writes where
 * each one is while the word's dots are on their way, its seats wait for them, and the wind takes
 * no leaf till the tree is whole.
 */
import { captureSeats, dotSize, markSeats, RISEN, SEAT_FLOATS, SEAT_VARYINGS, type Seating, type Stand } from './dots.ts';
import { houseDot, inkColour } from './particles.ts';

const TAU = Math.PI * 2;

type Habit = 'windswept' | 'tiers';

/** How one kind of branch grows: the trunk, then each kind out from it to the twigs. */
interface Kind {
  /** How long a branch of this kind is, least and most, before what its place does to it. */
  length: readonly [number, number];
  /** How steeply it sets off, the slope it comes round to (each its own, between these), and how quickly: a share for each unit of length. Radians. */
  rise: readonly [number, number];
  level: readonly [number, number];
  pull: number;
  /** How much it wanders as it grows: radians of turn for each unit of length. */
  wander: number;
  /** How far apart its elbows are, and how sharply it turns at one. Radians. */
  kink: readonly [number, number];
  /** How hard the wind pulls it over to the right as it grows, for each unit of length. */
  sweep: number;
  /** Its side shoots: from how far along it (a share of its length), how far apart, and how far round from it. */
  from: number;
  every: number;
  off: readonly [number, number];
  /** How many it forks into at its end, least and most, and how far apart they set off. */
  fork: readonly [number, number];
  spread: number;
}

/** What each habit grows from, and how it is seen and moves. */
interface Form {
  /** How far one step along a branch is as it grows; the crown is about one across. */
  step: number;
  /** How thick a twig with one clump is; a branch with more is thicker, as the clumps it carries add up. */
  twig: number;
  pipe: number;
  /** How far above level it is seen from, in radians. */
  tilt: number;
  /** The paces its branches swing at, from the first kind after the trunk out to the twigs. Radians a second. */
  rates: readonly [number, number, number, number];
  /** The tree that grows when no other is asked for: the one that read best of the first few. */
  seed: number;
  kinds: readonly Kind[];
}

const FORMS: Record<Habit, Form> = {
  windswept: {
    step: 0.012,
    twig: 0.0016,
    pipe: 2.4,
    tilt: 0.1,
    rates: [1.0, 1.6, 2.6, 3.1],
    seed: 6,
    kinds: [
      // The trunk is grown on its own (see TRUNK); here only how many limbs it forks into.
      { length: [0, 0], rise: [0, 0], level: [0, 0], pull: 0, wander: 0, kink: [1, 0], sweep: 0, from: 1, every: 1, off: [0, 0], fork: [4, 5], spread: 0 },
      // Limbs: thin beside the trunk, crooked, rising and coming round to nearly level, swept
      // over to the right and bowing at their ends.
      { length: [0.25, 1], rise: [0.35, 0.95], level: [-0.05, 0.45], pull: 1.7, wander: 2.2, kink: [0.06, 0.45], sweep: 1.35, from: 0.12, every: 0.08, off: [0.6, 1.3], fork: [2, 3], spread: 0.6 },
      // Branches: out from the limbs and a little up, crooked.
      { length: [0.06, 0.24], rise: [0.1, 0.65], level: [0.05, 0.5], pull: 2, wander: 3, kink: [0.045, 0.5], sweep: 1.5, from: 0.2, every: 0.032, off: [0.55, 1.2], fork: [2, 3], spread: 0.7 },
      // Branchlets: short and fine, fanning out.
      { length: [0.04, 0.09], rise: [0.1, 0.7], level: [0.1, 0.6], pull: 2, wander: 3.5, kink: [0.03, 0.45], sweep: 1.1, from: 0.25, every: 0.03, off: [0.6, 1.2], fork: [2, 3], spread: 0.75 },
      // Twigs: short, reaching up and out, most ending in a clump of leaves.
      { length: [0.015, 0.04], rise: [0.3, 1], level: [0.3, 0.8], pull: 1, wander: 4, kink: [1, 0], sweep: 1, from: 1, every: 1, off: [0, 0], fork: [0, 0], spread: 0 },
    ],
  },
  tiers: {
    step: 0.016,
    twig: 0.0017,
    pipe: 2.5,
    tilt: 0.18,
    rates: [0.8, 1.25, 1.9, 2.9],
    seed: 3,
    kinds: [
      // The trunk: short, leaning out towards the page, sinuous, forking low.
      { length: [0.1, 0.14], rise: [1.2, 1.3], level: [1.25, 1.25], pull: 0, wander: 1.6, kink: [1, 0], sweep: 0, from: 1, every: 1, off: [0, 0], fork: [3, 4], spread: 0 },
      // Leaders: steeply up and out from the fork, putting out a limb every so often on the way.
      { length: [0.4, 0.54], rise: [1.0, 1.25], level: [0.78, 0.78], pull: 1.4, wander: 2.6, kink: [1, 0], sweep: 0, from: 0.14, every: 0.085, off: [0.8, 1.5], fork: [2, 3], spread: 0.8 },
      // Limbs: out wide, coming round to level, the low ones bowing a little at their ends. How
      // long each is, the dome decides.
      { length: [0.4, 0.6], rise: [0.3, 0.6], level: [0.02, 0.02], pull: 3.6, wander: 2.6, kink: [1, 0], sweep: 0, from: 0.18, every: 0.07, off: [0.7, 1.2], fork: [2, 2], spread: 0.55 },
      // Branchlets: level, fanning out from the limbs.
      { length: [0.1, 0.17], rise: [-0.05, 0.3], level: [0.02, 0.02], pull: 2.6, wander: 3.4, kink: [1, 0], sweep: 0, from: 0.22, every: 0.048, off: [0.65, 1.1], fork: [2, 3], spread: 0.6 },
      // Twigs: each ends in a flat spray of leaves.
      { length: [0.03, 0.07], rise: [-0.1, 0.5], level: [0.1, 0.1], pull: 2, wander: 4, kink: [1, 0], sweep: 0, from: 1, every: 1, off: [0, 0], fork: [0, 0], spread: 0 },
    ],
  },
};

/**
 * The windswept trunk: how long it is, least and most; how thick at the foot; how far it leans
 * with the wind; and how far its S swings it, first back over the foot, then out under the
 * crown, in radians; how much it flares at the foot, and how much wider than halfway up its
 * foot may be at most; and how long its roots are, least and most. And how many of its twigs
 * are bare, as a share.
 */
const TRUNK = { length: [0.3, 0.36], radius: 0.064, lean: 0.3, swing: 0.75, flare: 0.35, foot: 1.45, roots: [0.1, 0.2] } as const;
const BARE = 0.12;
/**
 * The windswept crown: an egg lying on its side, its middle well to the right of the foot.
 * Where its middle is, and how far it reaches from there across, up and away. A limb grows as
 * far as the crown lets it, less what its branches and twigs add beyond it.
 */
const CROWN = { x: 0.42, y: 0.62, wide: 0.74, tall: 0.33, deep: 0.36 } as const;
/**
 * The tiered crown: a dome, how far out it reaches, where its lowest leaves are and how tall it
 * is above them, and how square its shoulders are (2 is round; more is broader at the top). A
 * limb grows as far as the dome lets it at the height it levels off, so the crown is broad and
 * low, the tiers lower down reach farthest, and its edge is a run of tiers.
 */
const DOME = { wide: 1, base: 0.17, tall: 0.62, square: 2.6 } as const;

/** A clump or a flat spray of leaves: the point of the wood it grows from, how wide it is, and a number of its own. */
interface Clump {
  at: number;
  r: number;
  seed: number;
}

/** The tree as grown: every point of its wood, in crown units, x across, y up and z away. */
interface Tree {
  habit: Habit;
  x: number[];
  y: number[];
  z: number[];
  parent: number[];
  /** The kind of branch each point is on: 0 for the trunk (and the roots), up to 4 for a twig. */
  level: number[];
  radius: number[];
  /** How far along the wood it is from the foot. */
  far: number[];
  /** How far it sways, 0 at the foot and 1 at the farthest twig. */
  flex: number[];
  /**
   * How much of that is the swaying of each kind of branch it is on, out from the trunk, and the
   * pace each of those keeps. A branch sways on the one it grows from, so its sway is theirs and
   * then its own.
   */
  share: Float32Array[];
  phase: number[][];
  clumps: Clump[];
  /** Where the roots start among the points; none past it are anything else. */
  roots: number;
}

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

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp = (x: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, x));
const smooth = (lo: number, hi: number, x: number): number => {
  const c = clamp((x - lo) / (hi - lo));
  return c * c * (3 - 2 * c);
};
/** Eases in and out, with nothing past either end. */
const smoother = (x: number): number => {
  const c = clamp(x);
  return c * c * c * (c * (c * 6 - 15) + 10);
};

/** A tree with nothing grown yet, and the way to add a point of wood to it. */
function sapling(habit: Habit): [Tree, (x: number, y: number, z: number, parent: number, level: number, phase: number[]) => number] {
  const tree: Tree = { habit, x: [], y: [], z: [], parent: [], level: [], radius: [], far: [], flex: [], share: [], phase: [], clumps: [], roots: Infinity };
  const add = (x: number, y: number, z: number, parent: number, level: number, phase: number[]): number => {
    tree.x.push(x);
    tree.y.push(y);
    tree.z.push(z);
    tree.parent.push(parent);
    tree.level.push(level);
    tree.phase.push(phase);
    tree.far.push(parent >= 0 ? tree.far[parent]! + Math.hypot(x - tree.x[parent]!, y - tree.y[parent]!, z - tree.z[parent]!) : 0);
    return tree.x.length - 1;
  };
  return [tree, add];
}

/** How much of the sway of each kind of branch a point has: its parent's, and its own on top. */
function shares(tree: Tree): void {
  for (let i = 0; i < tree.x.length; i++) {
    const share = new Float32Array(4);
    const p = tree.parent[i]!;
    if (p >= 0) {
      share.set(tree.share[p]!);
      const level = tree.level[i]!;
      if (level > 0) share[level - 1] = share[level - 1]! + tree.flex[i]! - tree.flex[p]!;
    }
    tree.share.push(share);
  }
}

/** How many clumps each point of the wood carries, its own and all those beyond it. */
function loads(tree: Tree): Float64Array {
  const load = new Float64Array(tree.x.length);
  for (const clump of tree.clumps) load[clump.at] = load[clump.at]! + 1;
  for (let i = tree.x.length - 1; i > 0; i--) load[tree.parent[i]!] = load[tree.parent[i]!]! + load[i]!;
  return load;
}

/** How far from this point, going this way across, the windswept crown ends, at a height a limb from here reaches. */
function crownAhead(x: number, y: number, z: number, az: number): number {
  const at = clamp(y, CROWN.y - CROWN.tall * 0.9, CROWN.y + CROWN.tall * 0.9);
  const k = Math.sqrt(1 - ((at - CROWN.y) / CROWN.tall) ** 2);
  const a = CROWN.wide * k;
  const c = CROWN.deep * k;
  const ux = Math.cos(az);
  const uz = Math.sin(az);
  const px = x - CROWN.x;
  const qa = (ux / a) ** 2 + (uz / c) ** 2;
  const qb = 2 * ((px * ux) / (a * a) + (z * uz) / (c * c));
  const qc = (px / a) ** 2 + (z / c) ** 2 - 1;
  const d = qb * qb - 4 * qa * qc;
  return d < 0 ? 0 : Math.max(0, (-qb + Math.sqrt(d)) / (2 * qa));
}

function growWindswept(seed: number): Tree {
  const form = FORMS.windswept;
  const kinds = form.kinds;
  const rand = random(seed);
  const between = (lo: number, hi: number): number => lo + rand() * (hi - lo);
  const [tree, add] = sapling('windswept');
  /** The trunk's and the roots' own thickness; the rest of the wood takes its from what it carries. */
  const fixed = new Map<number, number>();
  /** Where each limb leaves the trunk: how far along the wood, and how thick the trunk is there. */
  const base = new Map<number, readonly [number, number]>();
  const still = [0, 0, 0, 0];

  /** How long a branch of this kind is, grown from this point, this way, and this far along the one it is on. */
  const lengthOf = (level: number, from: number, az: number, along: number): number => {
    const [least, most] = kinds[level]!.length;
    if (level >= 3) return between(least, most) * (1 - 0.3 * along);
    // A limb or a branch goes as far as the crown lets it, a little longer as it rises on the way.
    const room = crownAhead(tree.x[from]!, tree.y[from]! + (level === 1 ? 0.2 : 0.05), tree.z[from]!, az) * 1.1;
    return clamp((room - (level === 1 ? 0.2 : 0.05)) * between(0.7, 1.1), least, most);
  };

  const shoot = (from: number, azimuth: number, rise: number, length: number, level: number, phases: number[], foot?: readonly [number, number]): void => {
    const kind = kinds[level]!;
    const child = kinds[level + 1];
    const own = [...phases];
    own[level - 1] = rand() * TAU;
    const steps = Math.max(2, Math.round(length / form.step));
    const step = length / steps;
    // Its own slow wander: a turn and a lift that come and go along it.
    const turn = [kind.wander * between(-1, 1), between(5, 11), rand() * TAU] as const;
    const lift = [kind.wander * 0.45 * between(-1, 1), between(5, 11), rand() * TAU] as const;
    let at = from;
    let az = azimuth;
    let el = rise;
    let side = rand() < 0.5 ? 1 : -1;
    let next = kind.from * length + kind.every * rand();
    let elbow = kind.kink[0] * between(0.5, 1.2);
    const settle = between(kind.level[0], kind.level[1]);
    for (let i = 1; i <= steps; i++) {
      const gone = i * step;
      el += (settle - el) * Math.min(1, kind.pull * step);
      el += lift[0] * Math.sin(lift[1] * gone + lift[2]) * step;
      az += turn[0] * Math.sin(turn[1] * gone + turn[2]) * step + (rand() - 0.5) * kind.wander * 0.3 * Math.sqrt(step);
      // An elbow now and then: the line goes on a new way, as old wood does.
      if (gone >= elbow) {
        az += (rand() < 0.5 ? -1 : 1) * kind.kink[1] * between(0.5, 1);
        el += kind.kink[1] * between(-0.5, 0.5);
        elbow = gone + kind.kink[0] * between(0.6, 1.4);
      }
      // The wind pulls it over to the right, and a little down, as it grows.
      let dx = Math.cos(el) * Math.cos(az) + kind.sweep * step;
      let dy = Math.sin(el) - kind.sweep * step * 0.18;
      let dz = Math.cos(el) * Math.sin(az);
      const long = Math.hypot(dx, dy, dz);
      dx /= long;
      dy /= long;
      dz /= long;
      el = Math.asin(dy);
      az = Math.atan2(dz, dx);
      at = add(tree.x[at]! + dx * step, tree.y[at]! + dy * step, tree.z[at]! + dz * step, at, level, own);
      if (foot) base.set(at, foot);
      if (child && gone >= next && gone < length - step) {
        const off = side * between(kind.off[0], kind.off[1]);
        shoot(at, az + off, between(child.rise[0], child.rise[1]), lengthOf(level + 1, at, az + off, gone / length), level + 1, own);
        // A branch turns a little away from a shoot it puts out: another elbow.
        az -= off * 0.18;
        side = -side;
        next = gone + kind.every * between(0.7, 1.3);
      }
    }
    if (!child) {
      // Most twigs end in a clump of leaves; a few are bare, and show as fine wood.
      const r = between(0.034, 0.054);
      const mine = rand();
      if (rand() >= BARE) tree.clumps.push({ at, r, seed: mine });
      return;
    }
    const n = Math.round(between(kind.fork[0], kind.fork[1]));
    for (let k = 0; k < n; k++) {
      const way = az + (k - (n - 1) / 2) * kind.spread + between(-0.2, 0.2) * kind.spread;
      const set = between(child.rise[0], child.rise[1]);
      shoot(at, way, el + (set - el) * 0.6, lengthOf(level + 1, at, way, 1), level + 1, own);
    }
  };

  /**
   * How thick the trunk is this far up it: tapering, swelling and narrowing as old wood does,
   * and flaring a little at the foot, never to more than half as wide again as it is halfway up.
   */
  const bulge = [rand() * TAU, rand() * TAU] as const;
  const bole = (s: number): number => TRUNK.radius * (1 - 0.42 * s) * (1 + 0.12 * Math.sin(17 * s + bulge[0]) + 0.07 * Math.sin(37 * s + bulge[1]));
  const girth = (s: number): number => Math.min(bole(s) * (1 + TRUNK.flare * (1 - smooth(0, 0.12, s))), TRUNK.foot * bole(0.5));

  // The trunk: up in an S, leaning with the wind, a little towards or away from the eye, with
  // one limb off its outer bend.
  const length = between(TRUNK.length[0], TRUNK.length[1]);
  const steps = Math.round(length / form.step);
  const step = length / steps;
  const bend = between(0.85, 1.15);
  const shift = between(-0.3, 0.3);
  const toward = between(-0.35, 0.35);
  const lowAt = between(0.5, 0.7);
  let at = add(0, 0, 0, -1, 0, still);
  fixed.set(at, girth(0));
  let low = false;
  for (let i = 1; i <= steps; i++) {
    const s = i / steps;
    // Back over the foot first, then out under the crown, then up into it.
    const el = Math.PI / 2 - TRUNK.lean + TRUNK.swing * Math.cos(Math.PI * 1.5 * s * bend + shift);
    const az = toward * Math.sin(Math.PI * s);
    const c = Math.cos(el);
    at = add(tree.x[at]! + c * Math.cos(az) * step, tree.y[at]! + Math.sin(el) * step, tree.z[at]! + c * Math.sin(az) * step, at, 0, still);
    fixed.set(at, girth(s));
    if (!low && s >= lowAt) {
      low = true;
      // The low limb goes out upwind and is swept back over.
      const way = Math.PI + between(-0.7, 0.7);
      shoot(at, way, between(0.5, 0.9), lengthOf(1, at, way, 0) * 0.8, 1, still, [tree.far[at]!, girth(s)]);
    }
  }
  // The limbs from the fork: one towards the page, the others round the rest of the way.
  const forks = Math.round(between(kinds[0]!.fork[0], kinds[0]!.fork[1]));
  const first = between(-0.4, 0.3);
  for (let k = 0; k < forks; k++) {
    const way = first + (k * TAU) / forks + between(-0.35, 0.35);
    shoot(at, way, between(kinds[1]!.rise[0], kinds[1]!.rise[1]), lengthOf(1, at, way, 0), 1, still, [tree.far[at]!, girth(1)]);
  }
  // Roots: a few short ones, out to either side of the foot, coming down from the trunk to grip
  // the ground and running along it, thinning as they go. Mostly to the sides, so they are seen.
  const roots = Math.round(between(4, 6));
  tree.roots = tree.x.length;
  for (let k = 0; k < roots; k++) {
    const way = (k % 2 ? Math.PI : 0) + between(-0.6, 0.6);
    const long = between(TRUNK.roots[0], TRUNK.roots[1]);
    const reach = Math.max(3, Math.round(long / form.step));
    const high = girth(0) * between(0.25, 0.55);
    let r = 0;
    let turn = 0;
    for (let i = 1; i <= reach; i++) {
      const s = i / reach;
      turn += between(-0.12, 0.12);
      const d = s * long;
      r = add(Math.cos(way + turn) * d, high * (1 - smooth(0, 0.4, s)) - 0.004 * s, Math.sin(way + turn) * d, i === 1 ? 0 : r, 0, still);
      fixed.set(r, girth(0) * 0.3 * (1 - s) ** 1.2 + form.twig);
    }
  }

  // How thick: the trunk and roots as grown, the rest as thick as the clumps it carries make it,
  // and a limb swelling into the trunk where it leaves it. How far it sways: from the fork out.
  const load = loads(tree);
  const farthest = Math.max(...tree.far);
  const fork = tree.far[at]!;
  for (let i = 0; i < tree.x.length; i++) {
    const from = base.get(i);
    let radius = fixed.get(i) ?? form.twig * Math.pow(Math.max(1, load[i]!), 1 / form.pipe);
    if (from) radius = Math.max(radius, from[1] * 0.75 * (1 - smooth(0, 0.14, tree.far[i]! - from[0])) ** 2);
    tree.radius.push(radius);
    tree.flex.push(tree.level[i] === 0 ? 0 : Math.pow(clamp((tree.far[i]! - fork) / (farthest - fork)), 1.5));
  }
  shares(tree);
  return tree;
}

function growTiers(seed: number): Tree {
  const form = FORMS.tiers;
  const kinds = form.kinds;
  const rand = random(seed);
  const between = (lo: number, hi: number): number => lo + rand() * (hi - lo);
  const [tree, add] = sapling('tiers');

  /** How far out the dome reaches at this height. */
  const dome = (y: number): number => DOME.wide * Math.pow(Math.max(0, 1 - Math.pow(clamp((y - DOME.base) / DOME.tall), DOME.square)), 1 / DOME.square);

  /** How long a branch of this kind is, grown from this point and this far along the one it is on. */
  const lengthOf = (level: number, from: number, along: number): number => {
    const kind = kinds[level]!;
    let length = between(kind.length[0], kind.length[1]);
    // A limb goes out as far as the dome lets it where it levels off, less what its branchlets
    // and twigs add beyond it.
    if (level === 2) {
      const out = Math.hypot(tree.x[from]!, tree.z[from]!);
      length = Math.max(0.1, (dome(tree.y[from]! + 0.07) - out - 0.17) * between(0.82, 1.04));
    }
    // Shoots nearer a branch's end are shorter.
    if (level >= 3) length *= 1 - 0.45 * along;
    return length;
  };

  const shoot = (from: number, azimuth: number, rise: number, length: number, level: number, phases: number[]): void => {
    const kind = kinds[level]!;
    const child = kinds[level + 1];
    const own = [...phases];
    if (level > 0) own[level - 1] = rand() * TAU;
    const steps = Math.max(2, Math.round(length / form.step));
    const step = length / steps;
    // Its own slow wander: a turn and a lift that come and go along it.
    const turn = [kind.wander * between(-1, 1), between(5, 11), rand() * TAU] as const;
    const lift = [kind.wander * 0.45 * between(-1, 1), between(5, 11), rand() * TAU] as const;
    // A low limb bows a little at its end; a high one stays level.
    const settle = level === 2 ? kind.level[0] - 0.16 * (1 - clamp((tree.y[from]! - DOME.base) / DOME.tall)) : kind.level[0];
    let at = from;
    let az = azimuth;
    let el = rise;
    let side = rand() < 0.5 ? 1 : -1;
    let next = kind.from * length + kind.every * rand();
    for (let i = 1; i <= steps; i++) {
      const gone = i * step;
      el += (settle - el) * Math.min(1, kind.pull * step);
      el += lift[0] * Math.sin(lift[1] * gone + lift[2]) * step;
      az += turn[0] * Math.sin(turn[1] * gone + turn[2]) * step + (rand() - 0.5) * kind.wander * 0.3 * Math.sqrt(step);
      const c = Math.cos(el);
      at = add(tree.x[at]! + c * Math.cos(az) * step, tree.y[at]! + Math.sin(el) * step, tree.z[at]! + c * Math.sin(az) * step, at, level, own);
      if (child && gone >= next && gone < length - step) {
        const off = side * between(kind.off[0], kind.off[1]);
        shoot(at, az + off, between(child.rise[0], child.rise[1]), lengthOf(level + 1, at, gone / length), level + 1, own);
        // A branch turns a little away from a shoot it puts out: its line goes in elbows.
        az -= off * 0.1;
        side = -side;
        next = gone + kind.every * between(0.7, 1.3);
      }
    }
    if (!child) {
      tree.clumps.push({ at, r: between(0.04, 0.062), seed: rand() });
      return;
    }
    const n = Math.round(between(kind.fork[0], kind.fork[1]));
    // The trunk's leaders go out all round it, one of them towards the page.
    const first = between(-0.35, 0.35);
    for (let k = 0; k < n; k++) {
      const way = level === 0 ? first + (k * TAU) / n + between(-0.35, 0.35) : az + (k - (n - 1) / 2) * kind.spread + between(-0.2, 0.2) * kind.spread;
      const set = between(child.rise[0], child.rise[1]);
      shoot(at, way, level === 0 ? set : el + (set - el) * 0.6, lengthOf(level + 1, at, 1), level + 1, own);
    }
  };

  // It leans out towards the page, and a little towards the eye.
  const lean = kinds[0]!;
  shoot(add(0, 0, 0, -1, 0, [0, 0, 0, 0]), between(-0.5, 0.1), between(lean.rise[0], lean.rise[1]), between(lean.length[0], lean.length[1]), 0, [0, 0, 0, 0]);

  // How thick: as thick as the sprays it carries make it, and a little more at the foot.
  const load = loads(tree);
  const farthest = Math.max(...tree.far);
  for (let i = 0; i < tree.x.length; i++) {
    const foot = 1 + 0.7 * (1 - smooth(0, 0.035, tree.y[i]!));
    tree.radius.push(form.twig * Math.pow(Math.max(1, load[i]!), 1 / form.pipe) * foot);
    tree.flex.push(Math.pow(tree.far[i]! / farthest, 1.6));
  }
  shares(tree);
  return tree;
}

const GROW: Record<Habit, (seed: number) => Tree> = { windswept: growWindswept, tiers: growTiers };

/** Where a point of the tree is seen from this far above level: across, up and away, in crown units. */
function seen(x: number, y: number, z: number, tilt: number): [number, number, number] {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return [x, y * c + z * s, z * c - y * s];
}

type Ramp = 'red' | 'amber' | 'cool-neutral';
type Shade = readonly [Ramp, number];

/** The leaves' colours: one step of a ramp each, at full strength. With both, each clump is one or the other. */
const LEAVES = {
  red: [['red', 400]],
  amber: [['amber', 400]],
  both: [['red', 400], ['amber', 400]],
} as const satisfies Record<string, readonly Shade[]>;
type Leaves = keyof typeof LEAVES;
/** The wood: the cool neutral's 400, or the word's own ink. */
type Wood = 'ink' | 'neutral';
/** The ground's few dots and the moon's are quiet steps of the cool neutral. */
const EARTH: Shade = ['cool-neutral', 800];
const MOON: Shade = ['cool-neutral', 700];
/** Where each colour is among those the graphics card is given. */
const AT = { leaf: 0, other: 1, wood: 2, earth: 3, moon: 4 } as const;
const TONES = 5;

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

function colours(leaves: Leaves, wood: Wood): Float32Array {
  const css = getComputedStyle(document.documentElement);
  const tones = new Float32Array(TONES * 3);
  const ramp = ([name, step]: Shade): [number, number, number] => rgb(css.getPropertyValue(`--aura-ramp-${name}-${step}`).trim());
  const [one, other = one] = LEAVES[leaves] as readonly Shade[];
  tones.set(ramp(one!), AT.leaf * 3);
  tones.set(ramp(other!), AT.other * 3);
  // The site is always dark, so the word's ink is its dark one.
  tones.set(wood === 'neutral' ? ramp(['cool-neutral', 400]) : rgb(inkColour(true)), AT.wood * 3);
  tones.set(ramp(EARTH), AT.earth * 3);
  tones.set(ramp(MOON), AT.moon * 3);
  return tones;
}

/** How the wind blows. */
interface Mood {
  /** The breeze that is always there, and how much a gust adds to it at its height. */
  breeze: number;
  gust: number;
  /** One gust in each stretch of this many seconds, at its own moment in it. */
  every: number;
  /** Leaves that let go each second in the breeze, and how many more a gust at its height takes. */
  lets: number;
  burst: number;
}

const MOODS = {
  calm: { breeze: 0.14, gust: 0.42, every: 15, lets: 8, burst: 32 },
  breeze: { breeze: 0.2, gust: 0.8, every: 9.5, lets: 28, burst: 105 },
  gusty: { breeze: 0.3, gust: 1, every: 6, lets: 36, burst: 140 },
} as const satisfies Record<string, Mood>;
type Wind = keyof typeof MOODS;

/**
 * How hard the wind blows at this moment where the tree stands, about 0 to 1.2. A gust comes up
 * and dies away without a jolt at either end; the same moment always has the same wind.
 */
function windAt(t: number, mood: Mood): number {
  let w = mood.breeze * (0.82 + 0.12 * Math.sin(t * 0.23 + 1.1) + 0.06 * Math.sin(t * 0.61 + 0.4));
  const now = Math.floor(t / mood.every);
  for (let k = now - 2; k <= now; k++) {
    const start = (k + 0.62 * hash(k, 7)) * mood.every;
    const rise = 1.4 + 1.2 * hash(k, 11);
    const fall = 2.6 + 2.4 * hash(k, 13);
    const u = t - start;
    if (u <= 0 || u >= rise + fall) continue;
    w += mood.gust * (0.5 + 0.5 * hash(k, 17)) * (u < rise ? smoother(u / rise) : 1 - smoother((u - rise) / fall));
  }
  return w;
}

/** How the scene moves, in pixels for a crown of this many pixels to a unit. */
const MOTION = {
  /** At the farthest twig, how far a gust at its height pushes it; how far a branch swings about that. */
  push: 0.016,
  stir: 0.0026,
  /** How fast a gust crosses the window, in crown units a second; how much later the stiffest wood answers it than a twig, in seconds. */
  front: 0.85,
  lag: 0.5,
  /** How far back in time the graphics card is told the wind, in steps. */
  samples: 64,
} as const;

/** The leaves the wind carries. */
const FLIGHT = {
  /** The most in the air and on the ground at once. */
  most: 1600,
  /** How fast they go with the wind: in the breeze and at a gust's height, crown units a second; how long they take to come up to it. */
  drift: 0.05,
  carry: 0.26,
  weight: 0.9,
  /** How fast they sink, least and most, in crown units a second; how much a gust holds them up. */
  sink: [0.01, 0.075],
  hold: 0.04,
  /** How wide they rock as they fall, in pixels, and how fast, in radians a second. */
  rock: [1.5, 4],
  pace: [1.4, 2.3],
  /** How long one that has landed lies there, least and most, and how long it takes to shrink away, in seconds. */
  lie: [4, 10],
  gone: 1.2,
} as const;

/**
 * The ground: how far down the window its line is; how far in from the left edge the windswept
 * foot stands, in crown units; how likely a cell on the line is to hold a fallen leaf, under
 * the tree and far from it, and to hold one of the ground's own quiet dots; and how far apart
 * the drifts the fallen leaves lie in are, in crown units.
 */
const GROUND = { at: 0.9, foot: 0.11, under: 0.42, far: 0.08, earth: 0.16, drift: 0.16 } as const;
/**
 * How large the tree is drawn: on a wide window, how far across it its crown reaches, as a
 * share of the window; on a narrow one, how tall it stands, as a share of the window's height,
 * its crown going on past the right edge; how high its crown may come on either, as a share
 * of the window's height from the top, so it stays clear of a page's title and the words under it;
 * and how large a crown unit may be at most, in window widths, so on a phone the trunk is not too
 * heavy for the window.
 */
const FIT = { wide: 0.44, tall: 0.5, words: 0.37, unit: 1.15 } as const;
/**
 * The moon, when there is one: where its middle is from the foot (across and up) for each
 * habit, and how wide it is, in crown units. Behind the windswept tree it sits at the end of
 * the crown, clear of the words, with the flying leaves crossing it.
 */
const MOONLIGHT = {
  at: { windswept: [0.84, 0.58], tiers: [0.56, 0.64] } as Record<Habit, readonly [number, number]>,
  r: 0.3,
} as const;
/** The layers: a clump this much nearer than what is behind it, in crown units, lies over it. */
const LAYER = { nearer: 0.03 } as const;
/**
 * How the leaves lie in pads, for each habit: the clumps on one branch of this kind make one pad
 * (past the twigs, each clump is a pad of its own); how wide and how tall a clump is drawn, for
 * its size; how many cells round
 * a pad are left empty where it lies over something farther off, and whether only under it; and
 * how many cells round a limb that lies over leaves.
 */
const PADS = {
  windswept: { level: 2, wide: 0.8, tall: 0.58, gap: 2.6, under: false },
  tiers: { level: 5, wide: 1.1, tall: 0.38, gap: 1.15, under: true },
  halo: 1,
} as const;

/** Twenty numbers a dot, in the order the program's attributes take them. */
const STRIDE = 20;

/** The house's dot on a window of this size, in pixels: the cells, how far a dot strays in one, its sizes and its sway. */
interface Grain {
  pitch: number;
  stray: number;
  /** Radius, least and most, of a dot of a body and of one that has left it, in cells; under `least` a dot is left out. */
  body: readonly [number, number];
  loose: readonly [number, number];
  least: number;
  /** Cells to pixels on the window, for a radius: the pitch, times the size every scene draws its dots at. */
  scale: number;
  sway: number;
  swell: number;
}

function grain(w: number, h: number): Grain {
  const house = houseDot(w, h);
  return {
    pitch: house.pitch,
    stray: house.stray,
    body: house.body,
    loose: house.loose,
    least: house.least,
    scale: house.pitch * dotSize(),
    sway: house.sway * house.pitch,
    swell: house.swell * house.pitch,
  };
}

interface Laid {
  data: Float32Array;
  count: number;
  /** The leaves on the crown's edge a gust can take: where each one's numbers start. */
  loose: number[];
  /** How many pixels a crown unit is, where the ground is, and how far the wind has to be told. */
  unit: number;
  ground: number;
  back: number;
  grain: Grain;
}

/**
 * Lay the tree out on a window of this size, as the house's dots. The crown reaches a little
 * over two fifths across a wide window from the foot; on a narrow one the tree stands half as
 * tall as the window and its crown goes on past the right edge. The foot stands at the left edge
 * on the ground's line. The dots are as large and as far apart as the word's on the same window,
 * so a smaller tree has fewer of them.
 */
function lay(tree: Tree, w: number, h: number, moon: boolean, leaves: Leaves): Laid {
  const swept = tree.habit === 'windswept';
  const form = FORMS[tree.habit];
  const g = grain(w, h);
  const P = g.pitch;
  const ground = Math.round(h * GROUND.at);
  const narrow = 1 - smooth(520, 1100, w);

  // The tree as seen, and how large it must be drawn to reach as far as it should, and not
  // past the page's words above it.
  const n = tree.x.length;
  const at = Array.from({ length: n }, (_, i) => seen(tree.x[i]!, tree.y[i]!, tree.z[i]!, form.tilt));
  let right = 0;
  let top = 0;
  for (const clump of tree.clumps) {
    const [x, y] = at[clump.at]!;
    right = Math.max(right, x + clump.r);
    top = Math.max(top, y + clump.r);
  }
  const across = Math.min(w * FIT.wide, h * 0.85) / right;
  const upright = (h * FIT.tall) / top;
  const unit = Math.min(across + (upright - across) * narrow, (ground - h * FIT.words) / top, w * FIT.unit);
  const reach = right * unit;
  // The windswept foot stands on the ground just inside the edge, so its roots are seen to grip
  // it; the tiered tree's trunk rises at the edge.
  const footX = (swept ? GROUND.foot - 0.04 * narrow : 0.012) * unit;
  const X = (x: number): number => footX + x * unit;
  const Y = (y: number): number => ground - y * unit;

  // The grid: a cell the house's pitch across, and a point in each, strayed from its middle as
  // the word's are.
  const cols = Math.ceil(w / P) + 1;
  const rows = Math.ceil(h / P) + 1;
  const cells = cols * rows;
  const px = new Float32Array(cells);
  const py = new Float32Array(cells);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const c = gy * cols + gx;
      px[c] = (gx + 0.5 + (hash(gx, gy * 7 + 1) - 0.5) * g.stray) * P;
      py[c] = (gy + 0.5 + (hash(gx * 3 + 2, gy) - 0.5) * g.stray) * P;
    }
  }
  /** Every cell in this box, as the index of its first and last column and row. */
  const box = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [
    Math.max(0, Math.floor(x0 / P) - 1),
    Math.max(0, Math.floor(y0 / P) - 1),
    Math.min(cols - 1, Math.floor(x1 / P) + 1),
    Math.min(rows - 1, Math.floor(y1 / P) + 1),
  ];

  // The wood: how far inside it each cell's point is (pixels, less than nought outside it), the
  // piece of wood nearest its point and how far along that piece, and how far off it is. Wood
  // thinner than a cell and a half, and the roots, are kept for files of dots of their own.
  const halo = PADS.halo * P;
  const woodIn = new Float32Array(cells).fill(-Infinity);
  const woodOf = new Int32Array(cells).fill(-1);
  const woodK = new Float32Array(cells);
  const woodFar = new Float32Array(cells).fill(Infinity);
  const thin: number[] = [];
  for (let i = 1; i < n; i++) {
    const p = tree.parent[i]!;
    const ax = X(at[p]![0]);
    const ay = Y(at[p]![1]);
    const bx = X(at[i]![0]);
    const by = Y(at[i]![1]);
    const ra = tree.radius[p]! * unit;
    const rb = tree.radius[i]! * unit;
    if (ra + rb < 1.5 * P || i >= tree.roots) {
      thin.push(i);
      continue;
    }
    const r = Math.max(ra, rb) + halo;
    const [c0, r0, c1, r1] = box(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r);
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy || 1;
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const c = gy * cols + gx;
        const k = clamp(((px[c]! - ax) * dx + (py[c]! - ay) * dy) / long);
        const inside = ra + (rb - ra) * k - Math.hypot(px[c]! - ax - dx * k, py[c]! - ay - dy * k);
        if (inside <= woodIn[c]!) continue;
        woodIn[c] = inside;
        woodOf[c] = i;
        woodK[c] = k;
        woodFar[c] = at[p]![2] + (at[i]![2] - at[p]![2]) * k;
      }
    }
  }

  // The leaves: each clump a rounded mass with a ragged edge, wider than it is tall (a tiered
  // spray much flatter). The clumps on one branch lie together as one pad. For each cell, how
  // far inside the leaves its point is, and the nearest clump that holds it.
  const look = PADS[tree.habit];
  const padOf = tree.clumps.map((clump) => {
    let i = clump.at;
    while (i > 0 && tree.level[tree.parent[i]!]! >= look.level) i = tree.parent[i]!;
    return i;
  });
  const leafIn = new Float32Array(cells).fill(-1);
  const leafOf = new Int32Array(cells).fill(-1);
  const leafFar = new Float32Array(cells).fill(Infinity);
  const shapes = tree.clumps.map((clump, k) => {
    const [sx, sy, sd] = seen(tree.x[clump.at]!, tree.y[clump.at]! + clump.r * (swept ? 0.3 : 0.12), tree.z[clump.at]!, form.tilt);
    const rx = clump.r * unit * look.wide;
    const ry = clump.r * unit * look.tall;
    const turn = [clump.seed * TAU, hash(clump.at, 5) * TAU, hash(clump.at, 9) * TAU] as const;
    return { x: X(sx), y: Y(sy), far: sd, rx, ry, turn, pad: padOf[k]! };
  });
  /** How far inside a clump's edge a point is, in pixels; less than nought outside it. */
  const within = (s: (typeof shapes)[number], x: number, y: number): number => {
    const u = (x - s.x) / s.rx;
    const v = (y - s.y) / s.ry;
    const a = Math.atan2(v, u);
    const edge = 1 + 0.14 * Math.sin(3 * a + s.turn[0]) + 0.08 * Math.sin(5 * a + s.turn[1]) + 0.05 * Math.sin(9 * a + s.turn[2]);
    return (edge - Math.hypot(u, v)) * Math.min(s.rx, s.ry);
  };
  shapes.forEach((s, k) => {
    const [c0, r0, c1, r1] = box(s.x - s.rx * 1.3, s.y - s.ry * 1.3, s.x + s.rx * 1.3, s.y + s.ry * 1.3);
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const c = gy * cols + gx;
        const inside = within(s, px[c]!, py[c]!);
        if (inside <= 0) continue;
        leafIn[c] = Math.max(leafIn[c]!, inside);
        if (s.far < leafFar[c]!) {
          leafFar[c] = s.far;
          leafOf[c] = k;
        }
      }
    }
  });
  // Wood the size of a limb shows where it is nearer than the leaves; elsewhere the leaves hide it.
  const woody = (c: number): boolean => woodIn[c]! > 0 && py[c]! < ground + 0.5 * P && (leafIn[c]! <= 0 || woodFar[c]! < leafFar[c]!);
  // Round a pad that lies over something farther off, and round a limb that lies over leaves,
  // a cell or two is left empty, so the one stands off the other.
  const gap = new Uint8Array(cells);
  const margin = look.gap * P;
  shapes.forEach((s) => {
    const [c0, r0, c1, r1] = box(s.x - s.rx * 1.3 - margin, s.y - s.ry * 1.3 - margin, s.x + s.rx * 1.3 + margin, s.y + s.ry * 1.3 + margin);
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const c = gy * cols + gx;
        if (look.under && py[c]! < s.y - s.ry * 0.2) continue;
        const out = -within(s, px[c]!, py[c]!);
        if (out <= 0 || out > margin) continue;
        const other = leafOf[c]! >= 0 && !woody(c) ? shapes[leafOf[c]!]! : null;
        if (other ? other.pad !== s.pad && other.far > s.far + LAYER.nearer : woodIn[c]! > 0 && woodFar[c]! > s.far + LAYER.nearer) gap[c] = 1;
      }
    }
  });
  for (let c = 0; c < cells; c++) {
    if (leafIn[c]! > 0 && !woody(c) && woodIn[c]! > -halo && woodIn[c]! <= 0 && woodFar[c]! < leafFar[c]!) gap[c] = 1;
  }

  const out: number[] = [];
  /** The dot in each cell: where its numbers start, or none; and whether it is a leaf. */
  const held = new Int32Array(cells).fill(-1);
  const leafy = new Uint8Array(cells);
  const dot = (c: number, x: number, y: number, ax: number, ay: number, radius: number, flex: number, turn: number, tone: number, sway: number, share: Float32Array | null, phase: readonly number[] | null): number => {
    const o = out.length;
    out.push(x, y, ax, ay, radius, 1, flex, turn, tone, sway, 0, 0);
    out.push(phase?.[0] ?? 0, phase?.[1] ?? 0, phase?.[2] ?? 0, phase?.[3] ?? 0);
    out.push(share?.[0] ?? 0, share?.[1] ?? 0, share?.[2] ?? 0, share?.[3] ?? 0);
    if (c >= 0) held[c] = o;
    return o;
  };
  /** A radius for the dot of this cell, as the word's: its own size, made smaller near an outline so it stays inside it. */
  const body = (gx: number, gy: number, inside: number): number => {
    const wanted = g.body[0] + (g.body[1] - g.body[0]) * hash(gx + 3, gy + 17);
    const cells = Math.min(wanted, (inside / P) * 0.9);
    return cells < g.least || inside / P <= 0.2 ? 0 : cells * g.scale;
  };
  const turnOf = (gx: number, gy: number): number => hash(gx + 71, gy + 73) * TAU;
  const toneOf = (k: number): number => (leaves === 'both' && tree.clumps[k]!.seed < 0.5 ? AT.other : AT.leaf);

  // The tree: one dot to a cell; a leaf where leaves cover the wood, wood where a limb is nearer.
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const c = gy * cols + gx;
      if (px[c]! > w + P || py[c]! > h + P) continue;
      if (woody(c)) {
        const radius = body(gx, gy, woodIn[c]!);
        if (!radius) continue;
        const i = woodOf[c]!;
        const p = tree.parent[i]!;
        const k = woodK[c]!;
        const ax = X(at[p]![0] + (at[i]![0] - at[p]![0]) * k);
        const ay = Y(at[p]![1] + (at[i]![1] - at[p]![1]) * k);
        dot(c, px[c]!, py[c]!, ax, ay, radius, tree.flex[p]! + (tree.flex[i]! - tree.flex[p]!) * k, turnOf(gx, gy), AT.wood, 1, tree.share[i]!, tree.phase[i]!);
      } else if (leafIn[c]! > 0 && !gap[c]) {
        const radius = body(gx, gy, leafIn[c]!);
        if (!radius) continue;
        const clump = tree.clumps[leafOf[c]!]!;
        const [ax, ay] = at[clump.at]!;
        dot(c, px[c]!, py[c]!, X(ax), Y(ay), radius, tree.flex[clump.at]!, turnOf(gx, gy), toneOf(leafOf[c]!), 1, tree.share[clump.at]!, tree.phase[clump.at]!);
        leafy[c] = 1;
      }
    }
  }
  /** Whether a dot here would sit too close to one already laid, in this cell or the next. */
  const crowded = (x: number, y: number): boolean => {
    const gx = Math.floor(x / P);
    const gy = Math.floor(y / P);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = gx + i;
        const cy = gy + j;
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
        const o = held[cy * cols + cx]!;
        if (o >= 0 && Math.hypot(out[o]! - x, out[o + 1]! - y) < 0.75 * P) return true;
      }
    }
    return false;
  };
  // Fine wood: a file of dots a cell apart along it, carried on from where the last one was,
  // and none where leaves cover it or under a clump.
  const carry = new Float32Array(n);
  for (const i of thin) {
    const p = tree.parent[i]!;
    const x0 = X(at[p]![0]);
    const y0 = Y(at[p]![1]);
    const dx = X(at[i]![0]) - x0;
    const dy = Y(at[i]![1]) - y0;
    const long = Math.hypot(dx, dy);
    let s = carry[p]!;
    // A root runs along the ground, a little into it where it comes nearer the eye.
    const floor = ground + (i >= tree.roots ? 1.6 : 0.5) * P;
    for (; s < long; s += P) {
      const k = s / long;
      const x = x0 + dx * k;
      const y = y0 + dy * k;
      const gx = Math.floor(x / P);
      const gy = Math.floor(y / P);
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows || x > w + P || y > floor) continue;
      const c = gy * cols + gx;
      if (held[c]! >= 0 || leafIn[c]! > 0 || gap[c] || crowded(x, y)) continue;
      const radius = (g.body[0] + (g.body[1] - g.body[0]) * hash(gx + 3, gy + 17)) * g.scale;
      dot(c, x, y, x, y, radius, tree.flex[p]! + (tree.flex[i]! - tree.flex[p]!) * k, turnOf(gx, gy), AT.wood, 1, tree.share[i]!, tree.phase[i]!);
    }
    carry[i] = s - long;
  }

  // The leaves a gust can take: those on the crown's edge, with a cell beside them that holds no leaf.
  const loose: number[] = [];
  for (let gy = 1; gy < rows - 1; gy++) {
    for (let gx = 1; gx < cols - 1; gx++) {
      const c = gy * cols + gx;
      if (!leafy[c] || px[c]! < 8 || px[c]! > w) continue;
      const o = held[c]!;
      if (out[o + 6]! < (swept ? 0.3 : 0.45)) continue;
      if (!leafy[c - 1] || !leafy[c + 1] || !leafy[c - cols] || !leafy[c + cols]) loose.push(o);
    }
  }

  // The moon, when there is one: a disc packed with the house's dots behind the tree, a cell
  // clear of it all round.
  if (moon) {
    const before = out.length;
    /** Whether a dot of the tree is in this cell or one beside it. */
    const near = (gx: number, gy: number, before: number): boolean => {
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const o = gx + i >= 0 && gy + j >= 0 && gx + i < cols && gy + j < rows ? held[(gy + j) * cols + gx + i]! : -1;
          if (o >= 0 && o < before) return true;
        }
      }
      return false;
    };
    const [across, up] = MOONLIGHT.at[tree.habit];
    const mr = MOONLIGHT.r * unit;
    const mx = Math.min(footX + across * unit, w - mr * 1.06);
    const my = ground - up * unit;
    const [c0, r0, c1, r1] = box(mx - mr, my - mr, mx + mr, my + mr);
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const c = gy * cols + gx;
        if (held[c]! >= 0 || gap[c] || near(gx, gy, before)) continue;
        const radius = body(gx, gy, mr - Math.hypot(px[c]! - mx, py[c]! - my));
        if (radius) dot(c, px[c]!, py[c]!, px[c]!, py[c]!, radius, 0, turnOf(gx, gy), AT.moon, 1, null, null);
      }
    }
  }

  // The ground: along its line across the whole window, a few quiet dots of its own and the
  // leaves that have fallen, thick under the tree and thinning to the right. They lie in drifts,
  // deeper below the line where a drift is, so the line is never ruled.
  const line = Math.floor(ground / P);
  const drift = (x: number): number => {
    const k = x / (GROUND.drift * unit);
    const i = Math.floor(k);
    return smooth(0.3, 0.9, hash(i, 41) + (hash(i + 1, 41) - hash(i, 41)) * smooth(0, 1, k - i));
  };
  for (let gy = line - 1; gy <= Math.min(rows - 1, line + 4); gy++) {
    const row = gy - line;
    for (let gx = 0; gx < cols; gx++) {
      const c = gy * cols + gx;
      if (held[c]! >= 0 || px[c]! > w + P) continue;
      const x = px[c]!;
      const heap = drift(x);
      const deep = row < 0 ? 0.25 : Math.exp(-row / (0.9 + 2.6 * heap));
      const fallen = (GROUND.far + (GROUND.under - GROUND.far) * (1 - smooth(footX, footX + reach * 1.2, x))) * deep * (0.3 + 0.8 * heap);
      const pick = hash(gx * 13 + 5, gy * 7 + 11);
      if (pick < fallen) {
        const radius = (g.loose[0] + (g.loose[1] - g.loose[0]) * hash(gx + 31, gy + 37)) * g.scale;
        const tone = leaves === 'both' && hash(gx, gy + 3) < 0.5 ? AT.other : AT.leaf;
        dot(c, x, py[c]!, x, py[c]!, radius, 0, turnOf(gx, gy), tone, 0, null, null);
      } else if (row >= 0 && pick > 1 - GROUND.earth * deep) {
        const radius = body(gx, gy, P);
        if (radius) dot(c, x, py[c]!, x, py[c]!, radius, 0, turnOf(gx, gy), AT.earth, 0, null, null);
      }
    }
  }

  return {
    data: Float32Array.from(out),
    count: out.length / STRIDE,
    loose,
    unit,
    ground,
    back: reach / (MOTION.front * unit) + MOTION.lag + 0.2,
    grain: g,
  };
}

const VERTEX = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uRatio;
uniform float uTime;
// The wind where the tree stands, now and back in time, a step apart: a gust reaches the far
// side of the crown after it has passed the trunk.
uniform vec4 uWind[${MOTION.samples / 4}];
uniform float uWindStep;
// How far a gust pushes the farthest twig, how far a branch swings about that, and how fast a gust crosses: pixels, and pixels a second.
uniform vec3 uSway;
// The paces branches swing at, from the first kind after the trunk out to the twigs: radians a second.
uniform vec4 uRates;
// The house's sway and swell, in pixels: how far each of the word's dots moves about its place.
uniform vec2 uHouse;
uniform vec3 uTones[${TONES}];
// How much of its light the scene has: all of it on the study, less behind a page.
uniform float uStrength;
// Behind a page the word's dots come to sit in the tree (lib/dots.ts): whether they do, and how
// far the word has let go (uRise). A seat (aSeat) waits for its dot.
uniform float uSeated;
${RISEN}
in vec2 aPos;
in vec2 aAnchor;
in vec4 aDot;
in vec4 aLook;
in vec4 aPhase;
in vec4 aShare;
in float aSeat;
out vec4 vColour;
out float vRadius;
// Where it is, for a dot of the word on its way to it.
out vec2 vSeat;

float windAgo(float ago) {
  float k = clamp(ago / uWindStep, 0.0, ${(MOTION.samples - 1.001).toFixed(3)});
  int i = int(k);
  int j = i + 1;
  return mix(uWind[i / 4][i % 4], uWind[j / 4][j % 4], fract(k));
}

void main() {
  float flex = aDot.z;
  vec2 p = aPos;
  if (flex > 0.0) {
    // Stiff wood answers a gust later than a twig does, and the wood farther out later than the trunk.
    float wind = windAgo(max(aAnchor.x, 0.0) / uSway.z + (1.0 - flex) * ${MOTION.lag.toFixed(2)});
    // Pushed downwind, and bowed a little.
    p += vec2(1.0, 0.3) * wind * flex * uSway.x;
    // Each branch swings at its own pace on the one it grows from; more in a gust.
    vec4 swing = sin(uTime * uRates + aPhase);
    vec4 lift = cos(uTime * uRates * 1.31 + aPhase * 1.7);
    p += vec2(dot(aShare, swing), 0.5 * dot(aShare, lift)) * uSway.y * (0.35 + wind);
  }
  // And each dot sways about its own place, as the word's do.
  float turn = aDot.w;
  float wave = sin(aPos.x * 0.0045 + aPos.y * 0.003 - uTime * 0.35);
  p += aLook.y * vec2(
    sin(uTime * 0.55 + turn) * uHouse.x + wave * uHouse.y,
    cos(uTime * 0.46 + turn * 1.3) * uHouse.x - wave * uHouse.y * 0.6);
  // As the word lets go a seat waits for its dot, the other dots come up where they are, each at
  // its own moment, and a leaf in the air (aLook.z) only once the tree is whole.
  float grown = aLook.z > 0.5 ? smoothstep(0.8, 1.0, uRise) : (uSeated > 0.5 && aSeat > 0.5 ? step(1.0, uRise) : risen(fract(turn * ${(1 / TAU).toFixed(6)})));
  vSeat = p;
  vRadius = aDot.x * uRatio * grown;
  vColour = vec4(uTones[int(aLook.x + 0.5)], 1.0) * aDot.y * uStrength;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  gl_PointSize = vRadius * 2.0 + 2.0;
}
`;

/** The house's dot: round, with an edge one pixel soft; one smaller than a pixel is as faint as it is small. */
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

interface Program {
  program: WebGLProgram;
  uniform: (name: string) => WebGLUniformLocation | null;
}

interface Dots {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
}

function compile(gl: WebGL2RenderingContext): Program | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error('maple:', gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  // Behind a page it writes where its seats are, for the word's dots.
  gl.transformFeedbackVaryings(program, SEAT_VARYINGS, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error('maple:', gl.getProgramInfoLog(program));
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

function load(gl: WebGL2RenderingContext, to: Program, data: Float32Array, usage: number): Dots {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  let offset = 0;
  for (const [name, size] of [
    ['aPos', 2],
    ['aAnchor', 2],
    ['aDot', 4],
    ['aLook', 4],
    ['aPhase', 4],
    ['aShare', 4],
  ] as const) {
    const at = gl.getAttribLocation(to.program, name);
    if (at >= 0) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
    }
    offset += size;
  }
  gl.bindVertexArray(null);
  return { vao, buffer };
}

/** A leaf in the air, or lying where it came down. */
interface Leaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  sink: number;
  /** How wide and how fast it rocks as it falls, and where it is in a rock. */
  rock: number;
  pace: number;
  rocked: number;
  tone: number;
  /** How near the eye it is, 0 to 1: a near one is a little larger and quicker. */
  near: number;
  radius: number;
  /** How far down it comes to rest; how long it has lain there, and how long it will. */
  rest: number;
  lain: number;
  lie: number;
}

interface Scene {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  program: Program | null;
  scene: Dots | null;
  flying: Dots | null;
  flyData: Float32Array;
  tree: Tree;
  laid: Laid | null;
  /** What the buffers were laid out for; a size the window has changed to, and since when. */
  built: string;
  wanted: string;
  wantedAt: number;
  mood: Mood;
  leaves: Leaves;
  wood: Wood;
  moon: boolean;
  seed: number;
  tones: Float32Array;
  air: Leaf[];
  /** Leaves owed to the wind, and when the leaves in the air were last moved on. */
  owed: number;
  moved: number;
  rand: () => number;
  wind: Float32Array;
  started: number;
  frame: number;
  lost: boolean;
  /** Laid out, and the leaves not yet put in the air. */
  cold: boolean;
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
  /** The tree's dots as seats for the word's, and the word's dots seated in them. */
  seating: Seating | null;
  sitting: Sitting | null;
}

/**
 * The word's dots seated in the tree: for each, in the word's order, a copy of its seat's numbers;
 * where the program writes where each seat is; which of the tree's dots are seats. Stale once the
 * tree is laid out again, till the word is dealt the new seats.
 */
interface Sitting {
  seats: Dots;
  out: WebGLBuffer;
  marks: WebGLBuffer;
  count: number;
  stale: boolean;
}

/** Seconds of wind the leaves have had when the scene first shows, so the stream already reaches across. */
const WARM = 16;
/** The moment the still picture shows: a gust is passing and the leaves it took are on their way. */
const STILL = 101;

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';

function read(): { habit: Habit; mood: Mood; leaves: Leaves; wood: Wood; moon: boolean; seed: number; wind: Wind } {
  const q = new URLSearchParams(location.search);
  const habit: Habit = q.get('habit') === 'tiers' ? 'tiers' : 'windswept';
  const wind = q.get('wind');
  const leaves = q.get('leaves');
  const seed = Number.parseInt(q.get('seed') ?? '', 10);
  const w: Wind = wind === 'calm' || wind === 'gusty' ? wind : 'breeze';
  return {
    habit,
    mood: MOODS[w],
    wind: w,
    leaves: leaves === 'amber' || leaves === 'both' ? leaves : 'red',
    wood: q.get('wood') === 'ink' ? 'ink' : 'neutral',
    moon: q.get('moon') === 'on',
    seed: Number.isFinite(seed) ? seed : FORMS[habit].seed,
  };
}

/** Where a leaf on the tree is at this moment, as the graphics card moves it. */
function swayed(s: Scene, at: number, t: number): [number, number] {
  const laid = s.laid!;
  const d = laid.data;
  const flex = d[at + 6]!;
  const unit = laid.unit;
  const ago = Math.max(d[at + 2]!, 0) / (MOTION.front * unit) + (1 - flex) * MOTION.lag;
  const wind = windAt(t - ago, s.mood);
  const home = [d[at]!, d[at + 1]!] as const;
  let x = home[0] + wind * flex * MOTION.push * unit;
  let y = home[1] + 0.3 * wind * flex * MOTION.push * unit;
  const stir = MOTION.stir * unit * (0.35 + wind);
  for (let k = 0; k < 4; k++) {
    const rate = FORMS[s.tree.habit].rates[k]!;
    const share = d[at + 16 + k]!;
    const phase = d[at + 12 + k]!;
    x += share * Math.sin(t * rate + phase) * stir;
    y += 0.5 * share * Math.cos(t * rate * 1.31 + phase * 1.7) * stir;
  }
  const turn = d[at + 7]!;
  const wave = Math.sin(home[0] * 0.0045 + home[1] * 0.003 - t * 0.35);
  x += Math.sin(t * 0.55 + turn) * laid.grain.sway + wave * laid.grain.swell;
  y += Math.cos(t * 0.46 + turn * 1.3) * laid.grain.sway - wave * laid.grain.swell * 0.6;
  return [x, y];
}

/** Let a leaf go from the crown's edge. */
function letGo(s: Scene, t: number, w: number): void {
  const laid = s.laid!;
  if (!laid.loose.length || s.air.length >= FLIGHT.most) return;
  const r = s.rand;
  const between = (lo: number, hi: number): number => lo + r() * (hi - lo);
  // The wind takes more from the side of the crown it blows out of: of four leaves, the one
  // farthest right that is on the page, as a narrow page cuts the crown off.
  const onPage = (i: number): number => (laid.data[i]! < w * 0.94 ? laid.data[i]! : -w);
  let at = laid.loose[Math.floor(r() * laid.loose.length)]!;
  for (let k = 0; k < 3; k++) {
    const other = laid.loose[Math.floor(r() * laid.loose.length)]!;
    if (onPage(other) > onPage(at)) at = other;
  }
  const [x, y] = swayed(s, at, t);
  // Most are far off and small; a few come nearer the eye, larger and quicker. Every one is a
  // dot the size of those that leave the word.
  const near = Math.pow(r(), 2.2);
  const g = laid.grain;
  const P = g.pitch;
  s.air.push({
    x,
    y,
    vx: 0,
    vy: 0,
    // Some sink soon and some are carried on: the light ones go right across the page.
    sink: between(FLIGHT.sink[0], FLIGHT.sink[1]) * laid.unit,
    rock: between(FLIGHT.rock[0], FLIGHT.rock[1]),
    pace: between(FLIGHT.pace[0], FLIGHT.pace[1]),
    rocked: r() * TAU,
    tone: laid.data[at + 8]!,
    near,
    radius: (g.loose[0] + (g.loose[1] - g.loose[0]) * clamp(0.75 * near + 0.35 * r())) * g.scale,
    rest: laid.ground + P * between(-0.6, 1.8),
    lain: -1,
    lie: between(FLIGHT.lie[0], FLIGHT.lie[1]),
  });
}

/** Move the leaves in the air on to this moment, and let more go as the wind has it. */
function fly(s: Scene, t: number, w: number): void {
  const laid = s.laid!;
  const dt = clamp(t - s.moved, 0, 0.05);
  s.moved = t;
  if (dt <= 0) return;
  // Behind a page the wind takes no leaf till the tree is whole, and the leaves in the air go as
  // the word gathers its dots again.
  if (s.rise <= 0.8) {
    s.air = [];
    s.owed = 0;
    return;
  }
  const unit = laid.unit;
  const crown = windAt(t - (0.2 * w) / (MOTION.front * unit), s.mood);
  if (s.rise >= 1) s.owed += (s.mood.lets + s.mood.burst * Math.max(0, crown - s.mood.breeze * 1.15)) * dt;
  while (s.owed >= 1) {
    letGo(s, t, w);
    s.owed -= 1;
  }
  const follow = 1 - Math.exp(-dt / FLIGHT.weight);
  const settle = 1 - Math.exp(-dt / 0.5);
  s.air = s.air.filter((leaf) => {
    if (leaf.lain >= 0) {
      // On the ground it lies a while, then goes as the word's dots go, smaller till it is gone.
      leaf.lain += dt;
      return leaf.lain < leaf.lie + FLIGHT.gone;
    }
    const wind = windAt(t - Math.max(leaf.x, 0) / (MOTION.front * unit), s.mood);
    const quick = 0.8 + 0.45 * leaf.near;
    leaf.vx += ((FLIGHT.drift + FLIGHT.carry * wind) * unit * quick - leaf.vx) * follow;
    leaf.vy += ((leaf.sink - FLIGHT.hold * unit * wind) * quick - leaf.vy) * settle;
    leaf.x += leaf.vx * dt;
    leaf.y = Math.max(leaf.y + leaf.vy * dt, 0);
    leaf.rocked += leaf.pace * dt;
    const rock = Math.sin(leaf.rocked);
    if (leaf.y - 0.3 * leaf.rock * rock * rock >= leaf.rest) {
      // It comes down where it is, and lies still.
      leaf.x += rock * leaf.rock;
      leaf.y = leaf.rest;
      leaf.lain = 0;
    }
    // Carried past the right edge, whole, it is gone.
    return leaf.x - leaf.radius < w + 2;
  });
  // Written out for the graphics card: where each is, rocking from side to side as it goes.
  const d = s.flyData;
  s.air.forEach((leaf, i) => {
    const o = i * STRIDE;
    const lying = leaf.lain >= 0;
    const rock = lying ? 0 : Math.sin(leaf.rocked);
    d[o] = leaf.x + rock * leaf.rock;
    d[o + 1] = leaf.y - 0.3 * leaf.rock * rock * rock;
    d[o + 4] = lying ? leaf.radius * (1 - smooth(leaf.lie, leaf.lie + FLIGHT.gone, leaf.lain)) : leaf.radius;
    d[o + 5] = 1;
    d[o + 6] = 0;
    d[o + 7] = 0;
    d[o + 8] = leaf.tone;
    d[o + 9] = 0;
    // A leaf in the air, as the program knows it.
    d[o + 10] = 1;
  });
}

/** The study's scene, on its own canvas and loop. */
let current: Scene | null = null;

function prepare(s: Scene): boolean {
  const { gl } = s;
  s.program = compile(gl);
  if (!s.program) return false;
  s.flying = load(gl, s.program, s.flyData, gl.DYNAMIC_DRAW);
  s.scene = null;
  s.built = '';
  return true;
}

function layOut(s: Scene, w: number, h: number): void {
  const { gl } = s;
  s.laid = lay(s.tree, w, h, s.moon, s.leaves);
  s.tones = colours(s.leaves, s.wood);
  if (s.scene) {
    gl.deleteBuffer(s.scene.buffer);
    gl.deleteVertexArray(s.scene.vao);
  }
  s.scene = load(gl, s.program!, s.laid.data, gl.STATIC_DRAW);
  // The word's dots sat in the last laying: it is dealt this one's seats.
  s.seating = null;
  if (s.sitting) s.sitting.stale = true;
  s.built = `${w}x${h}`;
  s.canvas.dataset.dots = String(s.laid.count);
  s.canvas.dataset.pitch = s.laid.grain.pitch.toFixed(3);
}

/** Put the leaves in the air that some seconds of wind would have, before the first picture. */
function warm(s: Scene, until: number, w: number): void {
  s.air = [];
  s.owed = 0;
  s.moved = until - WARM;
  for (let t = until - WARM; t < until; t += 1 / 30) fly(s, t, w);
  s.moved = until;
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
  // A window being resized, or a phone's bar coming and going, is laid out again once it has
  // settled; until then the tree stays where it is. The leaves in the air carry on.
  const size = `${w}x${h}`;
  if (s.built !== size) {
    if (s.wanted !== size) {
      s.wanted = size;
      s.wantedAt = began;
    }
    const first = !s.laid;
    if (first || still || !s.scene || began - s.wantedAt > 150) {
      layOut(s, w, h);
      if (still) warm(s, t, w);
      else if (first) {
        // The leaves are put in the air on the next frame, so the first picture's work comes in
        // two pieces and the page is not held up for long by either.
        s.cold = true;
        return;
      }
    }
  }
  if (s.cold) {
    s.cold = false;
    // Behind a page, a tree still to come up has no leaves in the air yet.
    if (s.rise >= 1) warm(s, t, w);
    else {
      s.air = [];
      s.owed = 0;
      s.moved = t;
    }
  }
  const laid = s.laid!;
  if (!still) fly(s, t, w);

  // The wind the tree has felt, back as far as the crown's far side.
  const step = laid.back / (MOTION.samples - 1);
  for (let i = 0; i < MOTION.samples; i++) s.wind[i] = windAt(t - i * step, s.mood);

  gl.viewport(0, 0, canvas.width, canvas.height);
  // On a canvas it shares with the word, the page has cleared it already.
  if (s.own) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const p = s.program;
  gl.useProgram(p.program);
  gl.uniform2f(p.uniform('uView'), w, h);
  gl.uniform1f(p.uniform('uRatio'), ratio);
  gl.uniform1f(p.uniform('uTime'), t);
  gl.uniform1f(p.uniform('uStrength'), s.strength);
  gl.uniform4fv(p.uniform('uWind'), s.wind);
  gl.uniform1f(p.uniform('uWindStep'), step);
  gl.uniform3f(p.uniform('uSway'), MOTION.push * laid.unit, MOTION.stir * laid.unit, MOTION.front * laid.unit);
  gl.uniform4fv(p.uniform('uRates'), FORMS[s.tree.habit].rates);
  gl.uniform2f(p.uniform('uHouse'), laid.grain.sway, laid.grain.swell);
  gl.uniform3fv(p.uniform('uTones'), s.tones);
  const sitting = s.sitting && !s.sitting.stale ? s.sitting : null;
  gl.uniform1f(p.uniform('uRise'), s.rise);
  gl.uniform1f(p.uniform('uSeated'), sitting ? 1 : 0);
  if (s.scene) {
    gl.bindVertexArray(s.scene.vao);
    gl.drawArrays(gl.POINTS, 0, laid.count);
  }
  if (s.flying && s.air.length) {
    gl.bindVertexArray(s.flying.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.flying.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.flyData, 0, s.air.length * STRIDE);
    gl.drawArrays(gl.POINTS, 0, s.air.length);
  }
  gl.bindVertexArray(null);
  // While the word's dots are on their way, where each one's seat is now, whole.
  if (sitting && s.rise > 0 && s.rise < 1) {
    gl.uniform1f(p.uniform('uRise'), 1);
    gl.uniform1f(p.uniform('uSeated'), 0);
    captureSeats(gl, sitting.seats.vao, sitting.out, sitting.count);
  }
  s.cost += (performance.now() - began - s.cost) * 0.05;
  // Told on the canvas now and then, for whoever is measuring.
  if (++s.frames >= 30 || still) {
    s.frames = 0;
    canvas.dataset.cost = s.cost.toFixed(3);
    canvas.dataset.air = String(s.air.length);
  }
}

function run(now: number): void {
  const s = current;
  if (!s) return;
  s.frame = 0;
  // Asked for less motion since the last frame: the still picture instead.
  if (calm()) {
    wake();
    return;
  }
  draw(s, (now - s.started) / 1000 + WARM, false);
  if (!document.hidden) s.frame = requestAnimationFrame(run);
}

function wake(): void {
  const s = current;
  if (!s || s.frame || s.lost) return;
  if (calm()) {
    // One still picture: the leaves in the air are where a few seconds of wind put them.
    s.built = '';
    s.rand = random(s.seed * 31 + 7);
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
  for (const dots of [s.scene, s.flying]) {
    if (!dots) continue;
    gl.deleteBuffer(dots.buffer);
    gl.deleteVertexArray(dots.vao);
  }
  if (s.program) gl.deleteProgram(s.program.program);
  s.scene = null;
  s.flying = null;
  s.program = null;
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

/** The tree's dots as seats for the word's: every dot of the tree as it was laid, where it stands. */
function seatsOf(s: Scene): Seating | null {
  const laid = s.laid;
  if (!laid || s.lost || !s.scene) return null;
  if (!s.seating) {
    const x = new Float32Array(laid.count);
    const y = new Float32Array(laid.count);
    for (let i = 0; i < laid.count; i++) {
      x[i] = laid.data[i * STRIDE]!;
      y[i] = laid.data[i * STRIDE + 1]!;
    }
    s.seating = { x, y, count: laid.count };
  }
  return s.seating;
}

/**
 * Seat the word's dots in the tree: `seats` gives, for each in the word's order, which of the
 * tree's dots it takes. Those wait for them; the buffer given is where the program writes, each
 * frame the dots are on their way, where each seat is.
 */
function sit(s: Scene, seats: Int32Array): WebGLBuffer | null {
  unsit(s);
  const { gl } = s;
  const laid = s.laid;
  if (!laid || !s.program || !s.scene || s.lost || gl.isContextLost()) return null;
  const count = seats.length;
  const copy = new Float32Array(count * STRIDE);
  const marks = new Float32Array(laid.count);
  for (let k = 0; k < count; k++) {
    const id = seats[k]!;
    copy.set(laid.data.subarray(id * STRIDE, (id + 1) * STRIDE), k * STRIDE);
    marks[id] = 1;
  }
  const out = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, out);
  gl.bufferData(gl.ARRAY_BUFFER, count * SEAT_FLOATS * 4, gl.DYNAMIC_COPY);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  s.sitting = { seats: load(gl, s.program, copy, gl.STATIC_DRAW), out, marks: markSeats(gl, s.program.program, s.scene.vao, marks), count, stale: false };
  return out;
}

function stop(): void {
  const s = current;
  current = null;
  if (s) release(s);
}

/**
 * A scene on a canvas, grown and ready to be laid out, or null where the graphics card will not
 * have it. On a lost context it lets go of what it had; when the context comes back it makes it
 * again, and the study's loop picks up.
 */
function create(canvas: HTMLCanvasElement, own: boolean): Scene | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const { habit, mood, leaves, wood, moon, seed, wind } = read();
  if (own) {
    canvas.dataset.wind = wind;
    canvas.dataset.habit = habit;
  }
  const s: Scene = {
    canvas,
    gl,
    program: null,
    scene: null,
    flying: null,
    flyData: new Float32Array(FLIGHT.most * STRIDE),
    tree: GROW[habit](seed),
    laid: null,
    built: '',
    wanted: '',
    wantedAt: 0,
    mood,
    leaves,
    wood,
    moon,
    seed,
    tones: new Float32Array(TONES * 3),
    air: [],
    owed: 0,
    moved: 0,
    rand: random(seed * 31 + 7),
    wind: new Float32Array(MOTION.samples),
    started: performance.now(),
    frame: 0,
    lost: gl.isContextLost(),
    cold: false,
    cost: 0,
    frames: 0,
    strength: 1,
    own,
    controller: new AbortController(),
    rise: 1,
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
      s.scene = null;
      s.flying = null;
      s.program = null;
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
  const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-maple]');
  if (!canvas) return;
  const s = create(canvas, true);
  if (!s) return;
  current = s;
  // A still picture is drawn again when the window changes; a moving one sees it on its next frame.
  addEventListener(
    'resize',
    () => {
      if (current === s && !s.frame) wake();
    },
    { signal: s.controller.signal, passive: true },
  );
  if (!s.lost && prepare(s)) wake();
  const { habit, seed, wind, leaves, wood, moon } = read();
  marks(habit, seed, wind, leaves, wood, moon);
}

/**
 * Put the maple on a canvas the page draws on already (the word's, lib/dots.ts), to be drawn on
 * the page's own loop: no loop, clearing or context of its own; the word's dots come to sit in
 * it (Stand). Its knobs are read from the page's address as the study reads them. Null where the
 * graphics card will not have it.
 */
export function mountMaple(canvas: HTMLCanvasElement): Stand | null {
  const s = create(canvas, false);
  if (!s) return null;
  if (!s.lost && !prepare(s)) {
    release(s);
    return null;
  }
  /** Whether the last frame was the still picture, or none yet. */
  let shown: boolean | null = null;
  return {
    frame(now, still, strength, rise) {
      s.strength = strength;
      s.rise = rise;
      if (still !== shown) {
        shown = still;
        if (still) {
          // The still picture, as the study has it: laid again, with the leaves where a few
          // seconds of wind put them.
          s.built = '';
          s.rand = random(s.seed * 31 + 7);
        } else {
          // Moving, from the start or from a still picture: the leaves are put in the air again for now.
          s.cold = true;
        }
      }
      draw(s, still ? STILL : (now - s.started) / 1000 + WARM, still);
    },
    seats: () => seatsOf(s),
    sit: (seats) => sit(s, seats),
    stop: () => release(s),
  };
}

/** The study's switches: each link keeps the others' settings and changes its own; the one in use is marked. */
function marks(habit: Habit, seed: number, wind: Wind, leaves: Leaves, wood: Wood, moon: boolean): void {
  const now: Record<string, string> = { habit, wind, leaves, wood, moon: moon ? 'on' : 'off', seed: String(seed) };
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-maple-set]')) {
    const [key = '', value = ''] = (link.dataset.mapleSet ?? '').split(':');
    const url = new URL(location.href);
    const set = key === 'seed' && value === 'next' ? String((seed % 9) + 1) : value;
    url.searchParams.set(key, set);
    link.href = url.pathname + url.search;
    if (value !== 'next') link.setAttribute('aria-current', now[key] === value ? 'true' : 'false');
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
  s.built = '';
  wake();
});

export {};
