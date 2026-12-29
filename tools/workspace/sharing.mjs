// One real browser author and fresh stdio clients, across two disposable databases.
// Seed existing saved revisions and feedback via the store, never a private fixture URL.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { designStore } from '../design-store.mjs';
import { connectReader } from '../mcp/test-client.mjs';
import { open } from '../shot.mjs';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { readPrivateFile } from './client.mjs';
import { localDatabase } from './local-database.mjs';
import { fixedReview } from './portability-review.mjs';
import { databaseSettings } from './settings.mjs';

const button = (parent, name) => parent.getByRole('button', { name, exact: true });
const actionURI = 'aura://workspace/action';

test('Share an action · exact preview, fresh clients, role changes and withdrawal', { timeout: 90000 }, async t => {
  const db = localDatabase(randomUUID()), other = localDatabase(randomUUID());
  const folder = mkdtempSync(join(tmpdir(), 'aura-share-'));
  const profile = join(folder, 'reader.json'), registry = join(folder, 'clients.json');
  let server, browser, connection, second, sql;
  t.after(async () => {
    try {
      await browser?.close();
      await server?.stop();
      await Promise.all([connection?.close(), second?.close(), sql?.end()]);
    } finally {
      db.stop();
      other.stop();
      rmSync(folder, { recursive: true, force: true });
    }
  });
  writeFileSync(registry, '[]', { mode: 0o600 });
  const key = randomUUID(), reviewer = randomUUID();
  Object.assign(process.env, await db.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: key, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
    AURA_WORKSPACE_CLIENTS: registry, AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_RUNTIME: join(folder, 'runtime'),
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  connection = await connectWorkspace(databaseSettings());
  sql = workspaceDatabase(databaseSettings());
  const { feature, markers } = await fixedReview(connection);
  const author = connection.forIdentity('local');
  const library = designStore();
  const { document } = library.read('facilities-repairs', 'repair-desk');
  document.name = 'Repair queue';
  const table = document.tables[0];
  const field = name => table.fields.find(f => f.name === name).id;
  const row = table.rows.find(r => r.cells[field('Problem')] === 'Loose handle');
  const local = randomUUID(), adjacent = randomUUID(), outside = randomUUID();
  row.cells[field('Description')] = local;
  table.rows.find(r => r !== row).cells[field('Room')] = adjacent;
  const { revision } = await author.save(feature, 'queue', { document, requestId: randomUUID(), revision: null });
  const cover = library.read('schedule', 'cover');
  await author.save(feature, 'cover', { document: cover.document, requestId: randomUUID(), revision: null,
    source: { kind: 'library', feature: 'schedule', id: 'cover', revision: cover.revision } });

  second = await connectWorkspace(databaseSettings(await other.ready()));
  const peer = second.forIdentity('local');
  await peer.createFeature(feature, { name: 'Other workspace', purpose: 'Isolate records', brief: outside });
  row.cells[field('Room')] = outside;
  await peer.save(feature, 'queue', { document, requestId: randomUUID(), revision: null });
  assert.notEqual((await author.access()).workspaceId, (await peer.access()).workspaceId);

  server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const url = origin + '/sub/path/playground/index.html?workspace=local';
  execFileSync(process.execPath, ['tools/workspace/client.mjs', 'register', 'design-reader', 'reviewer',
    'Local', 'demo-mcp', profile, '--port', String(server.address.port)]);
  const client = await connectReader(t, profile);
  const wrong = await connectReader(t, profile, 'different-client');
  const deny = async reader => {
    const result = await reader.call('aura_action');
    assert.ok(result.isError);
    assert.equal(result.structuredContent.error.code, 'unavailable');
    await assert.rejects(reader.read(actionURI), /unavailable/);
    return result;
  };
  const before = await deny(client);
  const { instance, page } = await open({ media: 'reduced-motion', dpr: 1 });
  browser = instance;
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const target = new URL(route.request().url());
    if (!['http:', 'https:'].includes(target.protocol) || target.origin === origin) return route.continue();
    errors.push('External request');
    return route.abort();
  });
  await page.goto(url);
  const input = page.locator('[data-workspace-key]');
  await input.fill(key);
  await input.press('Enter');
  const dialog = page.locator('[data-sharing-dialog]');
  const show = () => button(page, 'Share an action').click();
  const choose = async (name, pattern) => {
    const picker = dialog.getByRole('combobox', { name, exact: true });
    const option = picker.locator('option').filter({ hasText: pattern });
    await option.waitFor({ state: 'attached' });
    await picker.selectOption({ label: await option.textContent() });
  };
  const approve = async () => {
    await button(dialog, 'Allow read access').press('Enter');
    await button(dialog, 'Revoke').waitFor();
  };
  const preview = async () => {
    await button(dialog, 'Preview data').click();
    await dialog.getByText('View exact JSON').click();
    return JSON.parse(await dialog.locator('pre').textContent());
  };
  const select = async () => {
    await choose('Saved design', /^Repair queue$/);
    await choose('Action', /Reopen repair/);
    await choose('Start from', /Loose handle/);
    await choose('Recipient', /demo-mcp/);
    assert.ok(await button(dialog, 'Preview data').isDisabled());
    for (const name of ['Rule, conditions and configured values', 'Evidence and source revisions', 'Action checks', 'Room'])
      await dialog.getByLabel(name, { exact: true }).check();
  };
  await show();
  await select();
  const bounds = await button(dialog, 'Preview data').boundingBox();
  assert.ok(bounds.y + bounds.height <= page.viewportSize().height, 'Preview data is below the fold');
  const data = await preview();
  assert.deepEqual(data.columns, [{ name: 'Room', value: 'Office 3' }]);
  assert.match(await dialog.innerText(), /Repair queue · Revision 1 · Reopen repair · Loose handle/);
  assert.ok(!JSON.stringify(data).includes('Loose handle'));
  assert.equal(data.revision, revision);
  assert.deepEqual(data.rule.onSuccess, { field: 'Status', value: 'Open' });
  assert.equal(data.evidence.revision, revision);
  assert.ok(!('wording' in data) && !('participant' in data));
  assert.deepEqual(await deny(client), before);
  await button(dialog, 'Edit selection').click();
  assert.deepEqual(await preview(), data);
  await approve();

  const token = readPrivateFile(profile).token;
  await assert.rejects(second.readContext({ authorization: 'Bearer ' + token,
    'x-aura-client': 'demo-mcp', 'x-aura-client-id': 'design-reader' }));
  const fresh = await connectReader(t, profile);
  assert.deepEqual(await deny(wrong), before);
  for (const reader of [client, fresh]) {
    const result = await reader.call('aura_action');
    assert.deepEqual(result.structuredContent, data);
    assert.deepEqual(JSON.parse(result.content[0].text), data);
    assert.deepEqual(await reader.read(actionURI), data);
    assert.equal((await reader.client.listTools()).tools.length, 3);
    assert.ok((await reader.client.listTools()).tools.every(tool => tool.annotations.readOnlyHint));
    const bad = await reader.call('aura_action', { [local]: adjacent, workspace: outside });
    assert.ok(bad.isError);
    const output = JSON.stringify([result, bad, reader.log(), before]);
    for (const text of [local, adjacent, outside, feature, token, key, reviewer, ...markers]) assert.ok(!output.includes(text));
  }

  // Change the selected design and simulated participant while both readers remain connected.
  await button(dialog, 'Close sharing').click();
  await page.locator('[data-feature-picker]').selectOption(feature);
  await page.locator('[data-design-list] button').filter({ hasText: cover.document.name }).click();
  await page.locator('[data-mode-set=preview]').click();
  for (const person of ['priya', 'sam']) {
    const toggle = page.locator('[data-person=' + person + ']');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await client.read(actionURI), data);
  }
  await page.locator('[data-mode-set=design]').click();
  await page.locator('[data-open-library]').click();
  await show();
  const summary = await dialog.locator('.pg-grants').innerText();
  assert.match(summary, /Repair queue · Revision 1 · Reopen repair · Loose handle/);
  assert.match(summary, /Record · Room/);
  await button(dialog, 'Revoke').click();
  await dialog.getByText(/Access revoked/).waitFor();
  assert.deepEqual(await deny(client), before);
  assert.deepEqual(await deny(fresh), before);

  await page.setViewportSize({ width: 390, height: 800 });
  await choose('Saved design', cover.document.name);
  await choose('Action', /Accept/);
  await choose('Start from', /cover invitation/);
  await choose('Recipient', /demo-mcp/);
  for (const name of ['Rule, conditions and configured values', 'Evidence and source revisions', 'Simulated participant'])
    await dialog.getByLabel(name).check();
  const service = await preview();
  assert.equal(service.participant, 'Sam');
  assert.equal(service.evidence.operation, 'request.accept');
  assert.ok(service.evidence.sources.length > 0);
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth &&
    el.querySelector('[data-decision-body]').scrollWidth <= el.querySelector('[data-decision-body]').clientWidth));
  await approve();
  assert.deepEqual(await client.read(actionURI), service);
  await sql`delete from aura_workspace.membership where identity = 'reviewer'`;
  assert.deepEqual(await deny(client), before);
  assert.deepEqual(await deny(fresh), before);
  assert.deepEqual(errors, []);
});
