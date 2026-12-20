/**
 * What search finds: every spec, then the gallery's own pages. A host passes its own list to
 * SearchField; this is the gallery's.
 *
 * Every item carries a tag for the kind of page it is, and search can be narrowed to one
 * tag at a time: `groups` below. A page joins a group by carrying its tag, and may carry more
 * than one: a component with a glass form is in Components and in Glass.
 */
import type { SearchGroup, SearchItem, TileSize } from '../../chrome/scripts/rank.ts';
import { galleryDesigns } from '../../tools/design-store.mjs';
import { designs } from '../../features/index.ts';
import { featureHref, features } from './features.ts';
import { href } from './paths.ts';
import { document, familyOf, foundations, components, specHref, title, type Spec } from './specs.ts';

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

/** A spec's tag is its kind. A primitive is a component: it has a page like any other. */
const tagOf = (s: Spec): string => (s.kind === 'foundation' ? 'foundation' : 'component');

/** A component with a glass form (`glass: true` in its spec) is filed under glass too. */
const tagsOf = (s: Spec): string[] => (s.glass && s.kind !== 'foundation' ? [tagOf(s), 'glass'] : [tagOf(s)]);

/**
 * The groups search can be narrowed to, in the order of their buttons. The gallery's own
 * pages are in none of them: they are found when nothing is chosen.
 */
export const groups: SearchGroup[] = [
  {
    tag: 'foundation',
    label: 'Foundations',
    // Sheets, one on another.
    icon: 'M8 2.25 13.75 5.5 8 8.75 2.25 5.5zM2.25 8.25 8 11.5l5.75-3.25M2.25 11 8 14.25 13.75 11',
    placeholder: 'Search foundations',
    emptyText: 'No foundations yet.',
  },
  {
    tag: 'component',
    label: 'Components',
    // Parts of different shapes, in a set.
    icon: 'M2.75 2.75h4v4h-4zM11.25 2.75a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2.75 9.25h4v4h-4zM9.25 9.25h4v4h-4z',
    placeholder: 'Search components',
    emptyText: 'No components yet.',
  },
  {
    tag: 'feature',
    label: 'Features',
    // A phone's screen.
    icon: 'M5.5 1.75h5a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-9.5a1.5 1.5 0 0 1 1.5-1.5zM7 11.75h2',
    placeholder: 'Search features',
    emptyText: 'No features yet.',
  },
  {
    tag: 'glass',
    label: 'Glass',
    // A lens, with light on its rim.
    icon: 'M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5zM5 8a3 3 0 0 1 3-3',
    placeholder: 'Search glass components',
    emptyText: 'No glass components yet.',
  },
];

const sources = import.meta.glob<string>('../../specs/foundations/*.md', { query: '?raw', import: 'default', eager: true });
function topics(spec: Spec) {
  if (spec.kind !== 'foundation') return '';
  const body = sources['../../' + spec.file] ?? '';
  // Section headings and identifiers, excluding prose and implementation notes.
  const keys = [...body.matchAll(/^\| *`([\w.-]+)` *\|/gm)].map(match => match[1]);
  const headings = document(spec.id).headings.map(h => h.text);
  return [...new Set([...headings, ...keys])].join(' ');
}

const specItems: SearchItem[] = [...foundations, ...components].map((s) => ({
  name: s.kind === 'foundation' ? (s.id === 'glass-material' ? 'Glass material' : s.name) : title(s.id),
  href: specHref(s.id),
  group: groupOf(s),
  summary: s.summary,
  terms: [title(s.id), s.name, s.summary, familyOf(s), ...s.deps, topics(s)].join(' ').toLowerCase(),
  size: sizeOf(s),
  tags: tagsOf(s),
}));

// The gallery's own pages. Decide only once its page exists.
const pages = import.meta.glob(['../pages/*/index.astro', '../pages/playground/*/index.astro'], { query: '?raw', import: 'default' });
const has = (route: string): boolean => `../pages/${route}/index.astro` in pages;

const gallery: [name: string, route: string, summary: string][] = [
  ['Playground', 'playground', 'Compose screens and connect data.'],
  ['Tutorials', 'playground/build-schedule', 'Build Schedule in Playground for iPhone and Duo.'],
  ['Board', 'board', 'What is built, and what is next.'],
  ['Gallery quality', 'quality', 'Review artwork, anatomy, usage, accessibility and performance.'],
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
    tags: ['gallery'],
  }));

// The features: each a card the shape of a phone's screen.
const featureItems: SearchItem[] = features.map((f) => ({
  name: f.name,
  href: featureHref(f.id),
  group: 'Features',
  summary: f.summary,
  terms: [f.name, f.summary, 'feature', ...f.screens.map(s => s.label)].join(' ').toLowerCase(),
  size: '1x2',
  tags: ['feature'],
}));

// The feature designs: a flow worked out under a feature, on its own page under the feature's.
const designItems: SearchItem[] = galleryDesigns(designs).map((d) => ({
  name: d.name,
  href: d.editable ? href('playground') + '?feature=' + d.feature + '&design=' + d.id : href(`features/${d.feature}/${d.id}`),
  group: 'Features',
  summary: d.summary,
  terms: `${d.name} ${d.summary} ${d.feature} design flow`.toLowerCase(),
  size: '1x1',
  tags: ['feature'],
}));

export const items: SearchItem[] = [...specItems, ...featureItems, ...designItems, ...galleryItems];
