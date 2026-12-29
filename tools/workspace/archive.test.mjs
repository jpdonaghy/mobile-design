import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { readArchive, saveArchive } from './backup.mjs';

function directory(t) {
  const root = mkdtempSync(join(tmpdir(), 'aura-archive-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('archive publishing leaves one private, complete file and never replaces a previous backup', t => {
  const root = directory(t);
  const file = join(root, 'copy.aura-workspace');
  saveArchive(file, 'original\n');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.throws(() => saveArchive(file, 'replacement'), { code: 'EEXIST' });
  assert.equal(readArchive(file), 'original\n');
  assert.throws(() => saveArchive(join(root, 'partial.aura-workspace'), {}));
  assert.deepEqual(readdirSync(root), ['copy.aura-workspace']);
});

test('archive paths reject checkouts, aliases, non-files and invalid encodings', t => {
  const root = directory(t);
  const file = join(root, 'copy.aura-workspace');
  const alias = join(root, 'alias.aura-workspace');
  const folder = join(root, 'folder.aura-workspace');
  mkdirSync(folder);
  symlinkSync(resolve('site/public'), join(root, 'public'), 'dir');
  for (const path of ['copy.aura-workspace', join(root, 'copy.json'), resolve('site/public/copy.aura-workspace'),
    join(root, 'public/copy.aura-workspace')]) {
    assert.throws(() => readArchive(path), /absolute|checkout/);
    assert.throws(() => saveArchive(path, 'private'), /absolute|checkout/);
  }
  assert.throws(() => readArchive(folder), /regular/);
  symlinkSync(file, alias);
  saveArchive(file, 'original');
  assert.throws(() => readArchive(alias), /regular/);
  assert.throws(() => saveArchive(alias, 'replacement'), { code: 'EEXIST' });
  assert.equal(readArchive(file), 'original');
  writeFileSync(file, Buffer.from([0xff]));
  assert.throws(() => readArchive(file), { code: 'ERR_ENCODING_INVALID_ENCODED_DATA' });
});

test('failed preflight prints no private content and provisions no local recovery instance', t => {
  const root = directory(t);
  const file = join(root, 'copy.aura-workspace');
  const marker = 'private-content-in-invalid-file';
  saveArchive(file, marker);
  for (const flags of [[], ['--name', '../oops'], ['--name', 'a', '--name', 'b'], ['--name', 'drill']]) {
    const result = spawnSync(process.execPath, ['tools/workspace/backup.mjs', 'restore', file, '--local-db', ...flags],
      { encoding: 'utf8', env: { HOME: root, PATH: '' } });
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(marker));
    assert.match(result.stderr, /--name|damaged/);
  }
  assert.deepEqual(readdirSync(root), ['copy.aura-workspace']);
});
