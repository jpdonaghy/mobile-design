import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';
import { createAssignments } from './interpreter-exercise.mjs';

const button = (el, name) => el.getByRole('button', { name, exact: true });
const panel = p => p.locator('[data-combine-dialog]');
const activity = p => p.locator('[data-activity]');
const saved = p => p.locator('[data-file-title]:not([data-dirty])').waitFor();
const changes = p => button(activity(p), 'Review changes').click();
const edit = async (p, control, value) => {
  const expand = button(p, 'Expand all');
  if (await expand.isVisible()) await expand.click();
  await control.fill(value);
  await control.press('Tab');
  await p.locator('[data-draft-status]').filter({ hasText: 'Saved in this browser' }).waitFor();
};
async function action(p, label, value) {
  await p.locator('[data-page="1"]:visible').click();
  await p.locator('[data-select]:visible').filter({ hasText: label }).first().click();
  await edit(p, p.getByRole('textbox', { name: 'Label', exact: true }), value);
}
async function queue(p, value) {
  await p.locator('[data-page="0"]:visible').click();
  await p.locator('[data-select]:visible').filter({ hasText: /collection|assignment queue/i }).first().click();
  await edit(p, p.getByRole('textbox', { name: 'Heading above results' }), value);
}

test('Two local authors · independent edits, competing action wording, offline recovery and revocation', { timeout: 125000 }, async t => {
  const db = localDatabase(randomUUID());
  const author = randomUUID(), peer = randomUUID(), reader = randomUUID();
  let server, browser;
  t.after(async () => {
    try { await browser?.close(); await server?.stop(); }
    finally { db.stop(); }
  });
  Object.assign(process.env, await db.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reader,
    AURA_WORKSPACE_COLLABORATOR_KEY: peer, AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_CLIENTS: '',
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const base = origin + '/sub/path/playground/';
  const endpoint = base + 'workspace/visiting-interpreters/assignments';
  const call = (key, url, body, workspace) => fetch(url, {
    headers: { origin, authorization: 'Bearer ' + key, 'x-aura-design': '1', 'content-type': 'application/json',
      ...(workspace && { 'x-aura-workspace': workspace }) },
    ...(body && { method: 'PUT', body: JSON.stringify(body) }),
  });
  const read = async (suffix = '') => {
    const response = await call(reader, endpoint + suffix + '.json');
    assert.equal(response.status, 200);
    return response.json();
  };
  const authorize = mode => execFileSync(process.execPath, ['tools/workspace/collaborator.mjs', mode]);
  const { instance, page } = await open({ media: 'reduced-motion', dpr: 1 });
  browser = instance;
  const other = await (await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })).newPage();
  const errors = [], pulses = [];
  for (const p of [page, other]) {
    p.setDefaultTimeout(11500);
    p.on('pageerror', e => errors.push(e.message));
    p.on('dialog', d => d.accept());
    await p.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.href === endpoint + '/presence.json') pulses.push(route.request().postDataJSON());
      if (url.origin === origin || !['http:', 'https:'].includes(url.protocol)) return route.continue();
      errors.push('Unexpected external request');
      return route.abort();
    });
  }
  const unlock = async (p, key) => {
    await p.locator('[data-workspace-key]').fill(key);
    await p.locator('[data-workspace-key]').press('Enter');
  };
  await page.goto(base + 'index.html?workspace=local');
  await unlock(page, author);
  await createAssignments(page);
  const initial = await read();
  assert.equal((await call(peer, endpoint + '.json')).status, 403);
  authorize('enable');
  const visit = { tab: randomUUID(), mode: 'editing' };
  const pulse = (key, body, id) => call(key, endpoint + '/presence.json', body, id);
  assert.equal((await pulse(reader, visit, initial.workspaceId)).status, 403);
  assert.equal((await pulse(peer, visit)).status, 409);
  assert.equal((await pulse(peer, { ...visit, identity: 'local' }, initial.workspaceId)).status, 400);
  await other.goto(page.url());
  await unlock(other, peer);
  await saved(other);
  await activity(page).filter({ hasText: 'collaborator viewing' }).waitFor();
  await action(other, 'Edit assignment', 'Update location');
  await activity(page).filter({ hasText: 'collaborator editing' }).waitFor();
  await queue(page, 'Today’s assignments');
  await page.keyboard.press('Control+s');
  await saved(page);
  await changes(other);
  const merge = panel(other);
  await button(merge, 'Save revision 3').waitFor();
  assert.equal(await merge.locator('fieldset').count(), 0);
  assert.match(await merge.innerText(), /Update location/);
  await button(merge, 'Save revision 3').click();
  await merge.waitFor({ state: 'hidden' });
  const combined = await read();
  assert.match(JSON.stringify(combined.document), /Today’s assignments/);
  assert.match(JSON.stringify(combined.document), /Update location/);
  assert.deepEqual(combined.document.tables, initial.document.tables);
  await changes(page);
  await button(panel(page), 'Open latest').click();
  await panel(page).waitFor({ state: 'hidden' });

  await other.context().setOffline(true);
  await action(other, 'Update location', 'Move meeting');
  await activity(other).filter({ hasText: 'Offline' }).waitFor();
  await action(page, 'Update location', 'Edit room');
  await page.keyboard.press('Control+s');
  await saved(page);
  await other.context().setOffline(false);
  await changes(other);
  const mine = merge.getByRole('radio', { name: /My edit.*Move meeting/ });
  await mine.waitFor();
  assert.match(await merge.innerText(), /Edit room/);
  assert.ok(await button(merge, 'Save combined revision').isDisabled());
  await mine.check();

  // An intervening independent save invalidates the choice, even though
  // it changed a different screen. Require a fresh human decision.
  await queue(page, 'Assignments today');
  await page.keyboard.press('Control+s');
  await saved(page);
  await button(merge, 'Save revision 5').click();
  await merge.getByText(/Refresh this comparison/).waitFor();
  assert.equal((await read('/history')).revisions.length, 5);
  await button(merge, 'Refresh').click();
  await mine.waitFor();
  assert.ok(!await mine.isChecked());
  await mine.check();
  const attempts = [];
  await other.route(endpoint + '.json', async route => {
    const req = route.request();
    if (req.method() !== 'PUT') return route.continue();
    attempts.push(req.postDataJSON().requestId);
    if (attempts.length > 1) return route.continue();
    const reply = await route.fetch();
    assert.equal(reply.status(), 200);
    await route.abort();
  });
  await button(merge, 'Save revision 6').click();
  await merge.getByText(/Workspace unavailable/).waitFor();
  await button(merge, 'Save revision 6').click();
  await merge.waitFor({ state: 'hidden' });
  assert.equal(attempts.length, 2);
  assert.equal(attempts[0], attempts[1]);
  const final = await read();
  assert.match(JSON.stringify(final.document), /Move meeting/);
  assert.match(JSON.stringify(final.document), /Assignments today/);
  assert.deepEqual((await read('/history')).revisions.map(r => r.author),
    ['collaborator', 'local', 'local', 'collaborator', 'local', 'local']);
  assert.ok(pulses.length > 2 && pulses.every(p => Object.keys(p).sort().join(',') === 'mode,tab'));
  authorize('disable');
  assert.equal((await pulse(peer, visit, initial.workspaceId)).status, 403);
  await activity(other).filter({ hasText: 'Check workspace access' }).waitFor();
  assert.deepEqual(errors, []);
});
