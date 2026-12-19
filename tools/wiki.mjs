// The wiki is ordinary Markdown. Only its source catalog is generated.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { buildCatalog } from './wiki-catalog.mjs';
import Slugger from 'github-slugger';

const root = resolve(import.meta.dirname, '..');
const read = file => readFileSync(resolve(root, file), 'utf8');
const files = dir => readdirSync(resolve(root, dir), {recursive:true}).sort().map(path => dir + '/' + path);
const args = process.argv.slice(2);
const catalog = 'wiki/catalog.md';
const index = 'wiki/index.md';
const errors = [];

const pages = files('wiki').filter(f => f.endsWith('.md'));
const entries = ['README.md', 'AGENTS.md', 'CLAUDE.md', '.claude/agents/aura-builder.md'];
const prose = text => text.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '');
const anchors = new Map();
function hasHeading(file, fragment) {
  if (!anchors.has(file)) {
    const slug = new Slugger();
    const headings = [...prose(read(file)).matchAll(/^#{1,6}\s+(.+)$/gm)];
    anchors.set(file, new Set(headings.map(m => slug.slug(m[1].replaceAll('`', '')))));
  }
  return anchors.get(file).has(fragment);
}

function check() {
  const expected = buildCatalog(root);
  if (args[0] === '--sync' && (!existsSync(resolve(root, catalog)) || read(catalog) !== expected)) {
    writeFileSync(resolve(root, catalog), expected);
    if (!pages.includes(catalog)) pages.push(catalog);
  }
  if (!existsSync(resolve(root, catalog)) || read(catalog) !== expected) {
    errors.push('Source catalog is stale. Run npm run wiki:sync.');
  }
  const indexed = new Set();
  let links = 0;
  for (const file of [...entries, ...pages]) {
    const body = prose(read(file));
    const targets = new Set();
    for (const [,url] of body.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(url)) continue;
      const [path, fragment] = decodeURIComponent(url).split('#');
      const target = path ? relative(root, resolve(root, dirname(file), path)) : file;
      if (target.startsWith('..') || !existsSync(resolve(root, target))) errors.push(file + ' links to missing ' + url);
      else if (fragment && target.endsWith('.md') && !hasHeading(target, fragment)) errors.push(file + ' links to missing heading ' + url);
      targets.add(target);
      if (file === index) indexed.add(target);
      links++;
    }
    if (file !== index && !targets.has(index)) errors.push(file + ' needs a link to the wiki index');
  }
  for (const file of pages) if (file !== index && !indexed.has(file)) errors.push('Missing from wiki/index.md: ' + file);
  const log = read('wiki/log.md').match(/^## .+$/gm) ?? [];
  if (!log.length || log.some(line => !/^## \[\d{4}-\d{2}-\d{2}\] (ingest|query|lint|decision) \| .+/.test(line))) {
    errors.push('Use the dated entry format from wiki/schema.md in wiki/log.md.');
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else console.log('Wiki checked · ' + pages.length + ' pages · ' + links + ' local links · source catalog current');
}

if (args.length === 1 && ['--sync', '--check'].includes(args[0])) check();
else if (!args.length) console.log(read(index));
else {
  const query = args.join(' ').toLowerCase();
  for (const file of pages) {
    const line = read(file).split('\n').find(line => line.toLowerCase().includes(query));
    if (line) console.log(file + '  ' + line.trim().slice(0, 150));
  }
}
