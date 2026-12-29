import type { Feedback, ReviewSummary } from './review-contract.ts';
import type { JourneySummary } from './journey-contract.ts';
import type { JourneyComparisonSummary } from './journey-comparison-contract.ts';

type Decision = Exclude<Feedback['kind'], 'comment'> | null;
type Decisions = { decisions: [Decision, Decision] };

// Positions always follow the author's A/B order, even when B is the earlier revision.
export type ReviewDirectory = {
  reviews: (ReviewSummary & Decisions & { numbers: [number, number] })[];
  journeys: JourneySummary[];
  comparisons: (JourneyComparisonSummary & Decisions)[];
};
