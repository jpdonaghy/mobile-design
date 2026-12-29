// A logical, data-only backup of the workspace. SQL, connection settings,
// credentials and client-side recovery copies never belong in this file.
import { createHash } from 'node:crypto';
import type postgres from 'postgres';
import { migrateWorkspace, workspaceDatabase, WorkspaceNotEmpty, type Settings } from '../workspace-store.ts';

export class BackupError extends Error {}

const format = 'aura-playground-workspace';
const version = 5;
const schema = 7;
// Table order follows foreign keys. Only these local names may enter SQL.
const originalColumns = {
  workspace: ['id', 'singleton'],
  membership: ['workspace_id', 'identity', 'member_role'],
  feature: ['id', 'name', 'purpose', 'brief'],
  brief_revision: ['feature', 'revision', 'name', 'purpose', 'brief'],
  revision: ['feature', 'design', 'name', 'number', 'revision', 'request_id', 'request_digest', 'saved_at',
    'author', 'source', 'domain', 'document', 'checkpoint', 'brief_revision', 'renderer', 'restored_from'],
};
const reviewColumns = {
  ...originalColumns,
  review: ['id', 'title', 'layout', 'scale', 'renderer', 'author', 'created_at'],
  review_side: ['review', 'side', 'feature', 'design', 'revision', 'action', 'point', 'row_id', 'person', 'domain_version'],
  review_feedback: ['review', 'request_id', 'side', 'kind', 'message', 'author', 'created_at'],
};
const proposalColumns = {
  ...reviewColumns,
  proposal: ['id', 'workspace_id', 'feature', 'design', 'base_revision', 'request_id', 'request_digest', 'grantor',
    'proposer', 'profile', 'client', 'organization', 'title', 'operations', 'document', 'renderer', 'domain_version', 'created_at'],
  proposal_decision: ['proposal', 'feature', 'design', 'kind', 'request_id', 'request_digest', 'author',
    'previous_revision', 'revision', 'created_at'],
};
const journeyColumns = {
  ...proposalColumns,
  journey: ['id', 'feature', 'design', 'revision', 'title', 'layout', 'scale', 'renderer', 'steps', 'author', 'created_at'],
};
const columns = {
  ...journeyColumns,
  journey_comparison: ['id', 'title', 'journey_a', 'journey_b', 'author', 'created_at'],
  journey_feedback: ['comparison', 'request_id', 'side', 'step', 'layout', 'scale', 'kind', 'message', 'author', 'created_at'],
};
type Table = keyof typeof columns;
type Row = Record<string, string | boolean | number | null>;
type Tables = Record<Table, Row[]>;
const names = Object.keys(columns) as Table[];
const nullable: Partial<Record<Table, string[]>> = {
  revision: ['source', 'domain', 'checkpoint', 'brief_revision', 'renderer', 'restored_from'],
  review_side: ['point', 'row_id', 'person'],
  proposal_decision: ['revision'],
};

function validField(table: Table, key: string, value: unknown) {
  if (key === 'singleton') return value === true;
  if (key === 'number' || key === 'step') return Number.isSafeInteger(value) && Number(value) > 0;
  if (key === 'side') return value === 0 || value === 1;
  if (key === 'scale') return value === 100 || value === 150;
  if (table === 'journey_feedback' && key === 'layout') return value === 'phone' || value === 'tablet';
  if (value === null) return nullable[table]?.includes(key);
  return typeof value === 'string' && value.isWellFormed() && !value.includes('\0');
}

// Both queries sort by review ID. Do not export or import half a decision.
function completePairs({ review, review_side: sides }: Tables) {
  return sides.length === 2 * review.length && review.every(({ id }, i) =>
    sides[2 * i]!.review === id && sides[2 * i]!.side === 0 &&
    sides[2 * i + 1]!.review === id && sides[2 * i + 1]!.side === 1);
}

// Feedback uses the original step number on the selected recording. Do
// not accept a valid step from the other side, even after a fresh restore.
function completeComparisons({ journey, journey_comparison, journey_feedback }: Tables) {
  const recordings = new Map(journey.map(j => [j.id, j]));
  const pairs = new Map(journey_comparison.map(pair => [pair.id, pair]));
  for (const pair of journey_comparison) {
    const a = recordings.get(pair.journey_a), b = recordings.get(pair.journey_b);
    if (!a || !b || a === b || a.feature !== b.feature) return false;
  }
  const counts = new Map<Row, number>();
  const chosen = new Set<Row>();
  const decided = new Map<Row, Set<number>>();
  return journey_feedback.every(event => {
    const pair = pairs.get(event.comparison);
    if (!pair) return false;
    const side = recordings.get(event.side === 0 ? pair.journey_a : pair.journey_b);
    if (!side) return false;
    if (!counts.has(side)) {
      const steps = JSON.parse(String(side.steps));
      if (!Array.isArray(steps)) return false;
      counts.set(side, steps.length);
    }
    if (Number(event.step) > counts.get(side)!) return false;
    if (event.kind === 'comment') return true;
    const prior = decided.get(pair) ?? new Set<number>();
    if (chosen.has(pair) || prior.has(Number(event.side))) return false;
    decided.set(pair, prior.add(Number(event.side)));
    if (event.kind === 'approve') chosen.add(pair);
    return true;
  });
}

