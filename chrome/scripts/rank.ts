/**
 * Ranking for search. Pure: no DOM, no state beyond a memo of the work done
 * once per item list. Unit-tested in rank.test.ts.
 */

export interface SearchItem {
  /** "Button" */
  name: string;
  /** null = in the collection but not on view yet (not a link). */
  href: string | null;
  /** Optional written reference for an explicit "… spec" search. */
  specHref?: string;
  /** Tier, e.g. "Atoms". */
  group: string;
  /** One line. */
  summary: string;
  note?: string;
  /** Essential destination label for layouts that hide the full note. */
  compactNote?: string;
  /** Additional lowercased terms such as variant labels and prop names. */
  terms: string;
  /** The shape of its card in the search field, in cells: wide things wide, tall things tall. Default 1x1. */
  size?: TileSize;
  /** What the page is filed under, e.g. "component". A group in search is one tag. */
  tags?: readonly string[];
}

/** A group search can be narrowed to: every item that carries its tag. */
export interface SearchGroup {
  tag: string;
  /** "Components": the button's name. */
  label: string;
  /** Path data for a line icon in a box of 16. */
  icon: string;
  /** What the search box says while the group is chosen. */
  placeholder: string;
  /** What is said while the group has nothing in it. */
  emptyText: string;
}

/** Columns by rows. */
export type TileSize = '1x1' | '2x1' | '1x2' | '2x2';

/** A half-open range of the item's name: [start, end). */
export type Span = readonly [start: number, end: number];

/** 0 exact name · 1 name prefix · 2 word start in the name · 3 found in the terms. */
export type Tier = 0 | 1 | 2 | 3;

export interface Match {
  item: SearchItem;
  /** Alternate destination for this query. The same tile retains its identity. */
  specHref?: string;
  tier: Tier;
  /** The parts of the name the query matched, in order. Empty if only the terms matched. */
  spans: Span[];
}

interface Word {
  start: number;
  text: string;
}

interface Prepared {
  item: SearchItem;
  lower: string;
  terms: string;
  words: Word[];
  /** Position in the tie order: on view first, then alphabetical. */
  order: number;
}

/** "TextButton" → Text, Button. "HTMLView2" → HTML, View, 2. "Date picker" → Date, picker. */
const WORD = /\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+|\p{Lo}+|\p{N}+/gu;

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const memo = new WeakMap<readonly SearchItem[], Prepared[]>();

function prepare(items: readonly SearchItem[]): Prepared[] {
  const known = memo.get(items);
  if (known) return known;
  const prepared = items.map((item): Prepared => {
    const words: Word[] = [];
    for (const found of item.name.matchAll(WORD)) {
      words.push({ start: found.index, text: found[0].toLowerCase() });
    }
    // Index the display text once, so hosts needn't ship a second copy on every page.
    const terms = item.summary.toLowerCase() + ' ' + item.terms;
    return { item, lower: item.name.toLowerCase(), terms, words, order: 0 };
  });
  prepared
    .slice()
    .sort((a, b) => Number(a.item.href === null) - Number(b.item.href === null) || collator.compare(a.item.name, b.item.name))
    .forEach((entry, index) => {
      entry.order = index;
    });
  memo.set(items, prepared);
  return prepared;
}

const filed = new WeakMap<readonly SearchItem[], Map<string, SearchItem[]>>();

/**
 * The items filed under `tag`, in their own order. The same list each time it is asked
 * for, so the work `rank` does once per list is done once per group.
 */
export function tagged(items: readonly SearchItem[], tag: string): SearchItem[] {
  let byTag = filed.get(items);
  if (!byTag) filed.set(items, (byTag = new Map()));
  let list = byTag.get(tag);
  if (!list) byTag.set(tag, (list = items.filter((item) => item.tags?.includes(tag))));
  return list;
}

/**
 * Match each query word against the starts of the name's words, in order. A query word
 * may run across several name words ("tb" → Text, Button) and may skip some.
 */
function wordStarts(tokens: readonly string[], words: readonly Word[]): Span[] | null {
  const spans: Span[] = [];
  const walk = (t: number, used: number, from: number): boolean => {
    const token = tokens[t];
    if (token === undefined) return true;
    if (used === token.length) return walk(t + 1, 0, from);
    for (let w = from; w < words.length; w++) {
      const word = words[w] as Word;
      let most = 0;
      while (most < word.text.length && used + most < token.length && word.text[most] === token[used + most]) most++;
      // Longest piece first, so "text but" marks "Text", not just "T".
      for (let length = most; length > 0; length--) {
        spans.push([word.start, word.start + length]);
        if (walk(t, used + length, w + 1)) return true;
        spans.pop();
      }
    }
    return false;
  };
  return walk(0, 0, 0) ? spans : null;
}

/**
 * Rank `items` against `query`.
 *
 * Order: exact name, name prefix, a word start in the name (camel-case aware: "tb" and
 * "text but" both find TextButton), then found anywhere in `terms`. Ties: on view first,
 * then alphabetical. An empty query returns everything, in the tie order.
 */
export function rank(query: string, items: readonly SearchItem[]): Match[] {
  const prepared = prepare(items);
  const text = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const qualifier = / (?:specs?|specifications?)$/.exec(text);
  const reference = qualifier && items.some(item => item.specHref);
  const q = reference ? text.slice(0, qualifier.index) : text;
  const found: { match: Match; order: number }[] = [];

  if (q === '') {
    for (const entry of prepared) found.push({ match: { item: entry.item, tier: 0, spans: [] }, order: entry.order });
  } else {
    const tokens = q.split(' ');
    for (const entry of prepared) {
      const { item, lower } = entry;
      if (reference && !item.specHref) continue;
      let match: Match | undefined;
      if (lower === q) {
        match = { item, tier: 0, spans: [[0, item.name.length]] };
      } else if (lower.startsWith(q)) {
        match = { item, tier: 1, spans: [[0, q.length]] };
      } else {
        const spans = wordStarts(tokens, entry.words);
        if (spans) {
          match = { item, tier: 2, spans };
        } else if (tokens.every((token) => entry.terms.includes(token) || lower.includes(token))) {
          const at = lower.indexOf(q);
          match = { item, tier: 3, spans: at < 0 ? [] : [[at, at + q.length]] };
        }
      }
      if (match) {
        if (reference) match.specHref = item.specHref;
        found.push({ match, order: entry.order });
      }
    }
  }

  found.sort((a, b) => a.match.tier - b.match.tier || a.order - b.order);
  return found.map((entry) => entry.match);
}

export interface Segment {
  text: string;
  /** True for a part the query matched: render it in <mark>. */
  hit: boolean;
}

/** Cut a name into matched and unmatched runs, ready to render. */
export function segments(name: string, spans: readonly Span[]): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  const push = (text: string, hit: boolean) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.hit === hit) last.text += text;
    else out.push({ text, hit });
  };
  for (const [start, end] of spans) {
    if (start < at || end <= start) continue;
    push(name.slice(at, start), false);
    push(name.slice(start, end), true);
    at = end;
  }
  push(name.slice(at), false);
  return out;
}
