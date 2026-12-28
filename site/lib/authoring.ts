// Shared by Astro and the repository checks. No filesystem or Vite dependencies here.
import { statusLabels } from './status.ts';

const isText = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const isId = (value: unknown): value is string => isText(value) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value);
const ids = (value: unknown) => Array.isArray(value) && value.every(isId);
export interface Practice { rule: string; examples?: string[] }

export function validateSpec(path: string, data: Record<string, unknown>) {
  const fail = (message: string) => { throw Error(path + ' ' + message); };
  if (!isId(data.id)) fail('needs a lowercase hyphenated id');
  if (!['component', 'primitive', 'foundation'].includes(String(data.kind))) fail('needs kind component, primitive or foundation');
  if (!isText(data.name) || !isText(data.summary)) fail('needs a name and summary');
  if (data.status !== undefined && !Object.hasOwn(statusLabels, String(data.status))) fail('has an unknown status');
  if (data.deps !== undefined && !ids(data.deps)) fail('needs a list of component IDs in deps');
  const practice = data.practice as Practice | undefined;
  if (practice !== undefined && (data.kind !== 'foundation' || !isText(practice?.rule) ||
    (practice.examples !== undefined && !ids(practice.examples)))) fail('needs a Foundation practice rule and optional list of component IDs');
  const screen = data.galleryScreen;
  if (screen !== undefined && (!Array.isArray(screen) || screen.length !== 2 || !screen.every(v => Number.isInteger(v) && v > 0)))
    fail('needs galleryScreen as [width, height] in logical pixels');
}

export interface FeatureScreen {
  scene: string;
  label: string;
  layouts?: Partial<Record<'duo' | 'cover' | 'ipad' | 'portrait', string>>;
}
export interface Feature {
  id: string;
  name: string;
  summary: string;
  screens: FeatureScreen[];
  previewParts?: string[];
}

export function featureDefinition(path: string, data: Omit<Feature, 'id'>): Feature {
  const id = path.split('/').at(-2)!;
  if (!isId(id) || !isText(data?.name) || !isText(data?.summary) || !Array.isArray(data?.screens) || !data.screens.length)
    throw Error(path + ' needs a valid folder id, name, summary and at least one screen');
  const seen = new Set<string>();
  for (const screen of data.screens) {
    if (!isText(screen?.label) || !isId(screen.scene) || seen.has(screen.scene)) throw Error(path + ' needs a label and unique scene for each screen');
    seen.add(screen.scene);
    if (screen.layouts !== undefined && (!screen.layouts || typeof screen.layouts !== 'object' || Array.isArray(screen.layouts)))
      throw Error(path + ' needs a layout map for ' + screen.scene);
    for (const [key, scene] of Object.entries(screen.layouts ?? {})) {
      if (!['duo', 'cover', 'ipad', 'portrait'].includes(key) || !isId(scene)) throw Error(path + ' has an invalid layout ' + key + ' for ' + screen.scene);
    }
  }
  if (data.previewParts !== undefined && !ids(data.previewParts)) throw Error(path + ' needs a list of preview component IDs');
  return { ...data, id };
}
