/**
 * Scenes: whole phone screens made of real components, one of them spotted
 * (packages/aura_gallery/lib/src/scene.dart). What the site knows of them is scenes.g.json,
 * written by `node tools/scenes.mjs`: each scene's name and its slots, each slot with the id of
 * the component that stands there.
 *
 * Where a component stands on its own page is the gallery's pick, one small file a component:
 *
 *   site/lib/scene-picks/<component id>.json
 *   { "scene": "<scene id>", "slot": "<slot id>", "variants": { "<variant id>": { "scene": "…", "slot": "…" } | null } }
 *
 * The top level is the component's default. `variants` puts one variant elsewhere or, with
 * `null`, leaves it alone in the phone. A component with no file stands alone in every phone.
 * A place in the overlay may also name `"anchor": "<slot id>"`, a slot of the same scene that
 * what stands in the overlay opens from (a menu from its trigger).
 * `"scrolls": true` lets the scene's page scroll by hand on the component's own stage: a drag,
 * or the wheel over the phone (`data-scene-scroll` on the stage's view). For a component whose
 * point is what passes under it, as a top bar's is.
 * `node tools/scenes.mjs --check` reports a pick that names a scene, slot or variant there is
 * none of.
 *
 * The dev server reads the list and the picks from disk each time a page is drawn. It loads this
 * file once, and with it the set of files its globs found then, so a pick added while it runs,
 * or a list written again, would not show until this file changed. The build uses the globs.
 */
import { PHONE } from './screens.ts';

export interface SceneSlot {
  id: string;
  /** The component that stands there; null for the overlay, where any may. */
  component: string | null;
}

export interface SceneInfo {
  id: string;
  name: string;
  slots: SceneSlot[];
}

/** A place on a scene: what a phone's host is told (`data-scene`, `data-slot`, `data-anchor`). */
export interface Placement {
  scene: string;
  slot: string;
  /** For the overlay: the slot it stands against. */
  anchor?: string;
}

interface Pick {
  scene?: string;
  slot?: string;
  scrolls?: boolean;
  variants?: Record<string, Partial<Placement> | null>;
}

type Raw = Record<string, { name?: unknown; slots?: unknown } | undefined>;

// Globs, not imports: a missing file is no scene and no pick, not a broken build.
const lists = import.meta.glob<Raw>('./scenes.g.json', { eager: true, import: 'default' });
const built = {
  list: Object.values(lists)[0] ?? {},
  picks: import.meta.glob<Pick>('./scene-picks/*.json', { eager: true, import: 'default' }),
};

/** The two file reads dev needs, Node's own. Typed here: the site's types know nothing of Node. */
interface Disk {
  readdirSync(dir: URL): string[];
  readFileSync(file: URL, encoding: 'utf8'): string;
}
type Host = { process?: { getBuiltinModule?: (id: string) => unknown } };

/** A JSON file as it is now, or undefined when it is missing or does not parse. */
function readJson<T>(disk: Disk, file: URL): T | undefined {
  try {
    return JSON.parse(disk.readFileSync(file, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

/** How long one reading from disk serves, so one page's lookups read the files once. */
const FRESH_MS = 250;
let read: { at: number; list: Raw; picks: Record<string, Pick> } | undefined;

/** The list and the picks: the globs in a build, the files as they are now in dev. */
function known(): { list: Raw; picks: Record<string, Pick> } {
  const disk = import.meta.env.DEV
    ? ((globalThis as Host).process?.getBuiltinModule?.('node:fs') as Disk | undefined)
    : undefined;
  if (!disk) return built;
  const now = Date.now();
  if (read && now - read.at < FRESH_MS) return read;
  const dir = new URL('./scene-picks/', import.meta.url);
  let names: string[] = [];
  try {
    names = disk.readdirSync(dir).filter((name) => name.endsWith('.json'));
  } catch {
    // No folder, no picks.
  }
  const picks: Record<string, Pick> = {};
  for (const name of names) {
    const pick = readJson<Pick>(disk, new URL(name, dir));
    if (pick && typeof pick === 'object') picks[`./scene-picks/${name}`] = pick;
  }
  read = { at: now, list: readJson<Raw>(disk, new URL('./scenes.g.json', import.meta.url)) ?? {}, picks };
  return read;
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Every scene, in id order. */
export function allScenes(): SceneInfo[] {
  return Object.keys(known().list)
    .sort()
    .flatMap((id) => {
      const scene = sceneOf(id);
      return scene ? [scene] : [];
    });
}

/** The scene with this id, or undefined. */
export function sceneOf(id: string): SceneInfo | undefined {
  const { list } = known();
  const raw = Object.hasOwn(list, id) ? list[id] : undefined;
  if (!raw || typeof raw !== 'object') return undefined;
  const slots = (Array.isArray(raw.slots) ? raw.slots : [])
    .filter((s): s is { id: string; component?: unknown } => !!s && !!text(s.id))
    .map((s) => ({ id: s.id, component: text(s.component) || null }));
  return { id, name: text(raw.name) || id, slots };
}

/** The place exactly as asked, if the scene has that slot. */
function placed(value: Partial<Placement> | null | undefined): Placement | undefined {
  if (!value?.scene || !value.slot) return undefined;
  const slots = sceneOf(value.scene)?.slots ?? [];
  if (!slots.some((s) => s.id === value.slot)) return undefined;
  const { scene, slot, anchor } = value;
  const anchored = slot === 'overlay' && !!anchor && anchor !== slot && slots.some((s) => s.id === anchor);
  return anchored ? { scene, slot, anchor } : { scene, slot };
}

/**
 * Where a component's variant stands: its own pick, else the component's, else nowhere (alone
 * in the phone). A variant picked `null` stands alone whatever the component's default.
 */
export function sceneFor(component: string, variant?: string): Placement | undefined {
  const pick = known().picks[`./scene-picks/${component}.json`];
  if (!pick) return undefined;
  if (variant && pick.variants && Object.hasOwn(pick.variants, variant)) {
    const own = pick.variants[variant];
    return own === null ? undefined : placed(own);
  }
  return placed(pick);
}

/** Whether the scene on a component's own stage scrolls by hand: its pick says. */
export const sceneScrolls = (component: string): boolean =>
  known().picks[`./scene-picks/${component}.json`]?.scrolls === true;

/** The screen of a phone with a scene on it: the whole phone, drawn by the scene. */
export const SCENE_SCREEN = `${PHONE.w}x${PHONE.h} full`;
