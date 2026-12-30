// Keep the two immutable saves separate from the latest working designs.
// Exercise the actual loopback server and grants against a disposable database.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { designStore } from '../design-store.mjs';
import { rendererId, rendererIdFromDigests } from '../renderer.ts';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { localDatabase } from './local-database.mjs';
import { fixedReview } from './portability-review.mjs';
import { databaseSettings } from './settings.mjs';

test('renderer identity preserves JS-only saves and requires both Wasm files', t => {
  const dir = mkdtempSync(join(tmpdir(), 'aura-renderer-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (name, bytes) => writeFileSync(join(dir, name), bytes);
  const id = () => rendererId(dir);
  put('main.dart.js', 'legacy');
  const legacy = createHash('sha256').update('legacy').digest('hex');
  assert.equal(id(), legacy);
  put('main.dart.mjs', 'module');
  assert.throws(id, /Incomplete/);
  put('main.dart.wasm', 'compiled');
  const dual = id();
  assert.notEqual(dual, legacy);
  put('main.dart.mjs', 'changed');
  assert.notEqual(id(), dual);
  rmSync(join(dir, 'main.dart.mjs'));
  assert.throws(id, /Incomplete/);
  put('main.dart.mjs', 'module');
  rmSync(join(dir, 'main.dart.js'));
  assert.throws(id, /Incomplete/);
});

test('fixed review · independent revisions, comments and decisions', async t => {
  const database = localDatabase(randomUUID());
  let connection, sql, server;
  t.after(async () => {
    try {
      await Promise.all([server?.stop(), connection?.close(), sql?.end()]);
    } finally {
      database.stop();
    }
  });
  const authorKey = randomUUID(), reviewerKey = randomUUID();
  Object.assign(process.env, await database.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: authorKey, AURA_WORKSPACE_REVIEWER_KEY: reviewerKey,
    AURA_WORKSPACE_COPY: '', ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  const settings = databaseSettings();
  sql = workspaceDatabase(settings);
  connection = await connectWorkspace(settings);
  const author = connection.forIdentity('local'), reviewer = connection.forIdentity('reviewer');
  const outsider = connection.forIdentity('outsider');
  const { id, fixed, feature, comment } = await fixedReview(connection);
  const [brief] = await sql`select name, purpose, brief from aura_workspace.feature where id = ${feature}`;
  const [{ id: review, createdAt, author: creator, ...pair }] = await author.reviews();
  const [left, right] = pair.sides;
  const { workspaceId } = await author.access();
  const approve = { requestId: randomUUID(), side: 0, kind: 'approve', seen: fixed.feedback.length, text: 'Keeps the original assignment.' };

  await t.test('pins order, layout, action, brief and starting state, ignoring future edits', async () => {
    assert.equal(review, id);
    assert.equal(creator, 'local');
    assert.equal(createdAt, fixed.createdAt);
    assert.equal(pair.layout, 'tablet');
    assert.equal(pair.scale, 1.5);
    assert.deepEqual(fixed.sides.map(s => s.brief), [brief, brief]);
    assert.ok(left.point && right.row);
    assert.equal(fixed.feedback[0].author, 'reviewer');
    assert.equal(fixed.feedback[1].author, 'local');
    await sql`update aura_workspace.feature set brief = 'An unrelated future change' where id = ${feature}`;
    // Delete the action in a later save without changing the reviewed revision.
    const document = structuredClone(fixed.sides[0].document);
    const remove = items => items.filter(item => item.id !== left.action).map(item => {
      if (item.children) item.children = remove(item.children);
      return item;
    });
    document.layouts.phone = remove(document.layouts.phone);
    const latest = await author.save(feature, left.id, { document, revision: left.revision, requestId: randomUUID() });
    assert.notEqual(latest.revision, left.revision);
    assert.deepEqual((await author.read(feature, left.id)).document, document);
    assert.deepEqual(await reviewer.review(id), fixed);
    assert.deepEqual(await author.createReview(id, pair), fixed);
    assert.deepEqual(await author.createReview(id.toUpperCase(), {
      ...pair, sides: [{ ...left, revision: left.revision.toUpperCase() }, right],
    }), fixed);
    await assert.rejects(author.createReview(id, { ...pair, sides: [right, left] }), { status: 409 });
    await assert.rejects(author.createReview(id, { ...pair, scale: 1 }), { status: 409 });
  });

  await t.test('the directory keeps identical titles separate and shows pinned revisions in author order', async () => {
    const { revision } = await author.save(feature, right.id, {
      document: { ...fixed.sides[1].document, name: 'Another draft' }, revision: right.revision, requestId: randomUUID(),
    });
    const second = await author.createReview(randomUUID(), { ...pair, sides: [{ ...right, revision }, right] });
    const { reviews } = await reviewer.directory();
    const summaries = await reviewer.reviews();
    assert.equal(reviews.length, 2);
    assert.deepEqual(reviews.map(({ numbers, decisions, ...item }) => item), summaries);
    assert.deepEqual(reviews.find(r => r.id === id).numbers, [1, 1]);
    assert.deepEqual(reviews.find(r => r.id === id).decisions, [null, 'reject']);
    assert.deepEqual(reviews.find(r => r.id === second.id).numbers, [2, 1]);
    assert.deepEqual(reviews.find(r => r.id === second.id).decisions, [null, null]);
    assert.ok(!JSON.stringify(reviews).includes(comment.text));
    await assert.rejects(outsider.directory(), { status: 403 });
  });

  await t.test('broken bindings and injected documents roll back the complete comparison', async () => {
    const before = await author.reviews();
    for (const [body, status] of [
      [null, 400], [{ ...pair, sides: [left, null] }, 400],
      [{ ...pair, sides: [left, left] }, 400],
      [{ ...pair, sides: [left, { ...right, document: fixed.sides[0].document }] }, 400],
      [{ ...pair, sides: [left, { ...right, revision: left.revision }] }, 404],
      [{ ...pair, sides: [left, { ...right, action: 'deleted' }] }, 422],
      [{ ...pair, sides: [left, { ...right, row: 'missing' }] }, 422],
      [{ ...pair, sides: [left, { ...right, person: 'another-participant' }] }, 422],
      [{ ...pair, sides: [{ ...left, point: 'missing' }, right] }, 422],
      [{ ...pair, author: 'someone-else' }, 400],
      [{ ...pair, layout: 'unrecognised' }, 400],
      [{ ...pair, scale: 1.1 }, 400],
      [{ ...pair, title: ' ' }, 400],
    ]) await assert.rejects(author.createReview(randomUUID(), body), { status });
    assert.deepEqual(await author.reviews(), before);
    await assert.rejects(author.review(randomUUID()), { status: 404 });
  });

  await t.test('retries are idempotent, conflicting decisions race to one attributed result', async () => {
    const [a, b] = await Promise.all([author.createReview(id, pair), author.createReview(id, pair)]);
    assert.deepEqual(a, b);
    assert.deepEqual(await reviewer.feedback(id, comment), fixed);
    await assert.rejects(reviewer.feedback(id, { ...comment, side: 1 }), { status: 409 });
    await assert.rejects(author.feedback(id, comment), { status: 409 });
    await assert.rejects(author.feedback(id, { ...approve, text: '   ' }), { status: 400 });
    await assert.rejects(author.feedback(id, { ...approve, side: 2 }), { status: 400 });
    await assert.rejects(author.feedback(id, { ...approve, author: 'reviewer' }), { status: 400 });
    const reject = { ...approve, requestId: randomUUID(), kind: 'reject', text: 'Needs triage.' };
    const race = await Promise.allSettled([author.feedback(id, approve), author.feedback(id, reject)]);
    assert.equal(race.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(race.find(r => r.status === 'rejected').reason.status, 409);
    const winner = race[0].status === 'fulfilled' ? approve : reject;
    const result = await author.feedback(id, winner);
    assert.equal(result.feedback.length, 3);
    const { seen, ...event } = winner;
    assert.deepEqual(result.feedback[2], { ...event, author: 'local', createdAt: result.feedback[2].createdAt });
    const other = await author.createReview(randomUUID(), pair);
    assert.deepEqual(other.feedback, []);
    await assert.rejects(author.feedback(other.id, { ...winner, seen: 0 }), { status: 409 });
    const request = { ...comment, requestId: randomUUID() };
    await Promise.all([reviewer.feedback(other.id, request), reviewer.feedback(other.id, request)]);
    assert.equal((await author.review(other.id)).feedback.length, 1);
  });

  await t.test('a decision covers the feedback the author saw and a retry survives a later comment', async () => {
    const review = await author.createReview(randomUUID(), pair);
    const send = input => author.feedback(review.id, input);
    const decide = { ...approve, requestId: randomUUID(), seen: 0 };
    for (const seen of [undefined, null, false, -1, 0.5, '0', Number.MAX_SAFE_INTEGER + 1])
      await assert.rejects(send({ ...decide, seen }), { status: 400 });
    await reviewer.feedback(review.id, { ...comment, requestId: randomUUID() });
    await assert.rejects(send(decide), { status: 409, message: 'New feedback arrived. Refresh feedback before deciding.' });
    const refreshed = await author.review(review.id);
    assert.equal(refreshed.feedback.length, 1);
    const current = { ...decide, seen: refreshed.feedback.length };
    await send(current);
    const later = await reviewer.feedback(review.id, { ...comment, requestId: randomUUID() });
    assert.equal(later.feedback.length, 3);
    assert.deepEqual(await send(current), later);
    await assert.rejects(send({ ...current, side: 1 }), { status: 409 });
    await assert.rejects(send({ ...current, side: 1, requestId: randomUUID(), seen: 2 }), /New feedback arrived/);
    assert.equal((await send({ ...current, side: 1, requestId: randomUUID(), seen: 3 })).feedback.length, 4);
    assert.deepEqual((await reviewer.directory()).reviews.find(r => r.id === review.id).decisions, ['approve', 'approve']);
  });

  await t.test('checks the renderer and domain on every open and feedback attempt', async () => {
    const original = designStore().read('schedule', 'cover');
    const source = { kind: 'library', feature: 'schedule', id: 'cover', revision: original.revision };
    const { revision } = await author.save(feature, 'cover', {
      document: original.document, source, requestId: randomUUID(), revision: null,
    });
    const side = { feature, id: 'cover', revision, action: 'accept', point: 'sam-cover' };
    const key = randomUUID();
    const pinned = await author.createReview(key, { ...pair, sides: [side, { ...side, point: 'sam-swap' }] });
    assert.equal(pinned.sides[0].domain, 'schedule');
    assert.equal(pinned.sides[0].domainVersion.length, 64);
    await sql`update aura_workspace.review set renderer = 'different' where id = ${key}`;
    await assert.rejects(reviewer.review(key), /renderer is missing/);
    await sql`update aura_workspace.review set renderer = ${pinned.renderer} where id = ${key}`;
    await sql`update aura_workspace.review_side set domain_version = 'different' where review = ${key} and side = 1`;
    await assert.rejects(reviewer.review(key), /different domain/);
    await assert.rejects(reviewer.feedback(key, { ...comment, requestId: randomUUID() }), /different domain/);
    await sql`update aura_workspace.review_side set domain_version = ${pinned.sides[1].domainVersion}
      where review = ${key} and side = 1`;
    assert.deepEqual(await reviewer.review(key), pinned);
  });

  await t.test('retains an exact player, refuses missing or modified assets without substituting live code', async () => {
    const root = process.env.AURA_WORKSPACE_RUNTIME;
    const copy = mkdtempSync(join(tmpdir(), 'aura-damaged-player-'));
    const { renderer, player } = fixed;
    assert.equal(player, '/sub/path/playground/runtime/' + renderer + '/player.html');
    const { files, domains } = JSON.parse(readFileSync(join(root, renderer), 'utf8'));
    assert.ok(files['player.js'] && files['flutter/main.dart.js'] && files['flutter/flutter_bootstrap.js']);
    assert.equal(rendererIdFromDigests(name => files['flutter/' + name]), rendererId('site/public/flutter'));
    assert.ok(domains.schedule);
    assert.ok(!Object.keys(files).some(f => /circular|workspace|\.map$/i.test(f)));
    const app = readFileSync(join(root, files['player.js']), 'utf8');
    for (const marker of [workspaceId, authorKey, reviewerKey, fixed.title, fixed.id, comment.text])
      assert.ok(!app.includes(marker));
    await assert.rejects(reviewer.previewRuntime(), { status: 403 });
    try {
      process.env.AURA_WORKSPACE_RUNTIME = copy;
      await assert.rejects(author.review(id), { status: 409 });
      cpSync(root, copy, { recursive: true });
      const actual = await reviewer.review(id);
      assert.deepEqual(actual.sides, fixed.sides);
      for (const name of ['flutter/main.dart.mjs', 'flutter/main.dart.wasm']) {
        if (!files[name]) continue;
        writeFileSync(join(copy, files[name]), 'damaged');
        assert.equal(connection.runtimeFile(renderer, name), undefined);
        await assert.rejects(reviewer.review(id), { status: 409 });
        cpSync(join(root, files[name]), join(copy, files[name]));
      }
      writeFileSync(join(copy, files['player.js']), 'damaged');
      assert.equal(connection.runtimeFile(renderer, 'player.js'), undefined);
      await assert.rejects(reviewer.review(id), { status: 409 });
      await assert.rejects(reviewer.feedback(id, comment), { status: 409 });
    } finally {
      process.env.AURA_WORKSPACE_RUNTIME = root;
      rmSync(copy, { recursive: true, force: true });
    }
    assert.deepEqual((await author.review(id)).sides, fixed.sides);
  });

  await t.test('checks fresh grants on every HTTP route and allows only comments from reviewers', async () => {
    server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    const origin = 'http://127.0.0.1:' + server.address.port;
    const route = 'reviews/' + id;
    async function call(path, key, status, body, extra = {}) {
      const response = await fetch(origin + '/sub/path/playground/workspace/' + path + '.json', {
        method: body ? 'PUT' : 'GET', body: body && JSON.stringify(body),
        headers: { 'x-aura-design': '1', 'content-type': 'application/json', origin,
          authorization: 'Bearer ' + key, ...extra },
      });
      assert.equal(response.status, status, response.status === status ? path :
        path + ' ' + (await response.clone().text()).slice(0, 200));
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const result = await response.json();
      if (status === 200) assert.equal(result.workspaceId, workspaceId);
      else assert.deepEqual(Object.keys(result), ['error']);
      return result;
    }
    const detail = route + '/fixed', thread = route + '/feedback';
    const latestComment = { ...comment, side: 1, requestId: randomUUID() };
    const preview = 'reviews/preview/runtime';
    await call(preview, reviewerKey, 403);
    const { player, renderer } = await call(preview, authorKey, 200);
    const create = 'reviews/' + randomUUID() + '/fixed';
    await call(create, authorKey, 409, { ...pair, renderer: '0'.repeat(64) });
    const saved = await call(create, authorKey, 200, { ...pair, renderer });
    assert.equal(saved.player, player);
    const asset = async (file, status, headers = {}) => {
      const response = await fetch(new URL(file, origin + player), { headers });
      assert.equal(response.status, status, file);
      if (status !== 403) assert.equal(response.headers.get('cache-control'), 'no-store');
      return response;
    };
    const html = await (await asset('player.html', 200)).text();
    assert.ok(html.includes('./player.js'));
    assert.ok((await asset('flutter/main.dart.js', 200)).headers.get('content-type').includes('javascript'));
    if (existsSync('site/public/flutter/main.dart.wasm')) {
      assert.ok((await asset('flutter/main.dart.mjs', 200)).headers.get('content-type').includes('javascript'));
      assert.equal((await asset('flutter/main.dart.wasm', 200)).headers.get('content-type'), 'application/wasm');
      assert.equal((await asset('flutter/canvaskit/skwasm.wasm', 200)).headers.get('content-type'), 'application/wasm');
    }
    await asset('flutter/main.dart.mjs.map', 404);
    await asset('flutter/flutter_service_worker.js', 404);
    assert.equal((await asset('flutter/canvaskit/canvaskit.wasm', 200)).headers.get('content-type'), 'application/wasm');
    await asset('player.js', 404, { origin: 'http://localhost:1' });
    // Vite itself blocks cross-site scripts before the workspace middleware.
    await asset('player.js', 403, { 'sec-fetch-site': 'cross-site' });
    await asset('manifest.json', 404);
    await asset('flutter/index.html', 404);
    await asset('..%2F..%2Fcredentials.json', 404);
    const directory = await call('reviews', reviewerKey, 200);
    assert.equal(directory.writable, false);
    assert.deepEqual(directory.reviews, (await reviewer.directory()).reviews);
    assert.deepEqual((await call(detail, reviewerKey, 200)).sides, fixed.sides);
    assert.equal((await call(detail, authorKey, 200, pair)).id, id);
    await call(detail, reviewerKey, 403, pair);
    await call(thread, reviewerKey, 403, approve);
    await call(thread, reviewerKey, 403, latestComment, { origin: 'http://localhost:1' });
    await call(thread, reviewerKey, 409, latestComment, { 'x-aura-workspace': randomUUID() });
    await call(detail, randomUUID(), 401);
    await call('reviews', randomUUID(), 401);
    const reply = await call(thread, reviewerKey, 200, latestComment);
    assert.equal(reply.feedback.at(-1).author, 'reviewer');
    assert.equal(reply.feedback.at(-1).side, 1);
    assert.equal(reply.writable, false);
    await sql`delete from aura_workspace.membership where identity = 'reviewer'`;
    await call(thread, reviewerKey, 403, latestComment);
    await call(detail, reviewerKey, 403);
    await call('reviews', reviewerKey, 403);
    await assert.rejects(reviewer.directory(), { status: 403 });
    await assert.rejects(reviewer.review(id), { status: 403 });
    await assert.rejects(outsider.reviews(), { status: 403 });
    await assert.rejects(outsider.feedback(id, latestComment), { status: 403 });
    await assert.rejects(outsider.createReview(randomUUID(), pair), { status: 403 });
  });
});
