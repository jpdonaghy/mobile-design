/**
 * A page's one colour, for trying: with `?hue=one` the water behind a page (lib/dots.ts) is
 * drawn in a single ramp, the same for its neighbours in a family, in place of the dots' five.
 * The home page has the logo's blue; a foundation page has the quiet one. Which family has
 * which ramp is the gallery's choice, not the system's.
 */
export type Hue = 'blue' | 'red' | 'amber' | 'green' | 'cool-neutral';

const FAMILIES: Record<string, Hue> = {
  primitives: 'cool-neutral',
  buttons: 'blue',
  'inputs-and-forms': 'green',
  'calendars-and-time': 'amber',
  'chips-badges-avatars': 'red',
  'banners-and-alerts': 'amber',
  core: 'cool-neutral',
  'layout-and-containers': 'blue',
  'lists-and-data': 'green',
  overlays: 'red',
  navigation: 'blue',
};

/** The ramp for a component of this family; an unknown family has the logo's. */
export function hueOf(family: string | undefined): Hue {
  return FAMILIES[family ?? ''] ?? 'blue';
}
