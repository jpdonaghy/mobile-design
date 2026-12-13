/**
 * Features: a part of an app someone uses from start to end, such as a schedule or a timecard,
 * made of the system's components. A feature's page shows its screens on phones, each one a
 * scene (packages/aura_gallery/lib/scenes/) that scrolls by hand, and names the components they
 * are made of.
 *
 * A feature is one entry here. Its page is pages/features/[id], and search finds it under the
 * tag `feature` (lib/items.ts).
 */
import { href } from './paths.ts';
import { allScenes } from './scenes.ts';

export interface FeatureScreen {
  /** A scene's id. */
  scene: string;
  /** What the screen is, in a word or two, under its phone. */
  label: string;
}

export interface Feature {
  id: string;
  name: string;
  summary: string;
  screens: FeatureScreen[];
}

export const features: Feature[] = [
  {
    id: 'clock',
    name: 'Clock',
    summary: 'Start a shift, take a break, and see the day so far.',
    screens: [
      { scene: 'time-dashboard', label: 'Today' },
      { scene: 'clock-off', label: 'Off the clock' },
      { scene: 'clock-on', label: 'On the clock' },
      { scene: 'clock-break', label: 'On break' },
    ],
  },
  {
    id: 'timecard',
    name: 'Timecard',
    summary: 'A pay period day by day, a missing punch put right, and the period approved.',
    screens: [
      { scene: 'timecard-period', label: 'A pay period' },
      { scene: 'timecard-day', label: 'A day' },
      { scene: 'timecard-fix', label: 'A missing punch' },
      { scene: 'timecard-approve', label: 'Approving' },
      { scene: 'timecard-summary', label: 'The summary' },
    ],
  },
  {
    id: 'schedule',
    name: 'Schedule',
    summary: 'A week of shifts, and one day up close.',
    screens: [
      { scene: 'schedule', label: 'The week' },
      { scene: 'schedule-day', label: 'A day' },
    ],
  },
  {
    id: 'time-off',
    name: 'Time off',
    summary: 'What is left to take, what was asked for, and a request step by step.',
    // The request plays from its first step to the request sent. Its last step by itself is the
    // scene `time-off-confirm`, which the step list's own page stands in.
    screens: [
      { scene: 'time-off-balances', label: 'Balances' },
      { scene: 'time-off-request', label: 'A request' },
    ],
  },
];

export const feature = (id: string): Feature | undefined => features.find((f) => f.id === id);

export const featureHref = (id: string): string => href(`features/${id}`);

export const featurePaths = () => features.map((f) => ({ params: { id: f.id } }));

/** The screens of a feature whose scenes exist, so a page never asks for one that is not built. */
export function screensOf(f: Feature): FeatureScreen[] {
  const known = new Set(allScenes().map((scene) => scene.id));
  return f.screens.filter((screen) => known.has(screen.scene));
}

/** The components a feature's screens are made of, in the order they first stand on them. */
export function madeOf(f: Feature): string[] {
  const scenes = new Map(allScenes().map((scene) => [scene.id, scene]));
  const ids: string[] = [];
  for (const screen of f.screens) {
    for (const slot of scenes.get(screen.scene)?.slots ?? []) {
      if (slot.component && !ids.includes(slot.component)) ids.push(slot.component);
    }
  }
  return ids;
}
