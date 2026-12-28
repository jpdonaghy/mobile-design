// Run after the save/reopen exercise, against its disposable database.
// Interrupt only the transport. Every successful write goes to PostgreSQL.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';

const author = process.env.AURA_WORKSPACE_AUTHOR_KEY;
const reviewer = process.env.AURA_WORKSPACE_REVIEWER_KEY;
const pending = 'Private orientation ' + randomUUID();
const design = 'volunteer-visits/visits.json';
const closed = page => page.locator('[data-library-dialog]').waitFor({ state: 'hidden' });
const saved = page => page.locator('[data-file-title]:not([data-dirty])').waitFor();
const status = (page, text) => page.locator('[data-draft-status]').filter({ hasText: text }).waitFor();
const recover = page => page.locator('[data-recover-draft]');

async function enterKey(page, key) {
  const input = page.locator('[data-workspace-key]');
  await input.waitFor();
  assert.ok(await page.locator('[data-file-title]').isHidden());
  assert.equal(await recover(page).count(), 0);
  await input.fill(key);
  await input.press('Enter');
}

async function unlock(page, key) {
  await enterKey(page, key);
  await saved(page);
  await closed(page);
}

async function restore(page) {
  await page.reload();
  await recover(page).click();
  await closed(page);
  await page.locator('[data-file-title][data-dirty]').waitFor();
  await status(page, 'Saved in this browser');
}

async function save(page, url) {
  const [reply] = await Promise.all([
    page.waitForResponse(r => r.url() === url && r.request().method() === 'PUT'),
    page.keyboard.press('Control+s'),
  ]);
  return reply;
}

async function row(page) {
  const phone = page.locator('[data-playground][data-aura-ready]');
  const { tables } = JSON.parse(await phone.getAttribute('data-playground'));
  return Object.values(tables[0].rows[0]);
}

async function edit(page, value) {
  await page.locator('[data-do=data]').click();
  const data = page.locator('[data-tables-dialog]');
  await data.locator('[data-cell="0-0"]').fill(value);
  await data.locator('[data-apply]').click();
  await page.locator('[data-file-title][data-dirty]').waitFor();
  assert.ok((await row(page)).includes(value));
}

async function workspace(t) {
  assert.ok(process.env.AURA_TEST_PG_PORT && process.env.AURA_TEST_PG_PORT === process.env.AURA_PG_PORT);
  assert.ok(author && reviewer && author !== reviewer);
  const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  t.after(() => server.stop());
  const origin = 'http://127.0.0.1:' + server.address.port;
  const base = origin + '/sub/path/playground/';
  const api = base + 'workspace/';
  const link = base + 'index.html?workspace=local&feature=volunteer-visits&design=visits';
  const request = (path, key, body, workspaceId) => fetch(api + path, {
    headers: {
      origin, 'x-aura-design': '1', 'content-type': 'application/json',
      ...(key && { authorization: 'Bearer ' + key }),
      ...(workspaceId && { 'x-aura-workspace': workspaceId }),
    },
    ...(body && { method: 'PUT', body: JSON.stringify(body) }),
  });
  async function read(path, key) {
    const response = await request(path, key);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return response.json();
  }

  const { instance, context, page } = await open({ media: 'reduced-motion' });
  t.after(() => instance.close());
  const errors = [];
  async function visit(tab, url = link) {
    tab.setDefaultTimeout(15000);
    tab.on('pageerror', e => errors.push(e.message));
    tab.on('dialog', async dialog => {
      if (dialog.type() === 'beforeunload') return dialog.accept();
      errors.push('Unexpected dialog: ' + dialog.message());
      await dialog.dismiss();
    });
    await tab.goto(url);
    await tab.locator('[data-playground][data-aura-ready]').waitFor({ timeout: 30000 });
  }
  return { base, api, request, read, instance, context, page, errors, visit };
}

