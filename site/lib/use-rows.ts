/**
 * The lines of a component's "Use it when" and "Not when" lists, cut for the usage cards
 * (site/components/UseReel.astro): each line's case apart from what follows it, and the first
 * component it names that the gallery can draw. The words are the spec's own.
 *
 * Which variant a picture shows is the gallery's choice, kept apart from the spec, one small
 * file for a component's page where the first variant is not the one to show:
 *
 *   site/lib/use-pictures/<id>.json
 *   { "self": "<variant>", "use": ["<variant>", ...], "instead": { "<other component's id>": "<variant>" } }
 *
 * `self` is the component itself above "Use it when"; `use` is the component for each of that
 * list's lines in turn, where every line has a picture of its own (components/UseReel.astro),
 * and a line it has no name for takes `self`; `instead` is each component drawn under "Not
 * when". All are optional, and a name the specimen does not have falls back to its first.
 */
import { specimenOf } from './specimens.ts';
import { useLists, type Piece } from './specs.ts';

interface Pictures {
  self?: string;
  use?: string[];
  instead?: Record<string, string>;
}

const pictures = import.meta.glob<Pictures>('./use-pictures/*.json', { eager: true, import: 'default' });

/** The variant to draw for a specimen: the one asked for if it has it, else its first. */
function variantOf(id: string, asked?: string): string | undefined {
  const variants = specimenOf(id)?.variants;
  return variants?.find((v) => v.id === asked)?.id ?? variants?.[0]?.id;
}

export interface Bit extends Piece {
  /** A link that ends its sentence carries the arrow. */
  arrow?: boolean;
  /** A link inside brackets, such as "(see Overlays)": an aside, never set as a chip. */
  aside?: boolean;
  /** The full stop that followed it in the spec, for an option that sets the name without its arrow. */
  dot?: boolean;
}

export interface Row {
  /** The case: the line's first sentence. */
  lead: Bit[];
  /** What follows it: a note, or the component that does fit. */
  rest: Bit[];
  /** The line's one link, when it has exactly one: the whole row goes there. */
  solo?: string;
  /** The first component the line names that the gallery can draw. */
  shown?: { id: string; variant: string; href: string };
  /** On a "Use it when" line: the variant of the component itself that stands for the line. */
  own?: string;
}

/** A line as the spec has it, cut after its first sentence. `picked` is the page's choice of variants. */
export function row(pieces: Piece[], picked: Record<string, string> = {}): Row {
  const lead: Bit[] = [];
  let rest: Bit[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i]!;
    const stop = piece.href || piece.code ? null : /[.?!]["”’)]?\s+(?=[A-Z(])/.exec(piece.text);
    if (!stop) {
      lead.push(piece);
      continue;
    }
    const cut = stop.index + stop[0].length;
    if (piece.text.slice(0, cut).trim()) lead.push({ text: piece.text.slice(0, cut).trimEnd() });
    rest = [...(piece.text.slice(cut) ? [{ text: piece.text.slice(cut) }] : []), ...pieces.slice(i + 1)];
    break;
  }
  // A link that ends the sentence takes the arrow, and the full stop after it goes.
  const last = rest.at(-1);
  const before = rest.at(-2);
  if (last && before?.href && last.text.trim() === '.') {
    rest = [...rest.slice(0, -2), { ...before, arrow: true, dot: true }];
  } else if (last?.href) {
    rest = [...rest.slice(0, -1), { ...last, arrow: true }];
  }
  rest = rest.map((bit, i) => (bit.href && /\(\s*(?:see\s+)?$/.test(rest[i - 1]?.text ?? '') ? { ...bit, aside: true } : bit));
  const links = [...lead, ...rest].filter((bit) => bit.href);
  let shown: Row['shown'];
  for (const link of links) {
    const id = /\/components\/([^/]+)\//.exec(link.href!)?.[1];
    const variant = id ? variantOf(id, picked[id]) : undefined;
    if (id && variant) {
      shown = { id, variant, href: link.href! };
      break;
    }
  }
  return { lead, rest, solo: links.length === 1 ? links[0]!.href : undefined, shown };
}

/** A component's two lists, and the variant that stands for the component itself. */
export function usage(id: string): { variant: string | undefined; use: Row[]; not: Row[] } {
  const lists = useLists(id);
  const mine = pictures[`./use-pictures/${id}.json`] ?? {};
  return {
    variant: variantOf(id, mine.self),
    use: lists.use.map((line, i) => ({ ...row(line), own: variantOf(id, mine.use?.[i] ?? mine.self) })),
    not: lists.not.map((line) => row(line, mine.instead)),
  };
}
