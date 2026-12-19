/**
 * What the live views can show, read at build time from specimens.g.json (generated from the
 * gallery's specimen files): for each specimen its variants and its states. A component whose
 * id is not in the list, or a site built without the list, has no stage.
 */

export interface SpecimenVariant {
  id: string;
  label: string;
  caption: string;
}

export interface SpecimenState {
  id: string;
  label: string;
}

export interface SpecimenInfo {
  variants: SpecimenVariant[];
  states: SpecimenState[];
  layers?: boolean;
}

type Raw = Record<string, Partial<SpecimenInfo> | undefined>;

// A glob, not an import: a missing file is an empty list, not a broken build.
const files = import.meta.glob<Raw>('./specimens.g.json', { eager: true, import: 'default' });
const list: Raw = Object.values(files)[0] ?? {};

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The specimen with this id, or undefined if there is none or it has no variant to show. */
export function specimenOf(id: string): SpecimenInfo | undefined {
  const raw = Object.hasOwn(list, id) ? list[id] : undefined;
  if (!raw || typeof raw !== 'object') return undefined;
  const variants = (Array.isArray(raw.variants) ? raw.variants : [])
    .filter((v) => v && text(v.id))
    .map((v) => ({ id: text(v.id), label: text(v.label) || text(v.id), caption: text(v.caption) }));
  if (!variants.length) return undefined;
  const states = (Array.isArray(raw.states) ? raw.states : [])
    .filter((s) => s && text(s.id))
    .map((s) => ({ id: text(s.id), label: text(s.label) || text(s.id) }));
  return { variants, states, layers: raw.layers === true };
}
