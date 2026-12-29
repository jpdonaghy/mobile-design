// Exercise the real Gallery build against a populated, disposable workspace.
// Only the temporary checkout gets the new example and live feature page.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  constants, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync,
  readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { designStore } from '../design-store.mjs';
import { connectWorkspace } from '../workspace-store.ts';
import { newRowKey } from '../../site/lib/playground/record-review.ts';
import { fixedReview } from './portability-review.mjs';

function checkout(root) {
  for (const name of ['astro.config.mjs', 'tsconfig.json', 'package.json', 'package-lock.json',
    'site', 'specs', 'skills', 'tools', 'features', 'wiki', 'chrome', 'tokens', 'node_modules']) {
    // Astro resolves its own components by real path. Give it a private module tree.
    cpSync(name, join(root, name), {
      recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE,
      filter: path => !path.endsWith('.local.json') && path !== 'tools/node_modules' && !path.startsWith('node_modules/.vite'),
    });
  }
  for (const name of ['packages', 'tools/node_modules', 'reviews', 'studies'])
    symlinkSync(resolve(name), join(root, name), 'dir');
}

test('publication keeps workspace briefs, designs, submitted answers, proposals and fixed reviews out of the Gallery', async t => {
  const { AURA_TEST_PG_PORT: port, AURA_PG_USER: username, AURA_PG_DATABASE: database,
    AURA_PG_PASSWORD: password, AURA_WORKSPACE_AUTHOR_KEY: authorKey,
    AURA_WORKSPACE_REVIEWER_KEY: reviewerKey } = process.env;
  assert.ok(port && port === process.env.AURA_PG_PORT && username && database && password && authorKey && reviewerKey,
    'Run npm run workspace:test with its disposable database.');
  const credentials = mkdtempSync(join(tmpdir(), 'aura-publication-access-'));
  t.after(() => rmSync(credentials, { recursive: true, force: true }));
  const profile = join(credentials, 'host.json'), registry = join(credentials, 'registry.json');
  process.env.AURA_WORKSPACE_CLIENTS = registry;
  const client = randomUUID(), organization = randomUUID();
  execFileSync(process.execPath, ['tools/workspace/client.mjs', 'register', 'private-host',
    'reviewer', organization, client, profile, '--proposals']);
  const { token } = JSON.parse(readFileSync(profile, 'utf8'));
  const connection = await connectWorkspace({ port: Number(port), username, database, password });
  t.after(() => connection.close());
  const store = connection.forIdentity('local');
  const review = await fixedReview(connection);
  const { workspaceId } = await store.access();
  const feature = 'handoff-' + randomUUID(), id = 'review';
  const brief = randomUUID(), answer = randomUUID(), name = randomUUID(), title = randomUUID();
  const original = designStore().read('facilities-repairs', 'repair-desk').document;
  const draft = structuredClone(original);
  draft.name = name;
  // Insert the marker in a submitted answer captured during Preview, outside the authored rows.
  const notes = draft.tables.find(table => table.name === 'Notes');
  const field = notes.fields.find(f => f.name === 'Note');
  const change = draft.points.flatMap(p => p.records?.changes ?? [])
    .find(c => c.table === notes.id && newRowKey(c.row));
  assert.ok(change.cells[field.id]);
  change.cells[field.id] = answer;
  await store.createFeature(feature, { name: title, purpose: 'Check the handoff.', brief });
  const requestId = randomUUID(), checkpoint = randomUUID();
  const { revision } = await store.save(feature, id, { document: draft, revision: null, requestId, checkpoint });
  const [entry] = await store.history(feature, id);
  assert.equal(entry.checkpoint, checkpoint);
  assert.ok(entry.briefRevision);
  assert.equal((await store.index()).find(f => f.id === feature).brief, brief);
  const saved = await store.read(feature, id);
  assert.deepEqual(saved.document, draft);
  assert.deepEqual(saved.findings.filter(f => !f.standalone), []);
  // A route or empty directory can disclose a draft even if no content ships.
  const privateFeature = 'draft-' + randomUUID(), privateDesign = 'design-' + randomUUID();
  await store.createFeature(privateFeature, { name: title, purpose: 'Check unpublished paths.', brief });
  await store.save(privateFeature, privateDesign, { document: draft, revision: null, requestId: randomUUID() });

  const permit = await store.previewProposal({ feature, id, revision, recipient: 'private-host', minutes: 5 });
  await store.permitProposal({ preview: permit.preview });
  const headers = { 'x-aura-client': client, 'x-aura-client-id': 'private-host', authorization: 'Bearer ' + token };
  const initial = await connection.propose(headers, { action: 'inspect' });
  const layer = 'page-' + randomUUID(), proposalTitle = randomUUID();
  const applied = await connection.propose(headers, {
    action: 'apply', requestId: randomUUID(), draft: initial.draft, operations: [{ op: 'screen', type: 'board', id: layer }],
  });
  const proposal = await connection.propose(headers, {
    action: 'submit', draft: applied.draft, title: proposalTitle, requestId: randomUUID(),
  });
  assert.equal((await store.proposal(proposal.proposal)).title, proposalTitle);
  const root = mkdtempSync(join(tmpdir(), 'aura-publication-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  checkout(root);
  // Match both private slugs deliberately. Only the reviewed, public file may ship.
  const folder = join(root, 'features', feature);
  mkdirSync(join(folder, id), { recursive: true });
  writeFileSync(join(folder, 'feature.json'), JSON.stringify({
    name: 'Shift review', summary: 'Review today’s shift.', screens: [{ scene: 'clock-shift', label: 'Today' }],
  }));
  writeFileSync(join(folder, id, 'design.json'), JSON.stringify({ ...original, name: 'Public example' }));
  const library = designStore(root);
  const expected = library.index();
  const result = spawnSync('npm', ['run', 'build'], {
    cwd: root, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, AURA_WORKSPACE: '1', ASTRO_TELEMETRY_DISABLED: '1', ASTRO_DISABLE_UPDATE_CHECK: 'true',
      AURA_WORKSPACE_CLIENTS: registry, AURA_MCP_PROFILE: profile },
  });
  const markers = [credentials, profile, registry, client, organization, token, proposalTitle, proposal.proposal, layer,
    brief, answer, name, title, checkpoint, entry.briefRevision, requestId, revision, workspaceId,
    privateFeature, privateDesign, review.feature, ...review.markers, password, authorKey, reviewerKey];
  function check(value, where) {
    for (const marker of markers)
      assert.ok(!value.includes(marker), 'Private workspace value leaked into ' + where);
  }
  if (result.error) throw result.error;
  const log = result.stdout + result.stderr;
  check(log, 'the build log');
  assert.equal(result.status, 0, log.slice(-1200));
  const dist = join(root, 'dist');
  for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    check(file.name, 'a generated path');
    if (file.isFile()) check(readFileSync(join(file.parentPath, file.name)), file.name);
  }
  assert.ok(!existsSync(join(dist, 'playground/workspace')));
  const read = path => readFileSync(join(dist, path), 'utf8');
  const search = JSON.parse(read('index.html').match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
  const page = 'features/' + feature + '/index.html';
  assert.ok(read(page).includes('Shift review'));
  assert.ok(search.some(s => s.href.endsWith('/' + page) && s.name === 'Shift review'));
  assert.ok(search.some(s => s.href.endsWith('?feature=' + feature + '&design=' + id) && s.name === 'Public example'));
  const exported = path => JSON.parse(read('playground/library/' + path + '.json'));
  assert.deepEqual(exported('index'), { features: expected, writable: false });
  for (const f of expected)
    for (const d of f.designs) assert.deepEqual(exported(f.id + '/' + d.id), library.read(f.id, d.id));
});