// A restored decision must continue to identify the author and the
// consecutive revisions that were actually committed together.
function completeProposals({ revision, proposal_decision: decisions }: Tables) {
  const saves = new Map(revision.map(row => [row.revision, row]));
  const adoptions = new Map(decisions.filter(d => d.kind === 'adopt').map(d => [d.proposal, d]));
  return decisions.every(event => {
    if (event.kind === 'decline') return event.revision === null;
    const before = saves.get(event.previous_revision), after = saves.get(event.revision);
    if (!before || !after || after.number !== Number(before.number) + 1 ||
        after.author !== event.author || after.request_id !== event.request_id) return false;
    if (event.kind === 'adopt') return after.restored_from === null;
    const adopted = adoptions.get(event.proposal);
    return event.kind === 'undo' && adopted && event.previous_revision === adopted.revision &&
      after.restored_from === adopted.previous_revision;
  });
}

// The digest detects accidental damage. Only restore backups you trust.
function encode(tables: Tables, archiveVersion = version) {
  const data = { format, version: archiveVersion, schema: archiveVersion + 2, tables };
  const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return JSON.stringify({ data, sha256 }) + '\n';
}

function decode(text: string) {
  try {
    const { data } = JSON.parse(text);
    const tables: Tables = data.tables;
    const legacy = [1, 2, 3, 4].includes(data.version) && data.schema === data.version + 2;
    if (data.format !== format || (!legacy && (data.version !== version || data.schema !== schema)))
      throw new BackupError('Unsupported Playground backup format or schema.');
    if (encode(tables, data.version) !== text || tables.workspace.length !== 1)
      throw Error();
    // Verify original bytes before upgrading. Version 1 predates fixed
    // reviews. Version 2 predates submitted design proposals.
    if (data.version === 1) {
      if (Object.keys(tables).some(key => !Object.hasOwn(originalColumns, key))) throw Error();
      Object.assign(tables, { review: [], review_side: [], review_feedback: [] });
    }
    if (data.version < 3) {
      if (Object.keys(tables).some(key => !Object.hasOwn(reviewColumns, key))) throw Error();
      Object.assign(tables, { proposal: [], proposal_decision: [] });
    }
    if (data.version < 4) {
      if (Object.keys(tables).some(key => !Object.hasOwn(proposalColumns, key))) throw Error();
      tables.journey = [];
    }
    if (legacy) {
      if (Object.keys(tables).some(key => !Object.hasOwn(journeyColumns, key))) throw Error();
      Object.assign(tables, { journey_comparison: [], journey_feedback: [] });
    }
    if (Object.keys(tables).length !== names.length) throw Error();
    for (const name of names) {
      if (!Array.isArray(tables[name])) throw Error();
      for (const row of tables[name]) {
        if (Object.keys(row).length !== columns[name].length ||
            !columns[name].every(key => validField(name, key, row[key]))) throw Error();
      }
    }
    if (!completePairs(tables) || !completeProposals(tables) || !completeComparisons(tables)) throw Error();
    return { tables, legacy };
  } catch (error) {
    // JSON parse errors can contain fragments of private records.
    if (error instanceof BackupError) throw error;
    throw new BackupError('Invalid or damaged Playground backup.');
  }
}

export function validateBackup(text: string): void {
  decode(text);
}

