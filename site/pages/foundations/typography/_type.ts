/**
 * The Type page's data. The numbers are the tokens' (tokens/aura.tokens.json, passed in by
 * the page); what each style is for is the spec's own sentence, read from its tables, the
 * one thing the tokens do not carry.
 */
import spec from '../../../../specs/foundations/typography.md?raw';

/** A role or slot as the tokens hold it. */
export interface TokenStyle {
  face: string;
  size: number;
  weight: number;
  lineHeight: number;
  tracking: number;
  figures: string;
  strongWeight?: number;
}

export interface TypeStyle {
  /** The name code asks for: `headlineSmall`. */
  id: string;
  /** Size and line height, in logical pixels. */
  size: number;
  line: number;
  weight: number;
  /** Letter spacing, as a fraction of the size. */
  tracking: number;
  /** Tabular figures, on digits only. */
  tabular: boolean;
  /** What it is for, as the spec says it. */
  use: string;
}

/** The last column of each row of the spec's role and slot tables, by the row's name. */
const USES = new Map(
  spec.split('\n').flatMap((line) => {
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    const id = /^`(\w+)`$/.exec(cells[0] ?? '')?.[1];
    return id && cells.length >= 8 ? [[id, cells.at(-1) ?? ''] as const] : [];
  }),
);

/** The tokens' styles, in their order, with the spec's sentence for each. */
export function styles(record: Record<string, TokenStyle>): TypeStyle[] {
  return Object.entries(record).map(([id, s]) => {
    const use = USES.get(id);
    if (!use) throw new Error(`specs/foundations/typography.md has no use for the type style "${id}"`);
    return { id, size: s.size, line: s.lineHeight, weight: s.weight, tracking: s.tracking, tabular: s.figures === 'tabular', use };
  });
}

const WEIGHTS: Record<number, string> = { 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extrabold' };

/** The name as people say it: `headlineSmall` is "Headline small", `heading2` is "Heading 2". */
export function spoken(id: string): string {
  const words = id.replace(/([A-Z])/g, ' $1').replace(/(\d+)/g, ' $1').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function weightName(weight: number): string {
  return WEIGHTS[weight] ?? String(weight);
}

/** A number as the page writes it: a true minus sign, no trailing zeros. */
export function num(value: number): string {
  return String(Math.round(value * 1000) / 1000).replace('-', '−');
}

/**
 * The numbers above the stage's name: "40 / 44 · Bold · −2%", and "· Tabular" where it is.
 * Size over line is isolated left to right, so a page read right to left keeps it in order.
 */
export function context(style: TypeStyle): string {
  const tracking = style.tracking ? `${num(style.tracking * 100)}%` : '';
  return [`\u2066${style.size} / ${style.line}\u2069`, weightName(style.weight), tracking, style.tabular ? 'Tabular' : '']
    .filter(Boolean)
    .join(' · ');
}

/** The custom property site/styles/aura-tokens.css gives one value of a style, named as tools/tokens.mjs names it. */
export function token(style: TypeStyle, part: 'size' | 'line' | 'weight' | 'tracking' | 'features'): string {
  const id = style.id.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return `--aura-type-${id}-${part}`;
}

/**
 * One class per style, `.type-r-<id>`, holding its tokens as the custom properties
 * `.type-set` draws with. Each falls back to the number the tokens' JSON has.
 */
export function styleSheet(list: TypeStyle[]): string {
  return list
    .map((s) => {
      const v = (part: Parameters<typeof token>[1], fallback: string) => `var(${token(s, part)},${fallback})`;
      return `.type-r-${s.id}{--r-size:${v('size', `${s.size}px`)};--r-line:${v('line', `${s.line}px`)};--r-weight:${v('weight', String(s.weight))};--r-track:${v('tracking', `${s.tracking}em`)}}`;
    })
    .join('');
}

/** Text cut into runs of digits and the rest, so that only the digits are set tabular. */
export function runs(text: string): { text: string; digits: boolean }[] {
  return text
    .split(/(\d+)/)
    .filter(Boolean)
    .map((part) => ({ text: part, digits: /^\d+$/.test(part) }));
}

/** Styles that share size, line height, weight and tracking, largest first. */
export function byGeometry(list: TypeStyle[]): { label: string; styles: TypeStyle[] }[] {
  const groups = new Map<string, TypeStyle[]>();
  for (const s of list) {
    const key = `${s.size}/${s.line}/${s.weight}/${s.tracking}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.values()]
    .sort((a, b) => b[0]!.size - a[0]!.size || b[0]!.weight - a[0]!.weight)
    .map((group) => ({ label: `${group[0]!.size} / ${group[0]!.line} · ${weightName(group[0]!.weight)}`, styles: group }));
}
