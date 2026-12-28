// The local service authenticates each caller. The store resolves current
// workspace permissions independently for every operation.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import postgres from 'postgres';
import { designStore } from './design-store.mjs';
import { deserialize, format, limit, validSlug, validate, type Document } from '../site/lib/playground/document.ts';
import { designFindings } from '../site/lib/playground/findings.ts';

type Settings = { port: number; database: string; username: string; password: string };
type Access = { workspaceId: string; identity: string; writable: boolean };
type Brief = { name: string; purpose: string; brief: string };
type Source = { kind: 'workspace' | 'library'; feature: string; id: string; revision: string };
type Save = { document: Document; revision: string | null; requestId: string; source?: Source };
type Snapshot = {
  document: Document; revision: string; source: Source | null; domain: string | null;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const valid = (s: unknown, max: number) => typeof s === 'string' && s.trim() && s.length <= max && !s.includes('\0') && s.isWellFormed();

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}
const stale = () => fail(409, 'This design changed. Reopen it or save a separate copy.');

async function migrate(sql: postgres.Sql) {
  const migrations = ['001.sql', '002.sql'];
  await sql.begin(async tx => {
    // Two editors may start against a fresh database at the same time.
    await tx`select pg_advisory_xact_lock(418593706)`;
    await tx`create schema if not exists aura_workspace`;
    await tx`create table if not exists aura_workspace.migration (version integer primary key)`;
    const [{ version } = { version: 0 }] = await tx`select coalesce(max(version), 0) version from aura_workspace.migration`;
    if (version > migrations.length) throw Error('This workspace needs a newer version of Playground.');
    for (const [i, file] of migrations.entries()) {
      if (i < version) continue;
      await tx.unsafe(readFileSync(resolve('tools/workspace', file), 'utf8')).simple();
      await tx`insert into aura_workspace.migration (version) values (${i + 1})`;
    }
  });
}

async function inspect(row: Snapshot) {
  const { document, revision, domain, source } = row;
  const path = domain && validSlug(domain) && resolve('features', domain, 'domain.ts');
  const provider = path && existsSync(path) ? (await import(pathToFileURL(path).href)).domain : undefined;
  const { design, scenarios } = deserialize(document);
  return {
    document, revision,
    ...(source && { source }), ...(domain && { domain }),
    findings: designFindings(design, scenarios, provider),
  };
}

export async function connectWorkspace({ port, database, username, password }: Settings) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !database || !username || !password)
    throw Error('Configure a local PostgreSQL port, database, user and password.');
  const sql = postgres({
    host: '127.0.0.1', port, database, username, password, ssl: false, max: 4,
    connect_timeout: 5, idle_timeout: 30, onnotice: () => {},
  });
  try {
    await migrate(sql);
  } catch (error) {
    await sql.end();
    throw error;
  }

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
      read: (feature: string, id: string) => authorized(false, tx => read(tx, feature, id)),
      createFeature: (id: string, input: Brief) => authorized(true, tx => createFeature(tx, id, input)),
      save: (feature: string, id: string, input: Save) =>
        authorized(true, (tx, access) => save(tx, access.identity, feature, id, input)),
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

  async function read(tx: postgres.TransactionSql, feature: string, id: string) {
    if (!validSlug(feature) || !validSlug(id)) fail(400, 'Invalid design link.');
    const [row] = await tx<Snapshot[]>`select document, revision, domain, source from aura_workspace.revision
      where feature = ${feature} and design = ${id} order by number desc limit 1`;
    if (!row) fail(404, 'Design not found in this workspace.');
    return inspect(row);
  }

  async function save(tx: postgres.TransactionSql, author: string, feature: string, id: string, input: Save) {
    if (!validSlug(feature) || !validSlug(id) || typeof input?.requestId !== 'string' ||
        !uuid.test(input.requestId) || !(input.revision === null ||
          (typeof input.revision === 'string' && uuid.test(input.revision))))
      fail(400, 'Invalid design or save request.');
    const { requestId, revision, source } = input;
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
    const digest = createHash('sha256').update(JSON.stringify([feature, id, revision, source, body])).digest('hex');

    // Lock the parent, which exists even on the first save. Reading the
    // head after acquiring the lock makes creation and updates race-safe.
    const parent = await tx`select id from aura_workspace.feature where id = ${feature} for update`;
    if (!parent.length) fail(404, 'Feature not found in this workspace.');
    const [retry] = await tx<(Snapshot & { author: string; request_digest: string })[]>`
      select * from aura_workspace.revision where request_id = ${requestId}`;
    if (retry) {
      if (retry.author !== author || retry.request_digest !== digest) fail(409, 'This save request was already used.');
      return inspect(retry);
    }
    const [previous] = await tx<{ number: number; revision: string; source: Source | null; domain: string | null }[]>`
      select number, revision, source, domain from aura_workspace.revision
      where feature = ${feature} and design = ${id} order by number desc limit 1`;
    if ((previous?.revision ?? null) !== revision) stale();

    let domain = previous?.domain ?? null;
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
    const lineage = previous?.source ?? source ?? null;
    const next = randomUUID();
    const result = await inspect({ document, revision: next, source: lineage, domain });
    const inserted = await tx`
      insert into aura_workspace.revision
        (feature, design, name, number, revision, request_id, request_digest, author, source, domain, document)
      values (${feature}, ${id}, ${document.name}, ${(previous?.number ?? 0) + 1}, ${next}, ${requestId}, ${digest},
        ${author}, ${lineage ? JSON.stringify(lineage) : null}::text::json, ${domain}, ${body}::text::json)
      on conflict (request_id) do nothing returning revision`;
    if (!inserted.length) fail(409, 'This save request was already used.');
    return result;
  }

  return { forIdentity, close: () => sql.end({ timeout: 5 }) };
}
