// Run against the disposable workspace after the restart and recovery exercises.
// All changes go through the editor. Interrupt only the transport after a commit.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';

const author = process.env.AURA_WORKSPACE_AUTHOR_KEY;
const reviewer = process.env.AURA_WORKSPACE_REVIEWER_KEY;
const closed = page => page.locator('[data-library-dialog]').waitFor({ state: 'hidden' });
const saved = page => page.locator('[data-file-title]:not([data-dirty])').waitFor();
const files = page => page.locator('[data-open-library]').click();
const from = page => page.locator('[data-history-from]');
const to = page => page.locator('[data-history-to]');
const restore = page => page.locator('[data-restore-revision]');
const confirm = page => page.locator('[data-confirm-restore]');

async function board(page) {
  const form = page.locator('[data-form=board]:visible');
  await form.waitFor();
  const collapsed = form.locator('details:not([open])').filter({ has: page.locator('[data-prop=label]') });
  if (await collapsed.count()) await collapsed.locator('summary').click();
  return form.locator('[data-prop=label] input');
}

async function edit(page, label) {
  const input = await board(page);
  await input.fill(label);
  await input.press('Tab');
  await page.locator('[data-file-title][data-dirty]').waitFor();
  await page.locator('[data-draft-status]').filter({ hasText: 'Saved in this browser' }).waitFor();
}

async function write(page, url, act) {
  const [reply] = await Promise.all([
    page.waitForResponse(r => r.url() === url && r.request().method() === 'PUT'),
    act(),
  ]);
  return reply;
}

async function compare(page, before, after) {
  const changes = page.locator('[data-history-changes]');
  await changes.filter({ hasText: before }).filter({ hasText: after }).waitFor();
}

async function history(page) {
  await page.locator('[data-open-history]').click();
  await page.locator('[data-history-view]').waitFor();
}

async function blocked(control) {
  assert.ok(await control.isHidden() || await control.isDisabled());
}

