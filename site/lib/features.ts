/** Feature authors own a folder and a single description. Pages, search and inspection share it. */
import { href } from './paths.ts';
import { sceneOf } from './scenes.ts';
import { spec } from './specs.ts';

import { featureDefinition, type Feature } from './authoring.ts';
export type { Feature, FeatureScreen } from './authoring.ts';

const definitions = import.meta.glob<Omit<Feature, 'id'>>('../../features/*/feature.json', { eager: true, import: 'default' });
export const features: Feature[] = Object.entries(definitions).map(([path, data]) => {
  const feature = featureDefinition(path, data);
  madeOf(feature);
  return feature;
});

export const feature = (id: string) => features.find(f => f.id === id);
export const featureHref = (id: string) => href('features/' + id);
export const featurePaths = () => features.map(f => ({ params: { id: f.id } }));

export function scenesOf(feature: Feature) {
  const names = new Set(feature.screens.flatMap(s => [s.scene, ...Object.values(s.layouts ?? {})]));
  return [...names].map(id => {
    const scene = sceneOf(id);
    if (!scene) throw Error('Feature ' + feature.id + ' references missing scene ' + id);
    return scene;
  });
}

export function madeOf(feature: Feature): string[] {
  const parts = new Set<string>();
  for (const scene of scenesOf(feature)) {
    for (const { component } of scene.slots) {
      if (!component) continue;
      if (!spec(component)) throw Error('Feature ' + feature.id + ' / ' + scene.id + ' references missing component ' + component);
      parts.add(component);
    }
  }
  for (const id of feature.previewParts ?? []) {
    if (!spec(id)) throw Error('Unknown preview component ' + id + ' in ' + feature.id);
    parts.add(id);
  }
  return [...parts];
}
