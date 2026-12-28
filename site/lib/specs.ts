/**
 * The specs, read at build time: each one's front matter, its rendered document and its
 * place on the site. Everything that asks "what is there" or "where does it live" asks here.
 * In dev a change to a spec redraws what shows it.
 */
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { href } from './paths.ts';
import { validateSpec, type Practice } from './authoring.ts';
import { lessonFor } from './foundation-lessons.ts';
import type { Status } from './status.ts';

export { statusLabels, type Status } from './status.ts';

export interface Spec {
  id: string;
  kind: 'foundation' | 'primitive' | 'component';
  /** The folder's name, as in the front matter: "inputs-and-forms". */
  family?: string;
  practice?: Practice;
  galleryScreen?: { w: number; h: number };
  /** The class name: "AuraButton". */
  name: string;
  summary: string;
  status: Status;
  size?: 'S' | 'M' | 'L';
  /** The "Tier" row of the opening table, if there is one. */
  tier?: string;
  deps: string[];
  /** It has a glass form: drawn in glass when the material is glass. */
  glass: boolean;
  layer: number;
  /** Where the file is, from the repository's root. */
  file: string;
}

interface Doc {
  frontmatter: Record<string, unknown>;
  Content: AstroComponentFactory;
  getHeadings: () => { depth: number; slug: string; text: string }[];
}

const docs = import.meta.glob<Doc>('../../specs/**/*.md', { eager: true });
const raws = import.meta.glob<string>('../../specs/**/*.md', { query: '?raw', import: 'default', eager: true });
// Dedicated exhibitions take precedence over the shared Foundation template.
const pages = import.meta.glob('../pages/foundations/*/index.astro', { query: '?raw', import: 'default' });
const handBuilt = new Set(
  Object.keys(pages)
    .map((path) => /foundations\/([^/]+)\/index\.astro$/.exec(path)?.[1] ?? '')
    .filter((id) => id && !id.startsWith('[')),
);

const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

const all = new Map<string, Spec>();
const bodies = new Map<string, Doc>();
for (const [path, doc] of Object.entries(docs)) {
  const meta = doc.frontmatter ?? {};
  validateSpec(path, meta);
  const id = meta.id as string;
  const kind = meta.kind as Spec['kind'];
  if (all.has(id)) throw Error('Duplicate spec id ' + id + ' at ' + path);
  const screen = meta.galleryScreen as [number, number] | undefined;
  const tier = /^\|\s*Tier\s*\|\s*(.+?)\s*\|\s*$/m.exec(raws[path] ?? '')?.[1];
  all.set(id, {
    id,
    kind,
    practice: kind === 'foundation' ? (meta.practice as Practice | undefined) ?? lessonFor(id) : undefined,
    family: text(meta.family),
    galleryScreen: screen ? { w: screen[0], h: screen[1] } : undefined,
    name: text(meta.name) ?? id,
    summary: text(meta.summary) ?? '',
    status: (text(meta.status) ?? 'spec') as Status,
    size: text(meta.size) as Spec['size'],
    tier,
    deps: Array.isArray(meta.deps) ? meta.deps.map(String) : [],
    glass: meta.glass === true,
    layer: -1,
    file: path.replace(/^(\.\.\/)+/, ''),
  });
  bodies.set(id, doc);
}

function layerOf(id: string, trail: string[] = []): number {
  const spec = all.get(id);
  if (!spec) throw Error('Unknown dependency ' + id + ' in ' + trail.at(-1));
  if (trail.includes(id)) throw Error('Dependency cycle ' + [...trail, id].join(' → '));
  if (spec.layer < 0) spec.layer = spec.deps.length ? 1 + Math.max(...spec.deps.map((d) => layerOf(d, [...trail, id]))) : 0;
  return spec.layer;
}
for (const spec of all.values()) {
  for (const id of [...spec.deps, ...(spec.practice?.examples ?? [])]) {
    if (all.get(id)?.kind === 'foundation' || !all.has(id)) throw Error(spec.file + ' references unknown component ' + id);
  }
  if (spec.kind !== 'foundation') layerOf(spec.id);
}

export const foundations = [...all.values()].filter((s) => s.kind === 'foundation').sort((a, b) => a.id.localeCompare(b.id));
export const components = [...all.values()].filter((s) => s.kind !== 'foundation').sort((a, b) => a.layer - b.layer || a.id.localeCompare(b.id));
export const layers = [...new Set(components.map((s) => s.layer))].sort((a, b) => a - b).map((n) => ({ n, specs: components.filter((s) => s.layer === n) }));

/** "fixed-percent-picker" as people read it. */
export const title = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1).replaceAll('-', ' ');

/** Catalog names distinguish the Glass material foundation from the Glass component. */
export const displayName = (s: Spec): string =>
  s.kind === 'foundation' && s.id !== 'glass-material' ? s.name : title(s.id);

export const spec = (id: string): Spec | undefined => all.get(id);

