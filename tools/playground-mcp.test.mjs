import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { publishedGuide } from './mcp/guides.mjs';
import { connectReader } from './mcp/test-client.mjs';

test('stdio · tools alone describe review status, placement limits and public skill sources', async t => {
  for (const profile of [undefined, '/missing/profile.json']) {
    const { client, call, read, log } = await connectReader(t, profile);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(tool => tool.name).sort(), ['aura_guide', 'aura_reference']);
    assert.ok(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.openWorldHint));
    for (const topic of ['discover', 'feature', 'review']) {
      const guide = (await call('aura_guide', { topic })).structuredContent;
      assert.match(guide.revision, /^sha256:[a-f0-9]{64}$/);
      assert.match(guide.content, /aura_reference/);
      assert.deepEqual(await read('aura://guide/' + topic), guide);
    }
    const result = await call('aura_reference', { kind: 'capability', query: 'tabs' });
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
    const tabs = result.structuredContent;
    assert.equal(tabs.spec.status, 'review');
    assert.equal(tabs.gap.code, 'missing-picker-choice');
    assert.deepEqual(tabs, await read('aura://reference/capability/tabs/1'));
    const button = await read('aura://reference/capability/button/1');
    assert.equal(button.choices[0].onBlankScreen, true);
    assert.equal(button.revision, tabs.revision);
    assert.equal((await read('aura://reference/spec/color/2')).page, 2);
    assert.equal((await read('aura://reference/search/Record%20action/1')).choices[0].type, 'record-action');
    assert.equal((await client.listResources()).resources.length, 3);
    assert.equal((await client.listResourceTemplates()).resourceTemplates.length, 1);
    await assert.rejects(read('aura://workspace/action'));
    assert.ok((await call('aura_action')).isError);
    assert.equal(log(), '');
  }
});

test('stdio · malformed arguments, resource paths and unknown tools never echo private text', async t => {
  const { call, read, log } = await connectReader(t);
  const marker = randomUUID();
  for (const task of [
    () => call('aura_guide', { topic: 'review', [marker]: true }),
    () => call('aura_reference', { kind: 'spec', query: '../' + marker }),
    () => call('aura_reference', { kind: marker, query: '' }),
    () => call(marker), () => read('aura://workspace/action/' + marker),
    () => read('aura://reference/spec/' + marker + '/1'),
  ]) {
    const result = await task().catch(error => ({ isError: true, message: error.message }));
    assert.ok(result.isError);
    assert.ok(!JSON.stringify(result).includes(marker));
  }
  assert.equal(log(), '');
});

test('a private draft of an installed skill is never published', t => {
  const root = mkdtempSync(join(tmpdir(), 'aura-draft-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const folder = 'aura-discover';
  mkdirSync(join(root, 'skills', folder), { recursive: true });
  writeFileSync(join(root, 'skills', folder, 'SKILL.md'), publishedGuide(folder).content + randomUUID());
  assert.equal(publishedGuide(folder, pathToFileURL(root + '/')), undefined);
});
