/**
 * The Color page's data, and the colour arithmetic its script shares. Every value is the
 * tokens' (tokens/aura.tokens.json, passed in by the page); nothing here holds a colour of its
 * own. No imports, so the page's script can take the arithmetic without the token file.
 */

export type Palette = 'cool' | 'black';
export type Brightness = 'light' | 'dark';

export const PALETTES: readonly Palette[] = ['cool', 'black'];
export const BRIGHTNESSES: readonly Brightness[] = ['light', 'dark'];

/** One colour token: what code calls it, the custom property it is, and its four values. */
export interface ColorToken {
  /** `brand.accentSoft` */
  name: string;
  /** `--aura-brand-accent-soft` */
  prop: string;
  values: Record<Palette, Record<Brightness, string>>;
}

export interface ColorGroup {
  /** `paperCards` */
  id: string;
  /** "Paper cards" */
  name: string;
  tokens: ColorToken[];
}

/* ------------------------------------------------------------------ names */

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** The custom property site/styles/aura-tokens.css gives a token, named as tools/tokens.mjs names it. */
export const propOf = (name: string): string => `--aura-${name.split('.').map(kebab).join('-')}`;

/** The name as people say it: `paperCards` is "Paper cards". */
export function spoken(id: string): string {
  const words = id.replace(/([A-Z])/g, ' $1').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The part of a token's name after its group: `charts.categorical.series3` is `series3`. */
export const tail = (name: string): string => name.slice(name.lastIndexOf('.') + 1);

/* ---------------------------------------------------------------- reading */

type Node = { [key: string]: unknown };

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v);
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && !Array.isArray(v);
const AXIS = new Set(['cool', 'black', 'light', 'dark']);

/**
 * A token's four values, whatever shape the file gives them: by palette and brightness, by
 * brightness only (the same in both palettes), or by palette only (the same in light and
 * dark). Null for anything that is not a colour.
 */
function fourValues(node: Node): ColorToken['values'] | null {
  const by = (palette: Palette, brightness: Brightness): unknown => {
    const p = node[palette];
    if (isNode(p)) return p[brightness];
    if (p !== undefined) return p;
    return node[brightness];
  };
  const values = {
    cool: { light: by('cool', 'light'), dark: by('cool', 'dark') },
    black: { light: by('black', 'light'), dark: by('black', 'dark') },
  };
  const all = [values.cool.light, values.cool.dark, values.black.light, values.black.dark];
  return all.every(isHex) ? (values as ColorToken['values']) : null;
}

/** Every colour token, in the file's order, in its group. Groups with no colours are left out. */
export function groups(color: Node): ColorGroup[] {
  const out: ColorGroup[] = [];
  for (const [id, group] of Object.entries(color)) {
    if (!isNode(group)) continue;
    const tokens: ColorToken[] = [];
    const walk = (node: Node, path: string[]): void => {
      const keys = Object.keys(node);
      if (keys.length && keys.every((k) => AXIS.has(k))) {
        const values = fourValues(node);
        const name = path.join('.');
        if (values) tokens.push({ name, prop: propOf(name), values });
        return;
      }
      for (const [key, child] of Object.entries(node)) if (isNode(child)) walk(child, [...path, key]);
    };
    walk(group, [id]);
    if (tokens.length) out.push({ id, name: spoken(id), tokens });
  }
  return out;
}

/* -------------------------------------------------------------- primitives */

/** What a token names in each palette and brightness: `blue.500`, `white`, or null where it holds a value of its own. */
export type Refs = Record<Palette, Record<Brightness, string | null>>;

/**
 * Every token's primitive, from the token file's `colorRef` tree, which has the shape of its
 * `color` tree. An alpha is left off: `coolNeutral.950 @ 18.04%` names `coolNeutral.950`.
 */
export function refs(colorRef: Node): Map<string, Refs> {
  const out = new Map<string, Refs>();
  const walk = (node: Node, path: string[]): void => {
    const keys = Object.keys(node);
    if (keys.length && keys.every((k) => AXIS.has(k))) {
      const by = (palette: Palette, brightness: Brightness): string | null => {
        const p = node[palette];
        const v = isNode(p) ? p[brightness] : p !== undefined ? p : node[brightness];
        return typeof v === 'string' ? v.replace(/\s*@.*$/, '') : null;
      };
      out.set(path.join('.'), {
        cool: { light: by('cool', 'light'), dark: by('cool', 'dark') },
        black: { light: by('black', 'light'), dark: by('black', 'dark') },
      });
      return;
    }
    for (const [key, child] of Object.entries(node)) if (isNode(child)) walk(child, [...path, key]);
  };
  walk(colorRef, []);
  return out;
}

