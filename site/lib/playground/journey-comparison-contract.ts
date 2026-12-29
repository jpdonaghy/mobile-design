import type { FixedJourney } from './journey-contract.ts';
import type { Feedback } from './review-contract.ts';

// A comparison only references retained journeys. Each side keeps the
// document, player, expected observations and display settings it recorded.
export type JourneyComparisonInput = { title: string; journeys: [string, string] };
export type JourneyComparisonSummary = JourneyComparisonInput & {
  id: string; author: string; createdAt: string;
};
// Anchor to the original one-based step on its own side. Alignment and
// filtering in the client can change without moving the discussion.
export type JourneyFeedback = Feedback & Pick<Focus, 'step' | 'layout' | 'scale'>;
export type JourneyComparison = JourneyComparisonSummary & {
  sides: [FixedJourney, FixedJourney]; feedback: JourneyFeedback[];
};

export type Focus = { side: 0 | 1; step: number; layout: 'phone' | 'tablet'; scale: 1 | 1.5 };

export function comparisonParams(pair: JourneyComparison, focus: Focus) {
  return {
    review: 'pair-' + pair.id, left: pair.sides[0].revision, right: pair.sides[1].revision,
    side: focus.side === 0 ? 'A' : 'B', step: String(focus.step),
    layout: focus.layout, scale: String(focus.scale * 100),
  };
}

export function comparisonFocus(pair: JourneyComparison, params?: URLSearchParams): Focus {
  const first = pair.sides[0];
  if (!params || !['left','right','step','side','layout','scale'].some(k => params.has(k))) {
    const approved = pair.feedback.find(f => f.kind === 'approve');
    return approved ? { side: approved.side, step: approved.step, layout: approved.layout, scale: approved.scale }
      : { side: 0, step: 1, layout: first.layout, scale: first.scale };
  }
  const side = params.get('side') === 'A' ? 0 : 1;
  const layout = params.get('layout') === 'phone' ? 'phone' : 'tablet';
  const scale = params.get('scale') === '100' ? 1 : 1.5;
  const step = Number(params.get('step'));
  const focus: Focus = { side, step, layout, scale };
  // Never fall back to the latest revision or redirect a bad anchor to
  // another step. Require exactly the identifiers generated for this pair.
  if (!Number.isInteger(step) || step < 1 || step > pair.sides[side].steps.length ||
      Object.entries(comparisonParams(pair, focus)).some(([key, value]) =>
        params.getAll(key).length !== 1 || params.get(key) !== value))
    throw Error('This step or revision does not belong to the comparison. Ask for a new step link.');
  return focus;
}
