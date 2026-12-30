import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import postgres from 'postgres';
import { designStore } from './design-store.mjs';
import { rendererId } from './renderer.ts';
import { connectWorkspace } from './workspace-store.ts';
import { deserialize, serialize, format, limit } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { listDraft } from '../site/lib/playground/table-setup.ts';
import { checkDesign } from '../site/lib/playground/checks.ts';

// Only opt into a disposable local database. Never infer a test target from the normal workspace port.
const port = process.env.AURA_TEST_PG_PORT;
const library = designStore();
const brief = {
  name: 'Library loans',
  purpose: 'Return borrowed books.',
  brief: 'Find a reader’s book.\nKeep the return date when the title changes.',
};
const featureId = () => 'test-' + randomUUID();
const write = (document, revision = null) => ({ document, revision, requestId: randomUUID() });
const restore = (revision, restoreFrom) => ({ revision, restoreFrom, requestId: randomUUID() });

function loans() {
  const { design, table } = listDraft(withDuo(blank('document'), 'document'), randomUUID);
  const [title, detail, status] = table.fields;
  table.rows[0] = { [title.id]: 'A reader’s guide', [detail.id]: '13 May', [status.id]: 'On loan' };
  return serialize('Loans', design, [], []);
}

test('local PostgreSQL workspace', {
  skip: port ? false : 'Set AURA_TEST_PG_PORT for a disposable local database.',
}, async (t) => {
  const config = {
    host: '127.0.0.1',
    port: Number(port),
    database: process.env.AURA_PG_DATABASE,
    username: process.env.AURA_PG_USER,
    password: process.env.AURA_PG_PASSWORD,
  };
  assert.ok(Object.values(config).every(Boolean), 'Provide explicit test database, user, password and port.');
  const feature = featureId();
  const connect = async (identity = 'local') => {
    const connection = await connectWorkspace(config);
    return { ...connection.forIdentity(identity), close: connection.close };
  };
  const revisions = new Map();
  await t.test('create an empty feature, preserve all four design formats and isolate drafts', async (t) => {
    const store = await connect();
    t.after(() => store.close());
    await store.createFeature(feature, brief);
    await assert.rejects(store.createFeature(feature, brief), { status: 409 });
    const files = [
      loans(),
      library.read('schedule', 'cover').document,
      library.read('facilities-repairs', 'maintenance-log').document,
      library.read('equipment-reservations', 'workshop-desk').document,
    ];
    for (const doc of files) {
      const id = 'v' + doc.version;
      const { revision } = await store.save(feature, id, write(doc));
      assert.ok(revision);
      revisions.set(id, { revision, doc });
    }
    assert.equal(revisions.size, 4);
    assert.ok(!library.index().some((f) => f.id === feature));
  });

  await t.test('a new connection reopens the brief and every design without a spurious dirty edit', async (t) => {
    const store = await connect();
    t.after(() => store.close());
    const folder = (await store.index()).find((f) => f.id === feature);
    for (const [key, value] of Object.entries(brief)) assert.equal(folder[key], value);
    assert.deepEqual(folder.designs.map((d) => d.id).sort(), [...revisions.keys()]);
    for (const [id, { revision, doc }] of revisions) {
      const file = await store.read(feature, id);
      assert.equal(file.revision, revision);
      assert.deepEqual(file.document, doc);
      const { design, parts, scenarios } = deserialize(file.document);
      // The editor compares the serialised strings, including the key order.
      assert.equal(format(serialize(doc.name, design, parts, scenarios)), format(file.document));
    }
  });

  const store = await connect();
  t.after(() => store.close());
  await t.test('an unrelated identity cannot discover a feature, open a design, copy or replay a save', async t => {
    const connection = await connectWorkspace(config);
    t.after(() => connection.close());
    const body = write(loans());
    const saved = await store.save(feature, 'private', body);
    const source = { kind: 'workspace', feature, id: 'private', revision: saved.revision };
    const denied = { status: 403 };
    for (const id of [undefined, '', 'Local', 'local ', 'visitor']) {
      const stranger = connection.forIdentity(id);
      await assert.rejects(stranger.access(), denied);
      await assert.rejects(stranger.index(), denied);
      await assert.rejects(stranger.read(feature, 'private'), denied);
      await assert.rejects(stranger.read(feature, 'private', saved.revision), denied);
      await assert.rejects(stranger.history(feature, 'private'), denied);
      await assert.rejects(stranger.restore(feature, 'private', restore(randomUUID(), saved.revision)), denied);
      await assert.rejects(stranger.read(featureId(), 'absent'), denied);
      await assert.rejects(stranger.createFeature(feature, brief), denied);
      await assert.rejects(stranger.save(feature, 'private', body), denied);
      await assert.rejects(stranger.save(feature, 'copied', { ...write(loans()), source, identity: 'local' }), denied);
    }
    const reviewer = connection.forIdentity('reviewer');
    const { workspaceId } = await store.access();
    assert.deepEqual(await store.access(), { workspaceId, identity: 'local', writable: true });
    assert.deepEqual(await reviewer.access(), { workspaceId, identity: 'reviewer', writable: false });
    assert.equal((await reviewer.index()).find(f => f.id === feature).brief, brief.brief);
    assert.deepEqual(await reviewer.read(feature, 'private'), saved);
    await assert.rejects(reviewer.createFeature(featureId(), { ...brief, identity: 'local' }), denied);
    await assert.rejects(reviewer.save(feature, 'private', body), denied);
    await assert.rejects(reviewer.save(feature, 'private', {
      ...write(loans(), saved.revision), writable: true, author: 'local',
    }), denied);
    await assert.rejects(reviewer.save(feature, 'copied', { ...write(loans()), source }), denied);
    await assert.rejects(store.read(feature, 'copied'), { status: 404 });
    assert.deepEqual(await store.read(feature, 'private'), saved);
  });

  await t.test('migrating 1B preserves its revision, original author and retry and enforces later revocation', async () => {
    // Build an actual 1B workspace in a separate database inside the disposable test cluster.
    const cluster = postgres(config);
    const database = 'upgrade_' + randomUUID().replaceAll('-', '');
    await cluster`create database ${cluster(database)}`;
    const target = { ...config, database };
    const sql = postgres(target);
    let connection;
    try {
      await sql`create schema aura_workspace`;
      await sql`create table aura_workspace.migration (version integer primary key)`;
      await sql.unsafe(readFileSync(new URL('./workspace/001.sql', import.meta.url), 'utf8')).simple();
      await sql`insert into aura_workspace.migration values (1)`;
      const revision = randomUUID();
      const body = write(loans());
      const document = format(body.document);
      const digest = createHash('sha256').update(JSON.stringify([feature, 'legacy', null, null, document])).digest('hex');
      await sql`insert into aura_workspace.feature values (${feature}, ${brief.name}, ${brief.purpose}, ${brief.brief})`;
      await sql`insert into aura_workspace.revision
        (feature, design, name, number, revision, request_id, request_digest, author, document)
        values (${feature}, 'legacy', ${body.document.name}, 1, ${revision}, ${body.requestId}, ${digest},
          'local', ${document}::text::json)`;
      connection = await connectWorkspace(target);
      const author = connection.forIdentity('local');
      const { workspaceId } = await author.access();
      assert.ok(workspaceId);
      assert.notEqual(workspaceId, (await store.access()).workspaceId);
      assert.equal((await author.index())[0].brief, brief.brief);
      assert.deepEqual((await author.read(feature, 'legacy')).document, body.document);
      assert.equal((await author.save(feature, 'legacy', body)).revision, revision);
      const [legacy] = await author.history(feature, 'legacy');
      assert.equal(legacy.revision, revision);
      assert.equal(legacy.checkpoint, null);
      assert.equal(legacy.restoredFrom, null);
      assert.equal(legacy.briefRevision, null);
      assert.equal(legacy.renderer, null);
      const peer = connection.forIdentity('peer');
      await assert.rejects(peer.access(), { status: 403 });
      await sql`insert into aura_workspace.membership values (${workspaceId}, 'peer', 'author')`;
      await assert.rejects(peer.save(feature, 'legacy', body), { status: 409 });
      const attempt = { ...write(loans(), revision), author: 'local' };
      const next = await peer.save(feature, 'legacy', attempt);
      const history = await sql`select author from aura_workspace.revision order by number`;
      assert.deepEqual(history.map(row => row.author), ['local', 'peer']);
      const bringBack = restore(next.revision, revision);
      const restored = await author.restore(feature, 'legacy', bringBack);
      assert.deepEqual(restored.document, body.document);
      await assert.rejects(peer.restore(feature, 'legacy', bringBack), { status: 409 });
      assert.deepEqual((await peer.history(feature, 'legacy')).map(row => row.author), ['local', 'peer', 'local']);
      await sql`update aura_workspace.membership set member_role = 'reviewer' where identity = 'peer'`;
      await assert.rejects(peer.save(feature, 'legacy', attempt), { status: 403 });
      await assert.rejects(peer.restore(feature, 'legacy', restore(restored.revision, revision)), { status: 403 });
      assert.equal((await peer.read(feature, 'legacy')).revision, restored.revision);
      assert.equal((await peer.read(feature, 'legacy', next.revision)).revision, next.revision);
      await sql`delete from aura_workspace.membership where identity = 'local'`;
      await assert.rejects(author.index(), { status: 403 });
      await assert.rejects(author.read(feature, 'legacy'), { status: 403 });
      await assert.rejects(author.history(feature, 'legacy'), { status: 403 });
      await assert.rejects(author.restore(feature, 'legacy', bringBack), { status: 403 });
      await assert.rejects(author.save(feature, 'legacy', body), { status: 403 });
      await connection.close();
      connection = await connectWorkspace(target);
      await assert.rejects(connection.forIdentity('local').access(), { status: 403 });
      assert.equal((await connection.forIdentity('reviewer').access()).workspaceId, workspaceId);
      assert.deepEqual((await connection.forIdentity('reviewer').history(feature, 'legacy')).at(-1), legacy);
    } finally {
      await connection?.close();
      await sql.end();
      await cluster`drop database ${cluster(database)}`;
      await cluster.end();
    }
  });

  await t.test('invalid input cannot reserve a name, overwrite a good design or leave a partial save', async () => {
    const missing = featureId();
    await assert.rejects(store.createFeature(missing, { ...brief, brief: '   ' }), { status: 400 });
    await assert.rejects(store.save(missing, 'held', write(loans())), { status: 404 });
    const good = await store.save(feature, 'held', write(loans()));
    const bad = loans();
    bad.layouts.split[0].id = bad.layouts.phone[0].id;
    await assert.rejects(store.save(feature, 'held', write(bad, good.revision)), { status: 400 });
    await assert.rejects(store.save(feature, 'missing', write(bad)), { status: 400 });
    for (const name of ['Loan\0desk', 'Loan\ud800']) {
      await assert.rejects(store.save(feature, 'missing', write({ ...loans(), name })), { status: 400 });
    }
    await assert.rejects(store.read(feature, 'missing'), { status: 404 });
    const large = loans();
    large.layouts.phone[0].label = '🌿'.repeat(limit / 4);
    assert.ok(format(large).length < limit && Buffer.byteLength(format(large)) > limit);
    await assert.rejects(store.save(feature, 'held', write(large, good.revision)), { status: 413 });
    assert.deepEqual(await store.read(feature, 'held'), good);
  });

  await t.test('an incomplete approval remains editable with the same finding after save', async () => {
    const doc = library.read('equipment-reservations', 'workshop-desk').document;
    const home = doc.layouts.phone[0];
    home.children = home.children.filter((child) => child.type !== 'button');
    const issue = checkDesign(deserialize(doc).design).find((f) => f.key === 'reviewQueue');
    assert.ok(issue);
    await store.save(feature, 'incomplete', write(doc));
    const file = await store.read(feature, 'incomplete');
    assert.deepEqual(file.document, doc);
    assert.ok(file.findings.some((f) => f.id === issue.id && f.key === issue.key && f.message === issue.message));
  });

  await t.test('domain provenance follows a checked import across features', async () => {
    const { document, revision } = library.read('schedule', 'requests');
    const source = { kind: 'library', feature: 'schedule', id: 'requests', revision };
    await store.save(feature, 'linked', { ...write(document), source });
    const linked = await store.read(feature, 'linked');
    assert.equal(linked.domain, 'schedule');
    assert.deepEqual(linked.findings, []);
    const copy = featureId();
    await store.createFeature(copy, brief);
    await store.save(copy, 'fork', {
      ...write(document),
      source: { kind: 'workspace', feature, id: 'linked', revision: linked.revision },
    });
    const fork = await store.read(copy, 'fork');
    assert.equal(fork.domain, linked.domain);
    assert.deepEqual(fork.findings, linked.findings);
    await store.save(copy, 'unlinked', write(document));
    assert.ok((await store.read(copy, 'unlinked')).findings.some((f) => f.key === 'domain'));
  });

  await t.test('independent connections cannot silently overwrite each other or duplicate a retry', async (t) => {
    const peer = await connect();
    t.after(() => peer.close());
    const first = write(loans());
    const save = (client, body) => client.save(feature, 'race', body);
    const start = await save(store, first);
    assert.equal((await save(peer, first)).revision, start.revision);
    await assert.rejects(save(peer, { ...first, document: { ...first.document, name: 'Changed' } }), { status: 409 });
    await assert.rejects(save(peer, write(first.document)), { status: 409 });
    const edits = ['Mine', 'Theirs'].map((name) => write({ ...first.document, name }, start.revision));
    const results = await Promise.allSettled([save(store, edits[0]), save(peer, edits[1])]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(results.find((r) => r.status === 'rejected').reason.status, 409);
    const winner = results.findIndex((r) => r.status === 'fulfilled');
    const current = await peer.read(feature, 'race');
    assert.deepEqual(current.document, edits[winner].document);
    assert.notEqual(current.revision, start.revision);
    assert.equal((await save(store, edits[winner])).revision, current.revision);
    assert.equal((await store.read(feature, 'race')).revision, current.revision);
    assert.deepEqual((await peer.history(feature, 'race')).map(r => r.revision), [current.revision, start.revision]);
  });

  await t.test('restoring a named checkpoint appends the exact design and keeps all intervening work', async t => {
    const reviewer = await connect('reviewer');
    t.after(() => reviewer.close());
    const id = 'checkpoints';
    const initial = library.read('schedule', 'requests');
    const source = { kind: 'library', feature: 'schedule', id: 'requests', revision: initial.revision };
    const first = { ...write(initial.document), source, checkpoint: '  Ready for review  ' };
    const seed = await store.save(feature, id, first);
    const retry = await store.save(feature, id, { ...first, checkpoint: first.checkpoint.trim() });
    assert.deepEqual(retry, seed);
    await assert.rejects(store.save(feature, id, { ...first, checkpoint: 'Different' }), { status: 409 });
    const draft = structuredClone(seed.document);
    draft.name = 'Edited after review';
    draft.layouts.phone[0].label = 'A different screen name';
    const second = await store.save(feature, id, write(draft, seed.revision));
    const request = restore(second.revision, seed.revision);
    await assert.rejects(reviewer.restore(feature, id, request), { status: 403 });
    const restored = await store.restore(feature, id, request);
    assert.notEqual(restored.revision, seed.revision);
    assert.notEqual(restored.revision, second.revision);
    assert.deepEqual(restored, { ...seed, revision: restored.revision });
    assert.equal(format(restored.document), format(initial.document));
    assert.deepEqual(await reviewer.read(feature, id), restored);
    assert.deepEqual(await reviewer.read(feature, id, seed.revision), seed);
    assert.deepEqual(await reviewer.read(feature, id, second.revision), second);
    const versions = await reviewer.history(feature, id);
    assert.deepEqual(versions.map(r => r.number), [3, 2, 1]);
    assert.deepEqual(versions.map(r => r.revision), [restored.revision, second.revision, seed.revision]);
    assert.deepEqual(versions.map(r => r.restoredFrom), [seed.revision, null, null]);
    assert.deepEqual(versions.map(r => r.checkpoint), [null, null, first.checkpoint.trim()]);
    assert.deepEqual(versions.map(r => r.name), [seed.document.name, draft.name, seed.document.name]);
    const bundle = 'site/public/flutter/main.dart.js';
    const renderer = existsSync(bundle) ? rendererId('site/public/flutter') : null;
    for (const row of versions) {
      assert.deepEqual(Object.keys(row).sort(), ['author', 'briefRevision', 'checkpoint', 'name', 'number',
        'renderer', 'restoredFrom', 'revision', 'savedAt']);
      assert.equal(row.author, 'local');
      assert.equal(row.savedAt, new Date(row.savedAt).toISOString());
      assert.equal(row.renderer, renderer);
      assert.match(row.briefRevision, /^[0-9a-f]{64}$/);
      assert.equal(row.briefRevision, versions[0].briefRevision);
    }
    const sql = postgres(config);
    t.after(() => sql.end());
    const rows = await sql`select name, purpose, brief from aura_workspace.brief_revision
      where feature = ${feature} and revision = ${versions[0].briefRevision}`;
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], brief);
    const next = await store.save(feature, id, write(draft, restored.revision));
    const peer = await connect();
    t.after(() => peer.close());
    // Simulate a lost restore reply followed by a later edit and a reconnect.
    assert.deepEqual(await peer.restore(feature, id, request), restored);
    assert.deepEqual(await peer.read(feature, id), next);
    assert.deepEqual((await peer.history(feature, id)).slice(1), versions);
  });

  await t.test('history and restore reject foreign revisions, malformed checkpoints and supplied snapshots', async () => {
    const id = 'wrong-scope';
    for (const checkpoint of ['', ' ', 'x'.repeat(81), 'x\0', '\ud800', 0, null, {}]) {
      await assert.rejects(store.save(feature, id, { ...write(loans()), checkpoint }), { status: 400 });
    }
    await assert.rejects(store.history(feature, id), { status: 404 });
    const first = await store.save(feature, id, write(loans()));
    const edit = write({ ...first.document, name: 'Latest' }, first.revision);
    const latest = await store.save(feature, id, edit);
    const other = featureId();
    await store.createFeature(other, brief);
    const foreignFeature = await store.save(other, id, write(loans()));
    const foreignDesign = await store.save(feature, 'neighbour', write(loans()));
    for (const revision of [foreignFeature.revision, foreignDesign.revision, randomUUID()]) {
      await assert.rejects(store.read(feature, id, revision), { status: 404 });
      await assert.rejects(store.restore(feature, id, restore(latest.revision, revision)), { status: 404 });
    }
    for (const revision of [null, '', 1, '1234', [first.revision]]) {
      await assert.rejects(store.read(feature, id, revision), { status: 400 });
      await assert.rejects(store.restore(feature, id, restore(latest.revision, revision)), { status: 400 });
      await assert.rejects(store.restore(feature, id, restore(revision, first.revision)), { status: 400 });
    }
    const request = restore(latest.revision, first.revision);
    await assert.rejects(store.restore(feature, id, { ...request, document: loans() }), { status: 400 });
    await assert.rejects(store.restore(feature, id, { ...request, requestId: edit.requestId }), { status: 409 });
    await assert.rejects(store.restore(feature, id, restore(latest.revision, latest.revision)), { status: 409 });
    await assert.rejects(store.restore(feature, id, restore(first.revision, latest.revision)), { status: 409 });
    assert.equal((await store.history(feature, id)).length, 2);
    assert.deepEqual(await store.read(feature, id), latest);
  });

  await t.test('a save racing a restore has one winner and duplicate restores append exactly once', async t => {
    const peer = await connect();
    t.after(() => peer.close());
    const id = 'restore-race';
    const seed = await store.save(feature, id, write(loans()));
    const current = await store.save(feature, id, write({ ...seed.document, name: 'Original' }, seed.revision));
    const request = restore(current.revision, seed.revision);
    const competing = write({ ...seed.document, name: 'Concurrent edit' }, current.revision);
    const race = await Promise.allSettled([
      store.restore(feature, id, request), peer.save(feature, id, competing),
    ]);
    const winners = race.filter(r => r.status === 'fulfilled');
    assert.equal(winners.length, 1);
    assert.equal(race.find(r => r.status === 'rejected').reason.status, 409);
    const latest = winners[0].value;
    assert.deepEqual(await store.read(feature, id), latest);
    const again = restore(latest.revision, current.revision);
    const [one, two] = await Promise.all([
      store.restore(feature, id, again), peer.restore(feature, id, again),
    ]);
    assert.deepEqual(one, two);
    assert.deepEqual(one.document, current.document);
    assert.deepEqual((await peer.history(feature, id)).map(r => r.revision),
      [one.revision, latest.revision, current.revision, seed.revision]);
    await assert.rejects(store.restore(feature, id, { ...again, restoreFrom: seed.revision }), { status: 409 });
  });

  await t.test('an incompatible earlier format stays in history without replacing the current design', async t => {
    const sql = postgres(config);
    t.after(() => sql.end());
    const id = 'incompatible';
    const revision = randomUUID();
    const legacy = format({ ...loans(), version: 0 });
    await sql`insert into aura_workspace.revision
      (feature, design, name, number, revision, request_id, request_digest, author, document)
      values (${feature}, ${id}, 'Loans', 1, ${revision}, ${randomUUID()}, 'legacy', 'local', ${legacy}::text::json)`;
    const head = await store.save(feature, id, write(loans(), revision));
    await assert.rejects(store.read(feature, id, revision), { status: 422 });
    await assert.rejects(store.restore(feature, id, restore(head.revision, revision)), { status: 422 });
    assert.deepEqual(await store.read(feature, id), head);
    assert.deepEqual((await store.history(feature, id)).map(r => r.revision), [head.revision, revision]);
  });

  await t.test('copies keep their source revision and a stale tab can fork from its own known revision', async () => {
    const original = library.read('facilities-repairs', 'repair-desk');
    const source = { kind: 'library', feature: 'facilities-repairs', id: 'repair-desk', revision: original.revision };
    const id = 'copy';
    await assert.rejects(store.save(feature, id, {
      ...write(original.document), source: { ...source, note: 'Private text' },
    }), { status: 400 });
    await assert.rejects(store.save(feature, id, {
      ...write(original.document), source: { ...source, revision: '0'.repeat(64) },
    }), { status: 409 });
    await store.save(feature, id, { ...write(original.document), source });
    const seed = await store.read(feature, id);
    assert.deepEqual(seed.source, source);
    const fork = featureId();
    await store.createFeature(fork, brief);
    const from = { kind: 'workspace', feature, id, revision: seed.revision };
    await store.save(fork, id, { ...write(seed.document), source: from });
    await store.save(feature, id, write({ ...seed.document, name: 'Revised' }, seed.revision));
    const copy = await store.read(fork, id);
    assert.deepEqual(copy.source, from);
    assert.deepEqual(copy.document, original.document);
    assert.deepEqual((await store.read(feature, id)).source, source);
    assert.deepEqual(library.read(source.feature, source.id), original);
    const rescued = { ...seed.document, name: 'Edits from the other tab' };
    await store.save(fork, 'rescued', { ...write(rescued), source: from });
    assert.deepEqual((await store.read(fork, 'rescued')).source, from);
    assert.equal((await store.read(feature, id)).document.name, 'Revised');
    await assert.rejects(store.save(fork, 'stale', {
      ...write(seed.document), source: { ...from, revision: randomUUID() },
    }), { status: 409 });
    await assert.rejects(store.save(fork, 'unknown', {
      ...write(seed.document), source: { ...from, feature: featureId() },
    }), { status: 404 });
    assert.deepEqual((await store.index()).find((f) => f.id === fork).designs.map((d) => d.id), [id, 'rescued']);
  });
});
