// Operations and dependencies are fixed at submission. The only inputs to
// an author decision are its identity, request ID and the exact comparison.
import { isDeepStrictEqual as equal } from 'node:util';
import type postgres from 'postgres';
import type { Document } from '../../site/lib/playground/document.ts';
import { applyProposal } from '../../site/lib/playground/proposal-operations.ts';
import type { Decision, ProposalDetail, ProposalSummary, Submission } from '../../site/lib/playground/proposal-contract.ts';
import { fail, fingerprint, loadDomain, rendererVersion, valid, validId } from './validation.ts';

type Tx = postgres.TransactionSql;
type Author = { workspaceId: string; identity: string };
type Snapshot = { revision: string; number: number; document: Document; domain: string | null };
type Store = {
  canPropose(tx: Tx, author: Author, id: string): Promise<boolean>;
  snapshot(tx: Tx, feature: string, id: string, revision?: string): Promise<Snapshot>;
  save(tx: Tx, author: string, feature: string, id: string,
    input: { document: Document; revision: string; requestId: string }, decision: string): Promise<{ revision: string }>;
  restore(tx: Tx, author: string, feature: string, id: string,
    input: { revision: string; restoreFrom: string; requestId: string }, decision: string): Promise<{ revision: string }>;
};
type SubmissionRow = {
  operations: unknown[]; document: Document; renderer: string; domain_version: string; request_digest: string;
  grantor: string;
};

const unavailable = () => fail(409, 'Proposal access ended. Ask for a new proposal or decline this one.');
const stale = () => fail(409, 'The proposal or design changed. Open the latest comparison and decide again.');

// Replay the same operations against a changed head, never replace it with
// the originally submitted document. Compare by stable IDs, including table
// rows. A replay may not alter an unrelated property or clobber a newer edit.
function compatible(base: unknown, submitted: unknown, head: unknown, replay: unknown): boolean {
  if (equal(base, submitted)) return equal(head, replay);
  if (equal(base, head)) return equal(submitted, replay);
  if (equal(head, submitted)) return equal(head, replay);
  const values = [base, submitted, head, replay];
  if (values.every(Array.isArray)) {
    if (values.some(items => items.some(v => typeof v?.id !== 'string'))) return false;
    const current = values[2]!.map(item => item.id);
    const retained = new Set(current);
    if (!equal(current, values[3]!.filter(item => retained.has(item.id)).map(item => item.id))) return false;
    const [a, b, c, d] = values.map(items => Object.fromEntries(items.map(v => [v.id, v])));
    return compatible(a, b, c, d);
  }
  if (!values.every(v => v && typeof v === 'object' && !Array.isArray(v))) return false;
  const records = values as Record<string, unknown>[];
  return [...new Set(records.flatMap(Object.keys))].every(k => {
    const [a, b, c, d] = records.map(obj => Object.hasOwn(obj, k) ? obj[k] : undefined);
    return compatible(a, b, c, d);
  });
}

export async function listProposals(tx: Tx, id?: string): Promise<ProposalSummary[]> {
  const rows = await tx<(Omit<ProposalSummary, 'createdAt'> & { createdAt: Date })[]>`
    select p.id, p.title, p.created_at as "createdAt", b.name, b.number,
      json_build_object('feature', p.feature, 'id', p.design, 'revision', p.base_revision) as base,
      json_build_object('identity', p.proposer, 'id', p.profile, 'organization', p.organization, 'client', p.client) as recipient,
      case when u.proposal is not null then 'undone' when d.kind = 'adopt' then 'adopted'
           when d.kind = 'decline' then 'declined' else 'submitted' end as state,
      coalesce(u.revision, d.revision) as revision,
      case when d.kind = 'adopt' then d.author end as adopter
    from aura_workspace.proposal p
    join aura_workspace.revision b on b.revision = p.base_revision
    left join aura_workspace.proposal_decision d on d.proposal = p.id and d.kind <> 'undo'
    left join aura_workspace.proposal_decision u on u.proposal = p.id and u.kind = 'undo'
    ${id ? tx`where p.id = ${id}` : tx``}
    order by p.created_at desc, p.id`;
  return rows.map(({ createdAt, revision, adopter, ...row }) => ({
    ...row, createdAt: createdAt.toISOString(), ...(revision && { revision }), ...(adopter && { adopter }),
  }));
}

