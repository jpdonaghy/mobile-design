// Check the authoring graph without building the gallery. Use --impact <id> before a rename or removal.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { specHeader } from './spec-header.mjs';
import { featureDefinition } from '../site/lib/authoring.ts';
import { lessonFor } from '../site/lib/foundation-lessons.ts';
import { designs } from '../features/index.ts';
import { printId } from '../site/lib/print-id.ts';

const root = resolve(import.meta.dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const files = dir => readdirSync(resolve(root, dir), {recursive:true}).map(path => dir + '/' + path);
const impact = process.argv.indexOf('--impact');
const focus = impact < 0 ? null : process.argv[impact+1];
if (impact > 0 && !focus) throw Error('Usage: node tools/catalog.mjs --impact <id>');
const errors = [];
const nodes = new Map();
const incoming = new Map();
const register = (node, file) => {
  if (nodes.has(node)) errors.push('Duplicate ' + node + ' in ' + file + ' and ' + nodes.get(node));
  nodes.set(node, file);
};
const edge = (from, to) => {
  if (!incoming.has(to)) incoming.set(to, new Set());
  incoming.get(to).add(from);
};
const art = new Map();
const dependencies = new Map();
function page(route) {
  const id = printId('/' + route + '/index.html');
  if (art.has(id)) errors.push('Search artwork collision between ' + route + ' and ' + art.get(id));
  art.set(id, route);
}
for (const file of files('specs').filter(file => file.endsWith('.md'))) {
  const body = read(file);
  const { id, kind, deps, practice } = specHeader(file, body);
  const type = kind === 'foundation' ? 'foundation' : 'component';
  const node = type + '/' + id;
  register(node, file);
  page(type + 's/' + id);
  if (type === 'component') dependencies.set(id, deps);
  const lesson = type === 'foundation' ? practice ?? lessonFor(id) : undefined;
  for (const dep of [...deps, ...(lesson?.examples ?? [])]) edge(node, 'component/' + dep);
  for (const [,link] of body.matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)) {
    const target = relative(root, resolve(root,file,'..',link));
    if (target.startsWith('specs/') && !existsSync(resolve(root,target))) errors.push(file + ' links to missing ' + target);
    if (target.startsWith('specs/')) edge('reference/' + file, 'file/' + target);
  }
}
const visited = new Set();
function visit(id, path = []) {
  if (path.includes(id)) {
    errors.push('Dependency cycle ' + [...path, id].join(' → '));
    return;
  }
  if (visited.has(id)) return;
  visited.add(id);
  for (const child of dependencies.get(id) ?? []) visit(child, [...path, id]);
}
for (const id of dependencies.keys()) visit(id);
const scenes = JSON.parse(read('site/lib/scenes.g.json'));
for (const [id,scene] of Object.entries(scenes)) {
  const node = 'scene/' + id;
  register(node, 'packages/aura_gallery/lib/scenes/' + id.replaceAll('-','_') + '.dart');
  for (const {component} of scene.slots) if (component) edge(node, 'component/' + component);
}
for (const path of files('features').filter(path => /^features\/[^/]+\/feature\.json$/.test(path))) {
  const id = path.split('/')[1];
  const node = 'feature/' + id;
  const data = featureDefinition(path, JSON.parse(read(path)));
  register(node, path);
  page('features/' + id);
  for (const part of data.previewParts ?? []) edge(node,'component/' + part);
  for (const screen of data.screens ?? []) {
    for (const scene of [screen.scene, ...Object.values(screen.layouts ?? {})]) edge(node,'scene/' + scene);
  }
}
for (const design of designs) {
  const path = design.feature + '/' + design.id;
  register('design/' + path, 'features/' + path);
  edge('design/' + path, 'feature/' + design.feature);
  page('features/' + path);
}
for (const file of files('site/lib/scene-picks').filter(p=>p.endsWith('.json'))) {
  const pick = JSON.parse(read(file));
  for (const place of [pick,...Object.values(pick.variants ?? {})]) if (place?.scene) edge('pick/' + file, 'scene/' + place.scene);
}
for (const file of files('site/lib/use-pictures').filter(p=>p.endsWith('.json'))) {
  for (const other of Object.keys(JSON.parse(read(file)).instead ?? {})) edge('usage/' + file, 'component/' + other);
}
for (const [to,users] of incoming) {
  if (!to.startsWith('file/') && !nodes.has(to)) errors.push('Missing ' + to + ' used by ' + [...users].join(', '));
}
if (focus) {
  const seen = new Set();
  function trace(key, indent) {
    if (seen.has(key)) return;
    seen.add(key);
    const file = nodes.get(key);
    console.log(indent + key + (file ? '  ' + file : ''));
    for (const child of incoming.get(key) ?? []) trace(child, indent + '  ');
    if (file) for (const child of incoming.get('file/'+file) ?? []) trace(child,indent + '  ');
  }
  for (const key of new Set([...nodes.keys(), ...incoming.keys()])) {
    if (key === focus || key.split('/').at(-1) === focus) trace(key,'');
  }
  if (!seen.size) errors.push('Unknown catalog id ' + focus);
  for (const folder of ['exploded-models','use-pictures','scene-picks']) {
    for (const path of files('site/lib/' + folder)) if (path.split('/').at(-1).split('.')[0] === focus) console.log('  ' + path);
  }
}
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else console.log('Catalog checked · ' + art.size + ' pages · ' + Object.keys(scenes).length + ' scenes');
