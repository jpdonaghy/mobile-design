// The fixed comparison refers to two existing immutable saves. The browser
// chooses bindings only. It cannot supply its own snapshot, author or clock.
import type postgres from 'postgres';
import { deserialize, validSlug } from '../../site/lib/playground/document.ts';
import { decision, type DecisionSide } from '../../site/lib/playground/decision.ts';
import type { Alternative, Comparison, Feedback, FixedReview, ReviewSummary } from '../../site/lib/playground/review-contract.ts';
import { validId, valid, fail, loadDomain } from './validation.ts';
import { playerPath, retainedDomains, retainRuntime } from './runtime.ts';

type Tx = postgres.TransactionSql;
export type ReviewInput = Comparison & { renderer?: string };
export type FeedbackInput = Omit<Feedback, 'author' | 'createdAt' | 'kind'> &
  ({ kind: 'comment'; seen?: never } | { kind: 'approve' | 'reject'; seen: number });
type Side = DecisionSide & { domainVersion: string };
type Header = Omit<ReviewSummary, 'sides' | 'createdAt'> & {
  sides: [Side, Side]; renderer: string; createdAt: Date;
};
type Saved = Pick<Alternative, 'number' | 'document' | 'briefRevision' | 'brief'> & { domain: string | null };
type EventRow = Omit<Feedback, 'createdAt'> & { createdAt: Date };
const only = (object: object, keys: readonly string[]) =>
  object && typeof object === 'object' && !Array.isArray(object) && Object.keys(object).every(key => keys.includes(key));

const bindings = ['feature', 'id', 'revision', 'action', 'point', 'row', 'person'] as const;
function same(a: DecisionSide, b: DecisionSide) {
  // PostgreSQL returns UUIDs in lowercase even for uppercase input.
  return bindings.every(k => k === 'revision' ? a.revision.toLowerCase() === b.revision.toLowerCase() : a[k] === b[k]);
}
function checkInput(input: ReviewInput) {
  if (!only(input, ['title', 'layout', 'scale', 'sides', 'renderer']) || !valid(input.title, 120) ||
      (input.renderer !== undefined && (!valid(input.renderer, 64) || !/^[a-f0-9]{64}$/.test(input.renderer))) ||
      !['phone', 'tablet'].includes(input.layout) || ![1, 1.5].includes(input.scale) ||
      !Array.isArray(input.sides) || input.sides.length !== 2)
    fail(400, 'Give the review a title, a layout and two alternatives.');
  for (const side of input.sides) {
    if (!only(side, bindings) || !validSlug(side.feature) || !validSlug(side.id) ||
        !validId(side.revision) || !valid(side.action, 160) ||
        [side.row, side.person, side.point].some(v => v !== undefined && !valid(v, 160)))
      fail(400, 'Choose a saved revision and action for each side.');
  }
  if (same(...input.sides)) fail(400, 'Choose a different revision, action or starting point for one side.');
}

