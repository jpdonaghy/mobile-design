import { createJourney, listJourneys, readJourney } from './workspace/journeys.ts';
import { comparisonFeedback, createComparison, listComparisons, readComparison, type JourneyFeedbackInput } from './workspace/journey-comparisons.ts';
import type { JourneyComparisonInput } from '../site/lib/playground/journey-comparison-contract.ts';
import type { JourneySpec } from '../site/lib/playground/journey-contract.ts';
// The local service authenticates each caller. The store resolves current
// workspace permissions independently for every operation.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { IncomingHttpHeaders } from 'node:http';
import { resolve } from 'node:path';
import postgres from 'postgres';
import { valid, validId, fail, fingerprint, rendererVersion, loadDomain } from './workspace/validation.ts';
import { listReviews, readReview, createReview, leaveFeedback, type ReviewInput, type FeedbackInput } from './workspace/reviews.ts';
import { reviewDirectory } from './workspace/review-directory.ts';
import { runtimeFile, retainRuntime } from './workspace/runtime.ts';
import { clientAccess } from './workspace/client-access.ts';
import { localPresence } from './workspace/presence.ts';
import type { Heartbeat } from '../site/lib/playground/collaboration.ts';
import { listProposals, proposalStore } from './workspace/proposals.ts';
import type { ShareRequest } from '../site/lib/playground/context-contract.ts';
import type { ClientRequest, Decision, PermitRequest, Submission } from '../site/lib/playground/proposal-contract.ts';
import { designStore } from './design-store.mjs';
import { deserialize, format, limit, validSlug, validate, type Document } from '../site/lib/playground/document.ts';
import { designFindings } from '../site/lib/playground/findings.ts';

export type Settings = { port: number; database: string; username: string; password: string };
type Access = { workspaceId: string; identity: string; writable: boolean };
type Brief = { name: string; purpose: string; brief: string };
type Source = { kind: 'workspace' | 'library'; feature: string; id: string; revision: string };
type Save = { document: Document; revision: string | null; requestId: string; source?: Source; checkpoint?: string };
type Restore = { revision: string; restoreFrom: string; requestId: string };
type Revision = {
  revision: string; number: number; name: string; author: string; savedAt: Date;
  checkpoint: string | null; restoredFrom: string | null; briefRevision: string | null; renderer: string | null;
};
type Snapshot = {
  document: Document; revision: string; source: Source | null; domain: string | null;
};
const stale = () => fail(409, 'This design changed. Reopen it or save a separate copy.');

export class WorkspaceNotEmpty extends Error {}

export async function migrateWorkspace(tx: postgres.TransactionSql, fresh = false) {
  const migrations = ['001.sql', '002.sql', '003.sql', '004.sql', '005.sql', '006.sql', '007.sql'];
  // Editors and restores serialize on the same lock. During restore this
  // transaction also owns the data load, so nobody sees the seed grants.
  await tx`select pg_advisory_xact_lock(418593706)`;
  if (fresh) {
    const existing = await tx`select 1 from pg_namespace
      where nspname not in ('public', 'information_schema') and nspname !~ '^pg_'
      union all select 1 from pg_class where relnamespace = 'public'::regnamespace
      union all select 1 from pg_proc where pronamespace = 'public'::regnamespace
      union all select 1 from pg_type where typnamespace = 'public'::regnamespace limit 1`;
    if (existing.length) throw new WorkspaceNotEmpty('Restore requires a new, empty local database.');
    await tx`create schema aura_workspace`;
  } else await tx`create schema if not exists aura_workspace`;
  await tx`create table if not exists aura_workspace.migration (version integer primary key)`;
  const [{ version } = { version: 0 }] = await tx`select coalesce(max(version), 0) version from aura_workspace.migration`;
  if (version > migrations.length) throw Error('This workspace needs a newer version of Playground.');
  for (const [i, file] of migrations.entries()) {
    if (i < version) continue;
    await tx.unsafe(readFileSync(resolve('tools/workspace', file), 'utf8')).simple();
    await tx`insert into aura_workspace.migration (version) values (${i + 1})`;
  }
}

async function inspect(row: Snapshot) {
  const { document, revision, domain, source } = row;
  const { provider } = await loadDomain(domain);
  let content: ReturnType<typeof deserialize>;
  try {
    content = deserialize(document);
  } catch {
    fail(422, 'This revision cannot be opened with the current Gallery. Check the design format.');
  }
  return {
    document, revision,
    ...(source && { source }), ...(domain && { domain }),
    findings: designFindings(content.design, content.scenarios, provider),
  };
}

