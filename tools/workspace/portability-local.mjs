// Exercise the real named Docker runner with data from history.mjs. No default
// volume, operator keys or installed PostgreSQL client tools are involved.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';

async function withService(env, name, check) {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = String(probe.address().port);
  await new Promise(resolve => probe.close(resolve));
  const child = spawn(process.execPath, ['tools/workspace/start.mjs', '--local-db', '--name', name], {
    env: { ...env, AURA_WORKSPACE_PORT: port }, stdio: ['ignore', 'pipe', 'inherit'], timeout: 45000,
  });
  const done = once(child, 'close');
  const origin = 'http://127.0.0.1:' + port;
  try {
    for await (const line of createInterface({ input: child.stdout })) {
      if (!line.includes(origin + '/sub/path/playground/')) continue;
      return await check(key => fetch(origin + '/sub/path/playground/workspace/volunteer-visits/arrivals/history.json', {
        headers: { origin, 'x-aura-design': '1', authorization: 'Bearer ' + key },
      }));
    }
    assert.fail('The named Playground did not start on its requested loopback port.');
  } finally {
    child.kill('SIGINT');
    await done;
  }
}

test('workspace · restore a named Docker copy with fresh keys, back it up and restart it', async () => {
  const { AURA_TEST_PG_PORT: port, AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer } = process.env;
  assert.ok(port && port === process.env.AURA_PG_PORT && author && reviewer, 'Run npm run workspace:test.');
  const name = 'test-' + randomBytes(12).toString('hex');
  const home = mkdtempSync(join(tmpdir(), 'aura-local-'));
  const env = { ...process.env, HOME: home, DOCKER_CONFIG: process.env.DOCKER_CONFIG ?? join(homedir(), '.docker') };
  const docker = (...args) => execFileSync('docker', args, { env, encoding: 'utf8' }).trim();
  const endpoint = env.DOCKER_HOST || docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}');
  assert.ok(endpoint.startsWith('unix://') && !(env.DOCKER_HOST && env.DOCKER_CONTEXT));
  function cli(success, file, ...args) {
    const result = spawnSync(process.execPath, ['tools/workspace/' + file + '.mjs', ...args], {
      env, encoding: 'utf8', timeout: 30000,
    });
    assert.ifError(result.error);
    assert.equal(result.status === 0, success, file + ' ' + args[0] + ' exited with ' + result.status);
    return result.stdout.trim();
  }
  const archive = join(home, 'source.aura-workspace');
  const copy = join(home, 'copy.aura-workspace');
  const local = ['--local-db', '--name', name];
  try {
    cli(true, 'backup', 'backup', archive);
    // The named commands must ignore both the source connection and its keys.
    env.AURA_PG_PORT = '0';
    cli(true, 'backup', 'restore', archive, ...local);
    const folder = join(home, '.local', 'share', 'aura-playground', 'restored', name);
    const volume = readFileSync(join(folder, 'pg17.volume'), 'utf8').trim();
    assert.match(volume, /^[a-f0-9]{64}$/);
    cli(false, 'backup', 'restore', archive, ...local);
    cli(false, 'access', 'author', '--name', name + 'x');
    cli(false, 'start', '--local-db', '--name', name + 'x');
    cli(false, 'backup', 'backup', copy, '--local-db', '--name', name + 'x');
    assert.ok(!existsSync(folder + 'x') && !existsSync(copy));
    const writer = cli(true, 'access', 'author', '--name', name);
    const reader = cli(true, 'access', 'reviewer', '--name', name);
    assert.equal(new Set([author, reviewer, writer, reader]).size, 4);
    for (const file of ['author.key', 'reviewer.key', 'pg17.password'])
      assert.equal(statSync(join(folder, file)).mode & 0o777, 0o600);

    async function history(read, key, writable) {
      const response = await read(key);
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.copyName, name);
      assert.equal(data.writable, writable);
      assert.deepEqual(data.revisions.map(r => r.number), [4, 3, 2, 1]);
    }
    await withService(env, name, async read => {
      for (const key of [author, reviewer]) assert.equal((await read(key)).status, 401);
      await history(read, writer, true);
      await history(read, reader, false);
      cli(true, 'backup', 'backup', copy, ...local);
      assert.equal(statSync(copy).mode & 0o777, 0o600);
      assert.ok(readFileSync(archive).equals(readFileSync(copy)), 'Re-export changed the snapshot.');
    });
    const stopped = join(home, 'stopped.aura-workspace');
    cli(false, 'backup', 'backup', stopped, ...local);
    assert.ok(!existsSync(stopped));
    await withService(env, name, read => history(read, writer, true));
  } finally {
    // Restrict cleanup to this test's unique label even if provisioning failed.
    const owned = docker('volume', 'ls', '-q', '--filter', 'label=aura.playground.restore=' + name);
    for (const id of owned.split('\n').filter(Boolean)) {
      assert.match(id, /^[a-f0-9]{64}$/);
      assert.equal(docker('volume', 'inspect', '-f', '{{index .Labels "aura.playground.restore"}}', id), name);
      docker('volume', 'rm', id);
    }
    rmSync(home, { recursive: true, force: true });
  }
});
