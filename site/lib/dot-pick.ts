/**
 * The colours of the word's dots, as the owner picks them on the Decide page: the decision
 * "dot-colours" in specs/decisions.json. Its pick is `palette`, with five names in its note,
 * in order from the letters out, or `own`, for the gallery's old list (lib/palette.ts).
 *
 * A name is a colour primitive, a step of a ramp (`ramp.blue.500`), or a colour token
 * (`charts.categorical.series7`). A step is one value everywhere; a token has a value for each
 * palette and brightness. The note may hold a second five after a bar, for dark:
 * `a b c d e | f g h i j`. Without it dark has the first.
 *
 * For a page's front matter only: it reads the whole record and the whole token file, and
 * neither belongs in a script the browser loads. The layout writes the pick as the
 * custom properties `--dot-pick-1` to `--dot-pick-5`, and names them on the root in
 * `data-dot-picked`, where lib/particles.ts finds them.
 */
import record from '../../specs/decisions.json';
import tokens from '../../tokens/aura.tokens.json';
import type { Decision } from '../decide/types.ts';
import { BRIGHTNESSES, groups, propOf, spoken, type Brightness, type ColorToken, type Palette } from '../pages/foundations/color/_color.ts';

export const DOT_DECISION = 'dot-colours';
/** The rings round the letters: this many colours, no more and no fewer. */
export const DOT_COUNT = 5;

/** A colour the dots can take. */
export interface DotChoice {
  /** `ramp.blue.500`, `charts.categorical.series7` */
  name: string;
  /** "blue 500", "series 7" */
  short: string;
  /** "Blue 500", `charts.categorical.series7`: said in full. */
  full: string;
  /** What paints it on a page: its custom property, `var(--aura-ramp-blue-500)`. */
  css: string;
  /** A ramp step's one value. */
  hex?: string;
  /** A token's custom property. */
  prop?: string;
  /** Its value in a palette and a brightness. */
  value: (palette: Palette, brightness: Brightness) => string;
}

/* ------------------------------------------------------------------ ramps */

export interface DotRamp {
  /** "Cool neutral" */
  name: string;
  choices: DotChoice[];
}

/** The ramps, from the token file's primitives: each ramp by step. The two ends, white and black, are no ramp. */
function readRamps(): { steps: string[]; ramps: DotRamp[] } {
  const primitives: Record<string, string | Record<string, string>> = tokens.ramp;
  const sets = Object.entries(primitives).flatMap(([id, bySteps]): [string, Record<string, string>][] => (typeof bySteps === 'string' ? [] : [[id, bySteps]]));
  const steps = Object.keys(sets[0]?.[1] ?? {});
  const ramps = sets.map(([id, bySteps]): DotRamp => {
    const name = spoken(id);
    return {
      name,
      choices: steps.map((step) => {
        const hex = bySteps[step] ?? '';
        return { name: `ramp.${id}.${step}`, short: `${name.toLowerCase()} ${step}`, full: `${name} ${step}`, css: `var(${propOf(`ramp.${id}.${step}`)})`, hex, value: () => hex };
      }),
    };
  });
  return { steps, ramps };
}

const RAMPS = readRamps();

/** The ramps and their steps, as the picker lays them out. */
export const dotRamps = (): { steps: string[]; ramps: DotRamp[] } => RAMPS;

/* ----------------------------------------------------------------- tokens */

const GROUPS = groups(tokens.color);

/** A colour that is see-through somewhere cannot be a dot's: it would take the page's colour. */
const solid = (t: ColorToken): boolean =>
  Object.values(t.values).every((by) => Object.values(by).every((hex) => hex.length === 7 || /ff$/i.test(hex)));

/** `charts.categorical.series7` as it is said on a small label: "series 7". */
function short(name: string): string {
  const parts = name.split('.');
  const last = parts.at(-1) ?? name;
  const kept = last === 'color' ? parts.slice(0, -1) : parts.length > 2 ? parts.slice(-2) : parts;
  const words = (parts[0] === 'charts' ? [last] : kept).join(' ');
  return words
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .toLowerCase();
}

const ofToken = (t: ColorToken): DotChoice => ({
  name: t.name,
  short: short(t.name),
  full: t.name,
  css: `var(${t.prop})`,
  prop: t.prop,
  value: (palette, brightness) => t.values[palette][brightness],
});

export interface DotCluster {
  name: string;
  choices: DotChoice[];
}