test('workspace · recover an interrupted save without exposing pending edits or writing twice', {
  timeout: 120000,
}, async t => {
  const { api, request, read, instance, context, page, errors, visit } = await workspace(t);
  const original = await read(design, author);
  const own = await read('index.json', author);
  const review = await read('index.json', reviewer);
  assert.ok(own.workspaceId && own.workspaceId === review.workspaceId);
  assert.notEqual(own.identity, review.identity);
  assert.equal(own.writable, true);
  assert.equal(review.writable, false);
  const different = randomUUID();
  assert.equal((await request(design, author, undefined, different)).status, 409);
  for (const key of [undefined, randomUUID()]) {
    for (const path of ['index.json', design]) {
      const denied = await request(path, key);
      assert.equal(denied.status, 401);
      assert.doesNotMatch(await denied.text(), /volunteer-visits|Organise orientation|Room B/);
    }
  }

  await visit(page);
  await unlock(page, author);
  await edit(page, pending);
  await status(page, 'Saved in this browser');

  // The first attempt never reaches the server. The second commits but its
  // response is lost. The last retry must identify that exact same write.
  const writes = [];
  const destinations = [];
  let committed;
  await page.route(api + design, async route => {
    if (route.request().method() !== 'PUT') return route.continue();
    writes.push(route.request().postDataJSON());
    destinations.push(route.request().headers()['x-aura-workspace']);
    if (writes.length === 1) return route.abort();
    if (writes.length === 2) {
      const response = await route.fetch();
      committed = await response.json();
      return route.abort();
    }
    return route.continue();
  });
  async function interrupt() {
    await page.keyboard.press('Control+s');
    await page.locator('[data-file-note][data-error]').waitFor();
    assert.ok(await page.locator('[data-file-title][data-dirty]').isVisible());
  }
  await interrupt();
  assert.equal(writes.length, 1);
  assert.ok(writes[0].requestId);
  assert.equal(writes[0].revision, original.revision);
  assert.equal((await request(design, author, writes[0], different)).status, 409);
  assert.equal((await request(design, reviewer, writes[0])).status, 403);
  assert.equal((await read(design, reviewer)).revision, original.revision);

  // A reviewer tab shares this profile's IndexedDB. A new profile signed
  // in as the author has access to the confirmed version alone.
  for (const [tab, key] of [[await context.newPage(), reviewer], [await instance.newPage(), author]]) {
    await visit(tab);
    await unlock(tab, key);
    const values = await row(tab);
    assert.ok(values.includes('Orientation') && !values.includes(pending));
    await tab.locator('[data-open-library]').click();
    await tab.locator('[data-feature-info] details').waitFor();
    assert.equal(await recover(tab).count(), 0);
    if (key === reviewer) {
      for (const control of ['write-design', 'copy-design', 'new-feature'])
        assert.ok(await tab.locator('[data-' + control + ']').isHidden());
    }
    await tab.close();
  }

  await restore(page);
  assert.ok((await row(page)).includes(pending));
  await interrupt();
  assert.deepEqual(writes[1], writes[0]);
  assert.ok(committed?.revision && committed.revision !== original.revision);
  assert.deepEqual(committed.document, writes[0].document);
  await restore(page);
  assert.ok((await row(page)).includes(pending));
  const reply = await save(page, api + design);
  assert.equal(reply.status(), 200);
  assert.equal((await reply.json()).revision, committed.revision);
  assert.deepEqual(writes, [writes[0], writes[0], writes[0]]);
  assert.deepEqual(destinations, Array(3).fill(own.workspaceId));
  await saved(page);
  await status(page, 'Saved to workspace');
  assert.equal((await read(design, reviewer)).revision, committed.revision);
  assert.equal((await request(design, reviewer, writes[0])).status, 403);
  await page.reload();
  await saved(page);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-feature-info] details').waitFor();
  assert.equal(await recover(page).count(), 0);
  await page.locator('[data-workspace-lock]').click();
  await page.locator('[data-workspace-key]').waitFor();
  assert.ok(!(await page.content()).includes(pending));

  // Browser storage policy can prevent even opening IndexedDB. The editor
  // must still support explicit saves and avoid false recovery assurances.
  const limited = await instance.newPage();
  await limited.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() { throw new DOMException('Storage unavailable', 'SecurityError'); },
    });
  });
  await visit(limited);
  await unlock(limited, author);
  await edit(limited, 'Orientation');
  await status(limited, /unavailable/i);
  assert.ok((await row(limited)).includes('Orientation'));
  assert.equal((await read(design, reviewer)).revision, committed.revision);
  await limited.keyboard.press('Control+s');
  await saved(limited);
  const final = await read(design, reviewer);
  assert.notEqual(final.revision, committed.revision);
  assert.deepEqual(final.document, original.document);
  assert.deepEqual(errors, []);
});

async function boardName(page) {
  const form = page.locator('[data-form=board]:visible');
  await form.waitFor();
  const collapsed = form.locator('details:not([open])').filter({ has: page.locator('[data-prop=label]') });
  if (await collapsed.count()) await collapsed.locator('summary').click();
  return form.locator('[data-prop=label] input');
}

async function nameBoard(page, value) {
  const input = await boardName(page);
  await input.fill(value);
  await input.press('Tab');
  await page.locator('[data-file-title][data-dirty]').waitFor();
  await status(page, 'Saved in this browser');
  assert.equal(await input.inputValue(), value);
}