export function workspaceDatabase({ port, database, username, password }: Settings) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !database || !username || !password)
    throw Error('Configure a local PostgreSQL port, database, user and password.');
  return postgres({
    host: '127.0.0.1', port, database, username, password, ssl: false, max: 4, debug: false,
    connect_timeout: 5, idle_timeout: 30, onnotice: () => {},
  });
}

export async function connectWorkspace(settings: Settings) {
  const sql = workspaceDatabase(settings);
  try {
    await sql.begin(tx => migrateWorkspace(tx));
  } catch (error) {
    await sql.end();
    throw error;
  }

  const clients = clientAccess(process.env.AURA_WORKSPACE_CLIENTS, snapshot, settings.password);
  const proposals = proposalStore({ canPropose: clients.canPropose, snapshot, save, restore });
  const presence = localPresence();
  function forIdentity(identity: string) {
    function authorized<T>(write: boolean, run: (tx: postgres.TransactionSql, access: Access) => Promise<T>) {
      return sql.begin(async tx => {
        // Hold the grant until this operation completes. A later request,
        // including a retry on the same connection, must check it again.
        const denied = 'This identity does not have permission for this workspace action.';
        if (!valid(identity, 128)) fail(403, denied);
        const [access] = await tx<Access[]>`
          select workspace_id as "workspaceId", identity, member_role = 'author' as writable
          from aura_workspace.membership where identity = ${identity} for share`;
        if (!access || (write && !access.writable)) fail(403, denied);
        return run(tx, access);
      });
    }
    return {
      access: () => authorized(false, async (_, access) => access),
      index: () => authorized(false, index),
      presence: (feature: string, id: string, input: Heartbeat) =>
        authorized(true, (tx, access) => presence.update(tx, access, feature, id, input)),
      sharing: () => authorized(true, clients.list),
      previewShare: (input: ShareRequest) => authorized(true, (tx, access) => clients.preview(tx, access, input)),
      approveShare: (input: { preview: string }) => authorized(true, (tx, access) => clients.approve(tx, access, input)),
      revokeShare: (input: { id: string }) => authorized(true, (tx, access) => clients.revoke(tx, access, input)),
      proposalAccess: () => authorized(true, clients.proposalAccess),
      previewProposal: (input: PermitRequest) => authorized(true, (tx, access) => clients.previewProposal(tx, access, input)),
      permitProposal: (input: { preview: string }) => authorized(true, (tx, access) => clients.permitProposal(tx, access, input)),
      revokeProposal: (input: { id: string }) => authorized(true, (tx, access) => clients.revokeProposal(tx, access, input)),
      hasProposals: () => authorized(true, async tx =>
        (await tx`select 1 from aura_workspace.proposal limit 1`).length > 0),
      proposals: () => authorized(true, tx => listProposals(tx)),
      proposal: (id: string) => authorized(true, (tx, access) => proposals.detail(tx, access, id)),
      decideProposal: (input: Decision) => authorized(true, (tx, access) => proposals.decide(tx, access, input)),
      directory: () => authorized(false, reviewDirectory),
      reviews: () => authorized(false, listReviews),
      comparisons: () => authorized(false, tx => listComparisons(tx)),
      comparison: (id: string) => authorized(false, tx => readComparison(tx, id)),
      createComparison: (id: string, input: JourneyComparisonInput) =>
        authorized(true, tx => createComparison(tx, identity, id, input)),
      comparisonFeedback: (id: string, input: JourneyFeedbackInput) =>
        authorized(false, (tx, access) => comparisonFeedback(tx, access, id, input)),
      journeys: () => authorized(false, listJourneys),
      journey: (id: string) => authorized(false, tx => readJourney(tx, id)),
      createJourney: (id: string, input: JourneySpec) => authorized(true, tx => createJourney(tx, identity, id, input)),
      previewRuntime: () => authorized(true, retainRuntime),
      review: (id: string) => authorized(false, tx => readReview(tx, id)),
      createReview: (id: string, input: ReviewInput) =>
        authorized(true, (tx, access) => createReview(tx, access.identity, id, input)),
      feedback: (id: string, input: FeedbackInput) =>
        authorized(false, (tx, access) => leaveFeedback(tx, access, id, input)),
      history: (feature: string, id: string) => authorized(false, tx => history(tx, feature, id)),
      read: (feature: string, id: string, revision?: string) =>
        authorized(false, async tx => inspect(await snapshot(tx, feature, id, revision))),
      createFeature: (id: string, input: Brief) => authorized(true, tx => createFeature(tx, id, input)),
      save: (feature: string, id: string, input: Save) =>
        authorized(true, (tx, access) => save(tx, access.identity, feature, id, input)),
      restore: (feature: string, id: string, input: Restore) =>
        authorized(true, (tx, access) => restore(tx, access.identity, feature, id, input)),
    };
  }

  async function index(tx: postgres.TransactionSql) {
    return tx`
      select f.*, true as "inDesign",
        coalesce(json_agg(json_build_object('id', d.design, 'name', d.name)
          order by d.design) filter (where d.design is not null), '[]') as designs
      from aura_workspace.feature f left join (
        select distinct on (feature, design) feature, design, name
        from aura_workspace.revision order by feature, design, number desc
      ) d on f.id = d.feature
      group by f.id order by f.id`;
  }

  async function createFeature(tx: postgres.TransactionSql, id: string, input: Brief) {
    if (!validSlug(id) || !valid(input?.name, 80) || !valid(input.purpose, 160) || !valid(input.brief, 16000))
      fail(400, 'Give the feature a valid name, purpose and brief.');
    const name = input.name.trim(), purpose = input.purpose.trim(), brief = input.brief.trim();
    const rows = await tx`insert into aura_workspace.feature(id, name, purpose, brief)
      values (${id}, ${name}, ${purpose}, ${brief}) on conflict do nothing returning id`;
    if (!rows.length) fail(409, 'This feature already exists. Open it or choose a different name.');
    return { id, name, purpose, brief, inDesign: true, designs: [] };
  }

  async function history(tx: postgres.TransactionSql, feature: string, id: string) {
    if (!validSlug(feature) || !validSlug(id)) fail(400, 'Invalid design link.');
    const rows = await tx<Revision[]>`
      select revision, number, name, author, saved_at as "savedAt", checkpoint,
        restored_from as "restoredFrom", brief_revision as "briefRevision", renderer
      from aura_workspace.revision
      where feature = ${feature} and design = ${id} order by number desc`;
    if (!rows.length) fail(404, 'Design not found in this workspace.');
    return rows.map(row => ({ ...row, savedAt: row.savedAt.toISOString() }));
  }

  async function snapshot(tx: postgres.TransactionSql, feature: string, id: string, revision?: string) {
    if (!validSlug(feature) || !validSlug(id) || (revision !== undefined && !validId(revision)))
      fail(400, 'Invalid design link.');
    const [row] = await tx<(Snapshot & { number: number })[]>`select document, revision, domain, source, number from aura_workspace.revision
      where feature = ${feature} and design = ${id}
      ${revision ? tx`and revision = ${revision}` : tx``}
      order by number desc limit 1`;
    if (!row) fail(404, revision ? 'Revision not found for this design.' : 'Design not found in this workspace.');
    return row;
  }

  async function restore(tx: postgres.TransactionSql, author: string, feature: string, id: string, input: Restore,
      decision?: string) {
    if (!validSlug(feature) || !validSlug(id) || !validId(input?.requestId) ||
        !validId(input.revision) || !validId(input.restoreFrom) ||
        Object.keys(input).some(key => !['revision', 'restoreFrom', 'requestId'].includes(key)))
      fail(400, 'Invalid restore request.');
    const digest = fingerprint(['restore', feature, id, input.revision, input.restoreFrom]);
    return append(tx, author, feature, id, input, digest, decision);
  }

  async function save(tx: postgres.TransactionSql, author: string, feature: string, id: string, input: Save,
      decision?: string) {
    if (!validSlug(feature) || !validSlug(id) || !validId(input?.requestId) ||
        !(input.revision === null || validId(input.revision)) || 'restoreFrom' in input)
      fail(400, 'Invalid design or save request.');
    const { requestId, revision, source } = input;
    if (input.checkpoint !== undefined &&
        (typeof input.checkpoint !== 'string' || !valid(input.checkpoint.trim(), 80)))
      fail(400, 'Give the checkpoint a name of up to 80 characters.');
    const checkpoint = input.checkpoint?.trim();
    if (source !== undefined && (!source || revision !== null ||
        Object.keys(source).some(k => !['kind', 'feature', 'id', 'revision'].includes(k)) ||
        !['library', 'workspace'].includes(source.kind) || !validSlug(source.feature) ||
        !validSlug(source.id) || !valid(source.revision, 100)))
      fail(400, 'Invalid source design.');
    let document: Document;
    try {
      document = validate(input.document);
    } catch {
      fail(400, 'Invalid design document. Check the design and try again.');
    }
    if (!valid(document.name, 80)) fail(400, 'Give the design a valid name.');
    const body = format(document);
    if (Buffer.byteLength(body) > limit) fail(413, 'This design exceeds the 1 MiB save limit.');
    // Preserve the 1B/1C signature for retries of ordinary saves.
    const digest = fingerprint([feature, id, revision, source, body, ...(checkpoint ? [checkpoint] : [])]);
    return append(tx, author, feature, id, { requestId, revision, source, document, checkpoint, body }, digest, decision);
  }

  async function append(tx: postgres.TransactionSql, author: string, feature: string, id: string,
      input: (Save & { body: string }) | Restore, digest: string, decision?: string) {
    const { requestId, revision } = input;
    // An ordinary save or restore cannot double as a proposal decision.
    if (decision) digest = fingerprint(['proposal', decision, digest]);
    const renderer = rendererVersion();
    // Lock the parent, which exists even on the first save. Reading the
    // head after acquiring the lock makes creation and updates race-safe.
    const [parent] = await tx<Brief[]>`select name, purpose, brief from aura_workspace.feature
      where id = ${feature} for update`;
    if (!parent) fail(404, 'Feature not found in this workspace.');
    const [retry] = await tx<(Snapshot & { author: string; request_digest: string })[]>`
      select * from aura_workspace.revision where request_id = ${requestId}`;
    if (retry) {
      if (retry.author !== author || retry.request_digest !== digest) fail(409, 'This save request was already used.');
      return inspect(retry);
    }
    const [previous] = await tx<{ number: number; revision: string; source: Source | null; domain: string | null }[]>`
      select number, revision, source, domain from aura_workspace.revision
      where feature = ${feature} and design = ${id} order by number desc limit 1`;
    if ((previous?.revision ?? null) !== revision) {
      if ('restoreFrom' in input) fail(409, 'This design changed. Refresh history before restoring.');
      if (revision) fail(409, 'This design changed. Open Version history to compare your edits or save a copy.');
      stale();
    }

    // Only the server can supply the original document, domain and provenance.
    const restored = 'restoreFrom' in input;
    if (restored && input.restoreFrom.toLowerCase() === revision)
      fail(409, 'That revision is already current.');
    const earlier = restored ? await snapshot(tx, feature, id, input.restoreFrom) : undefined;
    const document = restored ? earlier!.document : input.document;
    const source = restored ? undefined : input.source;
    const checkpoint = restored ? null : input.checkpoint ?? null;
    let domain = earlier ? earlier.domain : previous?.domain ?? null;
    if (source?.kind === 'library') {
      const original = designStore().read(source.feature, source.id);
      if (original.revision !== source.revision) stale();
      domain = source.feature;
    } else if (source) {
      // A stale tab can still preserve its edits as a separate copy. It
      // must cite an actual revision of that exact design.
      const [original] = await tx`select revision, domain from aura_workspace.revision
        where feature = ${source.feature} and design = ${source.id}
        order by (revision::text = ${source.revision}) desc limit 1`;
      if (!original) fail(404, 'Source design not found.');
      if (original.revision !== source.revision) stale();
      domain = original.domain;
    }
    const lineage = earlier ? earlier.source : previous?.source ?? source ?? null;
    const next = randomUUID();
    const result = await inspect({ document, revision: next, source: lineage, domain });
    const briefRevision = fingerprint([feature, parent.name, parent.purpose, parent.brief]);
    await tx`insert into aura_workspace.brief_revision (feature, revision, name, purpose, brief)
      values (${feature}, ${briefRevision}, ${parent.name}, ${parent.purpose}, ${parent.brief})
      on conflict do nothing`;
    const inserted = await tx`
      insert into aura_workspace.revision
        (feature, design, name, number, revision, request_id, request_digest, author, source, domain, document,
         checkpoint, restored_from, brief_revision, renderer, saved_at)
      values (${feature}, ${id}, ${document.name}, ${(previous?.number ?? 0) + 1}, ${next}, ${requestId}, ${digest},
        ${author}, ${lineage ? JSON.stringify(lineage) : null}::text::json, ${domain},
        ${restored ? format(document) : input.body}::text::json,
        ${checkpoint}, ${earlier?.revision ?? null}, ${briefRevision}, ${renderer}, clock_timestamp())
      on conflict (request_id) do nothing returning revision`;
    if (!inserted.length) fail(409, 'This save request was already used.');
    return result;
  }

  return {
    forIdentity, runtimeFile, sharingEnabled: clients.enabled,
    propose: (headers: IncomingHttpHeaders, input: ClientRequest) =>
      sql.begin(tx => clients.propose(tx, headers, input, (submission: Submission) => proposals.submit(tx, submission))),
    readContext: (headers: IncomingHttpHeaders) => sql.begin(tx => clients.read(tx, headers)),
    close() {
      presence.close();
      clients.close();
      return sql.end({ timeout: 5 });
    },
  };
}
