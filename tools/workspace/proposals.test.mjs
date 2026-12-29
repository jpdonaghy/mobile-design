// Store-level exercises use the same operator registration, session limits,
// operations and transaction boundaries as the browser and stdio client.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { serialize } from '../../site/lib/playground/document.ts';
import { blank, withDuo } from '../../site/lib/playground/examples.ts';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { readPrivateFile } from './client.mjs';
import { localDatabase } from './local-database.mjs';
import { databaseSettings } from './settings.mjs';
import { exportWorkspace, importWorkspace } from './portability.ts';

const flow = [
  { op: 'list', target: 'main', id: 'issues', name: 'Issues', rows: [['Handle', 'Room 1', 'Open'], ['Light', 'Room 2', 'Open']] },
  { op: 'detail', target: 'issues', id: 'info', label: 'Details', title: 'issues-title', fields: ['issues-detail'] },
  { op: 'change', target: 'info', id: 'start', label: 'Start', property: 'issues-status',
    matches: 'Open', setValue: 'Active', toast: 'Started' },
  { op: 'point', target: 'info', id: 'review', name: 'Open issue', row: 'issues-row1' },
];
const rename = { op: 'set', target: 'main', key: 'label', value: 'Triage' };
const decision = ({ id, comparison }, action = 'adopt') => ({ id, comparison, action, requestId: randomUUID() });
const conflict = { status: 409 }, denied = { status: 403 };

