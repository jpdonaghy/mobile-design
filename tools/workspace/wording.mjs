// Real workspace journey. The author only uses the editor's visible controls.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';
import { createAssignments } from './interpreter-exercise.mjs';

const button = (el, name) => el.getByRole('button', { name, exact: true });
const field = (el, name) => el.getByRole('textbox', { name, exact: true });
const check = (el, name) => el.getByRole('checkbox', { name, exact: true });

test('Cross-screen wording · a blank queue, details and edit form, one exception, Undo and reopen', { timeout: 90000 }, async t => {
  const database = localDatabase(randomUUID());
  const key = randomUUID();
  let browser, server;
  t.after(async () => {
    try {
      await browser?.close();
      await server?.stop();
    } finally {
      database.stop();
    }
  });
  Object.assign(process.env, await database.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: key, AURA_WORKSPACE_REVIEWER_KEY: randomUUID(),
    AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_CLIENTS: '', AURA_MCP_PROFILE: '',
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const { page, instance } = await open({ media: 'reduced-motion', dpr: 1 });
  browser = instance;
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(9000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue();
    errors.push('External request ' + url.origin);
    return route.abort();
  });
  const get = selector => page.locator(selector);
  const doc = async () => JSON.parse(await get('[data-playground][data-aura-ready]').getAttribute('data-playground'));
  const unlock = async () => {
    await get('[data-workspace-key]').fill(key);
    await get('[data-workspace-key]').press('Enter');
  };
  await page.goto(origin + '/sub/path/playground/index.html');
  await get('[data-open-library]').click();
  await unlock();
  const before = await createAssignments(page);
  const clean = get('[data-file-title]:not([data-dirty])');

  const search = get('[data-screen-search]');
  const dialog = page.getByRole('dialog', { name: 'Find and replace' });
  await search.fill('Assignment');
  await button(page, 'Find and replace').press('Enter');
  assert.equal(await field(dialog, 'Find text').inputValue(), 'Assignment');
  const replacement = field(dialog, 'Replace with');
  await replacement.fill('Booking');
  await check(dialog, 'Select all').uncheck();
  assert.ok(await button(dialog, 'Replace selected').isDisabled());
  await check(dialog, 'Select all').check();
  const exception = dialog.locator('label').filter({ hasText: 'Assignment saved' }).getByRole('checkbox');
  await exception.uncheck();
  await replacement.fill('A'.repeat(100));
  assert.ok(await button(dialog, 'Replace selected').isDisabled());
  await replacement.fill('Booking');
  assert.equal(await exception.isChecked(), false);
  assert.doesNotMatch(await dialog.innerText(), /Assignment confirmed/);
  await button(dialog, 'Replace selected').press('Enter');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await search.inputValue(), '');
  const after = await doc();
  const [queue, detail, edit] = after.layers;
  assert.equal(queue.children[0].listHeading, 'Booking queue');
  assert.equal(detail.label, 'Booking details');
  assert.equal(detail.children.at(-1).label, 'Edit Booking');
  assert.equal(detail.children.at(-1).target, edit.id);
  assert.equal(edit.label, 'Edit Booking');
  assert.equal(edit.toast, 'Assignment saved');
  assert.deepEqual(after.tables, before.tables);
  await get('[data-do=undo]').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await clean.waitFor();
  await get('[data-do=redo]').click();
  assert.deepEqual((await doc()).layers, after.layers);
  await page.keyboard.press('Control+s');
  await clean.waitFor();
  await page.reload();
  await clean.waitFor();
  assert.deepEqual((await doc()).layers, after.layers);
  assert.deepEqual((await doc()).tables, before.tables);
  assert.deepEqual(errors, []);
});
