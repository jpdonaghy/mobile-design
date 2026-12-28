import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { designStore } from './design-store.mjs';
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
    port: Number(port),
    database: process.env.AURA_PG_DATABASE,
    username: process.env.AURA_PG_USER,
    password: process.env.AURA_PG_PASSWORD,
  };
  assert.ok(Object.values(config).every(Boolean), 'Provide explicit test database, user, password and port.');
  const feature = featureId();
  const connect = () => connectWorkspace(config);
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
