import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { designStore } from '../design-store.mjs';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { localDatabase } from './local-database.mjs';
import { databaseSettings } from './settings.mjs';
import { BackupError, exportWorkspace, importWorkspace, validateBackup } from './portability.ts';

// Exercise failures even when an invalid data set has a matching checksum.
function repack(text, mutate) {
  const { data } = JSON.parse(text);
  mutate(data);
  const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return JSON.stringify({ data, sha256 }) + '\n';
}

test('workspace portability on a disposable local PostgreSQL cluster', async t => {
  const database = localDatabase(randomUUID());
  const connections = [];
  t.after(async () => {
    try {
      await Promise.all(connections.map(close => close()));
    } finally {
      database.stop();
    }
  });
  const settings = databaseSettings(await database.ready());
  const admin = input => {
    const sql = workspaceDatabase(input);
    connections.push(() => sql.end());
    return sql;
  };
  const app = async input => {
    const connection = await connectWorkspace(input);
    connections.push(connection.close);
    return connection;
  };
  const sql = admin(settings);
  const fresh = async name => {
    await sql`create database ${sql(name)}`;
    return { ...settings, database: name };
  };
  const workspace = await app(settings);
  const author = workspace.forIdentity('local');
  const marker = 'Deputy’s private notes · ' + randomUUID();
  await author.createFeature('team', { name: 'Team', purpose: 'Find a repair', brief: marker });
  const { workspaceId } = await author.access();
  const sample = designStore().read('facilities-repairs', 'maintenance-log');
  const firstSave = {
    document: sample.document, checkpoint: 'First', requestId: randomUUID(), revision: null,
    source: { kind: 'library', feature: 'facilities-repairs', id: 'maintenance-log', revision: sample.revision },
  };
  const first = await author.save('team', 'repairs', firstSave);
  await sql`update aura_workspace.feature set brief = 'New brief' where id = 'team'`;
  await sql`update aura_workspace.revision set saved_at = '2025-11-01 04:05:06.123456+00'::timestamptz`;
  await sql`update aura_workspace.membership set identity = 'inspector' where identity = 'reviewer'`;
  const next = await author.save('team', 'repairs', {
    document: { ...first.document, name: 'Second' }, requestId: randomUUID(), revision: first.revision,
  });
  const restore = { requestId: randomUUID(), restoreFrom: first.revision, revision: next.revision };
  const last = await author.restore('team', 'repairs', restore);
  // A previous editor's work must be portable even when today's editor cannot read it.
  const historic = '{"version":9999,  "counter":9007199254740993, "value": 2.00}';
  await sql`update aura_workspace.revision set document = ${historic}::text::json, brief_revision = null,
    renderer = null where revision = ${next.revision}`;
  const backup = await exportWorkspace(settings);
  const history = await author.history('team', 'repairs');

  await t.test('a transaction committed mid-backup cannot split its grants and design data', async () => {
    validateBackup(backup);
    assert.ok(backup.includes(marker));
    assert.ok(!backup.includes(settings.password));
    // Hold up a later read until the exporter has taken its snapshot. Change
    // membership and feature together before releasing this table lock.
    let reading;
    await sql.begin(async tx => {
      await tx`lock table aura_workspace.feature in access exclusive mode`;
      reading = exportWorkspace(settings);
      for (let i = 0; ; i++) {
        const waiting = await tx`select 1 from pg_locks where relation = 'aura_workspace.feature'::regclass
          and mode = 'AccessShareLock' and not granted`;
        if (waiting.length) break;
        assert.ok(i < 250, 'The backup did not reach the locked table.');
        await delay(20);
      }
      await tx`update aura_workspace.feature set purpose = 'New purpose'`;
      await tx`delete from aura_workspace.membership where identity = 'inspector'`;
    });
    assert.equal(await reading === backup, true);
    assert.notEqual((await author.index())[0].purpose, 'Find a repair');
    await assert.rejects(workspace.forIdentity('inspector').access(), { status: 403 });
  });

  await t.test('concurrent restores allow one winner, preserve grants and retain retry identity', async () => {
    const target = await fresh('recovered');
    const rival = await Promise.allSettled([importWorkspace(target, backup), importWorkspace(target, backup)]);
    assert.equal(rival.filter(r => r.status === 'fulfilled').length, 1);
    assert.match(rival.find(r => r.status === 'rejected').reason.message, /empty local database/);
    const copy = await app(target);
    const writer = copy.forIdentity('local');
    const reader = copy.forIdentity('inspector');
    await assert.rejects(copy.forIdentity('reviewer').access(), { status: 403 });
    await assert.rejects(reader.restore('team', 'repairs', restore), { status: 403 });
    assert.deepEqual(await reader.access(), { workspaceId, identity: 'inspector', writable: false });
    assert.equal((await reader.index())[0].purpose, 'Find a repair');
    assert.deepEqual(await reader.history('team', 'repairs'), history);
    assert.deepEqual(await reader.read('team', 'repairs'), last);
    await assert.rejects(reader.read('team', 'repairs', next.revision), { status: 422 });
    assert.deepEqual(await writer.save('team', 'repairs', firstSave), first);
    assert.deepEqual(await writer.restore('team', 'repairs', restore), last);
    const check = admin(target);
    const [raw] = await check`select document::text from aura_workspace.revision where revision = ${next.revision}`;
    assert.equal(raw.document, historic);
    const [time] = await check`select extract(microseconds from saved_at)::int as us
      from aura_workspace.revision where revision = ${first.revision}`;
    assert.equal(time.us, 6123456);
    assert.equal((await check`select * from aura_workspace.brief_revision`).length, 2);
    assert.equal(await exportWorkspace(target) === backup, true);
    await assert.rejects(importWorkspace(target, backup), /empty local database/);
    assert.equal(await exportWorkspace(target) === backup, true);
  });

  await t.test('truncation, changed data, unknown formats and extra columns fail before import', async () => {
    for (const invalid of [
      backup.slice(0, -20), backup.replace(marker, 'Changed'),
      repack(backup, data => data.schema++),
      repack(backup, data => data.tables.membership[0].extra = marker),
      repack(backup, data => data.tables.revision[0].document = null),
      repack(backup, data => delete data.tables.revision[0].author),
      repack(backup, data => data.tables.other = []),
    ]) {
      assert.throws(() => validateBackup(invalid), error => error instanceof BackupError && !error.message.includes(marker));
    }
  });

  await t.test('a late constraint violation rolls back data, migration and access seeds', async () => {
    const target = await fresh('retry');
    const bad = repack(backup, data => data.tables.revision.at(-1).restored_from = randomUUID());
    await assert.rejects(importWorkspace(target, bad), error => error instanceof BackupError && !error.message.includes(marker));
    const check = admin(target);
    assert.equal((await check`select 1 from pg_namespace where nspname = 'aura_workspace'`).length, 0);
    await sql`delete from aura_workspace.membership`;
    const revoked = await exportWorkspace(settings);
    await importWorkspace(target, revoked);
    const copy = await app(target);
    for (const identity of ['local', 'reviewer']) await assert.rejects(copy.forIdentity(identity).access(), { status: 403 });
    assert.equal(await exportWorkspace(target) === revoked, true);
  });

  await t.test('all published document formats reopen from the same backup', async () => {
    const source = await fresh('gallery');
    const writer = (await app(source)).forIdentity('local');
    const library = designStore();
    const originals = [];
    for (const feature of library.index()) {
      await writer.createFeature(feature.id, { name: feature.name, purpose: 'Review designs', brief: 'Compare saved formats.' });
      for (const { id } of feature.designs) {
        const { document } = library.read(feature.id, id);
        const saved = await writer.save(feature.id, id, { document, requestId: randomUUID(), revision: null });
        originals.push({ feature: feature.id, id, saved });
      }
    }
    const target = await fresh('formats');
    await importWorkspace(target, await exportWorkspace(source));
    const reader = (await app(target)).forIdentity('reviewer');
    const versions = new Set();
    for (const { feature, id, saved } of originals) {
      const actual = await reader.read(feature, id);
      assert.deepEqual(actual, saved);
      versions.add(actual.document.version);
    }
    assert.deepEqual(versions, new Set([1, 2, 3, 4]));
  });

  await t.test('refuse other databases and unknown schema changes without migrating them', async () => {
    const other = await fresh('other');
    const check = admin(other);
    await check`create table unrelated (id int)`;
    await assert.rejects(importWorkspace(other, backup), /empty local database/);
    await assert.rejects(exportWorkspace(other), BackupError);
    assert.equal((await check`select 1 from pg_namespace where nspname = 'aura_workspace'`).length, 0);
    await sql`alter table aura_workspace.revision add column future text`;
    await assert.rejects(exportWorkspace(settings), /schema has changed/);
    await sql`insert into aura_workspace.migration values (4)`;
    await assert.rejects(exportWorkspace(settings), /workspace migrations/);
  });
});
