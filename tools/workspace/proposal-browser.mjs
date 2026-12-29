// The author starts a new feature and saves an empty design with ordinary
// controls. Only the external host uses MCP. Play the submission before
// adoption, then reopen the workspace without any configured integration.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { connectReader } from '../mcp/test-client.mjs';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';

const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const combo = (scope, name) => scope.getByRole('combobox', { name, exact: true });
const key = randomUUID(), privateText = randomUUID();
const brief = 'Show two library returns. A librarian marks an outstanding return received. Keep the second return unchanged.';

test('Design proposals · from blank through MCP to human replay, adoption, independent editing and guarded Undo', { timeout: 120000 }, async t => {
  const db = localDatabase(randomUUID());
  const folder = mkdtempSync(join(tmpdir(), 'aura-proposal-'));
  const registry = join(folder, 'clients.json'), profile = join(folder, 'host.json');
  let server, browser;
  t.after(async () => {
    try {
      await browser?.close();
      await server?.stop();
    } finally {
      db.stop();
      rmSync(folder, { recursive: true, force: true });
    }
  });
  Object.assign(process.env, await db.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: key, AURA_WORKSPACE_REVIEWER_KEY: randomUUID(),
    AURA_WORKSPACE_CLIENTS: registry, AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_RUNTIME: join(folder, 'runtime'),
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  const serve = () => dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  server = await serve();
  const register = (id, file, ...flags) => execFileSync(process.execPath,
    ['tools/workspace/client.mjs', 'register', id, 'reviewer', 'Local', 'demo-mcp',
      file, '--port', String(server.address.port), ...flags]);
  register('proposer', profile, '--proposals');
  const reader = join(folder, 'reader.json');
  register('reader', reader);
  const inspectOnly = await connectReader(t, reader);
  assert.ok(!(await inspectOnly.client.listTools()).tools.some(tool => !tool.annotations.readOnlyHint));
  const host = await connectReader(t, profile);
  const wrong = await connectReader(t, profile, 'another-client');
  const { call, client } = host;
  assert.deepEqual((await client.listTools()).tools.filter(tool => !tool.annotations.readOnlyHint)
    .map(tool => tool.name).sort(), ['aura_apply', 'aura_submit']);
  assert.ok((await call('aura_draft')).isError);
  const { instance, context, page } = await open({ dpr: 1, media: 'reduced-motion' });
  browser = instance;
  const errors = [];
  function origin() { return 'http://127.0.0.1:' + server.address.port; }
  await context.route('**/*', route => {
    const target = new URL(route.request().url());
    if (!['http:', 'https:'].includes(target.protocol) || target.origin === origin()) return route.continue();
    errors.push('External request');
    return route.abort();
  });
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  const get = selector => page.locator(selector);
  const doc = async () => JSON.parse(await get('[data-playground][data-aura-ready]').getAttribute('data-playground'));
  const modal = get('[data-proposal-dialog]');
  const unlock = async query => {
    await page.goto(origin() + '/sub/path/playground/index.html' + query);
    await get('[data-workspace-key]').fill(key);
    await get('[data-workspace-key]').press('Enter');
  };
  await unlock('?workspace=local');
  await get('[data-new-feature]').click();
  const form = get('[data-feature-form]');
  await form.locator('[name=feature]').fill('Library returns');
  await form.locator('[name=purpose]').fill('Check in one book');
  await form.locator('[name=brief]').fill(brief + ' Private planning note ' + privateText);
  await get('[data-feature-start]').selectOption('blank');
  await get('[data-create-feature]').click();
  await get('[data-library-dialog]').waitFor({ state: 'hidden' });
  assert.deepEqual((await doc()).layers[0].children, []);
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Returns desk');
  await get('[data-write-design]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
  const link = new URL(page.url()).search;
  const proposals = async () => {
    await get('[data-open-library]').click();
    await button(page, 'Proposals').click();
  };
  await proposals();
  await button(modal, 'New access').click();
  const recipient = combo(modal, 'Recipient');
  assert.equal(await recipient.locator('option').count(), 2);
  await recipient.selectOption('proposer');
  await button(modal, 'Preview access').click();
  const preview = JSON.parse(await modal.locator('pre').textContent());
  assert.ok(!(await call('aura_draft')).structuredContent.document);
  await button(modal, 'Allow proposal access').press('Enter');
  await button(modal, 'Revoke').waitFor();
  assert.ok((await wrong.call('aura_draft')).isError);
  assert.ok((await call('aura_action')).isError);
  assert.ok((await inspectOnly.call('aura_draft')).isError);
  async function use(name, input) {
    const reply = await call(name, input);
    assert.ok(!reply.isError, reply.structuredContent?.error?.message ?? 'Unexpected protocol error');
    assert.ok(!JSON.stringify(reply).includes(privateText));
    return reply.structuredContent;
  }
  const { draft, submitted, ...seen } = await use('aura_draft');
  assert.deepEqual(seen, preview);
  assert.equal(submitted, false);
  const guide = await use('aura_operations');
  assert.ok(guide.operations.some(item => item.op === 'list'));
  const operations = [
    { op: 'list', id: 'returns', target: 'main', name: 'Returns',
      rows: [['Geology', 'A1', 'Outstanding'], ['Astronomy', 'A2', 'Outstanding']] },
    { op: 'detail', target: 'returns', id: 'book', label: 'Book details', title: 'returns-title', fields: ['returns-detail'] },
    { op: 'change', target: 'book', id: 'receive', label: 'Mark received', property: 'returns-status',
      matches: 'Outstanding', setValue: 'Received', toast: 'Book received' },
    { op: 'point', target: 'book', id: 'checkin', name: 'Check in Geology', row: 'returns-row1' },
  ];
  const bad = await call('aura_apply', { requestId: randomUUID(), draft, operations: [
    operations[0], { op: 'replace', document: { name: privateText } },
  ] });
  assert.ok(bad.isError && !JSON.stringify(bad).includes(privateText));
  assert.equal((await use('aura_draft')).draft, draft);
  const request = { draft, operations, requestId: randomUUID() };
  const applied = await use('aura_apply', request);
  assert.equal(applied.checks.count, 0);
  assert.equal(applied.document.layouts.phone.length, 2);
  assert.deepEqual(await use('aura_apply', request), applied);
  assert.ok((await call('aura_apply', { ...request, requestId: randomUUID() })).isError);
  const fresh = await connectReader(t, profile);
  assert.deepEqual((await fresh.call('aura_draft')).structuredContent, applied);
  assert.ok((await use('aura_settings', { target: 'receive' })).settings.some(s => s.key === 'label'));
  const submission = { draft: applied.draft, requestId: randomUUID(), title: 'Receive a library book' };
  const saved = await use('aura_submit', submission);
  assert.deepEqual(await use('aura_submit', submission), saved);
  // Retrying a lost apply reply must reproduce the original receipt, even
  // after the submission has frozen the alternative.
  assert.deepEqual(await use('aura_apply', request), applied);
  assert.ok((await use('aura_draft')).submitted);
  assert.ok((await call('aura_apply', { ...request, draft: applied.draft, requestId: randomUUID() })).isError);
  assert.deepEqual((await doc()).layers[0].children, []);
  await button(modal, 'Review proposal').click();
  await button(modal, 'Play proposal').waitFor();
  assert.match(await modal.innerText(), /Book details/);
  const player = modal.locator('[data-proposal-replay]');
  await button(modal, 'Play latest version').click();
  await player.getByRole('heading', { name: 'Revision 1 · Latest · Returns desk' }).waitFor();
  assert.equal(await combo(player, 'Start from').locator('option').count(), 1);
  await button(modal, 'Back to comparison').click();
  await button(modal, 'Play proposal').click();
  await combo(player, 'Start from').selectOption({ label: 'Check in Geology' });
  await button(player, 'Mark received').press('Enter');
  await button(player, 'Mark received').waitFor({ state: 'hidden' });
  await button(modal, 'Back to comparison').click();
  await button(modal, 'Adopt proposal').click();
  await button(modal, 'Confirm adoption').waitFor();
  assert.match(await modal.innerText(), /Library returns · Returns desk · library-returns\/returns-desk/);
  await button(modal, 'Confirm adoption').press('Enter');
  await modal.waitFor({ state: 'hidden' });
  assert.match(await get('[data-draft-status]').innerText(), /To undo, open Feature designs → Proposals/);
  assert.equal((await doc()).layers.length, 2);
  assert.equal((await doc()).tables[0].rows[1]['returns-status'], 'Outstanding');
  assert.equal((await doc()).tables[0].rows[0]['returns-status'], 'Outstanding');
  assert.equal(new URL(page.url()).search, link);

  // Reconnect without a registration file. Review history and undo belong
  // to the human workspace, independent of the external connection.
  await page.goto('about:blank');
  await server.stop();
  process.env.AURA_WORKSPACE_CLIENTS = '';
  server = await serve();
  await unlock(link);
  await get('[data-file-title]:not([data-dirty])').waitFor();
  await get('[data-page="1"]:visible').click();
  await button(page, 'Record action Mark received').click();
  await button(page, 'Expand all').click();
  const label = page.getByRole('textbox', { name: 'Label', exact: true });
  await label.fill('Record return');
  await label.press('Tab');
  await get('[data-file-title][data-dirty]').waitFor();
  await proposals();
  await button(modal, 'Review or undo').click();
  await button(modal, 'Undo adoption').waitFor();
  assert.ok(await button(modal, 'Undo adoption').isDisabled());
  await get('[data-close-proposals]').click();
  await get('[data-close-library]').click();
  await get('[data-do=undo]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
  await proposals();
  assert.equal(await button(modal, 'New access').count(), 0);
  await button(modal, 'Review or undo').click();
  await button(modal, 'Play previous version').click();
  await player.getByRole('heading', { name: 'Revision 1 · Before adoption · Returns desk' }).waitFor();
  await button(modal, 'Back to comparison').click();
  await button(modal, 'Play adopted version').click();
  await player.getByRole('heading', { name: 'Revision 2 · Adopted · Returns desk' }).waitFor();
  await combo(player, 'Start from').selectOption({ label: 'Check in Geology' });
  await button(player, 'Mark received').waitFor();
  await button(modal, 'Back to comparison').click();
  await button(modal, 'Undo adoption').click();
  await button(modal, 'Confirm undo').click();
  await modal.waitFor({ state: 'hidden' });
  assert.deepEqual((await doc()).layers[0].children, []);
  assert.deepEqual(errors, []);
  assert.equal(host.log() + wrong.log() + fresh.log(), '');
});
