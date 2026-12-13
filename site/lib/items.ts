/**
 * What search finds: every spec, then the gallery's own pages. A host passes its own list to
 * SearchField; this is the gallery's.
 */
import type { SearchItem, TileSize } from '../../chrome/scripts/rank.ts';
import { href } from './paths.ts';
import { familyOf, foundations, components, specHref, title, type Spec } from './specs.ts';

/** A card the shape of the thing, only where its name or the start of its summary makes the shape plain. */
function sizeOf(s: Spec): TileSize {
  if (s.kind === 'foundation') return '1x1';
  const name = title(s.id).toLowerCase();
  const start = `${name} ${s.summary.slice(0, 32).toLowerCase()}`;
  if (/\b(tables?|calendar|grid|dashboard)\b/.test(start)) return '2x2';
  if (/(band|banner|bar|row|strip|header|footer|toolbar)$/.test(name)) return '2x1';
  if (/\b(sheets?|modal|screen|drawer|sidebar)\b/.test(start)) return '1x2';
  return '1x1';
}

const groupOf = (s: Spec): string => (s.kind === 'foundation' ? 'Foundations' : s.kind === 'primitive' ? 'Primitives' : familyOf(s));

const specItems: SearchItem[] = [...foundations, ...components].map((s) => ({
  name: title(s.id),
  href: specHref(s.id),
  group: groupOf(s),
  summary: s.summary,
  terms: [title(s.id), s.name, s.summary, familyOf(s), ...s.deps].join(' ').toLowerCase(),
  size: sizeOf(s),
}));

// The gallery's own pages. Decide only once its page exists.
const pages = import.meta.glob('../pages/*/index.astro');
const has = (route: string): boolean => `../pages/${route}/index.astro` in pages;

const gallery: [name: string, route: string, summary: string][] = [
  ['Board', 'board', 'What is built, and what is next.'],
  ['Decide', 'decide', 'The choices waiting on the owner.'],
  ['Room', 'room', 'A component’s room.'],
  ['Parts', 'parts', 'The room’s parts, one by one.'],
  ['Lab', 'lab', 'The glass, in variations.'],
  ['Field', 'field', 'The search field.'],
  ['Logo', 'logo', 'The logo, in studies.'],
];

const galleryItems: SearchItem[] = gallery
  .filter(([, route]) => has(route))
  .map(([name, route, summary]) => ({
    name,
    href: href(route),
    group: 'Gallery',
    summary,
    terms: `${name} ${summary} gallery`.toLowerCase(),
    size: '1x1',
  }));

export const items: SearchItem[] = [...specItems, ...galleryItems];
