// Real operator files, HTTP middleware, authorisation and PostgreSQL. No
// developer registry, saved workspace, agent account or live model needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { entries } from '../../site/lib/playground/model.ts';
import { designStore } from '../design-store.mjs';
import { connectWorkspace, workspaceDatabase } from '../workspace-store.ts';
import { clientDigest, readPrivateFile, registrations } from './client.mjs';
import { localDatabase } from './local-database.mjs';
import { databaseSettings } from './settings.mjs';

test('private client grants · local profiles, explicit previews and fresh authorization', async t => {
  const database = localDatabase(randomUUID());
  const folder = mkdtempSync(join(tmpdir(), 'aura-client-'));
  let connection, sql, server;
  t.after(async () => {
    try {
      await Promise.all([server?.stop(), connection?.close(), sql?.end()]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
      database.stop();
    }
  });

  const registry = join(folder, 'clients.json'), profile = join(folder, 'profile.json');
  const key = randomUUID(), viewer = randomUUID(), collaborator = randomUUID();
  Object.assign(process.env, await database.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: key, AURA_WORKSPACE_REVIEWER_KEY: viewer,
    AURA_WORKSPACE_COLLABORATOR_KEY: collaborator,
    AURA_WORKSPACE_CLIENTS: '', AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_RUNTIME: folder,
    ASTRO_TELEMETRY_DISABLED: '1', ASTRO_DISABLE_UPDATE_CHECK: 'true',
  });
  const settings = databaseSettings();
  sql = workspaceDatabase(settings);
  connection = await connectWorkspace(settings);
  assert.equal(connection.sharingEnabled, false);
  const author = connection.forIdentity('local');
  assert.deepEqual(await author.sharing(), { grants: [], recipients: [] });
  const { workspaceId } = await author.access();
  const feature = 'trial', id = 'maintenance-log', brief = randomUUID();
  await author.createFeature(feature, { name: 'Repair', purpose: 'Private', brief });
  const { document } = designStore().read('facilities-repairs', id);
  const { revision } = await author.save(feature, id, { document, revision: null, requestId: randomUUID() });
  const action = entries(document.layouts.phone).find(e => e.item.label === 'Reopen repair').item;
  const row = document.tables[0].rows.find(r => Object.values(r.cells).includes('Loose handle')).id;
  const side = { feature, id, revision, action: action.id, row };
  const recipient = { id: 'local-test', identity: 'reviewer', organization: 'Local team', client: 'Trial MCP' };
  const input = { recipient: recipient.id, side, fields: ['wording'], columns: [], minutes: 5 };
  await assert.rejects(author.previewShare(input));

  const cli = (...args) => execFileSync(process.execPath, ['tools/workspace/client.mjs', ...args], {
    encoding: 'utf8', stdio: 'pipe',
  });
  const register = file => cli('register', recipient.id, recipient.identity, recipient.organization, recipient.client, file,
    '--port', '4330');
  process.env.AURA_WORKSPACE_CLIENTS = registry;
  const log = register(profile);
  const { token, ...rest } = readPrivateFile(profile);
  const entry = { ...recipient, digest: clientDigest(token) };
  const write = value => writeFileSync(registry, JSON.stringify([value]));
  await t.test('operator profiles are distinct, owner-only and outside the checkout', () => {
    assert.deepEqual(rest, { id: recipient.id, client: recipient.client, port: 4330 });
    assert.deepEqual(registrations(registry), [entry]);
    assert.ok(!log.includes(token) && ![viewer, key, settings.password].includes(token));
    for (const file of [registry, profile]) assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.throws(() => register(join(folder, 'second.json')));
    assert.throws(() => readPrivateFile(join(process.cwd(), 'package.json')));
    symlinkSync(registry, join(folder, 'link'));
    assert.throws(() => registrations(join(folder, 'link')));
    chmodSync(registry, 0o644);
    assert.throws(() => registrations(registry));
    chmodSync(registry, 0o600);
  });

  server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const base = origin + '/sub/path/playground/workspace/';
  const paths = ['preview', 'approve', 'revoke', 'read'].map(s => 'sharing/access/' + s);
  const [preview, approve, revoke, read] = paths;
  const headers = {
    authorization: 'Bearer ' + token, 'x-aura-client-id': recipient.id,
    'x-aura-client': recipient.client, 'x-aura-design': '1',
  };
  async function call(path, status, body, extra = {}, query = '') {
    const response = await fetch(base + path + '.json' + query, {
      method: body ? 'PUT' : 'GET', body: body && JSON.stringify(body),
      headers: { ...(path === read ? headers : {
        'x-aura-design': '1', 'x-aura-workspace': workspaceId, 'content-type': 'application/json',
        origin, authorization: 'Bearer ' + key,
      }), ...extra },
    });
    assert.equal(response.status, status, path + ' returned ' + response.status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const result = await response.json();
    const json = JSON.stringify(result);
    if (path !== 'index' || status !== 200) assert.ok(!json.includes(brief), 'feature brief escaped');
    if (path === read || status !== 200) assert.ok(!json.includes('Loose handle'), 'author-only label escaped');
    for (const marker of [token, entry.digest, key, viewer, settings.password, 'Office 3'])
      assert.ok(!json.includes(marker), 'private data escaped');
    if (status !== 200) assert.deepEqual(Object.keys(result), ['error']);
    if (path === read && status !== 200) assert.deepEqual(result, { error: 'No active share.' });
    return result;
  }

  const asReviewer = { authorization: 'Bearer ' + viewer };
  const grant = async () => {
    const result = await call(preview, 200, input);
    const share = await call(approve, 200, { preview: result.preview });
    assert.deepEqual(share.recipient, recipient);
    assert.equal(share.expiresAt, result.expiresAt);
    assert.deepEqual(share.label, result.label);
    assert.match(share.label.start, /Loose handle/);
    assert.deepEqual(share.scope, { side, fields: input.fields, columns: [] });
    assert.deepEqual(await call(read, 200), result.payload);
    return share;
  };

  await t.test('the second author can grant access only during their active membership', async () => {
    const peer = { authorization: 'Bearer ' + collaborator };
    await call('sharing', 403, null, peer);
    await sql`insert into aura_workspace.membership values (${workspaceId}, 'collaborator', 'author')`;
    const result = await call(preview, 200, input, peer);
    await call(approve, 200, { preview: result.preview }, peer);
    await call(read, 200);
    await sql`delete from aura_workspace.membership where identity = 'collaborator'`;
    await call(read, 403);
  });

  await t.test('only a current author can preview, approve or revoke', async () => {
    assert.equal((await call('index', 200)).sharing, true);
    assert.equal((await call('index', 200, null, asReviewer)).sharing, undefined);
    assert.deepEqual(await call('sharing', 200), { recipients: [recipient], grants: [] });
    await call('sharing', 403, null, asReviewer);
    for (const path of [preview, approve, revoke]) {
      await call(path, 403, input, asReviewer);
      await call(path, 409, input, { 'x-aura-workspace': randomUUID() });
      await call(path, 403, input, { origin: 'http://localhost:0' });
      await call(path, 401, input, headers);
    }
    for (const invalid of [{ minutes: 1 }, { fields: ['private'] }, { document }, { side: { ...side, revision: '' } }])
      await call(preview, 400, { ...input, ...invalid });
    await call(preview, 403, { ...input, recipient: 'other' });
    const stale = await call(preview, 200, input);
    const result = await call(preview, 200, input);
    await call(read, 403);
    assert.equal(result.payload.wording, 'Reopen repair');
    assert.equal(result.payload.revision, side.revision);
    await call(approve, 409, { preview: stale.preview });
    await call(approve, 400, { preview: result.preview, fields: ['rule'] });
    write({ ...entry, organization: 'Changed' });
    await call(approve, 409, { preview: result.preview });
    write(entry);
    await call(approve, 409, { preview: result.preview });
  });

  await t.test('client gets exactly the frozen result, no listing, overrides or implicit renewal', async () => {
    const share = await grant();
    const otherProfile = join(folder, 'other.json');
    cli('register', 'other', 'reviewer', recipient.organization, recipient.client, otherProfile, '--port', '4330');
    const otherToken = readPrivateFile(otherProfile).token;
    await call(read, 403, null, { authorization: 'Bearer ' + otherToken });
    await call(read, 403, null, { authorization: 'Bearer ' + otherToken, 'x-aura-client-id': 'other' });
    cli('remove', 'other');
    await call(preview, 409, input);
    await call(approve, 409, { preview: share.id });
    assert.deepEqual((await call('sharing', 200)).grants, [share]);
    for (const path of ['index', 'sharing', feature + '/' + id]) await call(path, 401, null, headers);
    for (const change of [
      { authorization: 'Bearer ' + key }, { authorization: 'Bearer ' + viewer }, { 'x-aura-design': '0' },
      { 'x-aura-client': 'Trial mcp' }, { 'x-aura-client-id': 'other' }, { origin },
    ]) await call(read, 403, null, change);
    await call(read, 403, null, {}, '?fields=rule');
    await call(read, 403, input);
    const other = await connectWorkspace(settings);
    try {
      await assert.rejects(other.readContext(headers));
      assert.deepEqual((await other.forIdentity('local').sharing()).grants, []);
    } finally {
      await other.close();
    }
    const before = await call(read, 200);
    action.label = 'Repair again';
    await author.save(feature, id, { document, revision, requestId: randomUUID() });
    assert.deepEqual(await call(read, 200), before);
    await call(revoke, 400, { id: share.id, recipient: recipient.id });
    assert.deepEqual(await call(revoke, 200, { id: share.id }), { revoked: true });
    await call(read, 403);
    await call(approve, 409, { preview: share.id });
  });

  await t.test('membership replacement invalidates grants even for the same identity', async () => {
    for (const identity of ['reviewer', 'local']) {
      await grant();
      const [member] = await sql`delete from aura_workspace.membership where identity = ${identity} returning *`;
      await sql`insert into aura_workspace.membership ${sql(member)}`;
      await call(read, 403);
      assert.deepEqual((await call('sharing', 200)).grants, []);
    }
    await grant();
    await sql`update aura_workspace.membership set member_role = 'reviewer' where identity = 'local'`;
    await call(read, 403);
    await sql`update aura_workspace.membership set member_role = 'author' where identity = 'local'`;
    await call(read, 403);
  });

  await t.test('expired previews and grants require fresh approval', async t => {
    const time = Date.now();
    let elapsed = 0;
    t.mock.method(Date, 'now', () => time + elapsed);
    const pending = await call(preview, 200, input);
    elapsed += 300000;
    await call(approve, 409, { preview: pending.preview });
    const share = await grant();
    elapsed += 300000;
    assert.equal(share.expiresAt, new Date(time + elapsed).toISOString());
    await call(read, 403);
  });

  await t.test('invalid files, revoked credentials or token rotations terminate access', async () => {
    for (const secret of [key, viewer, collaborator, settings.password]) {
      write({ ...entry, digest: clientDigest(secret) });
      await call('sharing', 503);
    }
    write(entry);
    await grant();
    chmodSync(registry, 0o644);
    await call(read, 403);
    chmodSync(registry, 0o600);
    await call(read, 403);
    await grant();
    cli('remove', recipient.id);
    const next = join(folder, 'next.json');
    register(next);
    await call(read, 403);
    await call(read, 403, null, { authorization: 'Bearer ' + readPrivateFile(next).token });
    assert.deepEqual((await call('sharing', 200)).grants, []);
  });
});
