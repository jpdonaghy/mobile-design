/**
 * What an exploded view is drawn from (site/lib/exploded.ts): a component's pieces as its spec
 * lists them, back to front, in the system's px, with what each one paints in each state and the
 * measures its plate draws. One model a component, in site/lib/exploded-models/<id>.ts.
 *
 * The pieces are drawn by the page from the system's tokens. Their numbers are the spec's.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A measure drawn on the plate. */
export type Dim =
  | { kind: 'h'; id: string; label: string; token?: string; x1: number; x2: number; ya: number; yb: number; edge: number; side: 'above' | 'below'; level?: number }
  | { kind: 'v'; id: string; label: string; token?: string; y1: number; y2: number; xa: number; xb: number; edge: number; side: 'start' | 'end'; level?: number }
  | { kind: 'in'; id: string; label: string; token?: string; x1: number; x2: number; y: number }
  | { kind: 'r'; id: string; label: string; token?: string; x: number; y: number; r: number };

/** What one shape paints. Colours are the system's variables. */
export type Solo =
  /** Nothing right now: the piece is still a piece, and shows as its outline. */
  | { kind: 'none' }
  | { kind: 'box'; fill?: string; ring?: { w: number; color: string } }
  /** `track` is the style's letter spacing, in px: the headline styles have some. */
  | { kind: 'text'; text: string; size: number; line: number; weight: number; color: string; align?: 'center'; strike?: boolean; tabular?: boolean; track?: number }
  | { kind: 'icon'; d: string; view: number; stroke: number; color: string }
  /** An open ring: the spinner, held still. */
  | { kind: 'arc'; stroke: number; color: string };

/** One shape of a piece made of several, at its own place in system px. */
export interface Bit extends Rect {
  r: number;
  paint: Solo;
}

/** What a piece paints: one shape, or several under one name. With `each`, the piece is the
    shapes themselves, one for every day of a month, say, and has no box of its own. */
export type Paint = Solo | { kind: 'group'; bits: Bit[]; each?: boolean };

export interface Piece extends Rect {
  id: string;
  label: string;
  /** How far forward it sits: pieces that share a level share a plane. */
  level: number;
  /** Which side its name stands on. */
  side: 'start' | 'end';
  /** Corner radius, in system px. */
  r: number;
  /** Only its top corners are round. */
  corners?: 'top';
  /** Where its name's line ends, when that is not its own corner. */
  anchor?: { x: number; y: number };
  paint: Paint;
  /** For a piece there are many of, such as one for every day: the others. One comes apart, as
      `paint` has it; these stay where they are, on the level named. */
  rest?: { level: number; bits: Bit[] };
  /** Where the line that the one comes apart along stands, down to the others' level. */
  seat?: { x: number; y: number };
  /** It is the ground the other pieces sit on: under another piece on the plate it is drawn as
      its edge only, so the plate's grid shows through it. */
  ground?: boolean;
  /** Not in this form: the piece is not drawn, its name is not shown and it cannot be chosen. It
      still carries its place, so it can fade in from there when a form has it. Every form lists
      every piece, in the same order. `none` paint is not this: that piece is here and shows
      its outline. */
  absent?: boolean;
  /** The pieces shown faintly under it on the plate: what it sits on. */
  context: string[];
  /** What the plate frames, in system px. */
  frame: Rect;
  dims: Dim[];
}

export interface Env {
  /** The width of a line of text in the system's face, in system px. `track` is its letter
      spacing in px, where its style has some. */
  text(text: string, size: number, weight: number, track?: number): number;
  /** A radius token, in px, as the page's corner setting has it. */
  radius(name: 'xs' | 'sm' | 'md' | 'lg' | 'xl'): number;
}

export interface Model {
  id: string;
  name: string;
  /** For the page: the pieces' names, back to front, and which side each stands on. */
  names: Array<{ id: string; label: string; side?: 'end' }>;
  states: Array<{ id: string; label: string }>;
  /** Air between two levels when fully apart, in system px along the axis. */
  gap?: number;
  /** How strong the shadow on the floor is, 0 to 1, when it should be less than whole: a large
      component with no surface of its own would otherwise stand its text over a dark slab. */
  shade?: number;
  build(env: Env, state: string): Piece[];
}

/** A colour, a size or a face of the system's, by its name in site/styles/aura-tokens.css. */
export const v = (name: string) => `var(--aura-${name})`;
/** A piece that paints nothing right now. */
export const none: Solo = { kind: 'none' };