/** A token's value as the spec writes it: the primitive it names, with its alpha, or the value itself. */
export function written(colorRef: Node, name: string, palette: Palette, brightness: Brightness): string | null {
  let node: unknown = colorRef;
  for (const key of name.split('.')) node = isNode(node) ? node[key] : undefined;
  if (!isNode(node)) return null;
  const p = node[palette];
  const v = isNode(p) ? p[brightness] : p !== undefined ? p : node[brightness];
  return typeof v === 'string' ? v : null;
}

/** One ramp of the token file's primitives: its id, its name as people say it, and its steps in order. */
export interface Ramp {
  /** `coolNeutral` */
  id: string;
  /** "Cool neutral" */
  name: string;
  steps: { step: string; value: string; prop: string }[];
}

/** The ramps, in the file's order, and the ends (white and black), which have no steps. */
export function primitives(ramp: Node): { ramps: Ramp[]; ends: { id: string; name: string; value: string; prop: string }[] } {
  const ramps: Ramp[] = [];
  const ends: { id: string; name: string; value: string; prop: string }[] = [];
  for (const [id, entry] of Object.entries(ramp)) {
    if (typeof entry === 'string') ends.push({ id, name: spoken(id), value: entry, prop: propOf(`ramp.${id}`) });
    else if (isNode(entry)) {
      const steps = Object.entries(entry).flatMap(([step, value]) => (typeof value === 'string' ? [{ step, value, prop: propOf(`ramp.${id}.${step}`) }] : []));
      ramps.push({ id, name: spoken(id), steps });
    }
  }
  return { ramps, ends };
}

/** Hue in degrees and chroma from 0 to 1, as HSV has them: where a ramp sits on a wheel. */
export function hueOf(hex: string): { hue: number; chroma: number } {
  const c = parseColour(hex);
  if (!c) return { hue: 0, chroma: 0 };
  const [r, g, b] = [c[0] / 255, c[1] / 255, c[2] / 255];
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  if (!chroma) return { hue: 0, chroma: 0 };
  const sixth = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  return { hue: (sixth * 60 + 360) % 360, chroma };
}

/* -------------------------------------------------------------- arithmetic */

/** Red, green and blue from 0 to 255, alpha from 0 to 1. */
export type RGBA = readonly [number, number, number, number];

/** A colour as CSS writes it: hex in three, six or eight digits, or rgb() and rgba(). */
export function parseColour(text: string): RGBA | null {
  const value = text.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    const n = (i: number): number => parseInt(full.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), full.length === 8 ? n(6) / 255 : 1];
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(value);
  if (rgb) {
    const alpha = rgb[4] === undefined ? 1 : rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), alpha];
  }
  return null;
}

/** One colour laid over another, as it is seen. */
export function over(top: RGBA, under: RGBA): RGBA {
  const a = top[3];
  const mix = (i: 0 | 1 | 2): number => top[i] * a + under[i] * (1 - a);
  return [mix(0), mix(1), mix(2), 1];
}

/** Relative luminance, as WCAG 2 has it. */
export function luminance(c: RGBA): number {
  const lin = (v: number): number => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

/** The contrast ratio of two opaque colours, 1 to 21. */
export function ratio(a: RGBA, b: RGBA): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * A ratio as the page writes it, to one place and rounded down, so that one written as 4.5
 * has 4.5: "12.6 to 1".
 */
export function ratioText(r: number): string {
  return `${(Math.floor(r * 10 + 1e-9) / 10).toFixed(1)} to 1`;
}

/** A value as the spec writes it: `#121524`, or `#121524 @ 18.04%` with alpha. */
export function valueText(hex: string): string {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex.trim());
  if (!m) return hex.trim();
  const rgb = `#${(m[1] ?? '').toUpperCase()}`;
  return m[2] === undefined ? rgb : `${rgb} @ ${((parseInt(m[2], 16) / 255) * 100).toFixed(2)}%`;
}
