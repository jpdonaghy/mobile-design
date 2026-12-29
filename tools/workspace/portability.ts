// A logical, data-only backup of the workspace. SQL, connection settings,
// credentials and client-side recovery copies never belong in this file.
import { createHash } from 'node:crypto';
import type postgres from 'postgres';
import { migrateWorkspace, workspaceDatabase, WorkspaceNotEmpty, type Settings } from '../workspace-store.ts';

export class BackupError extends Error {}

const format = 'aura-playground-workspace';
const version = 1;
const schema = 3;
// Table order follows foreign keys. Only these local names may enter SQL.
const columns = {
  workspace: ['id', 'singleton'],
  membership: ['workspace_id', 'identity', 'member_role'],
  feature: ['id', 'name', 'purpose', 'brief'],
  brief_revision: ['feature', 'revision', 'name', 'purpose', 'brief'],
  revision: ['feature', 'design', 'name', 'number', 'revision', 'request_id', 'request_digest', 'saved_at',
    'author', 'source', 'domain', 'document', 'checkpoint', 'brief_revision', 'renderer', 'restored_from'],
};
type Table = keyof typeof columns;
type Row = Record<string, string | boolean | number | null>;
type Tables = Record<Table, Row[]>;
const names = Object.keys(columns) as Table[];
const nullable = new Set(['source', 'domain', 'checkpoint', 'brief_revision', 'renderer', 'restored_from']);

function validField(key: string, value: unknown) {
  if (key === 'singleton') return value === true;
  if (key === 'number') return Number.isSafeInteger(value) && Number(value) > 0;
  if (value === null) return nullable.has(key);
  return typeof value === 'string' && value.isWellFormed() && !value.includes('\0');
}

// The digest detects accidental damage. Only restore backups you trust.
function encode(tables: Tables) {
  const data = { format, version, schema, tables };
  const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return JSON.stringify({ data, sha256 }) + '\n';
}

function decode(text: string): Tables {
  try {
    const { data } = JSON.parse(text);
    const tables: Tables = data.tables;
    if (data.format !== format || data.version !== version || data.schema !== schema)
      throw new BackupError('Unsupported Playground backup format or schema.');
    if (encode(tables) !== text || Object.keys(tables).length !== names.length || tables.workspace.length !== 1)
      throw Error();
    for (const name of names) {
      if (!Array.isArray(tables[name])) throw Error();
      for (const row of tables[name]) {
        if (Object.keys(row).length !== columns[name].length ||
            !columns[name].every(key => validField(key, row[key]))) throw Error();
      }
    }
    return tables;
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
  };
  if (tables.workspace.length !== 1) throw new BackupError('Missing workspace identity.');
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
  const tables = decode(text);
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
          } : row;
          await tx`insert into aura_workspace.${tx(name)} ${tx(values, columns[name])}`;
        }
      }
      // Check every restored field before committing the schema and data.
      if (await snapshot(tx) !== text) throw Error();
    } catch {
      throw new BackupError('The restored workspace did not match the backup. Restore rolled back.');
    }
  }));
}
