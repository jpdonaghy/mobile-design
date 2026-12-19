/** Feature authors own a folder and a single description. Pages, search and inspection share it. */
import { href } from './paths.ts';
import { sceneOf } from './scenes.ts';
import { spec } from './specs.ts';
import { featureDefinition, type Feature } from './authoring.ts';
export type { Feature, FeatureScreen } from './authoring.ts';

interface Appearance {
  feature: string;
  name: string;
  label: string;
  scene: string;
  device: string;
  slot: string;
  href: string;
}

export const featureHref = (id: string) => href('features/' + id);
const definitions = import.meta.glob<Omit<Feature, 'id'>>('../../features/*/feature.json', { eager: true, import: 'default' });
export const features = Object.entries(definitions).map(([path, data]) => featureDefinition(path, data));
export const feature = (id: string) => features.find(f => f.id === id);
export const featurePaths = () => features.map(f => ({ params: { id: f.id } }));

export function scenesOf(feature: Feature) {
  const names = new Set(feature.screens.flatMap(s => [s.scene, ...Object.values(s.layouts ?? {})]));
  return [...names].map(id => {
    const scene = sceneOf(id);
    if (!scene) throw Error('Feature ' + feature.id + ' references missing scene ' + id);
    return scene;
  });
}

// Build Made of and In the wild together. Each component page can now look up its
// own screens without walking every feature, layout and slot again.
const byFeature = new Map<string, string[]>();
const byComponent = new Map<string, Appearance[]>();
for (const feature of features) {
  const scenes = new Map(scenesOf(feature).map(scene => [scene.id, scene]));
  const parts = new Set<string>();
  for (const screen of feature.screens) {
    // One destination per screen. Prefer the phone, then the first matching layout.
    const linked = new Set<string>();
    for (const [device, scene] of Object.entries({ iphone: screen.scene, ...screen.layouts })) {
      for (const { id: slot, component } of scenes.get(scene)!.slots) {
        if (!component || linked.has(component)) continue;
        if (!spec(component)) throw Error('Feature ' + feature.id + ' / ' + scene + ' references missing component ' + component);
        linked.add(component);
        parts.add(component);
        const query = new URLSearchParams({ scene: screen.scene, part: component });
        if (device !== 'iphone') query.set('device', device);
        const rows = byComponent.get(component) ?? [];
        rows.push({
          feature: feature.id, name: feature.name, label: screen.label, scene, device, slot,
          href: featureHref(feature.id) + '?' + query,
        });
        byComponent.set(component, rows);
      }
    }
  }
  // Illustrated previews have no registered slot geometry for the reverse link.
  for (const id of feature.previewParts ?? []) {
    if (!spec(id)) throw Error('Unknown preview component ' + id + ' in ' + feature.id);
    parts.add(id);
  }
  byFeature.set(feature.id, [...parts]);
}

export const madeOf = (feature: Feature) => byFeature.get(feature.id) ?? [];
export const appearancesOf = (component: string) => byComponent.get(component) ?? [];
