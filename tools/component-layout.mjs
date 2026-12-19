// Check the static section order for every component without starting Flutter or a browser.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const html = await readFile('dist/index.html', 'utf8');
const items = JSON.parse(html.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
const specimens = JSON.parse(await readFile('site/lib/specimens.g.json', 'utf8'));
const scenes = JSON.parse(await readFile('site/lib/scenes.g.json', 'utf8'));
const destinations = new Map();
for (const dir of await readdir('features', {withFileTypes:true})) {
  if (!dir.isDirectory()) continue;
  const path = 'features/' + dir.name;
  if (!(await readdir(path)).includes('feature.json')) continue;
  const feature = JSON.parse(await readFile(path + '/feature.json', 'utf8'));
  for (const screen of feature.screens) {
    const linked = new Set();
    for (const [device, scene] of Object.entries({iphone: screen.scene, ...screen.layouts})) {
      for (const {component} of scenes[scene].slots) {
        if (!component || linked.has(component)) continue;
        linked.add(component);
        const query = new URLSearchParams({ scene:screen.scene, part:component });
        if (device !== 'iphone') query.set('device',device);
        if (!destinations.has(component)) destinations.set(component, []);
        destinations.get(component).push(path + '/index.html?' + query);
      }
    }
  }
}
const components = items.filter(item => item.tags.includes('component'));
const pages = (await readdir('dist/components', {withFileTypes: true})).filter(entry => entry.isDirectory());
assert.ok(pages.length, 'No component pages were built');
assert.deepEqual(components.map(item => item.href.split('/').at(-2)).sort(), pages.map(p => p.name).sort(), 'Components in search');
for (const {href, name} of components) {
  const id = href.split('/').at(-2);
  const page = await readFile('dist/components/' + id + '/index.html', 'utf8');
  const variants = specimens[id]?.variants ?? [];
  const expected = variants.length ? destinations.get(id) ?? [] : [];
  const wild = page.match(/<nav class="wild-list"[^>]*>(.*?)<\/nav>/s)?.[1] ?? '';
  const actual = [...wild.matchAll(/href="[^"]*\/(features\/[^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
  assert.deepEqual(actual.sort(), expected.sort(), name + ' feature screens');
  const stops = [...page.matchAll(/\sid="(stage|variants|parts|use|avoid|in-the-wild|related)"/g)].map(m => m[1]);
  const sections = {
    stage: variants.length > 0,
    variants: variants.length > 1,
    parts: page.includes('data-xv-hold'),
    use: page.includes('data-kind="use"'),
    avoid: page.includes('data-kind="not"'),
    'in-the-wild': expected.length > 0,
    related: variants.length > 0 && page.includes('class="doc-rows"'),
  };
  assert.deepEqual(stops, Object.keys(sections).filter(key => sections[key]), name);
  const links = [...page.matchAll(/data-look="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links.filter(key => stops.includes(key)), stops, name + ' navigation');
  const anchors = [...page.matchAll(/\sid="variant-([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(anchors, variants.length > 1 ? variants.map(v => v.id) : [], name + ' variants');
  assert.ok(page.includes('href="' + href.replace(/index\.html$/, 'spec/index.html') + '"'), name + ' full spec');
}
console.log('Component layout checked · ' + components.length + ' pages');
