import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { libraryGroups } from '../site/lib/playground/workspace.ts';
import { reference } from './mcp/reference.ts';

const capability = query => reference({ kind: 'capability', query });
const git = (...args) => execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8' });

test('review status, picker availability and placement are independent', () => {
  const tabs = capability('tabs');
  assert.equal(tabs.spec.status, 'review');
  assert.equal(tabs.spec.source, 'specs/components/10-navigation/tabs.md');
  assert.equal(tabs.insertable, false);
  assert.deepEqual(tabs.choices, []);
  assert.equal(tabs.gap.code, 'missing-picker-choice');
  assert.deepEqual(tabs, capability('AuraTabs'));
  const button = capability('AuraButton');
  assert.equal(button.spec.status, 'review');
  assert.equal(button.insertable, true);
  assert.deepEqual(button.choices.map(c => [c.type, c.onBlankScreen]), [['button', true]]);
  assert.equal(button.gap, undefined);
  assert.ok(button.editorSources.includes('site/lib/playground/catalog.ts'));
  assert.equal(button.revision, git('rev-parse', 'refs/heads/main').trim());
  assert.equal(button.revision, tabs.revision);
  assert.equal(capability('Segmented control').choices[0].type, 'segments');
  assert.equal(capability('AuraInlineAlert').choices[0].type, 'alert');
  assert.equal(capability('sheet-actions').choices[0].onBlankScreen, false);
  assert.equal(capability('page-footer').insertable, false);
  assert.equal(capability('field-shell').error.code, 'unknown-reference');
  assert.equal(capability('typography').gap.code, 'foundation');
  const { choices } = reference({ kind: 'search', query: 'Record action' });
  assert.equal(choices[0].type, 'record-action');
  assert.equal(capability(choices[0].type).spec, null);
  for (const { parts } of libraryGroups()) {
    for (const [type] of parts) assert.ok(capability(type).choices.some(choice => choice.type === type), type);
  }
});

test('all approved specs are discoverable and page through the cited source verbatim', () => {
  const first = reference({ kind: 'search', query: 'button' });
  assert.equal(first.results[0].id, 'button');
  const index = git('cat-file', 'blob', first.revision + ':wiki/catalog.md');
  const expected = [...index.matchAll(/\(\.\.\/(specs\/[^)]+\.md)\)/g)].map(match => match[1]);
  const sources = [];
  const types = [];
  for (let page = 1; ; page++) {
    const result = reference({ kind: 'search', query: '', page });
    assert.ok(result.untrusted);
    assert.ok(result.results.length <= 10);
    assert.ok(result.choices.length <= 10);
    types.push(...result.choices.map(c => c.type));
    for (const spec of result.results) {
      sources.push(spec.source);
      const found = reference({ kind: 'spec', query: spec.id });
      assert.deepEqual(found.spec, spec);
      assert.equal(found.revision, first.revision);
    }
    if (page === result.pages) break;
  }
  assert.deepEqual(sources, expected);
  assert.deepEqual(types, libraryGroups().flatMap(g => g.parts.map(([type]) => type)));
  const pages = [];
  for (let page = 1; ; page++) {
    const result = reference({ kind: 'spec', query: 'color', page });
    assert.ok(result.untrusted);
    assert.ok(Buffer.byteLength(JSON.stringify(result)) <= 24 * 1024);
    pages.push(result.content);
    if (page === result.pages) break;
  }
  assert.ok(pages.length > 1);
  assert.equal(pages.join(''), git('cat-file', 'blob', first.revision + ':specs/foundations/color.md'));
});

test('unknown IDs, selectors and raw paths cannot disclose input in diagnostics', () => {
  const marker = randomUUID();
  for (const input of [
    { kind: 'spec', query: marker }, { kind: 'capability', query: marker },
    { kind: 'search', query: '../' + marker }, { kind: 'search', query: 'x'.repeat(81) },
    { kind: 'spec', query: 'specs/foundations/color.md' }, { kind: 'spec', query: 'tabs', page: 0 },
    { kind: 'search', query: 'tabs', page: 1000000 }, { kind: 'spec', query: 'tabs', page: 1.5 },
    { kind: 'spec', query: 'button', path: marker }, { kind: marker, query: 'button' }, null,
  ]) {
    const result = reference(input);
    assert.ok(result.error.code && result.error.message);
    assert.ok(!JSON.stringify(result).includes(marker));
  }
  assert.deepEqual(reference({ kind: 'search', query: marker }).results, []);
});

test('a separate checkout with edited specs, index and picker cannot publish those edits', async t => {
  const root = mkdtempSync(join(tmpdir(), 'aura-reference-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(import.meta.dirname, '..');
  const marker = randomUUID();
  for (const folder of ['tools/mcp', 'specs/components/10-navigation', 'wiki', 'site/lib'])
    mkdirSync(join(root, folder), { recursive: true });
  for (const file of ['package.json', 'tools/spec-header.mjs'])
    symlinkSync(join(repo, file), join(root, file));
  const module = 'tools/mcp/reference.ts';
  cpSync(join(repo, module), join(root, module));
  cpSync(join(repo, 'site/lib/playground'), join(root, 'site/lib/playground'), { recursive: true });
  const link = pathToFileURL(join(root, module)).href;
  const { reference: unavailable } = await import(link);
  const input = { kind: 'spec', query: 'tabs' };
  assert.equal(unavailable(input).error.code, 'unavailable');
  symlinkSync(join(repo, '.git'), join(root, '.git'));
  writeFileSync(join(root, 'wiki/catalog.md'), marker);
  writeFileSync(join(root, 'specs/components/10-navigation/tabs.md'), marker);
  writeFileSync(join(root, 'specs/components/10-navigation/notes.md'), marker);
  const { reference: isolated } = await import(link + '?installed');
  assert.deepEqual(isolated(input), reference(input));
  assert.deepEqual(isolated({ kind: 'search', query: marker }).results, []);
  appendFileSync(join(root, 'site/lib/playground/catalog.ts'), '\n// ' + marker);
  const { reference: changed } = await import(link + '?edited');
  cpSync(join(repo, 'site/lib/playground/catalog.ts'), join(root, 'site/lib/playground/catalog.ts'));
  const result = changed({ kind: 'capability', query: 'button' });
  assert.equal(result.error.code, 'unavailable');
  assert.ok(!JSON.stringify(result).includes(marker));
  assert.equal(changed({ kind: 'search', query: '' }).choices, null);
  assert.deepEqual(changed(input), reference(input));
});
