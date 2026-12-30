import type { Document } from './document.ts';
import type { VisitData } from './record-review.ts';

// Only stable rule identities cross the bridge. Error copy may be edited or
// translated and must never be used to identify the rejected answer.
export const validationRules = {
  required: 'Required', date: 'Invalid date', time: 'Invalid time', number: 'Invalid number',
  minimum: 'Below minimum', maximum: 'Above maximum', precision: 'Too many decimal places',
  amountRange: 'Amount too large', option: 'Unavailable option', timeRange: 'Invalid time range',
  comparison: 'Earlier than the start date',
};
export type ValidationIssue = { field: string; rule: keyof typeof validationRules };

// Only author intent belongs here. Never store a claimed verification status.
export type Expectation = {
  action: string;
  outcome: Checkpoint['outcome'];
  issue?: ValidationIssue;
  write?: { field: string; value: string };
  at?: { field: string; value: string };
};

// Observations are data, never instructions to the renderer.
// A run always starts with the original records and empty forms.
export type Checkpoint = {
  action: string; actor: string; page: string; row?: string;
  outcome: 'saved' | 'changed' | 'invalid' | 'offline' | 'fail' | 'undo';
  changes: VisitData['changes'];
  offered: { id: string; row?: string }[];
  issues?: ValidationIssue[]; // Older retained players only supplied the outcome.
};
export type JourneyView = Pick<Checkpoint, 'actor' | 'page' | 'row' | 'offered'>;
export type JourneySpec = {
  feature: string; design: string; revision: string; title: string; renderer: string;
  layout: 'phone' | 'tablet'; scale: 1 | 1.5; steps: Checkpoint[]; expectations?: Expectation[];
};
export type JourneySummary = Omit<JourneySpec, 'steps' | 'renderer' | 'expectations'> & {
  id: string; author: string; createdAt: string; number?: number;
};
export type JourneyRun = Pick<JourneySpec, 'layout' | 'scale' | 'renderer' | 'revision'> & {
  number: number; document: Document; player: string;
};
export type FixedJourney = JourneySummary & JourneySpec & JourneyRun & { briefRevision?: string | null };
export const journeyLimit = 64;
export const journeyBytes = 512 * 1024;

function summary(step: Checkpoint) {
  const sort = <T>(items: T[]) => items.map(i => JSON.stringify(i)).sort();
  return {
    changes: sort(step.changes.map(c => [c.table, c.row, c.cells ? Object.entries(c.cells).sort() : null])),
    offered: sort(step.offered.map(a => [a.id, a.row])),
    issues: sort((step.issues ?? []).map(i => [i.field, i.rule])),
  };
}
export function mismatch(expected: Checkpoint, observed: Checkpoint) {
  if (expected.actor !== observed.actor) return 'participant';
  if (expected.action !== observed.action) return 'action';
  if (expected.row !== observed.row) return 'selected record';
  if (expected.outcome !== observed.outcome) return 'outcome';
  if (expected.page !== observed.page) return 'destination';
  const before = summary(expected), after = summary(observed);
  if (expected.issues && JSON.stringify(before.issues) !== JSON.stringify(after.issues)) return 'validation';
  if (JSON.stringify(before.changes) !== JSON.stringify(after.changes)) return 'records or history';
  if (JSON.stringify(before.offered) !== JSON.stringify(after.offered)) return 'available actions';
  return '';
}

export type Difference = Exclude<ReturnType<typeof mismatch>, ''> | 'action unavailable';
export type FailureLink = {
  step: string; pinned: string; compared: string; layout: JourneyRun['layout']; issue: Difference;
};

// A link points into an existing immutable recording. Never put checkpoint
// payloads, form values, workspace credentials or free-form text in the URL.
export function readFailure(params: URLSearchParams, fixed: FixedJourney): FailureLink | undefined {
  const step = params.get('step'), pinned = params.get('pinned'), compared = params.get('compared');
  const layout = params.get('layout'), issue = params.get('issue');
  if (step === null && !pinned && !compared && !issue) return;
  const differences: Difference[] = ['participant', 'action', 'selected record', 'outcome', 'destination',
    'validation', 'records or history', 'available actions', 'action unavailable'];
  const category = differences.find(value => value === issue);
  if (!step || !/^[1-9]\d*$/.test(step) || Number(step) > fixed.steps.length || pinned !== fixed.revision ||
      !compared || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(compared) ||
      (layout !== 'phone' && layout !== 'tablet') || !category)
    throw Error('Invalid failed step link. Ask for a new link to this journey.');
  return { step, pinned, compared, layout, issue: category };
}