/** The route of a spec's written document, without the host's parts. */
export function docRouteOf(s: Spec): string {
  if (s.kind !== 'foundation') return `components/${s.id}/spec`;
  return `foundations/${s.id}/spec`;
}

/** The route of what the gallery shows for a spec: a component's page, a foundation's page. */
export function routeOf(s: Spec): string {
  return s.kind === 'foundation' ? `foundations/${s.id}` : `components/${s.id}`;
}

/** Where the gallery page of a spec is, or null if there is no such spec. */
export function specHref(id: string): string | null {
  const s = all.get(id);
  return s ? href(routeOf(s)) : null;
}

/** Where the written spec is, or null if there is no such spec. */
export function specDocHref(id: string): string | null {
  const s = all.get(id);
  return s ? href(docRouteOf(s)) : null;
}

/** The family as people read it: "Buttons", "Inputs and forms"; a foundation is "Foundation". */
export const familyOf = (s: Spec): string => (s.kind === 'foundation' ? 'Foundation' : title(s.family ?? 'components'));

/** Every spec that lists this one in its deps. */
export const usedBy = (id: string): Spec[] => components.filter((s) => s.deps.includes(id));

/** The rendered document and its second-level headings. */
export function document(id: string): { Content: AstroComponentFactory; headings: { slug: string; text: string }[] } {
  const doc = bodies.get(id)!;
  return { Content: doc.Content, headings: doc.getHeadings().filter((h) => h.depth === 2) };
}

/** Static paths for the three routes. */
export function pathsFor(route: 'component' | 'foundation' | 'foundation-spec') {
  const pick =
    route === 'component'
      ? components
      : route === 'foundation-spec' ? foundations : foundations.filter(s => !handBuilt.has(s.id));
  return pick.map((s) => ({ params: { id: s.id } }));
}

/** A line of a list, in the pieces it is drawn from: words, code, and links to other specs. */
export type Piece = { code?: boolean; text: string; href?: string };

/** A relative path joined onto a file's folder: "a/b/c.md" + "../d.md" -> "a/d.md". */
function resolveFrom(file: string, rel: string): string {
  const out = file.split('/').slice(0, -1);
  for (const part of rel.split('/')) {
    if (part === '..') out.pop();
    else if (part !== '.') out.push(part);
  }
  return out.join('/');
}

const byFile = new Map([...all.values()].map((s) => [s.file, s]));

function pieces(md: string, file: string): Piece[] {
  const out: Piece[] = [];
  const re = /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;
  let at = 0;
  for (const m of md.matchAll(re)) {
    if (m.index > at) out.push({ text: md.slice(at, m.index) });
    at = m.index + m[0].length;
    if (m[1] !== undefined) out.push({ code: true, text: m[1] });
    else if (m[2] !== undefined) {
      const [path, frag = ''] = m[3]!.split('#');
      const target = path?.endsWith('.md') ? byFile.get(resolveFrom(file, path)) : undefined;
      const link = target ? specHref(target.id) : null;
      out.push(link ? { text: m[2], href: link + (frag ? `#${frag}` : '') } : { text: m[2].replace(/`/g, '') });
    } else out.push({ text: m[4] ?? m[5] ?? '' });
  }
  if (at < md.length) out.push({ text: md.slice(at) });
  return out;
}

/**
 * The "Use when" and "Don't use when" lists of a spec's Purpose, one line each: the bullets
 * under the bold marker, or the marker's own line split at its semicolons.
 */
export function useLists(id: string): { use: Piece[][]; not: Piece[][] } {
  const s = all.get(id);
  const lists = { use: [] as Piece[][], not: [] as Piece[][] };
  const raw = s ? raws[`../../${s.file}`] : undefined;
  if (!s || !raw) return lists;
  const purpose = /^## Purpose\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(raw)?.[1] ?? '';
  const items: Record<'use' | 'not', string[]> = { use: [], not: [] };
  let now: 'use' | 'not' | null = null;
  let last = -1;
  for (const line of purpose.split('\n')) {
    const marker = /^\*\*(Use when|Don['\u2019]t use when|Do not use when|Not when)\*\*\s*(?:[\u2014\u2013-]\s*(.*))?$/i.exec(line.trim());
    if (marker) {
      now = /^use/i.test(marker[1]!) ? 'use' : 'not';
      last = -1;
      for (const part of (marker[2] ?? '').split(/;\s+/)) if (part.trim()) items[now].push(part.trim().replace(/\.$/, ''));
    } else if (now && /^[-*]\s+/.test(line)) {
      items[now].push(line.replace(/^[-*]\s+/, '').trim());
      last = items[now].length - 1;
    } else if (now && /^\s+\S/.test(line) && last >= 0) {
      items[now][last] += ` ${line.trim()}`;
    } else if (now && line.trim() !== '') now = null;
  }
  lists.use = items.use.map((t) => pieces(t, s.file));
  lists.not = items.not.map((t) => pieces(t, s.file));
  return lists;
}