test('workspace · compare competing edits, race a restore and retry without losing later checkpoints', {
  timeout: 120000,
}, async t => {
  assert.ok(process.env.AURA_TEST_PG_PORT && process.env.AURA_TEST_PG_PORT === process.env.AURA_PG_PORT);
  assert.ok(author && reviewer && author !== reviewer);
  const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  t.after(() => server.stop());
  const origin = 'http://127.0.0.1:' + server.address.port;
  const base = origin + '/sub/path/playground/';
  const folder = base + 'index.html?workspace=local&feature=volunteer-visits';
  const link = folder + '&design=arrivals';
  const api = base + 'workspace/volunteer-visits/arrivals';
  const log = api + '/history.json';
  const historical = revision => api + '/revisions/' + revision + '.json';
  const restoreUrl = api + '/restore.json';
  const request = (url, key, body) => fetch(url, {
    headers: {
      origin, 'x-aura-design': '1', 'content-type': 'application/json',
      ...(key && { authorization: 'Bearer ' + key }),
    },
    ...(body && { method: 'PUT', body: JSON.stringify(body) }),
  });
  async function read(url) {
    const result = await request(url, reviewer);
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    return result.json();
  }
  const revisions = async () => (await read(log)).revisions;
  const { instance, page } = await open({ media: 'reduced-motion' });
  t.after(() => instance.close());
  const errors = [];
  async function enter(tab, key, url) {
    tab.setDefaultTimeout(15000);
    tab.on('pageerror', error => errors.push(error.message));
    tab.on('dialog', async dialog => {
      if (dialog.type() === 'beforeunload') return dialog.accept();
      errors.push('Unexpected dialog: ' + dialog.message());
      await dialog.dismiss();
    });
    await tab.goto(url);
    await tab.locator('[data-playground][data-aura-ready]').waitFor({ timeout: 30000 });
    const input = tab.locator('[data-workspace-key]');
    await input.fill(key);
    await input.press('Enter');
    if (url === link) await saved(tab);
  }
  async function checkpoint(tab, name, { loseReply = false } = {}) {
    await files(tab);
    await tab.locator('[data-design-name]').fill('Arrivals');
    const label = tab.locator('[data-checkpoint-name]');
    assert.equal(await label.getAttribute('maxlength'), '80');
    await label.fill(name);
    const url = api + '.json';
    const submit = () => tab.locator('[data-write-design]').click();
    let reply;
    if (loseReply) {
      let sent, committed;
      await tab.route(url, async route => {
        sent = route.request().postDataJSON();
        committed = await (await route.fetch()).json();
        await route.abort();
      }, { times: 1 });
      await submit();
      await tab.locator('[data-file-note][data-error]').waitFor();
      assert.equal(sent.checkpoint, name);
      await tab.reload();
      await tab.locator('[data-recover-draft]').click();
      await closed(tab);
      await tab.locator('[data-draft-status]').filter({ hasText: 'Saved in this browser' }).waitFor();
      reply = await write(tab, url, () => tab.keyboard.press('Control+s'));
      assert.deepEqual(reply.request().postDataJSON(), sent);
      assert.equal((await reply.json()).revision, committed.revision);
    } else {
      reply = await write(tab, url, submit);
    }
    assert.equal(reply.status(), 200);
    await closed(tab);
    await saved(tab);
    return reply.json();
  }

  await enter(page, author, folder);
  await page.locator('[data-new-design]').click();
  await closed(page);
  await edit(page, 'Group visits');
  const first = await checkpoint(page, 'Before walk-ins');
  assert.equal(page.url(), link);
  const other = await instance.newPage();
  await enter(other, author, link);
  await edit(other, 'Unscheduled arrivals');
  await edit(page, 'Walk-in desk');
  await page.locator('[data-device=duo]').click();
  if (await page.locator('[data-duo]').isHidden()) await page.locator('[data-layout-switch]').click();
  for (const type of ['list-pane', 'pane-nav']) {
    await page.locator('[data-do=inside]').click();
    await page.locator('[data-add="' + type + '"]').click();
  }
  await page.locator('[data-device=iphone]').click();
  const second = await checkpoint(page, 'Staffed desk', { loseReply: true });

  // An author can inspect the difference against the actual latest save,
  // return to the folder and keep the stale edit as an independent design.
  const conflict = await write(other, api + '.json', () => other.keyboard.press('Control+s'));
  assert.equal(conflict.status(), 409);
  assert.equal(conflict.request().postDataJSON().revision, first.revision);
  await other.locator('[data-file-note][data-error]').filter({ hasText: 'Version history' }).waitFor();
  await history(other);
  await compare(other, 'Walk-in desk', 'Unscheduled arrivals');
  assert.equal(await from(other).inputValue(), second.revision);
  assert.equal(await to(other).inputValue(), 'draft');
  await from(other).selectOption(first.revision);
  await compare(other, 'Group visits', 'Unscheduled arrivals');
  await blocked(restore(other));
  await other.locator('[data-history-back]').click();
  await other.locator('[data-design-name]').fill('Alternative arrivals');
  await other.locator('[data-copy-design]').click();
  await closed(other);
  const copy = await read(base + 'workspace/volunteer-visits/alternative-arrivals.json');
  assert.equal(copy.source.revision, first.revision);
  assert.equal(copy.document.layouts.phone[0].label, 'Unscheduled arrivals');

  const review = await instance.newPage();
  await enter(review, reviewer, link);
  await files(review);
  await history(review);
  await compare(review, 'Group visits', 'Walk-in desk');
  const canvases = review.locator('[data-history-screen-view] [data-aura-ready]');
  await canvases.nth(1).waitFor({ timeout: 30000 });
  assert.equal(await canvases.count(), 2);
  // A ready Flutter view can still paint half outside a centred frame.
  for (const width of [1280, 390]) {
    await review.setViewportSize({ width, height: 840 });
    await review.waitForFunction(() =>
      [...document.querySelectorAll('[data-history-screen-view]')].every(box => {
        const frame = box.getBoundingClientRect();
        const view = box.querySelector('flutter-view')?.getBoundingClientRect();
        const canvas = box.querySelector('flt-glass-pane')?.getBoundingClientRect();
        return view && canvas && frame.width > 0 && Math.abs(canvas.left - frame.left) < 1 &&
          Math.abs(view.right - frame.right) < 1 && Math.abs(view.bottom - frame.bottom) < 1;
      }));
  }
  const screen = review.locator('[data-history-screen]');
  await screen.selectOption(second.document.layouts.split[0].id);
  const frames = review.locator('[data-history-screen-view]');
  assert.equal(await frames.first().textContent(), 'Empty Duo layout');
  await frames.last().locator('.sc-layout').waitFor();
  assert.equal(await canvases.count(), 0);
  await screen.selectOption(first.document.layouts.phone[0].id);
  await canvases.nth(1).waitFor();
  assert.equal(await from(review).inputValue(), first.revision);
  assert.equal(await to(review).inputValue(), second.revision);
  assert.match(await review.locator('[data-history-view]').textContent(), /Before walk-ins/);
  assert.match(await review.locator('[data-history-view]').textContent(), /Staffed desk/);
  await blocked(restore(review));
  await review.close();
  const body = { revision: second.revision, restoreFrom: first.revision, requestId: randomUUID() };
  for (const key of [undefined, randomUUID()]) {
    for (const url of [log, historical(first.revision), restoreUrl]) {
      const denied = await request(url, key, url === restoreUrl ? body : undefined);
      assert.equal(denied.status, 401);
      assert.doesNotMatch(await denied.text(), /Before walk-ins|Group visits|Staffed desk|Walk-in desk/);
    }
  }
  assert.equal((await request(restoreUrl, reviewer, body)).status, 403);
  assert.deepEqual((await read(historical(first.revision))).document, first.document);
  const initial = await revisions();
  assert.deepEqual(initial.map(r => r.checkpoint), ['Staffed desk', 'Before walk-ins']);

  // Cancelling leaves both the persisted versions and the open design alone.
  await files(page);
  await history(page);
  await compare(page, 'Group visits', 'Walk-in desk');
  await restore(page).click();
  await page.locator('[data-cancel-restore]').click();
  assert.deepEqual(await revisions(), initial);
  const rendered = await page.locator('.pg-stage [data-playground][data-aura-ready]').getAttribute('data-playground');
  assert.equal(JSON.parse(rendered).layers[0].label, 'Walk-in desk');

  // The confirmation must refer to what we actually compared. A newer save
  // in the other profile prevents this restore from silently superseding it.
  await restore(page).click();
  await confirm(page).waitFor();
  await other.goto(link);
  await saved(other);
  await edit(other, 'Group and walk-in desk');
  const third = await checkpoint(other, 'Combined queue');
  const stale = await write(page, restoreUrl, () => confirm(page).click());
  assert.equal(stale.status(), 409);
  assert.equal(stale.request().postDataJSON().revision, second.revision);
  assert.equal((await read(api + '.json')).revision, third.revision);
  await other.close();
  await page.locator('[data-refresh-history]').click();
  await compare(page, 'Walk-in desk', 'Group and walk-in desk');
  await from(page).selectOption(first.revision);
  await compare(page, 'Group visits', 'Group and walk-in desk');
  assert.equal(await to(page).inputValue(), third.revision);

  // PostgreSQL completes the restore but its response never reaches the editor.
  // Explicit confirmation again must acknowledge that same revision exactly once.
  const attempts = [];
  let committed;
  await page.route(restoreUrl, async route => {
    attempts.push(route.request().postDataJSON());
    if (attempts.length > 1) return route.continue();
    const response = await route.fetch();
    committed = await response.json();
    await route.abort();
  });
  await restore(page).click();
  await Promise.all([page.waitForEvent('requestfailed', r => r.url() === restoreUrl), confirm(page).click()]);
  assert.equal(attempts[0].restoreFrom, first.revision);
  assert.equal(attempts[0].revision, third.revision);
  assert.ok(attempts[0].requestId);
  assert.deepEqual(committed.document, first.document);
  const retry = await write(page, restoreUrl, () => confirm(page).click());
  assert.equal(retry.status(), 200);
  assert.deepEqual(attempts, [attempts[0], attempts[0]]);
  assert.equal((await retry.json()).revision, committed.revision);
  await closed(page);
  await saved(page);
  assert.equal(await (await board(page)).inputValue(), 'Group visits');
  const final = await revisions();
  assert.deepEqual(final.map(r => r.number), [4, 3, 2, 1]);
  assert.equal(final[0].restoredFrom, first.revision);
  assert.equal(final[0].revision, committed.revision);
  assert.equal(final[1].checkpoint, 'Combined queue');
  assert.deepEqual(final.slice(2), initial);
  for (const file of [first, second, third, committed])
    assert.deepEqual((await read(historical(file.revision))).document, file.document);
  assert.deepEqual(errors, []);
});
