// Check the static section order for every component without starting Flutter or a browser.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const html = await readFile('dist/index.html', 'utf8');
const items = JSON.parse(html.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
const specimens = JSON.parse(await readFile('site/lib/specimens.g.json', 'utf8'));
const components = items.filter(item => item.tags.includes('component'));
const pages = (await readdir('dist/components', {withFileTypes: true})).filter(entry => entry.isDirectory());
assert.ok(pages.length, 'No component pages were built');
assert.deepEqual(components.map(item => item.href.split('/').at(-2)).sort(), pages.map(p => p.name).sort(), 'Components in search');
for (const {href, name} of components) {
  const id = href.split('/').at(-2);
  const page = await readFile('dist/components/' + id + '/index.html', 'utf8');
  const variants = specimens[id]?.variants ?? [];
  const stops = [...page.matchAll(/\sid="(stage|variants|parts|use|avoid|related)"/g)].map(m => m[1]);
  const sections = {
    stage: variants.length > 0,
    variants: variants.length > 1,
    parts: page.includes('data-xv-hold'),
    use: page.includes('data-kind="use"'),
    avoid: page.includes('data-kind="not"'),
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