async function headers(tx: Tx, id?: string) {
  if (id !== undefined && !validId(id)) fail(400, 'Invalid review link.');
  const rows = await tx<Header[]>`
    select id, title, author, created_at as "createdAt", renderer, layout, scale / 100.0::float8 as scale,
      (select json_agg(json_strip_nulls(json_build_object(
        'feature', feature, 'id', design, 'revision', revision, 'action', action,
        'point', point, 'row', row_id, 'person', person, 'domainVersion', domain_version)) order by side)
       from aura_workspace.review_side where review = r.id) as sides
    from aura_workspace.review r ${id ? tx`where r.id = ${id}` : tx``}
    order by created_at desc, id`;
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function listReviews(tx: Tx): Promise<ReviewSummary[]> {
  const strip = ({ domainVersion, ...side }: Side) => side;
  return (await headers(tx)).map(({ renderer, sides, ...header }) => ({
    ...header, sides: [strip(sides[0]), strip(sides[1])],
  }));
}

async function resolveSide(tx: Tx, side: DecisionSide, archived?: {
  versions: Record<string, string>; expected: string;
}): Promise<Alternative> {
  const [save] = await tx<Saved[]>`
    select r.number, r.document, r.domain, r.brief_revision as "briefRevision",
      json_build_object('name', b.name, 'purpose', b.purpose, 'brief', b.brief) as brief
    from aura_workspace.revision r
      join aura_workspace.brief_revision b on (b.feature, b.revision) = (r.feature, r.brief_revision)
    where r.feature = ${side.feature} and r.design = ${side.id} and r.revision = ${side.revision}`;
  if (!save) fail(404, 'This revision or its brief is unavailable. Choose a saved revision with a known brief.');
  const { domain, ...rest } = save;
  // On replay, the retained player performs the original interpretation of
  // the saved data and action. Today's service must never substitute its own.
  let domainVersion;
  if (archived) {
    domainVersion = domain && Object.hasOwn(archived.versions, domain) ? archived.versions[domain]! : 'local';
    if (archived.expected !== domainVersion)
      fail(409, 'This review needs a different domain version. Restore the matching local runtime.');
  } else {
    const live = await loadDomain(domain, true);
    domainVersion = live.domainVersion;
    try {
      decision(deserialize(save.document).design, side, live.provider);
    } catch {
      fail(422, 'The reviewed action cannot run at this starting point. Check the revision, record and participant.');
    }
  }
  return { ...side, ...rest, domainVersion, ...(domain && { domain }) };
}

async function resolveReview(tx: Tx, id: string) {
  if (!validId(id)) fail(400, 'Invalid review link.');
  const [header] = await headers(tx, id);
  if (header?.sides?.length !== 2) fail(404, 'This fixed review is unavailable in this workspace.');
  const versions = retainedDomains(header.renderer);
  const [left, right] = header.sides;
  const sides = await Promise.all([
    resolveSide(tx, left, { versions, expected: left.domainVersion }),
    resolveSide(tx, right, { versions, expected: right.domainVersion }),
  ]);
  return { ...header, sides, player: playerPath(header.renderer) };
}

async function thread(tx: Tx, id: string) {
  const rows = await tx<EventRow[]>`
    select request_id as "requestId", side, kind, message as text, author, created_at as "createdAt"
    from aura_workspace.review_feedback where review = ${id} order by created_at, request_id`;
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function readReview(tx: Tx, id: string): Promise<FixedReview> {
  const result = await resolveReview(tx, id);
  return { ...result, feedback: await thread(tx, id) };
}

export async function createReview(tx: Tx, author: string, id: string, input: ReviewInput) {
  if (!validId(id)) fail(400, 'Invalid review link.');
  checkInput(input);
  const title = input.title.trim();
  // A lost acknowledgement can be retried with the same ID. Never replace
  // either alternative or reorder them under an already shared link.
  await tx`select pg_advisory_xact_lock(418593707, hashtext(${id.toLowerCase()}))`;
  const [prior] = await headers(tx, id);
  if (!prior) {
    const sides = await Promise.all(input.sides.map(side => resolveSide(tx, side)));
    const { renderer } = await retainRuntime();
    if (input.renderer && input.renderer !== renderer)
      fail(409, 'The comparison player changed. Preview the alternatives again before sharing.');
    await tx`
      insert into aura_workspace.review (id, title, layout, scale, renderer, author)
      values (${id}, ${title}, ${input.layout}, ${input.scale * 100}, ${renderer}, ${author})`;
    for (const [index, side] of sides.entries()) {
      await tx`insert into aura_workspace.review_side
        (review, side, feature, design, revision, action, point, row_id, person, domain_version)
        values (${id}, ${index}, ${side.feature}, ${side.id}, ${side.revision}, ${side.action},
          ${side.point ?? null}, ${side.row ?? null}, ${side.person ?? null}, ${side.domainVersion})`;
    }
  } else {
    if (prior.author !== author || prior.title !== title || prior.layout !== input.layout ||
        prior.scale !== input.scale || (input.renderer && input.renderer !== prior.renderer) ||
        input.sides.some((side, i) => !same(side, prior.sides[i]!)))
      fail(409, 'This review link is already in use. Create a new review.');
  }
  return readReview(tx, id);
}

export function checkFeedback(access: {writable: boolean}, input: FeedbackInput, journey = false) {
  if (!access.writable && input?.kind !== 'comment') fail(403, 'Only an author can approve or reject an alternative.');
  if (!only(input, ['requestId', 'kind', 'side', 'text', 'seen', ...(journey ? ['step', 'layout', 'scale'] : [])]) || !validId(input.requestId) ||
      ![0, 1].includes(input.side) || !['comment', 'approve', 'reject'].includes(input.kind) || !valid(input.text, 2000))
    fail(400, 'Choose a side and enter a comment or reason of up to 2,000 characters.');
  if (input.kind === 'comment' ? input.seen !== undefined : !Number.isSafeInteger(input.seen) || input.seen < 0)
    fail(400, 'Refresh feedback before deciding.');
}

// Threads are append-only. Check a new decision against the locked thread,
// after handling retries whose original response may have been lost.
export function checkSeen(input: FeedbackInput, feedback: Feedback[]) {
  if (input.kind !== 'comment' && input.seen !== feedback.length)
    fail(409, 'New feedback arrived. Refresh feedback before deciding.');
}

export function checkRetry(prior: (Feedback & {step?: number}) | undefined, author: string, input: FeedbackInput & {step?: number}) {
  if (!prior || prior.author !== author || prior.side !== input.side || prior.step !== input.step ||
      prior.kind !== input.kind || prior.text !== input.text.trim())
    fail(409, 'This decision or feedback request is already recorded. Refresh the review.');
}

export async function leaveFeedback(tx: Tx, access: {identity: string; writable: boolean}, id: string, input: FeedbackInput): Promise<FixedReview> {
  const author = access.identity;
  checkFeedback(access, input);
  if (!validId(id)) fail(400, 'Invalid review link.');
  const { requestId, side, kind } = input;
  const text = input.text.trim();
  // Comments take the same lock. Read the thread only after acquiring it.
  await tx`select id from aura_workspace.review where id = ${id} for update`;
  const result = await readReview(tx, id);
  const prior = result.feedback.find(f => f.requestId === requestId.toLowerCase());
  if (prior) {
    checkRetry(prior, author, input);
    return result;
  }
  checkSeen(input, result.feedback);
  const inserted = await tx`
    insert into aura_workspace.review_feedback (review, request_id, side, kind, message, author)
    values (${id}, ${requestId}, ${side}, ${kind}, ${text}, ${author})
    on conflict do nothing returning request_id`;
  if (!inserted.length) fail(409, 'This decision or feedback request is already recorded. Refresh the review.');
  return { ...result, feedback: await thread(tx, id) };
}
