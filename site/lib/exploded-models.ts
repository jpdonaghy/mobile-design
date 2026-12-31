/**
 * Every component that has an exploded view, for the pages that are built: each one's model, by
 * the component's id. A model is one file in ./exploded-models, named for the component. Only
 * the file asked for is read, so a model that is being written cannot break another component's
 * page. The view itself loads only the one it shows, too (site/lib/exploded.ts). A piece's id
 * is the id the widget gives its `AuraPart`.
 */
import type { Model } from './exploded-types';

const files = import.meta.glob<{ default: Model }>('./exploded-models/*.ts');

/** The three the view was worked out on, in the order the study shows them
    (site/optional/lab/exploded). */
export const STUDY: string[] = ['button', 'switch', 'date-picker'];

/** Those of the three that are on the study's pages only, until the owner moves them to their
    own. The date picker went to its own page on 2026-12-10, and is still on the study's. */
const STUDY_ONLY: string[] = ['button', 'switch'];

export const modelStatus = (id: string) => !files[`./exploded-models/${id}.ts`] ? 'none'
  : STUDY_ONLY.includes(id) ? 'study' : 'published';

/** A component's model, if it has one. */
export async function modelOf(id: string): Promise<Model | undefined> {
  const load = files[`./exploded-models/${id}.ts`];
  return load ? (await load()).default : undefined;
}

/** The model a component's own page shows, if it has one. */
export const modelFor = async (id: string): Promise<Model | undefined> => (modelStatus(id) === 'published' ? modelOf(id) : undefined);
