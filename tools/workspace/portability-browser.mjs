// Reuse the work created through the editor by browser, recovery and history.
// Only the backup file crosses into the second disposable PostgreSQL instance.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { connectWorkspace } from '../workspace-store.ts';
import { localDatabase } from './local-database.mjs';
import { fixedReview } from './portability-review.mjs';
import { databaseSettings } from './settings.mjs';

const feature = 'volunteer-visits';
const visits = feature + '/visits';
const arrivals = feature + '/arrivals';
const history = arrivals + '/history';

test('workspace · reopen a backup under fresh local keys, replay a review and edit independently', {
  timeout: 120000,
}, async t => {
  const { AURA_TEST_PG_PORT: port, AURA_PG_PASSWORD: password, AURA_WORKSPACE_AUTHOR_KEY: oldAuthor,
    AURA_WORKSPACE_REVIEWER_KEY: oldReviewer } = process.env;
  assert.ok(port && port === process.env.AURA_PG_PORT && password && oldAuthor && oldReviewer,
    'Run npm run workspace:test with its disposable database.');
  const source = await connectWorkspace(databaseSettings());
  t.after(() => source.close());
  const review = await fixedReview(source);
  const original = source.forIdentity('reviewer');
  const { workspaceId } = await original.access();
  const index = [...await original.index()];
  const saved = await original.read(feature, 'visits');
  const point = saved.document.points[0];
  assert.equal(point.name, 'Visit for review');
  const before = await original.history(feature, 'arrivals');
  assert.deepEqual(before.map(row => row.checkpoint), [null, 'Combined queue', 'Staffed desk', 'Before walk-ins']);
  assert.equal(before[0].restoredFrom, before[3].revision);

  const directory = mkdtempSync(join(tmpdir(), 'aura-rehearsal-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, 'confirmed.aura-workspace');
  function run(action, settings) {
    const result = spawnSync(process.execPath, ['tools/workspace/backup.mjs', action, file], {
      env: { ...process.env, ...settings }, encoding: 'utf8', timeout: 30000,
    });
    if (result.error) throw result.error;
    const log = result.stdout + result.stderr;
    for (const marker of [oldAuthor, oldReviewer, settings.AURA_PG_PASSWORD, point.name, 'Staffed desk', ...review.markers])
      assert.ok(!log.includes(marker), 'Private workspace data in maintenance output');
    assert.equal(result.status, 0, log.slice(-600));
  }
  run('backup', process.env);
  assert.equal(statSync(file).mode & 0o077, 0);
  const bytes = readFileSync(file);
  for (const marker of review.markers) assert.ok(bytes.includes(marker), 'Missing private review data in backup');
  for (const secret of [password, oldAuthor, oldReviewer])
    assert.ok(!bytes.includes(secret), 'Workspace credentials found in backup');

  const target = localDatabase(randomUUID());
  try {
    const settings = await target.ready();
    assert.notEqual(settings.AURA_PG_PORT, port);
    run('restore', settings);
    target.restart();
    const restarted = await target.ready();
    const key = role => execFileSync(process.execPath, ['tools/workspace/access.mjs', role], {
      encoding: 'utf8', env: { ...process.env, HOME: directory, AURA_WORKSPACE_COPY: 'rehearsal' },
    }).trim();
    const author = key('author'), reviewer = key('reviewer');
    assert.equal(new Set([oldAuthor, oldReviewer, author, reviewer]).size, 4);
    assert.ok(author === key('author'));
    Object.assign(process.env, restarted, {
      AURA_TEST_PG_PORT: restarted.AURA_PG_PORT,
      AURA_WORKSPACE_COPY: 'rehearsal',
      AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
    });
    const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    try {
      await exercise(server.address.port, { workspaceId, author, reviewer, oldAuthor, oldReviewer,
        index, saved, point, before, review });
    } finally {
      await server.stop();
    }
  } finally {
    target.stop();
  }
  assert.deepEqual(await original.history(feature, 'arrivals'), before);
});

async function exercise(port, { workspaceId, author, reviewer, oldAuthor, oldReviewer, index, saved, point, before, review }) {
  const origin = 'http://127.0.0.1:' + port;
  const base = origin + '/sub/path/playground/';
  const link = base + 'index.html?workspace=local&feature=' + feature + '&design=';
  const request = (path, key, body) => fetch(base + 'workspace/' + path + '.json', {
    headers: {
      origin, 'x-aura-design': '1', authorization: 'Bearer ' + key, 'content-type': 'application/json',
    },
    ...(body && { method: 'PUT', body: JSON.stringify(body) }),
  });
  async function read(path) {
    const response = await request(path, reviewer);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.workspaceId, workspaceId);
    assert.equal(data.writable, false);
    return data;
  }
  const fixed = 'reviews/' + review.id + '/fixed';
  for (const unknown of [oldAuthor, oldReviewer, randomUUID()]) {
    for (const path of ['index', visits, history, 'reviews', fixed]) {
      const response = await request(path, unknown);
      assert.equal(response.status, 401);
      const body = await response.text();
      assert.doesNotMatch(body, /volunteer-visits|Visit for review|Staffed desk/);
      assert.ok(!review.markers.some(marker => body.includes(marker)), 'Unauthorized disclosure of review data');
    }
  }
  const reopened = await read(fixed);
  for (const [key, value] of Object.entries(JSON.parse(JSON.stringify(review.fixed))))
    assert.deepEqual(reopened[key], value);
  assert.deepEqual((await read('index')).features, index);
  const restored = await read(visits);
  assert.equal(restored.revision, saved.revision);
  assert.deepEqual(restored.document, saved.document);
  assert.deepEqual((await read(history)).revisions, before);
  const copy = await read(feature + '/alternative-arrivals');
  assert.equal(copy.source.revision, before[3].revision);
  assert.equal(copy.document.layouts.phone[0].label, 'Unscheduled arrivals');
  assert.equal((await request(arrivals + '/restore', reviewer, {
    revision: before[0].revision, restoreFrom: before[1].revision, requestId: randomUUID(),
  })).status, 403);

  const { instance, page } = await open({ media: 'reduced-motion' });
  const errors = [];
  async function unlock(tab, path, key) {
    tab.setDefaultTimeout(15000);
    tab.on('pageerror', error => errors.push(error.message));
    await tab.route('**/*', route => {
      const url = new URL(route.request().url());
      if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue();
      errors.push('Unexpected external request to ' + url.origin);
      return route.abort();
    });
    await tab.goto(link + path);
    const input = tab.locator('[data-workspace-key]');
    await input.fill(key);
    await input.press('Enter');
    await tab.locator('[data-file-title]:not([data-dirty])').waitFor();
  }
  try {
    await unlock(page, 'visits&point=' + point.id, reviewer);
    await page.locator('[data-replay-point]').filter({ hasText: point.name }).click();
    const phone = page.locator('[data-playground][data-aura-ready]');
    const replay = JSON.parse(await phone.getAttribute('data-playground'));
    assert.equal(replay.preview, true);
    assert.equal(replay.layers[replay.page].id, point.start.page);
    assert.ok(Object.values(replay.tables[0].rows[0]).includes('Orientation'));
    assert.equal(new URL(page.url()).searchParams.get('point'), point.id);
    await page.goto(link + 'arrivals');
    await page.locator('[data-file-title]').filter({ hasText: 'Arrivals' }).waitFor();
    await page.locator('[data-open-library]').click();
    await page.locator('[data-open-history]').click();
    await page.locator('[data-history-changes]').filter({ hasText: 'Group and walk-in desk' })
      .filter({ hasText: 'Group visits' }).waitFor();
    assert.equal(await page.locator('[data-history-from]').inputValue(), before[1].revision);
    assert.equal(await page.locator('[data-history-to]').inputValue(), before[0].revision);
    assert.ok(await page.locator('[data-restore-revision]').isHidden());

    // Replay the same private review link on the new origin under a fresh key.
    await page.goto(base + 'index.html?workspace=local&review=' + review.id);
    await page.locator('[data-decision-dialog]').filter({ hasText: review.fixed.title })
      .filter({ hasText: review.comment.text }).waitFor();

    const editor = await instance.newPage({ reducedMotion: 'reduce' });
    await unlock(editor, 'arrivals', author);
    await editor.locator('[data-draft-status]').filter({ hasText: 'Restored copy · rehearsal' }).waitFor();
    const form = editor.locator('[data-form=board]:visible');
    await form.waitFor();
    const label = form.locator('[data-prop=label] input');
    if (await label.isHidden()) {
      const section = form.locator('details:not([open])').filter({ has: editor.locator('[data-prop=label]') });
      await section.locator('summary').click();
    }
    assert.equal(await label.inputValue(), 'Group visits');
    await label.fill('Restored desk');
    await label.press('Tab');
    await editor.locator('[data-file-title][data-dirty]').waitFor();
    await editor.keyboard.press('Control+s');
    await editor.locator('[data-draft-status]').filter({ hasText: 'Saved to workspace' }).waitFor();
    const after = (await read(history)).revisions;
    assert.deepEqual(after.slice(1), before);
    assert.equal(after[0].number, before[0].number + 1);
    assert.equal((await read(arrivals)).document.layouts.phone[0].label, 'Restored desk');
    assert.deepEqual(errors, []);
  } finally {
    await instance.close();
  }
}
