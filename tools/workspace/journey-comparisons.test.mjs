import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { editData } from '../../site/lib/playground/data-operations.ts';
import { serialize } from '../../site/lib/playground/document.ts';
import { blank, withDuo } from '../../site/lib/playground/examples.ts';
import { buildFlow } from '../../site/lib/playground/journey.ts';
import { entries } from '../../site/lib/playground/model.ts';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { localDatabase } from './local-database.mjs';
import { BackupError, exportWorkspace, importWorkspace, validateBackup } from './portability.ts';
import { databaseSettings } from './settings.mjs';

// Two independent Guided designs. Resolve the controls and history bindings
// from each actual tree. The browser exercise records the full interactions.
async function record(author, feature, design, layout, renderer) {
  const data = editData(withDuo(blank('document'), 'document'), randomUUID, true);
  data.draft.roles = ['Employee', 'Manager', 'Finance'].map(name => ({ id: name.toLowerCase(), name }));
  const table = randomUUID();
  data.draft.tables.push({ id: table, name: 'Claims', rows: [], fields: [
    { id: 'date', name: 'Date', type: 'date' },
    { id: 'category', name: 'Category', type: 'text' },
    { id: 'amount', name: 'Amount', type: 'number' },
    { id: 'distance', name: 'Distance', type: 'number' },
    { id: 'status', name: 'Status', type: 'text' },
  ] });
  let d = data.commit();
  const home = d.layers[0].id;
  const flow = (target, task, options) => {
    d = buildFlow(d, target, task, options, randomUUID);
    return d.selected;
  };
  const phone = layout === 'phone';
  const list = flow(home, 'list', { label: 'Claims', table, title: 'category', fields: ['amount', 'status'] });
  const page = flow(list, 'detail', { label: 'Claim', title: 'category', fields: ['amount', 'date', 'distance'], beside: !phone });
  const form = { table, fields: ['date', 'category', 'amount', 'distance'], conditionalField: 'distance',
    conditionalOn: 'category', conditionalMatches: 'Mileage', required: true, availableTo: 'employee', toast: 'Saved' };
  const add = flow(home, 'create', { ...form, label: phone ? 'Add claim' : 'New expense' });
  flow(page, 'edit', { ...form, label: 'Correct', allowField: 'status', allowMatches: 'Returned' });
  const submit = flow(page, 'approval', { label: phone ? 'Submit' : 'Send to manager', title: 'category',
    property: 'status', initialValue: 'Draft', matches: 'Draft|Returned', setValue: 'Pending', toast: 'Submitted',
    availableTo: 'employee', reviewer: 'manager', fields: ['amount'], queue: 'Manager queue',
    approve: 'Approved', decline: 'Returned', reasonLabel: 'Reason', secondReviewer: 'finance',
    secondQueue: 'Finance queue', secondWaiting: 'With Finance', routeField: 'amount', routeOperator: 'gt', routeValue: '500' });
  const document = serialize('Claims ' + design, d, [], []);
  const { revision } = await author.save(feature, design, { document, requestId: randomUUID(), revision: null });
  const nodes = entries(d.layers);
  const get = id => nodes.find(e => e.item.id === id);
  const forward = get(get(submit).item.routeAction), approve = get(forward.item.approvalAction);
  const row = 'preview:0';
  const changes = status => [{ table, row, cells: { category: 'Mileage', date: '2026-12-12', distance: '12', amount: '501', status } }];
  const history = (entry, actor, index) => {
    const { item } = entry;
    return { table: item.historyTable, row: 'preview:' + index, cells: {
      [item.historyParent]: row, [item.historyResult]: item.setValue, [item.historyReason]: '', [item.historyActor]: actor,
    } };
  };
  const step = (action, actor, page, outcome, changes) => ({ action, actor, page, outcome, changes, row, offered: [] });
  const manager = history(forward, 'Manager', 0);
  const steps = [
    step(add, 'employee', home, 'saved', changes('Draft')),
    step(submit, 'employee', page, 'changed', changes('Pending')),
    step(forward.item.id, 'manager', forward.parents[0].id, 'changed', [...changes('With Finance'), manager]),
    step(approve.item.id, 'finance', approve.parents[0].id, 'changed', [...changes('Approved'), manager, history(approve, 'Finance', 1)]),
  ];
  if (!phone) {
    const distance = nodes.find(e => e.parents[0]?.id === add && e.item.writeField === 'distance');
    steps.unshift({ action: add, actor: 'employee', page: add, outcome: 'invalid', changes: [], offered: [],
      issues: [{ field: distance.item.id, rule: 'required' }] });
  }
  const id = randomUUID();
  const input = { title: 'Expense approval', feature, design, revision, layout, scale: phone ? 1 : 1.5, renderer, steps };
  if (phone) return author.createJourney(id, input);
  const expectation = { action: forward.item.id, outcome: 'changed', write: { field: 'status', value: 'With Finance' },
    at: { field: 'amount', value: '501' } };
  const planned = { ...input, expectations: [expectation] };
  const journey = await author.createJourney(id, planned);
  assert.deepEqual(journey.steps, steps);
  assert.deepEqual(journey.expectations, planned.expectations);
  assert.deepEqual(await author.createJourney(id, planned), journey);
  await assert.rejects(author.createJourney(id, input), { status: 409 });
  await assert.rejects(author.createJourney(id, { ...planned, expectations: [{ ...expectation,
    write: { field: 'status', value: 'Approved' } }] }), { status: 409 });
  return journey;
}

