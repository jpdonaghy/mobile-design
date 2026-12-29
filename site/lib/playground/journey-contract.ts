import type { Document } from './document.ts';
import type { VisitData } from './record-review.ts';

// Expected observations are data, never instructions to the renderer.
// A run always starts with the original records and empty forms.
export type Checkpoint = {
  action: string; actor: string; page: string; row?: string;
  outcome: 'saved' | 'changed' | 'invalid' | 'offline' | 'fail' | 'undo';
  changes: VisitData['changes'];
  offered: { id: string; row?: string }[];
};
export type JourneySpec = {
  feature: string; design: string; revision: string; title: string; renderer: string;
  layout: 'phone' | 'tablet'; scale: 1 | 1.5; steps: Checkpoint[];
};
export type JourneySummary = Omit<JourneySpec, 'steps' | 'renderer'> & {
  id: string; author: string; createdAt: string;
};
export type JourneyRun = Pick<JourneySpec, 'layout' | 'scale' | 'renderer' | 'revision'> & {
  number: number; document: Document; player: string;
};
export type FixedJourney = JourneySummary & JourneySpec & JourneyRun;
export const journeyLimit = 64;
export const journeyBytes = 512 * 1024;

function summary(step: Checkpoint) {
  const sort = <T>(items: T[]) => items.map(i => JSON.stringify(i)).sort();
  return {
    changes: sort(step.changes.map(c => [c.table, c.row, c.cells ? Object.entries(c.cells).sort() : null])),
    offered: sort(step.offered.map(a => [a.id, a.row])),
  };
}
export function mismatch(expected: Checkpoint, observed: Checkpoint) {
  if (expected.actor !== observed.actor) return 'participant';
  if (expected.action !== observed.action) return 'action';
  if (expected.row !== observed.row) return 'selected record';
  if (expected.outcome !== observed.outcome) return 'outcome';
  if (expected.page !== observed.page) return 'destination';
  const before = summary(expected), after = summary(observed);
  if (JSON.stringify(before.changes) !== JSON.stringify(after.changes)) return 'records or history';
  if (JSON.stringify(before.offered) !== JSON.stringify(after.offered)) return 'available actions';
  return '';
}
