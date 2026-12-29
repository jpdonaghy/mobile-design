import type postgres from 'postgres';
import type { JourneyComparison, JourneyComparisonInput, JourneyComparisonSummary, JourneyFeedback }
  from '../../site/lib/playground/journey-comparison-contract.ts';
import { readJourney } from './journeys.ts';
import { checkFeedback, checkRetry, checkSeen, type FeedbackInput } from './reviews.ts';
import { validId, valid, fail } from './validation.ts';

type Tx = postgres.TransactionSql;
type Header = Omit<JourneyComparisonSummary, 'createdAt'> & {createdAt: Date};
type Event = Omit<JourneyFeedback, 'createdAt'> & {createdAt: Date};
export type JourneyFeedbackInput = FeedbackInput & Pick<JourneyFeedback, 'step' | 'layout' | 'scale'>;

export async function listComparisons(tx: Tx, id?: string): Promise<JourneyComparisonSummary[]> {
  const rows = await tx<Header[]>`
    select id, title, json_build_array(journey_a, journey_b) as journeys, author, created_at as "createdAt"
    from aura_workspace.journey_comparison ${id ? tx`where id = ${id}` : tx``} order by created_at desc, id`;
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

async function resolveSides(tx: Tx, [a, b]: [string, string]): Promise<JourneyComparison['sides']> {
  // Each side checks its own retained runtime. Never substitute the other
  // player's code, even when both recordings use the same design.
  const sides = await Promise.all([readJourney(tx, a), readJourney(tx, b)]);
  if (sides[0].feature !== sides[1].feature) fail(422, 'Choose two journeys from the same feature.');
  return sides;
}

async function thread(tx: Tx, id: string): Promise<JourneyFeedback[]> {
  const rows = await tx<Event[]>`
    select request_id as "requestId", side, step, layout, scale / 100.0::float8 as scale,
      kind, message as text, author, created_at as "createdAt"
    from aura_workspace.journey_feedback where comparison = ${id} order by created_at, request_id`;
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function readComparison(tx: Tx, id: string): Promise<JourneyComparison> {
  if (!validId(id)) fail(400, 'Invalid comparison link.');
  const [header] = await listComparisons(tx, id);
  if (!header) fail(404, 'Journey comparison unavailable in this workspace.');
  return { ...header, sides: await resolveSides(tx, header.journeys), feedback: await thread(tx, id) };
}

export async function createComparison(tx: Tx, author: string, id: string, input: JourneyComparisonInput): Promise<JourneyComparison> {
  if (!validId(id) || !input || Object.keys(input).some(k => k !== 'title' && k !== 'journeys') ||
      !valid(input.title, 120) || !Array.isArray(input.journeys) || input.journeys.length !== 2 ||
      !validId(input.journeys[0]) || !validId(input.journeys[1]) ||
      input.journeys[0].toLowerCase() === input.journeys[1].toLowerCase())
    fail(400, 'Give the comparison a title and choose two different saved journeys.');
  const title = input.title.trim();
  await tx`select pg_advisory_xact_lock(418593709, hashtext(${id.toLowerCase()}))`;
  const [prior] = await listComparisons(tx, id);
  if (prior) {
    if (prior.author !== author || prior.title !== title ||
        input.journeys.some((journey, i) => journey.toLowerCase() !== prior.journeys[i]))
      fail(409, 'This link already identifies a different comparison.');
    return { ...prior, sides: await resolveSides(tx, prior.journeys), feedback: await thread(tx, id) };
  }
  const sides = await resolveSides(tx, input.journeys);
  await tx`insert into aura_workspace.journey_comparison (id, title, journey_a, journey_b, author)
    values (${id}, ${title}, ${sides[0].id}, ${sides[1].id}, ${author})`;
  const [header] = await listComparisons(tx, id);
  return { ...header!, sides, feedback: [] };
}

export async function comparisonFeedback(tx: Tx, access: {identity: string; writable: boolean}, id: string,
  input: JourneyFeedbackInput): Promise<JourneyComparison> {
  checkFeedback(access, input, true);
  if (!validId(id)) fail(400, 'Invalid comparison link.');
  const { requestId, side, step, layout, scale, kind } = input;
  if (!['phone', 'tablet'].includes(layout) || ![1, 1.5].includes(scale))
    fail(400, 'Choose the layout and text size used for this review.');
  // Lock before reading the thread. An approval closes *both* sides for
  // decisions, including a simultaneous rejection on the other side.
  await tx`select id from aura_workspace.journey_comparison where id = ${id} for update`;
  const result = await readComparison(tx, id);
  if (!Number.isInteger(step) || step < 1 || step > result.sides[side].steps.length)
    fail(400, 'Choose a step in the selected journey.');
  const prior = result.feedback.find(f => f.requestId === requestId.toLowerCase());
  if (prior) {
    checkRetry(prior, access.identity, input);
    if (prior.layout !== layout || prior.scale !== scale)
      fail(409, 'This feedback request already refers to a different layout or text size.');
    return result;
  }
  checkSeen(input, result.feedback);
  if (kind !== 'comment' && result.feedback.some(f => f.kind === 'approve' || (f.side === side && f.kind === 'reject')))
    fail(409, 'This choice is already recorded. Refresh the comparison.');
  const inserted = await tx`insert into aura_workspace.journey_feedback
    (comparison, request_id, side, step, layout, scale, kind, message, author)
    values (${id}, ${requestId}, ${side}, ${step}, ${layout}, ${scale * 100}, ${kind}, ${input.text.trim()}, ${access.identity})
    on conflict do nothing returning request_id`;
  if (!inserted.length) fail(409, 'This feedback request is already recorded. Refresh the comparison.');
  return { ...result, feedback: await thread(tx, id) };
}
