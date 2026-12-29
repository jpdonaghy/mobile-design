import type postgres from 'postgres';
import type { ReviewDirectory } from '../../site/lib/playground/review-directory.ts';
import { listReviews } from './reviews.ts';
import { listComparisons } from './journey-comparisons.ts';
import { listJourneys } from './journeys.ts';
import { fail } from './validation.ts';

type Action = Pick<ReviewDirectory['reviews'][number], 'id' | 'numbers' | 'decisions'>;
type Comparison = Pick<ReviewDirectory['comparisons'][number], 'id' | 'decisions'>;

// Keep directory data out of the immutable review and retry responses. Read
// comparisons before their recordings to include every referenced journey.
export async function reviewDirectory(tx: postgres.TransactionSql): Promise<ReviewDirectory> {
  const reviews = await listReviews(tx);
  const comparisons = await listComparisons(tx);
  const journeys = await listJourneys(tx);

  // A side has at most one decision. Select only that kind and the number
  // of the pinned revision, without reading messages, documents or players.
  const actions = await tx<Action[]>`
    select s.review as id, json_agg(r.number order by s.side) as numbers,
      json_agg(f.kind order by s.side) as decisions
    from aura_workspace.review_side s
      join aura_workspace.revision r using (feature, design, revision)
      left join aura_workspace.review_feedback f
        on f.review = s.review and f.side = s.side and f.kind in ('approve', 'reject')
    group by s.review`;
  const choices = await tx<Comparison[]>`
    select comparison as id,
      json_build_array(max(kind) filter (where side = 0), max(kind) filter (where side = 1)) as decisions
    from aura_workspace.journey_feedback where kind in ('approve', 'reject')
    group by comparison`;
  const byReview = new Map(actions.map(row => [row.id, row]));
  const byComparison = new Map(choices.map(row => [row.id, row.decisions]));
  return {
    reviews: reviews.map(review => {
      const row = byReview.get(review.id);
      if (row?.numbers.length !== 2) fail(409, 'A fixed review is missing a saved revision.');
      return { ...review, numbers: row.numbers, decisions: row.decisions };
    }),
    journeys,
    comparisons: comparisons.map(pair => ({ ...pair, decisions: byComparison.get(pair.id) ?? [null, null] })),
  };
}