async function snapshot(tx: postgres.TransactionSql) {
  // Ask PostgreSQL to fail if this login would silently see only some rows.
  await tx`set local row_security = off`;
  const versions = await tx`select version from aura_workspace.migration order by version`;
  if (versions.length !== schema || versions.some((v, i) => v.version !== i + 1))
    throw new BackupError('Use a Playground version that matches the workspace migrations.');
  const fields = await tx`select table_name, column_name from information_schema.columns
    where table_schema = 'aura_workspace'`;
  const expected = new Set(['migration.version',
    ...names.flatMap(name => columns[name].map(key => name + '.' + key))]);
  if (fields.length !== expected.size || fields.some(f => !expected.has(f.table_name + '.' + f.column_name)))
    throw new BackupError('The workspace schema has changed. Backup stopped to avoid losing data.');

  // Preserve PostgreSQL precision and the original JSON text. Parsing via
  // JavaScript Date or JSON can lose microseconds, numeric values or ordering.
  await tx`set local timezone = 'UTC'`;
  await tx`set local datestyle = 'ISO, YMD'`;
  const tables = {
    workspace: await tx`select id, singleton from aura_workspace.workspace`,
    membership: await tx`select workspace_id, identity, member_role from aura_workspace.membership
      order by identity collate "C"`,
    feature: await tx`select id, name, purpose, brief from aura_workspace.feature order by id collate "C"`,
    brief_revision: await tx`select feature, revision, name, purpose, brief from aura_workspace.brief_revision
      order by feature collate "C", revision collate "C"`,
    revision: await tx`select feature, design, name, number, revision, request_id, request_digest, saved_at::text,
      author, source::text, domain, document::text, checkpoint, brief_revision, renderer, restored_from
      from aura_workspace.revision order by feature collate "C", design collate "C", number`,
    review: await tx`select id, title, layout, scale, renderer, author, created_at::text
      from aura_workspace.review order by id`,
    review_side: await tx`select review, side, feature, design, revision, action, point, row_id, person, domain_version
      from aura_workspace.review_side order by review, side`,
    review_feedback: await tx`select review, request_id, side, kind, message, author, created_at::text
      from aura_workspace.review_feedback order by review, created_at, request_id`,
    proposal: await tx`select id, workspace_id, feature, design, base_revision, request_id, request_digest, grantor,
      proposer, profile, client, organization, title, operations::text, document::text, renderer, domain_version, created_at::text
      from aura_workspace.proposal order by id`,
    proposal_decision: await tx`select proposal, feature, design, kind, request_id, request_digest, author,
      previous_revision, revision, created_at::text from aura_workspace.proposal_decision order by proposal, kind`,
    journey: await tx`select id, feature, design, revision, title, layout, scale, renderer, steps::text, author, created_at::text
      from aura_workspace.journey order by id`,
    journey_comparison: await tx`select id, title, journey_a, journey_b, author, created_at::text
      from aura_workspace.journey_comparison order by id`,
    journey_feedback: await tx`select comparison, request_id, side, step, layout, scale, kind, message, author, created_at::text
      from aura_workspace.journey_feedback order by comparison, created_at, request_id`,
  };
  if (tables.workspace.length !== 1) throw new BackupError('Missing workspace identity.');
  if (!completePairs(tables)) throw new BackupError('Incomplete review. Backup stopped to avoid losing data.');
  if (!completeComparisons(tables)) throw new BackupError('Incomplete journey comparison. Backup stopped to avoid losing data.');
  if (!completeProposals(tables)) throw new BackupError('Incomplete proposal decision. Backup stopped to avoid losing data.');
  return encode(tables);
}

async function withDatabase<T>(settings: Settings, operation: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  try {
    const sql = workspaceDatabase(settings);
    try {
      return await operation(sql);
    } finally {
      await sql.end({ timeout: 5 });
    }
  } catch (error) {
    if (error instanceof BackupError) throw error;
    if (error instanceof WorkspaceNotEmpty) throw new BackupError(error.message);
    throw new BackupError('Check the local PostgreSQL settings, database and workspace schema.');
  }
}

export function exportWorkspace(settings: Settings): Promise<string> {
  return withDatabase(settings, sql => sql.begin('isolation level repeatable read read only', snapshot));
}

export async function importWorkspace(settings: Settings, text: string): Promise<void> {
  const { tables, legacy } = decode(text);
  await withDatabase(settings, sql => sql.begin(async tx => {
    await tx`set local search_path = pg_catalog`;
    await migrateWorkspace(tx, true);
    // Remove only this transaction's migration seeds. A revoked identity
    // must stay revoked even when there are no memberships left.
    await tx`delete from aura_workspace.membership`;
    await tx`delete from aura_workspace.workspace`;
    try {
      for (const name of names) {
        for (const row of tables[name]) {
          const values = name === 'revision' ? {
            ...row,
            source: tx`${row.source!}::text::json`,
            document: tx`${row.document!}::text::json`,
            saved_at: tx`${row.saved_at!}::text::timestamptz`,
          } : name === 'journey' ? {
            ...row, steps: tx`${row.steps!}::text::json`, created_at: tx`${row.created_at!}::text::timestamptz`,
          } : name === 'proposal' ? {
            ...row, operations: tx`${row.operations!}::text::json`, document: tx`${row.document!}::text::json`,
            created_at: tx`${row.created_at!}::text::timestamptz`,
          } : 'created_at' in row
            ? { ...row, created_at: tx`${row.created_at!}::text::timestamptz` }
            : row;
          await tx`insert into aura_workspace.${tx(name)} ${tx(values, columns[name])}`;
        }
      }
      // Check every restored field before committing the schema and data.
      if (await snapshot(tx) !== (legacy ? encode(tables) : text)) throw Error();
    } catch {
      throw new BackupError('The restored workspace did not match the backup. Restore rolled back.');
    }
  }));
}