test('proposal transactions · immutable submissions, live authority and append-only decisions', async t => {
  const db = localDatabase(randomUUID());
  const folder = mkdtempSync(join(tmpdir(), 'aura-proposal-'));
  const registry = join(folder, 'registry.json'), profile = join(folder, 'profile.json');
  let sql, connection, copy;
  t.after(async () => {
    try {
      await Promise.all([sql?.end(), connection?.close(), copy?.close()]);
    } finally {
      db.stop();
      rmSync(folder, { recursive: true, force: true });
    }
  });
  process.env.AURA_WORKSPACE_CLIENTS = registry;
  const settings = databaseSettings(await db.ready());
  execFileSync(process.execPath, ['tools/workspace/client.mjs', 'register', 'design', 'reviewer', 'Local',
    'test-client', profile, '--proposals']);
  const { token, id: recipient, client } = readPrivateFile(profile);
  const headers = { authorization: 'Bearer ' + token, 'x-aura-client': client, 'x-aura-client-id': recipient };
  connection = await connectWorkspace(settings);
  sql = workspaceDatabase(settings);
  const send = input => connection.propose(headers, input);
  const author = connection.forIdentity('local'), reader = connection.forIdentity('reviewer');
  const feature = 'inspection';
  await author.createFeature(feature, { name: 'Inspection', brief: 'Compare two outcomes', purpose: 'Fix a fault' });
  const save = (id, document, revision = null, requestId = randomUUID()) =>
    author.save(feature, id, { document, revision, requestId });
  const edit = async (id, operations = flow) => {
    const { permits } = await author.proposalAccess();
    for (const { id } of permits) await author.revokeProposal({ id });
    const document = serialize('Repair desk', withDuo(blank('document'), 'document'), [], []);
    const { revision } = await save(id, document);
    const scope = { revision, id, feature, recipient, minutes: 5 };
    const { preview } = await author.previewProposal(scope);
    await assert.rejects(send({ action: 'inspect' }), denied);
    const permit = await author.permitProposal({ preview });
    const start = await send({ action: 'inspect' });
    const request = { action: 'apply', operations, draft: start.draft, requestId: randomUUID() };
    const changed = await send(request);
    assert.deepEqual((await author.read(feature, id)).document, document);
    const submit = { action: 'submit', title: 'Begin repair', draft: changed.draft, requestId: randomUUID() };
    return { id, document, revision, permit, start, request, changed, submit };
  };
  const submit = async (id, operations) => {
    const draft = await edit(id, operations);
    const receipt = await send(draft.submit);
    const review = await author.proposal(receipt.proposal);
    assert.equal(review.blocked, undefined);
    assert.deepEqual(review.candidate, draft.changed.document);
    return { ...draft, review, receipt };
  };

  await t.test('a bad batch or lost reply cannot partly apply or create a second submission', async () => {
    assert.equal(await author.hasProposals(), false);
    const { request, id, document, changed, submit, permit } = await edit('desk');
    assert.deepEqual(await send(request), changed);
    await assert.rejects(send({ ...request, operations: [rename] }), conflict);
    await assert.rejects(send({ ...request, requestId: randomUUID() }), conflict);
    await assert.rejects(send({ action: 'apply', draft: changed.draft, requestId: randomUUID(),
      operations: [rename, { ...rename, target: 'missing' }] }));
    assert.deepEqual(await send({ action: 'inspect' }), changed);
    await assert.rejects(send({ ...submit, document }));
    await assert.rejects(send({ ...submit, action: 'adopt' }));
    assert.deepEqual(await author.proposals(), []);
    const receipt = await send(submit);
    assert.deepEqual(await send(submit), receipt);
    await assert.rejects(send({ ...submit, title: 'Different title' }), conflict);
    assert.equal(receipt.proposal, permit.id);
    assert.equal(await author.hasProposals(), true);
    assert.equal((await author.proposals()).length, 1);
    assert.deepEqual((await author.read(feature, id)).document, document);
    const review = await author.proposal(permit.id);
    assert.deepEqual(review.operations, flow);
    assert.equal(review.recipient.identity, 'reviewer');
    assert.equal(review.recipient.client, client);
    await assert.rejects(reader.proposals(), denied);
    await assert.rejects(reader.proposal(permit.id), denied);
    await assert.rejects(reader.decideProposal(decision(review)), denied);
    await assert.rejects(author.decideProposal({ ...decision(review), document }), { status: 400 });
    await assert.rejects(author.decideProposal({ ...decision(review), comparison: '0'.repeat(64) }), conflict);
    assert.equal((await author.history(feature, id)).length, 1);
  });

  await t.test('a newer save requires a fresh comparison, preserves edits and becomes the Undo target', async () => {
    const { review, id, document, revision } = await submit('rebase');
    const newer = await save(id, { ...document, name: 'Changed by author' }, revision);
    await assert.rejects(author.decideProposal(decision(review)), conflict);
    const fresh = await author.proposal(review.id);
    assert.equal(fresh.blocked, undefined);
    assert.notEqual(fresh.comparison, review.comparison);
    assert.deepEqual(fresh.original, document);
    assert.equal(fresh.latest, newer.revision);
    assert.equal(fresh.candidate.name, newer.document.name);
    const adopt = decision(fresh);
    const [one, two] = await Promise.all([author.decideProposal(adopt), author.decideProposal(adopt)]);
    assert.deepEqual(one, two);
    assert.equal(one.state, 'adopted');
    assert.equal(one.adopter, 'local');
    assert.deepEqual((await author.read(feature, id)).document, fresh.candidate);
    assert.equal((await author.history(feature, id)).length, 3);
    const adopted = await author.proposal(one.id);
    assert.deepEqual(adopted.adoption, { before: newer.document, from: 2, to: 3 });
    assert.deepEqual(adopted.candidate, fresh.candidate);
    const undo = decision(adopted, 'undo');
    await author.revokeProposal({ id: review.id });
    const back = await author.decideProposal(undo);
    assert.deepEqual(await author.decideProposal(undo), back);
    assert.deepEqual(await author.decideProposal(adopt), one);
    assert.equal(back.state, 'undone');
    assert.deepEqual((await author.read(feature, id)).document, newer.document);
    const history = await author.history(feature, id);
    assert.equal(history.length, 4);
    assert.equal(history[0].restoredFrom, newer.revision);
    assert.equal(history[0].revision, back.revision);
    await assert.rejects(author.decideProposal({ ...undo, requestId: randomUUID() }), conflict);
  });

  await t.test('overlapping edits cannot be silently replayed, including a changed target', async () => {
    const { review, id, document, revision } = await submit('overlap', [rename]);
    document.layouts.phone[0].label = 'Author override';
    await save(id, document, revision);
    const fresh = await author.proposal(review.id);
    assert.match(fresh.blocked, /overlap/);
    await assert.rejects(author.decideProposal(decision(fresh)), conflict);
    const decline = decision(fresh, 'decline');
    assert.equal((await author.decideProposal(decline)).state, 'declined');
    await assert.rejects(author.decideProposal({ ...decline, action: 'adopt' }), conflict);
    assert.equal((await author.read(feature, id)).document.layouts.phone[0].label, 'Author override');
  });

  await t.test('two editors racing adoption commit one revision and block Undo after a later edit', async () => {
    const { review, id } = await submit('race');
    const race = await Promise.allSettled([author.decideProposal(decision(review)), author.decideProposal(decision(review))]);
    assert.equal(race.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(race.find(r => r.status === 'rejected').reason.status, 409);
    assert.equal((await author.history(feature, id)).length, 2);
    const prior = await author.proposal(review.id);
    const saved = await save(id, { ...prior.current, name: 'Other work' }, prior.latest);
    await assert.rejects(author.decideProposal(decision(prior, 'undo')), conflict);
    const fresh = await author.proposal(review.id);
    assert.match(fresh.blocked, /newer save/);
    assert.deepEqual(fresh.candidate, prior.current);
    assert.deepEqual(fresh.adoption, prior.adoption);
    assert.equal(fresh.current.name, 'Other work');
    await assert.rejects(author.decideProposal(decision(fresh, 'undo')), conflict);
    assert.equal((await author.read(feature, id)).revision, saved.revision);
  });

  await t.test('a duplicate decision request rolls back its append and an ordinary save cannot impersonate adoption', async () => {
    const { review, id, revision } = await submit('rollback');
    const [prior] = await sql`select request_id from aura_workspace.proposal_decision where kind = 'decline'`;
    await assert.rejects(author.decideProposal({ ...decision(review), requestId: prior.request_id }), conflict);
    assert.equal((await author.read(feature, id)).revision, revision);
    const same = await save(id, review.candidate, revision);
    const [row] = await sql`select request_id from aura_workspace.revision where revision = ${same.revision}`;
    await assert.rejects(author.decideProposal({ ...decision(review), requestId: row.request_id }), conflict);
    assert.equal((await author.proposal(review.id)).state, 'submitted');
  });

  await t.test('revocation during the decision insert rolls back both the save and attribution', async () => {
    const { review, id, revision } = await submit('withdrawn');
    let attempt;
    await sql.begin(async tx => {
      await tx`lock table aura_workspace.proposal_decision in share mode`;
      attempt = assert.rejects(author.decideProposal(decision(review)), conflict);
      for (let i = 0; ; i++) {
        const waiting = await tx`select 1 from pg_locks
          where relation = 'aura_workspace.proposal_decision'::regclass and not granted`;
        if (waiting.length) break;
        assert.ok(i < 250, 'adoption did not reach the decision insert');
        await delay(20);
      }
      await author.revokeProposal({ id: review.id });
    });
    await attempt;
    assert.equal((await author.read(feature, id)).revision, revision);
    assert.equal((await author.proposal(review.id)).state, 'submitted');
    assert.equal((await author.history(feature, id)).length, 1);
    await assert.rejects(author.decideProposal(decision(review)), conflict);
  });

  await t.test('replacing a proposer membership permanently invalidates the grant', async () => {
    const { review } = await submit('membership');
    const [member] = await sql`delete from aura_workspace.membership where identity = 'reviewer' returning *`;
    await sql`insert into aura_workspace.membership ${sql(member)}`;
    await assert.rejects(author.decideProposal(decision(review)), conflict);
    assert.ok((await author.proposal(review.id)).blocked);
    await assert.rejects(send({ action: 'inspect' }), denied);
  });

  await t.test('a restored workspace has attribution and Undo with all integrations disabled', async () => {
    const { review, id, document } = await submit('offline');
    const result = await author.decideProposal(decision(review));
    const archive = await exportWorkspace(settings);
    assert.ok(!archive.includes(token) && !archive.includes(registry));
    await sql`create database proposal_copy`;
    const restored = { ...settings, database: 'proposal_copy' };
    await importWorkspace(restored, archive);
    process.env.AURA_WORKSPACE_CLIENTS = '';
    copy = await connectWorkspace(restored);
    const local = copy.forIdentity('local');
    assert.ok(!copy.sharingEnabled);
    assert.ok(await local.hasProposals());
    assert.deepEqual(await local.proposals(), await author.proposals());
    assert.equal(await exportWorkspace(restored) === archive, true);
    const adopted = await local.proposal(result.id);
    assert.equal(adopted.state, 'adopted');
    assert.equal(adopted.adopter, 'local');
    assert.equal(adopted.recipient.identity, 'reviewer');
    assert.equal(adopted.recipient.organization, 'Local');
    assert.equal(adopted.recipient.client, client);
    assert.equal((await local.decideProposal(decision(adopted, 'undo'))).state, 'undone');
    assert.deepEqual((await local.read(feature, id)).document, document);
    await assert.rejects(copy.propose(headers, { action: 'inspect' }), denied);
    const pending = (await local.proposals()).find(p => p.state === 'submitted');
    const waiting = await local.proposal(pending.id);
    assert.ok(waiting.blocked);
    await assert.rejects(local.decideProposal(decision(waiting)), conflict);
    assert.equal((await local.decideProposal(decision(waiting, 'decline'))).state, 'declined');
  });
});