async function checkStorage(page, marker) {
  const storage = await page.evaluate(async () => {
    const read = request => new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const db = await read(indexedDB.open('aura-playground-drafts'));
    try {
      const rows = await read(db.transaction('drafts').objectStore('drafts').getAll());
      return {
        count: rows.length,
        bytes: JSON.stringify(rows, (_, value) =>
          value instanceof ArrayBuffer ? new TextDecoder().decode(value) : value),
      };
    } finally {
      db.close();
    }
  });
  assert.equal(storage.count, 1);
  assert.ok(!storage.bytes.includes(marker) && !storage.bytes.includes(author));
}

test('workspace · recover before the first save, then preserve two competing edits', {
  timeout: 120000,
}, async t => {
  const { base, api, context, page, errors, visit, read } = await workspace(t);
  const feature = 'volunteer-visits';
  const folder = base + 'index.html?workspace=local&feature=' + feature;
  const path = feature + '/front-desk.json';
  const marker = 'Private desk ' + randomUUID();
  await visit(page, folder);
  await enterKey(page, author);
  await page.locator('[data-new-design]').click();
  await closed(page);
  await nameBoard(page, marker);
  assert.equal(page.url(), folder);
  await checkStorage(page, marker);
  await restore(page);
  assert.equal(await (await boardName(page)).inputValue(), marker);
  const index = await read('index.json', author);
  assert.ok(!index.features.find(f => f.id === feature).designs.some(d => d.id === 'front-desk'));

  // The commit changes a temporary design ID into a stable one before
  // the browser receives a response. Recover the intended name and request.
  let sent, committed;
  await page.route(api + path, async route => {
    sent = route.request().postDataJSON();
    const result = await route.fetch();
    committed = await result.json();
    return route.abort();
  }, { times: 1 });
  await page.keyboard.press('Control+s');
  await page.locator('[data-design-name]').fill('Front desk');
  await page.locator('[data-write-design]').click();
  await page.locator('[data-file-note][data-error]').waitFor();
  assert.ok(sent.requestId && sent.revision === null);
  assert.equal(committed.document.layouts.phone[0].label, marker);
  await restore(page);
  assert.equal(await page.locator('[data-file-title]').textContent(), 'Front desk');
  const retry = await save(page, api + path);
  assert.deepEqual(retry.request().postDataJSON(), sent);
  assert.equal((await retry.json()).revision, committed.revision);
  await saved(page);
  await status(page, 'Saved to workspace');
  assert.equal(page.url(), folder + '&design=front-desk');

  // Both tabs edit the same saved revision. Closing recovery in tab B must
  // leave A's work intact, including when B saves and clears its own draft.
  await nameBoard(page, 'Arrival list');
  const other = await context.newPage();
  await visit(other, page.url());
  await enterKey(other, author);
  await recover(other).waitFor();
  await other.locator('[data-close-library]').click();
  await closed(other);
  assert.equal(await (await boardName(other)).inputValue(), marker);
  // B is looking at an older recovery entry while A continues working.
  // Recovering that snapshot in B must leave A's newer edit intact.
  await other.locator('[data-open-library]').click();
  await recover(other).waitFor();
  await nameBoard(page, 'Arrival desk');
  await recover(other).click();
  await closed(other);
  assert.equal(await (await boardName(other)).inputValue(), 'Arrival list');
  await nameBoard(other, 'Check-in queue');
  const accepted = await save(other, api + path);
  assert.equal(accepted.status(), 200);
  const updated = await accepted.json();
  assert.equal(accepted.request().postDataJSON().revision, committed.revision);
  await saved(other);
  await other.close();
  await restore(page);
  assert.equal(await (await boardName(page)).inputValue(), 'Arrival desk');
  const stale = await save(page, api + path);
  assert.equal(stale.status(), 409);
  assert.equal(stale.request().postDataJSON().revision, committed.revision);
  await page.locator('[data-file-note][data-error]').waitFor();
  await page.locator('[data-design-name]').fill('Arrival alternative');
  await page.locator('[data-copy-design]').click();
  await closed(page);
  await saved(page);
  assert.equal(page.url(), folder + '&design=arrival-alternative');
  const current = await read(path, reviewer);
  const copy = await read(feature + '/arrival-alternative.json', reviewer);
  assert.equal(current.revision, updated.revision);
  assert.equal(current.document.layouts.phone[0].label, 'Check-in queue');
  assert.equal(copy.document.layouts.phone[0].label, 'Arrival desk');
  assert.equal(copy.source.revision, committed.revision);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-feature-info] details').waitFor();
  assert.equal(await recover(page).count(), 0);
  assert.deepEqual(errors, []);
});
