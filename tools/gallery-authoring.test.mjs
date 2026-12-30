// Exercise the actual build, registry, wiki and dashboard without writing fixture pages to the checkout.
import assert from 'node:assert/strict';
import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { flutterStatus, flutterVersion, recordBuild } from './flutter-state.mjs';
import { featureDefinition, validateSpec } from '../site/lib/authoring.ts';

test('a changed Dart input or swapped bundle cannot keep an earlier build current', t => {
  const root = mkdtempSync(join(tmpdir(), 'aura-build-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  assert.equal(flutterStatus(root), 'missing');
  put('packages/aura_gallery/lib/main.dart', 'first');
  put('packages/aura_gallery/build/web/main.dart.js', 'compiled');
  put('site/public/flutter/main.dart.js', 'compiled');
  put('site/public/flutter/flutter_bootstrap.js', 'start');
  assert.equal(flutterStatus(root), 'unverified');
  recordBuild(root, flutterVersion(root));
  assert.equal(flutterStatus(root), 'current');
  put('packages/aura/pubspec.lock', 'created by library analysis');
  assert.equal(flutterStatus(root), 'current');
  put('packages/aura_gallery/pubspec.lock', 'changed app resolution');
  assert.equal(flutterStatus(root), 'stale');
  recordBuild(root, flutterVersion(root));
  put('packages/aura_gallery/lib/main.dart', 'second');
  assert.equal(flutterStatus(root), 'stale');
  for (const dir of ['site/public/flutter', 'packages/aura_gallery/build/web']) {
    put(dir + '/main.dart.wasm', 'compiled-wasm');
    put(dir + '/main.dart.mjs', 'loader');
  }
  assert.equal(flutterStatus(root), 'unverified');
  recordBuild(root, flutterVersion(root));
  assert.equal(flutterStatus(root), 'current');
  put('site/public/flutter/main.dart.wasm', 'swapped');
  assert.equal(flutterStatus(root), 'unverified');
  put('site/public/flutter/main.dart.wasm', 'compiled-wasm');
  put('site/public/flutter/main.dart.js', 'swapped');
  assert.equal(flutterStatus(root), 'unverified');
});

test('a newly drawn and then removed golden replaces the cached fallback in both styles', t => {
  const root = mkdtempSync(join(tmpdir(), 'aura-print-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { cpSync, rmSync } from 'node:fs';
    import { print, printSource } from ${JSON.stringify(new URL('./art/prints.mjs', import.meta.url).href)};
    const id = 'authoring-check';
    const file = 'packages/aura/test/goldens/authoring_check_dark.png';
    const draw = () => Promise.all(['draft','afterlight'].map(style => print(id, style)));
    const fallback = await draw();
    cpSync(${JSON.stringify(resolve('packages/aura/test/goldens/badge_dark.png'))}, file);
    assert.equal(printSource(id), 'Golden trace');
    const actual = await draw();
    for (const i of [0,1]) assert.ok(!actual[i].equals(fallback[i]));
    rmSync(file);
    assert.deepEqual(await draw(), fallback);
  `], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr.slice(-800));
});

test('incomplete metadata and unknown device layouts fail with the author’s file name', () => {
  assert.throws(() => featureDefinition('features/week/feature.json', {
    name: 'Week', summary: 'One week', screens: [{ label: 'Today', scene: 'clock', layouts: { tablet: 'clock' } }],
  }), /feature.json.*tablet/);
  assert.throws(() => validateSpec('week.md', { id: 'week', kind: 'feature' }), /week.md.*kind/);
});

test('add, edit and remove one of each page type without editing the gallery shell', { timeout: 150000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'aura-authoring-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = name => join(dir, name);
  const read = name => readFileSync(path(name), 'utf8');
  const write = (name, value) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), value);
  };
  for (const name of ['AGENTS.md','CLAUDE.md','README.md','.claude/agents','THIRD-PARTY-NOTICES.md',
    'astro.config.mjs','tsconfig.json','package.json','package-lock.json','site','specs','tools','features','wiki','chrome','tokens']) {
    cpSync(name, path(name), { recursive: true, filter: file => !file.endsWith('.local.json') && !file.endsWith('node_modules') });
  }
  // Astro's compiler keys component styles by real path, including its own ClientRouter.
  cpSync('node_modules', path('node_modules'), { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE,
    filter: file => !file.startsWith('node_modules/.vite') });
  for (const name of ['packages', 'tools/node_modules', 'reviews', 'studies']) symlinkSync(resolve(name), path(name), 'dir');
  const run = (...args) => {
    const result = spawnSync('npm', ['run', ...args], { cwd: dir, encoding: 'utf8', timeout: 60000 });
    assert.equal(result.status, 0, (result.stdout + result.stderr).slice(-1700));
    return result.stdout;
  };
  const files = ['specs/foundations/authoring-guide.md','specs/components/99-authoring/authoring-panel.md','features/authoring-week/feature.json'];
  const ids = ['authoring-scale','authoring-panel','authoring-week'];
  const [foundation, component, feature] = files;
  const save = edited => {
    const change = edited ? 'Edited' : 'New';
    write(foundation, `---
id: 'authoring-scale'
kind: foundation
name: ${change} scale
summary: ${change} Foundation summary.
status: spec
${edited ? 'practice:\n  rule: Use the compact scale.\n  examples: [authoring-panel]\n' : ''}---
# Scale

## Scale rules

Read the rule.
`);
    write(component, `---
id: 'authoring-panel'
kind: component
family: authoring
name: Authoring panel
summary: ${change} panel summary.
status: spec
size: S
deps:
  - ${edited ? 'badge' : 'button'}
---
# Panel

## Purpose

**Use when**
- Read [scale rules](../../foundations/authoring-guide.md#scale-rules).
${edited ? "\n**Don't use when**\n- A badge is enough.\n" : ''}
## Accessibility

Label this panel.
`.replaceAll('\n', '\r\n'));
    write(feature, JSON.stringify({
      name: change + ' week', summary: change + ' feature summary.',
      screens: [{ label: change + ' screen', scene: 'schedule',
        layouts: { ipad: edited ? 'schedule-day' : 'clock-shift', portrait: 'schedule' } }],
    }));
  };
  // One row per screen, including when two layouts have the same component.
  // A replacement layout should remove the previous component's link too.
  const checkAppearances = (id, html, change) => {
    const query = {timeline:'', 'step-indicator':'&device=ipad', 'slide-confirm':'&device=ipad'};
    const shown = change && (id === 'timeline' || (id === 'step-indicator' ? change === 'Edited' : change === 'New'));
    const list = html.match(/<nav class="wild-list"[^>]*>(.*?)<\/nav>/s)?.[1] ?? '';
    const rows = [...list.matchAll(/<a href="[^"]*\/features\/authoring-week\/index.html\?([^"]+)"[^>]*>(.*?)<\/a>/gs)];
    assert.equal(rows.length, shown ? 1 : 0, id + ' / ' + change);
    if (shown) {
      assert.equal(rows[0][1].replaceAll('&amp;', '&'), 'scene=schedule&part=' + id + query[id]);
      assert.ok(rows[0][2].includes(change + ' week') && rows[0][2].includes(change + ' screen'));
    }
  };
  const affected = ['timeline','step-indicator','slide-confirm'];
  const built = () => {
    run('build');
    const search = JSON.parse(read('dist/index.html').match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
    const source = JSON.parse(read('dist/quality/source.json'));
    const rows = source.rows.filter(row => ids.includes(row.id));
    return { search, source, rows };
  };

  for (const edited of [false, true]) {
    save(edited);
    const change = edited ? 'Edited' : 'New';
    if (edited) run('gallery:sync');
    const { search, source, rows } = built();
    assert.equal(source.wiki, edited);
    if (!edited) run('gallery:sync');
    assert.equal(rows.length, 3);
    for (const [i, id] of ids.entries()) {
      const row = rows.find(r => r.id === id);
      assert.equal(row.files[0].path, files[i]);
      assert.match(search.find(item => item.href === row.href).summary, new RegExp('^' + change));
      assert.equal(row.artwork.state, 'review');
      for (const style of ['draft','afterlight']) assert.ok(existsSync(path('dist/art/' + style + '-' + id + '.webp')));
      assert.ok(read('wiki/catalog.md').includes('](../' + files[i] + ')'));
    }
    const panel = rows.find(row => row.id === ids[1]);
    assert.equal(panel.usage.state, edited ? 'pass' : 'review');
    assert.match(run('board'), new RegExp('authoring-panel.*' + (edited ? 'badge' : 'button')));
    const main = url => read('dist' + url.slice(source.base.length)).match(/<main[\s\S]*?<\/main>/)[0];
    const scale = main(rows.find(row => row.id === ids[0]).href);
    assert.equal(scale.split(change + ' Foundation summary.').length - 1, 1);
    assert.equal(scale.split('index.html#scale-rules').length - 1, 1);
    if (edited) assert.ok(scale.includes(panel.href));
    assert.ok(main(panel.doc).includes('/foundations/authoring-scale/spec/index.html#scale-rules'));
    assert.ok(main(panel.href).includes('/components/' + (edited ? 'badge' : 'button') + '/index.html'));
    const week = rows.find(row => row.id === ids[2]);
    assert.ok(week.files.some(f => f.path.endsWith('schedule_day.dart')) === edited);
    assert.ok(main(week.href).includes(change + ' screen'));
    for (const id of affected) checkAppearances(id, main(source.base + '/components/' + id + '/index.html'), change);
  }
  for (const name of files) rmSync(path(name));
  run('gallery:sync');
  const { search, source, rows } = built();
  assert.equal(rows.length, 0);
  assert.ok(source.wiki);
  for (const id of affected) checkAppearances(id, read('dist/components/' + id + '/index.html'), null);
  for (const [i, id] of ids.entries()) {
    assert.ok(!search.some(item => item.href.includes('/' + id + '/')));
    assert.ok(!read('wiki/catalog.md').includes(files[i]));
    assert.ok(!existsSync(path('dist/art/draft-' + id + '.webp')));
  }
  // Keep the same dev process. A clean build alone would miss stale glob and route caches.
  const server = spawn(process.execPath, ['--input-type=module', '-e', `
    import { dev } from 'astro';
    const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    process.send(server.address.port);
    process.on('disconnect', async () => { await server.stop(); process.exit(); });
  `], { cwd: dir, stdio: ['ignore','ignore','inherit','ipc'] });
  try {
    const [port] = await Promise.race([once(server, 'message'), once(server, 'exit').then(() => { throw Error('Test server stopped'); })]);
    const get = route => fetch('http://127.0.0.1:' + port + source.base + '/' + route);
    const catalog = async expected => {
      let found;
      for (let i = 0; i < 25; i++) {
        const response = await get('quality/source.json');
        if (response.ok) {
          const data = await response.json();
          found = data.rows.filter(row => ids.includes(row.id));
          if (!expected && !found.length) return;
          if (expected && found.length === ids.length && found.some(row => row.name === expected + ' week')) {
            for (const row of found) {
              const res = await get(row.href.slice(source.base.length + 1));
              assert.equal(res.status, 200, row.href);
              assert.ok((await res.text()).includes(expected + ' '), row.name);
            }
            return;
          }
        }
        await delay(240);
      }
      assert.fail('Live catalog expected ' + (expected || 'removal') + ', found ' + found?.map(r => r.name));
    };
    const live = async expected => {
      await catalog(expected);
      for (const id of affected) {
        const response = await get('components/' + id + '/index.html');
        assert.equal(response.status, 200);
        checkAppearances(id, await response.text(), expected);
      }
    };
    await live(null);
    save(false);
    await live('New');
    save(true);
    await live('Edited');
    // Regenerating the scene index alone can change which components use this feature.
    const index = 'site/lib/scenes.g.json';
    const original = read(index);
    const scenes = JSON.parse(original);
    scenes.schedule.slots = scenes.schedule.slots.filter(slot => slot.component !== 'timeline');
    write(index, JSON.stringify(scenes));
    const timeline = async present => {
      for (let i = 0; i < 20; i++) {
        await delay(200);
        const response = await get('components/timeline/index.html');
        if (!response.ok) continue;
        const html = await response.text();
        if (html.includes('/features/authoring-week/index.html?scene=') === present) {
          assert.equal(html.includes('id="in-the-wild"'), present || html.includes('data-wild-scene='));
          return;
        }
      }
      assert.fail('Component links did not follow the regenerated scene index');
    };
    await timeline(false);
    write(index, original);
    await timeline(true);
    for (const name of files) rmSync(path(name));
    await live(null);
  } finally {
    if (server.connected) {
      server.disconnect();
      await once(server, 'exit');
    }
  }
});