/** The tokens as the picker lays them out: the hues first, then the inks and the grounds. */
const CLUSTERS: [string, string[]][] = [
  ['Charts', ['charts']],
  ['Status', ['positive', 'negative', 'warning', 'info', 'neutral', 'priority']],
  ['Brand and links', ['brand', 'wayfinding']],
  ['Avatars', ['avatar']],
  ['Paper cards', ['paperCards']],
  ['On dark', ['onInverse', 'contrast']],
  ['Marks', ['rating', 'reaction']],
  ['Ambient', ['ambient']],
  ['Ink', ['ink']],
  ['Selection', ['selection']],
  ['Surfaces', ['surfaces', 'hairlines']],
];

function readTokens(): DotCluster[] {
  const named = new Set(CLUSTERS.flatMap(([, ids]) => ids));
  const rest = GROUPS.filter((g) => !named.has(g.id)).map((g): [string, string[]] => [g.name, [g.id]]);
  return [...CLUSTERS, ...rest]
    .map(([name, ids]) => ({
      name,
      choices: GROUPS.filter((g) => ids.includes(g.id))
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        .flatMap((g) => g.tokens)
        .filter(solid)
        .map(ofToken),
    }))
    .filter((cluster) => cluster.choices.length > 0);
}

const TOKENS = readTokens();

/** Every solid colour in the token file, once, in the picker's clusters. */
export const dotTokens = (): DotCluster[] => TOKENS;

const BY_NAME = new Map([...RAMPS.ramps, ...TOKENS].flatMap((set) => set.choices).map((choice) => [choice.name, choice]));

/* ----------------------------------------------------------------- record */

/** The decision itself, if the record has it. */
export function dotDecision(): Decision | undefined {
  return (record.decisions as Decision[]).find((d) => d.id === DOT_DECISION);
}

/** The names in one list, in its order: only colours the picker has, each once. */
function namesIn(list: string): string[] {
  const seen = new Set<string>();
  return list.split(/[\s,]+/).filter((name) => {
    if (!BY_NAME.has(name) || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

/** A note's two fives: light's, and dark's where it has one of its own. A list that is not five is no list. */
export function listsIn(note: string | null | undefined): Record<Brightness, string[]> {
  const [first = '', second = ''] = (note ?? '').split('|');
  const five = (list: string): string[] => {
    const names = namesIn(list);
    return names.length === DOT_COUNT ? names : [];
  };
  return { light: five(first), dark: five(second) };
}

/** The owner's pick, a five for each brightness, or null while the old list stands. */
function picked(): Record<Brightness, DotChoice[]> | null {
  const d = dotDecision();
  if (d?.status !== 'decided' || d.pick !== 'palette') return null;
  const lists = listsIn(d.note);
  if (!lists.light.length) return null;
  const of = (names: string[]): DotChoice[] => names.map((name) => BY_NAME.get(name)!);
  return { light: of(lists.light), dark: of(lists.dark.length ? lists.dark : lists.light) };
}

const PROPS = Array.from({ length: DOT_COUNT }, (_, i) => `--dot-pick-${i + 1}`);

/** The custom properties that hold the pick on a page, or null while the old list stands. */
export function pickedDots(): string[] | null {
  return picked() ? PROPS : null;
}

/** The style that gives those properties their values, in light and in dark. */
export function pickedDotsCss(): string {
  const lists = picked();
  if (!lists) return '';
  const set = (brightness: Brightness): string => lists[brightness].map((choice, i) => `${PROPS[i]}:${choice.css};`).join('');
  // Dark where the page's own ground is: its theme, or a chrome pinned dark (layouts/Demo.astro).
  // An element that names a theme gets that theme's five, worked out there: a token among them
  // has its value for that brightness, whatever the root's is (lib/particles.ts asks one).
  return `:root,[data-theme='light']{${set('light')}}:root:is([data-theme='dark'],[data-chrome-theme='dark']),[data-theme='dark']{${set('dark')}}`;
}

/**
 * The same pick as values, by palette and brightness. For the logo: it is light or dark with
 * the ground it sits on, which is not always the page's, so it cannot read the page's tokens.
 */
export function pickedDotValues(): Record<Palette, Record<Brightness, string[]>> | null {
  const lists = picked();
  if (!lists) return null;
  const of = (palette: Palette): Record<Brightness, string[]> =>
    Object.fromEntries(BRIGHTNESSES.map((b) => [b, lists[b].map((choice) => choice.value(palette, b))])) as Record<Brightness, string[]>;
  return { cool: of('cool'), black: of('black') };
}