export function proposalStore(store: Store) {
  async function submit(tx: Tx, input: Submission) {
    const { permit, workspaceId, author, requestId, title, operations, renderer, domainVersion, document } = input;
    const { id, recipient, base } = permit;
    const { identity, id: profile, client, organization } = recipient;
    if (!validId(id) || !validId(requestId) || !valid(title, 120)) fail(400, 'Check the submission and its title.');
    const source = await store.snapshot(tx, base.feature, base.id, base.revision);
    const domain = await loadDomain(source.domain, true);
    if (domain.domainVersion !== domainVersion || rendererVersion() !== renderer ||
        !equal(applyProposal(source.document, operations), document) || equal(document, source.document))
      fail(409, 'The proposed changes no longer match the source. Start again.');
    const digest = fingerprint([id, workspaceId, base, author, identity, profile, client, organization,
      requestId, title, operations, document, renderer, domainVersion]);
    const written = await tx`
      insert into aura_workspace.proposal(id, workspace_id, feature, design, base_revision, request_id, request_digest,
        grantor, proposer, profile, client, organization, title, operations, document, renderer, domain_version)
      values (${id}, ${workspaceId}, ${base.feature}, ${base.id}, ${base.revision}, ${requestId}, ${digest},
        ${author}, ${identity}, ${profile}, ${client}, ${organization}, ${title},
        ${JSON.stringify(operations)}::text::json, ${JSON.stringify(document)}::text::json,
        ${renderer}, ${domainVersion}) on conflict do nothing returning id`;
    if (!written.length) {
      const identical = await tx`select id from aura_workspace.proposal
        where id = ${id} and request_id = ${requestId} and request_digest = ${digest}`;
      if (!identical.length) fail(409, 'This proposal or submission request was already used.');
    }
    if (!await store.canPropose(tx, { workspaceId, identity: author }, id)) unavailable();
  }

  async function detail(tx: Tx, access: Author, id: string): Promise<ProposalDetail> {
    if (!validId(id)) fail(400, 'Choose a submitted proposal.');
    // Take the lock before looking up decisions. A concurrent decision may
    // commit while we wait, after PostgreSQL took this statement's snapshot.
    const [row] = await tx<SubmissionRow[]>`
      select operations, document, renderer, domain_version, request_digest, grantor
      from aura_workspace.proposal where id = ${id} and workspace_id = ${access.workspaceId} for share`;
    if (!row) fail(404, 'Proposal unavailable.');
    const summary = (await listProposals(tx, id))[0]!;
    const { feature, id: design, revision } = summary.base;
    const source = await store.snapshot(tx, feature, design, revision);
    const latest = await store.snapshot(tx, feature, design);
    const original = source.document, current = latest.document;
    let candidate = row.document, blocked: string | undefined;
    let adoption: ProposalDetail['adoption'];
    if (summary.state === 'submitted') {
      try {
        if (row.renderer !== rendererVersion() || source.domain !== latest.domain ||
            (await loadDomain(source.domain, true)).domainVersion !== row.domain_version ||
            !equal(applyProposal(original, row.operations), row.document)) throw Error();
        const replay = latest.revision === revision ? row.document : applyProposal(current, row.operations);
        if (!compatible(original, row.document, current, replay))
          blocked = 'An edit overlaps this proposal. Review the latest design and request a new proposal.';
        else if (equal(replay, current)) blocked = 'These changes are already present.';
        else candidate = replay;
      } catch {
        blocked = 'The saved operations or dependencies changed. Request a new proposal.';
      }
      if (!blocked && (row.grantor !== access.identity || !await store.canPropose(tx, access, id)))
        blocked = 'Proposal access ended. Ask for a new proposal or decline this one.';
    } else if (summary.state === 'adopted' || summary.state === 'undone') {
      // A later save or Undo must not change what historical review plays.
      const [event] = await tx`select previous_revision, revision from aura_workspace.proposal_decision
        where proposal = ${id} and kind = 'adopt'`;
      const before = await store.snapshot(tx, feature, design, event!.previous_revision);
      const after = await store.snapshot(tx, feature, design, event!.revision);
      adoption = { before: before.document, from: before.number, to: after.number };
      candidate = after.document;
      if (summary.state === 'adopted' && latest.revision !== summary.revision)
        blocked = 'A newer save prevents Undo. Compare versions in Version history.';
    }
    const comparison = fingerprint([access.workspaceId, access.identity, id, row.request_digest,
      summary.state, latest.revision, original, current, candidate, adoption]);
    return { ...summary, original, current, candidate, latest: latest.revision, latestNumber: latest.number,
      ...(adoption && { adoption }), operations: row.operations, comparison, ...(latest.domain && { domain: latest.domain }), ...(blocked && { blocked }) };
  }

  async function decide(tx: Tx, access: Author, input: Decision): Promise<ProposalSummary> {
    if (!input || !validId(input.id) || !validId(input.requestId) || !['adopt', 'decline', 'undo'].includes(input.action) ||
        typeof input.comparison !== 'string' || !/^[a-f0-9]{64}$/.test(input.comparison) ||
        Object.keys(input).some(k => !['id', 'requestId', 'action', 'comparison'].includes(k)))
      fail(400, 'Choose a proposal and its exact comparison.');
    const { action, comparison, requestId } = input;
    const id = input.id.toLowerCase(), author = access.identity;
    const digest = fingerprint([access.workspaceId, author, id, action, comparison]);
    // Serialize decisions on this submission, then lock the same parent as
    // ordinary saves before comparing with the current revision.
    const [proposal] = await tx`select feature from aura_workspace.proposal
      where id = ${id} and workspace_id = ${access.workspaceId} for update`;
    if (!proposal) fail(404, 'Proposal unavailable.');
    const [retry] = await tx`select request_digest, revision from aura_workspace.proposal_decision
      where request_id = ${requestId}`;
    if (retry) {
      if (retry.request_digest !== digest) fail(409, 'This decision request was already used.');
      const summary = (await listProposals(tx, id))[0]!;
      return action === 'adopt' ? { ...summary, state: 'adopted', revision: retry.revision } : summary;
    }
    await tx`select id from aura_workspace.feature where id = ${proposal.feature} for update`;
    const review = await detail(tx, access, id);
    if (review.comparison !== comparison || review.state !== (action === 'undo' ? 'adopted' : 'submitted')) stale();
    if (review.blocked && action !== 'decline') fail(409, review.blocked);
    const { feature, id: design } = review.base;
    let revision: string | null = null;
    const revisionInput = { requestId, revision: review.latest };
    if (action === 'adopt') {
      const saved = await store.save(tx, author, feature, design, { ...revisionInput, document: review.candidate }, digest);
      revision = saved.revision;
    } else if (action === 'undo') {
      const [adopted] = await tx`select previous_revision from aura_workspace.proposal_decision
        where proposal = ${id} and kind = 'adopt'`;
      const saved = await store.restore(tx, author, feature, design,
        { ...revisionInput, restoreFrom: adopted!.previous_revision }, digest);
      revision = saved.revision;
    }
    const inserted = await tx`insert into aura_workspace.proposal_decision
      (proposal, feature, design, kind, request_id, request_digest, author, previous_revision, revision)
      values (${id}, ${feature}, ${design}, ${action}, ${requestId}, ${digest}, ${author}, ${review.latest},
        ${revision}) on conflict do nothing returning request_id`;
    if (!inserted.length) stale();
    const result = (await listProposals(tx, id))[0]!;
    if (action === 'adopt') {
      // Saving and logging can both wait on locks. A grant withdrawal or
      // renderer update during either wait must roll both changes back.
      const [pin] = await tx`select p.renderer, p.domain_version from aura_workspace.proposal p
        join aura_workspace.revision r on r.revision = ${revision} and r.renderer = p.renderer
        where p.id = ${id}`;
      if (!pin || pin.renderer !== rendererVersion() ||
          pin.domain_version !== (await loadDomain(review.domain ?? null, true)).domainVersion) stale();
      if (!await store.canPropose(tx, access, id)) unavailable();
    }
    return result;
  }

  return { submit, detail, decide };
}
