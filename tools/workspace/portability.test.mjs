import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { designStore } from '../design-store.mjs';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { localDatabase } from './local-database.mjs';
import { fixedReview } from './portability-review.mjs';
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
      repack(backup, data => data.version++),
      repack(backup, data => data.version = 1),
      repack(backup, data => data.schema = 3),
      repack(backup, data => { data.version = 1; data.schema = 3; }),
      repack(backup, data => { data.version = 2; data.schema = 4; }),
      repack(backup, data => delete data.tables.review_feedback),
      repack(backup, data => delete data.tables.proposal_decision),
      repack(backup, data => data.tables.membership[0].extra = marker),
      repack(backup, data => data.tables.revision[0].document = null),
      repack(backup, data => delete data.tables.revision[0].author),
      repack(backup, data => data.tables.other = []),
    ]) {
      assert.throws(() => validateBackup(invalid), error => error instanceof BackupError && !error.message.includes(marker));
    }
  });

  await t.test('a version 1 archive migrates to schema 7 without changing previous data', async () => {
    const first = repack(backup, data => {
      data.version = 1;
      data.schema = 3;
      delete data.tables.review;
      delete data.tables.review_side;
      delete data.tables.review_feedback;
      delete data.tables.proposal;
      delete data.tables.proposal_decision;
      delete data.tables.journey;
      delete data.tables.journey_comparison;
      delete data.tables.journey_feedback;
    });
    validateBackup(first);
    assert.throws(() => validateBackup(first.replace(marker, 'Changed')), BackupError);
    assert.throws(() => validateBackup(repack(first, data => delete data.tables.membership)), BackupError);
    const target = await fresh('legacy');
    await importWorkspace(target, first);
    const upgraded = await app(target);
    assert.deepEqual(await upgraded.forIdentity('inspector').history('team', 'repairs'), history);
    assert.deepEqual(await upgraded.forIdentity('local').reviews(), []);
    assert.equal(await exportWorkspace(target) === backup, true);
  });

  await t.test('version 3 archives retain proposals and upgrade without fabricating journeys', async () => {
    const third = repack(backup, data => {
      data.version = 3;
      data.schema = 5;
      delete data.tables.journey;
      delete data.tables.journey_comparison;
      delete data.tables.journey_feedback;
    });
    const target = await fresh('legacy_proposals');
    await importWorkspace(target, third);
    assert.equal(await exportWorkspace(target), backup);
  });

  await t.test('a pinned journey keeps its revision and expectations across retry, role change and restore', async () => {
    const source = await fresh('journeys');
    const connection = await app(source);
    const { feature } = await fixedReview(connection);
    const writer = connection.forIdentity('local'), reviewer = connection.forIdentity('reviewer');
    const design = 'repair-desk', head = await writer.read(feature, design);
    const { renderer } = await writer.previewRuntime();
    const page = head.document.layouts.phone.find(p => p.children?.some(a => a.label === 'Reopen repair'));
    const action = page.children.find(a => a.label === 'Reopen repair');
    const step = { actor: '', action: action.id, page: page.id, outcome: 'changed', offered: [], changes: [] };
    const id = randomUUID(), input = { title: 'Replay work', revision: head.revision, design, feature,
      layout: 'tablet', scale: 1.5, renderer, steps: [step] };
    await assert.rejects(reviewer.createJourney(id, input), { status: 403 });
    await assert.rejects(writer.createJourney(id, { ...input, steps: [{ ...step, action: 'missing' }] }), { status: 422 });
    await assert.rejects(writer.createJourney(id, { ...input, steps: [{ ...step, draft: 'private' }] }), { status: 422 });
    const before = await writer.createJourney(id, input);
    assert.deepEqual(await writer.createJourney(id, input), before);
    await assert.rejects(writer.createJourney(id, { ...input, title: 'Replaced' }), { status: 409 });
    await writer.save(feature, design, { revision: head.revision, requestId: randomUUID(),
      document: { ...head.document, name: 'Changed after recording' } });
    const archive = await exportWorkspace(source);
    const restored = await fresh('journey_copy');
    await importWorkspace(restored, archive);
    const reader = (await app(restored)).forIdentity('reviewer');
    assert.equal((await reader.journeys()).length, 1);
    assert.deepEqual(await reader.journey(id), before);
    assert.equal(await exportWorkspace(restored), archive);
  });

  await t.test('fixed alternatives, reviews, decision attribution and retry IDs survive a restore', async () => {
    const source = await fresh('reviews');
    const connection = await app(source);
    const { id, feature, markers, comment } = await fixedReview(connection);
    // Advance the live design beyond the version referenced in the review.
    const writer = connection.forIdentity('local');
    const head = await writer.read(feature, 'repair-desk');
    await writer.save(feature, 'repair-desk', {
      document: { ...head.document, name: 'Subsequent wording' }, requestId: randomUUID(), revision: head.revision,
    });
    const prior = await connection.forIdentity('reviewer').review(id);
    const archive = await exportWorkspace(source);
    const versionTwo = repack(archive, data => {
      data.version = 2;
      data.schema = 4;
      delete data.tables.proposal;
      delete data.tables.proposal_decision;
      delete data.tables.journey;
      delete data.tables.journey_comparison;
      delete data.tables.journey_feedback;
    });
    const earlier = await fresh('legacy_review');
    await importWorkspace(earlier, versionTwo);
    assert.equal(await exportWorkspace(earlier) === archive, true);
    for (const marker of markers) assert.ok(archive.includes(marker));
    assert.ok(!archive.includes(source.password));
    for (const invalid of [
      repack(archive, data => data.tables.review_side.pop()),
      repack(archive, data => data.tables.review_side[1].side = 0),
      repack(archive, data => data.tables.review[0].scale = 75),
      repack(archive, data => data.tables.review[0].renderer = null),
      repack(archive, data => data.tables.review_feedback[0].message = null),
    ]) assert.throws(() => validateBackup(invalid), BackupError);
    const target = await fresh('review_copy');
    for (const invalid of [
      repack(archive, data => data.tables.review_side[0].revision = randomUUID()),
      repack(archive, data => data.tables.review_feedback[0].review = randomUUID()),
    ]) await assert.rejects(importWorkspace(target, invalid), error =>
      error instanceof BackupError && !markers.some(marker => error.message.includes(marker)));
    await importWorkspace(target, archive);
    const copy = await app(target);
    const reviewer = copy.forIdentity('reviewer');
    assert.deepEqual(await reviewer.review(id), prior);
    await reviewer.feedback(id, comment);
    assert.equal(await exportWorkspace(target) === archive, true);
    await assert.rejects(copy.forIdentity('visitor').review(id), { status: 403 });
    await assert.rejects(reviewer.feedback(id, {
      requestId: randomUUID(), side: 0, kind: 'approve', text: 'Looks good.',
    }), { status: 403 });

    // Revoking a reviewer does not remove the attribution on their comment.
    const access = admin(source);
    await access`delete from aura_workspace.membership where identity = 'reviewer'`;
    const revoked = await fresh('revoked');
    await importWorkspace(revoked, await exportWorkspace(source));
    const restricted = await app(revoked);
    await assert.rejects(restricted.forIdentity('reviewer').review(id), { status: 403 });
    assert.deepEqual(await restricted.forIdentity('local').review(id), await writer.review(id));

    // A lost side in the source database must also stop backup.
    await access`delete from aura_workspace.review_feedback where review = ${id} and side = 0`;
    await access`delete from aura_workspace.review_side where review = ${id} and side = 0`;
    await assert.rejects(exportWorkspace(source), /Incomplete review/);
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
    await sql`insert into aura_workspace.migration select max(version) + 1 from aura_workspace.migration`;
    await assert.rejects(exportWorkspace(settings), /workspace migrations/);
  });
});
