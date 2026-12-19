/**
 * The feature designs: a part of a feature worked out as flows before it is built, each in its
 * own folder here. A design's page is under its feature's (site/pages/features/<feature>/<id>).
 * How one is written and checked: wiki/reference/feature-designs.md.
 */
export interface Design {
  /** The feature it belongs to: the folder containing feature.json. */
  feature: string;
  id: string;
  name: string;
  summary: string;
}

export const designs: Design[] = [
  {
    feature: 'schedule',
    id: 'requests',
    name: 'Swap and cover',
    summary: 'Ask a coworker to take a shift or trade one, answer, and have a manager decide.',
  },
];

export const designsOf = (feature: string): Design[] => designs.filter((d) => d.feature === feature);