function repack(text, mutate) {
  const { data } = JSON.parse(text);
  mutate(data);
  const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return JSON.stringify({ data, sha256 }) + '\n';
}

test('local journey comparisons keep independent recordings and step feedback', async t => {
  const database = localDatabase(randomUUID());
  const runtime = mkdtempSync(join(tmpdir(), 'aura-comparison-'));
  const connections = [];
  let server, sql;
  t.after(async () => {
    try {
      await Promise.all([server?.stop(), sql?.end(), ...connections.map(c => c.close())]);
    } finally {
      database.stop();
      rmSync(runtime, { force: true, recursive: true });
    }
  });
  const writer = randomUUID(), reader = randomUUID();
  Object.assign(process.env, await database.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: writer, AURA_WORKSPACE_REVIEWER_KEY: reader,
    AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_RUNTIME: runtime, AURA_WORKSPACE_CLIENTS: '',
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  const settings = databaseSettings();
  sql = workspaceDatabase(settings);
  const workspace = await connectWorkspace(settings);
  connections.push(workspace);
  const author = workspace.forIdentity('local'), reviewer = workspace.forIdentity('reviewer');
  const { workspaceId } = await author.access();
  await sql`insert into aura_workspace.membership (workspace_id, identity, member_role)
    values (${workspaceId}, 'peer', 'author')`;
  const peer = workspace.forIdentity('peer');
  const { renderer } = await author.previewRuntime();
  const brief = { name: 'Claims', purpose: 'Compare submission flows',
    brief: 'Employees submit dated, categorised expenses. Mileage needs distance. Managers review all claims. Above $500 also needs Finance. Require a reason to return and keep history on correction.' };
  for (const feature of ['expenses', 'other']) await author.createFeature(feature, brief);
  const a = await record(author, 'expenses', 'first', 'phone', renderer);
  const b = await record(author, 'expenses', 'second', 'tablet', renderer);
  const other = await record(author, 'other', 'first', 'phone', renderer);
  const id = randomUUID(), pair = { title: 'Which submission?', journeys: [a.id, b.id] };
  // Deliberately review each recording with different display settings.
  const feedback = (side, step, kind = 'comment', seen = 0) => ({ requestId: randomUUID(), side, step, kind,
    ...(kind === 'comment' ? {} : { seen }),
    layout: side ? 'phone' : 'tablet', scale: side ? 1 : 1.5, text: 'Clear next step' });
  const note = feedback(1, 5);
  const before = await exportWorkspace(settings);
  const pinned = await author.createComparison(id, pair);
  await t.test('pin both whole recordings and preserve order and identity across retries', async () => {
    assert.deepEqual(pinned.sides, [a, b]);
    assert.notEqual(a.steps[0].action, b.steps[0].action);
    assert.deepEqual(await reviewer.comparison(id), pinned);
    assert.deepEqual(await author.createComparison(id.toUpperCase(), { ...pair, journeys: [a.id.toUpperCase(), b.id] }), pinned);
    assert.equal((await reviewer.journeys()).find(j => j.id === a.id).number, 1);
    const { sides, feedback, ...summary } = pinned;
    assert.deepEqual(await reviewer.comparisons(), [summary]);
    assert.deepEqual((await reviewer.directory()).comparisons, [{ ...summary, decisions: [null, null] }]);
    await assert.rejects(author.createComparison(id, { ...pair, journeys: [b.id, a.id] }), { status: 409 });
    await assert.rejects(author.createComparison(id, { ...pair, title: 'Overwrite' }), { status: 409 });
    await assert.rejects(peer.createComparison(id, pair), { status: 409 });
    await assert.rejects(reviewer.createComparison(id, pair), { status: 403 });
    for (const input of [null, { ...pair, journeys: [a.id] }, { ...pair, journeys: [a.id, a.id.toUpperCase()] },
      { ...pair, title: ' ' }, { ...pair, sides: [a, b] }, { ...pair, author: 'spoofed' }, { ...pair, renderer }])
      await assert.rejects(author.createComparison(randomUUID(), input), { status: 400 });
    await assert.rejects(author.createComparison(randomUUID(), { ...pair, journeys: [a.id, other.id] }), { status: 422 });
    await assert.rejects(author.createComparison(randomUUID(), { ...pair, journeys: [a.id, randomUUID()] }), { status: 404 });
    assert.equal((await author.comparisons()).length, 1);
    const next = await author.save(a.feature, a.design, { document: { ...a.document, name: 'Updated' },
      revision: a.revision, requestId: randomUUID() });
    await author.restore(a.feature, a.design, { revision: next.revision, restoreFrom: a.revision, requestId: randomUUID() });
    assert.deepEqual(await reviewer.comparison(id), pinned);
  });

  await t.test('resolve each original player on open, create, feedback and retry', async () => {
    await sql`update aura_workspace.journey set renderer = 'missing' where id = ${b.id}`;
    try {
      await assert.rejects(reviewer.comparison(id), { status: 409 });
      await assert.rejects(author.createComparison(id, pair), { status: 409 });
      await assert.rejects(author.createComparison(randomUUID(), pair), { status: 409 });
      await assert.rejects(reviewer.comparisonFeedback(id, note), { status: 409 });
    } finally {
      await sql`update aura_workspace.journey set renderer = ${b.renderer} where id = ${b.id}`;
    }
    assert.deepEqual(await reviewer.comparison(id), pinned);
    assert.equal((await author.comparisons()).length, 1);
  });

  await t.test('check step bounds on the original side and apply a single final choice under contention', async () => {
    for (const change of [{ side: 0 }, { side: 2 }, { step: 0 }, { step: -1 }, { step: '1' }, { step: 1.5 },
      { layout: undefined }, { layout: 'desktop' }, { scale: undefined }, { scale: '1.5' }, { scale: 1.2 },
      { step: 6 }, { step: undefined }, { text: ' ' }, { author: 'someone' }, { action: a.steps[0].action }])
      await assert.rejects(reviewer.comparisonFeedback(id, { ...note, ...change }), { status: 400 });
    const replies = await Promise.all([reviewer.comparisonFeedback(id, note), reviewer.comparisonFeedback(id, note)]);
    assert.deepEqual(replies[0], replies[1]);
    assert.equal(replies[0].feedback.length, 1);
    assert.equal(replies[0].feedback[0].author, 'reviewer');
    assert.equal(replies[0].feedback[0].layout, 'phone');
    assert.equal(replies[0].feedback[0].scale, 1);
    await assert.rejects(reviewer.comparisonFeedback(id, { ...note, layout: 'tablet' }), { status: 409 });
    await assert.rejects(reviewer.comparisonFeedback(id, { ...note, scale: 1.5 }), { status: 409 });
    await assert.rejects(reviewer.comparisonFeedback(id, { ...note, step: 1 }), { status: 409 });
    await assert.rejects(author.comparisonFeedback(id, note), { status: 409 });
    await assert.rejects(reviewer.comparisonFeedback(id, feedback(1, 1, 'reject')), { status: 403 });
    for (const kind of ['approve', 'reject']) {
      const stale = feedback(0, 4, kind);
      await assert.rejects(author.comparisonFeedback(id, { ...stale, seen: undefined }), { status: 400 });
      await assert.rejects(author.comparisonFeedback(id, stale),
        { status: 409, message: 'New feedback arrived. Refresh feedback before deciding.' });
    }
    const choices = [feedback(0, 4, 'approve', 1), feedback(1, 5, 'approve', 1)];
    const writers = [author, peer];
    const race = await Promise.allSettled(choices.map((input, i) => writers[i].comparisonFeedback(id, input)));
    assert.equal(race.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(race.find(r => r.status === 'rejected').reason.status, 409);
    const winner = race.findIndex(r => r.status === 'fulfilled');
    const result = await writers[winner].comparisonFeedback(id, choices[winner]);
    assert.equal(result.feedback.length, 2);
    assert.equal(result.feedback[1].author, winner ? 'peer' : 'local');
    assert.equal(result.feedback[1].layout, choices[winner].layout);
    assert.equal(result.feedback[1].scale, choices[winner].scale);
    await assert.rejects(writers[1 - winner].comparisonFeedback(id, choices[winner]), { status: 409 });
    await assert.rejects(author.comparisonFeedback(id, feedback(1 - winner, 1, 'reject', 2)), { status: 409 });
    const another = randomUUID();
    await Promise.all([author.createComparison(another, pair), author.createComparison(another, pair)]);
    await assert.rejects(reviewer.comparisonFeedback(another, note), { status: 409 });
    const reject = feedback(1, 2, 'reject');
    await author.comparisonFeedback(another, reject);
    await assert.rejects(author.comparisonFeedback(another, feedback(1, 3, 'approve', 1)), { status: 409 });
    await author.comparisonFeedback(another, feedback(0, 1, 'approve', 1));
    assert.equal((await author.comparisonFeedback(another, reject)).feedback.length, 2);
    const neither = randomUUID();
    await peer.createComparison(neither, pair);
    await peer.comparisonFeedback(neither, feedback(0, 1, 'reject'));
    const denied = feedback(1, 5, 'reject', 1);
    assert.equal((await peer.comparisonFeedback(neither, denied)).feedback.length, 2);
    await sql`update aura_workspace.membership set member_role = 'reviewer' where identity = 'peer'`;
    await assert.rejects(peer.comparisonFeedback(neither, denied), { status: 403 });
    assert.equal((await peer.comparisonFeedback(neither, feedback(1, 5))).feedback.length, 3);
    const { comparisons } = await reviewer.directory();
    assert.deepEqual(comparisons.map(({ decisions, ...item }) => item), await reviewer.comparisons());
    assert.deepEqual(comparisons.find(c => c.id === id).decisions, winner ? [null, 'approve'] : ['approve', null]);
    assert.deepEqual(comparisons.find(c => c.id === another).decisions, ['approve', 'reject']);
    assert.deepEqual(comparisons.find(c => c.id === neither).decisions, ['reject', 'reject']);
  });

  await t.test('GET and PUT enforce the local workspace and live grants, including comments after a decision', async () => {
    server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    const origin = 'http://127.0.0.1:' + server.address.port;
    async function call(path, key, status, body, extra = {}) {
      const res = await fetch(origin + '/sub/path/playground/workspace/' + path + '.json', {
        method: body ? 'PUT' : 'GET', body: body && JSON.stringify(body),
        headers: { 'x-aura-design': '1', 'x-aura-workspace': workspaceId, origin,
          authorization: 'Bearer ' + key, 'content-type': 'application/json', ...extra },
      });
      assert.equal(res.status, status, path);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      const result = await res.json();
      if (status !== 200) assert.deepEqual(Object.keys(result), ['error']);
      return result;
    }
    const read = 'reviews/' + id + '/comparison', write = read + '-feedback';
    const directory = await call('reviews', reader, 200);
    assert.equal(directory.comparisons.length, 3);
    assert.deepEqual(directory.comparisons, (await reviewer.directory()).comparisons);
    assert.deepEqual(directory.journeys, JSON.parse(JSON.stringify(await reviewer.journeys())));
    assert.ok(!JSON.stringify(directory).includes(note.text));
    assert.equal((await call(read, reader, 200)).sides[0].revision, a.revision);
    await call(read, writer, 200, pair);
    await call(read, reader, 403, pair);
    await call(write, reader, 403, feedback(1, 1, 'approve'));
    await call(write, reader, 409, note, { 'x-aura-workspace': randomUUID() });
    await call(write, reader, 403, note, { origin: 'http://localhost:1' });
    await call(read, randomUUID(), 401);
    const reply = await call(write, reader, 200, feedback(0, 2));
    assert.equal(reply.feedback.at(-1).author, 'reviewer');
    assert.equal(reply.feedback.length, 3);
    const reopened = await call(read, writer, 200);
    assert.deepEqual(reopened.feedback, reply.feedback);
    assert.equal(reopened.feedback.at(-1).layout, 'tablet');
    assert.equal(reopened.feedback.at(-1).scale, 1.5);
    await sql`delete from aura_workspace.membership where identity = 'reviewer'`;
    await call(write, reader, 403, note);
    await call(read, reader, 403);
    await assert.rejects(reviewer.comparisons(), { status: 403 });
    await assert.rejects(reviewer.comparisonFeedback(id, note), { status: 403 });
  });

  await t.test('round-trip full comparisons, feedback, membership and v4 recordings without inventing pairs', async () => {
    const archive = await exportWorkspace(settings);
    const fresh = async name => {
      await sql`create database ${sql(name)}`;
      return { ...settings, database: name };
    };
    const legacy = repack(before, data => {
      data.version = 4;
      data.schema = 6;
      delete data.tables.journey_comparison;
      delete data.tables.journey_feedback;
    });
    const old = await fresh('old');
    await importWorkspace(old, legacy);
    assert.equal(await exportWorkspace(old), before);
    for (const change of [tables => tables.journey_feedback[0].step = 65,
      tables => tables.journey_feedback[0].layout = 'desktop',
      tables => tables.journey_feedback[0].scale = 120,
      tables => delete tables.journey_feedback[0].scale,
      tables => tables.journey_comparison[0].journey_b = other.id,
      tables => tables.journey_comparison[0].journey_b = tables.journey_comparison[0].journey_a,
      tables => tables.journey_feedback[0].comparison = randomUUID()])
      assert.throws(() => validateBackup(repack(archive, data => change(data.tables))), BackupError);
    const destination = await fresh('restored');
    await importWorkspace(destination, archive);
    assert.equal(await exportWorkspace(destination), archive);
    const restored = await connectWorkspace(destination);
    connections.push(restored);
    assert.deepEqual(await restored.forIdentity('local').comparison(id), await author.comparison(id));
    await assert.rejects(restored.forIdentity('reviewer').comparison(id), { status: 403 });
  });
});
