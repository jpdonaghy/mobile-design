// The build board: every spec, its layer (from deps), size and status.
//   node tools/registry.mjs            the board, by layer
//   node tools/registry.mjs --next     specs not yet built whose deps are all certified
//   node tools/registry.mjs --next --loose   ...whose deps are at least built
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { specHeader } from './spec-header.mjs';

const root = resolve(import.meta.dirname, '..', 'specs', 'components');
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : name.endsWith('.md') ? [path] : [];
});

const specs = new Map();
for (const path of walk(root)) {
  const meta = specHeader(path, readFileSync(path, 'utf8'));
  if (specs.has(meta.id)) throw Error('Duplicate component ' + meta.id + ' at ' + path);
  specs.set(meta.id, meta);
}
const layerOf = (id, trail = []) => {
  const spec = specs.get(id);
  if (!spec) throw new Error(`unknown dep "${id}" in ${trail.at(-1)}`);
  if (trail.includes(id)) throw new Error(`cycle: ${[...trail, id].join(' -> ')}`);
  spec.layer ??= spec.deps.length ? 1 + Math.max(...spec.deps.map((d) => layerOf(d, [...trail, id]))) : 0;
  return spec.layer;
};
for (const id of specs.keys()) layerOf(id);

const rank = { spec: 0, built: 1, review: 2, certified: 3 };
const all = [...specs.values()].sort((a, b) => a.layer - b.layer || a.id.localeCompare(b.id));

if (process.argv.includes('--next')) {
  const floor = process.argv.includes('--loose') ? rank.built : rank.certified;
  const ready = all.filter((s) => s.status === 'spec' && s.deps.every((d) => rank[specs.get(d).status] >= floor));
  for (const s of ready) console.log(`${s.id.padEnd(22)} ${s.size}  layer ${s.layer}  ${s.family}`);
  console.log(`\n${ready.length} ready`);
} else {
  let layer = -1;
  for (const s of all) {
    if (s.layer !== layer) console.log(`\nlayer ${(layer = s.layer)}`);
    console.log(`  ${s.id.padEnd(22)} ${s.size}  ${s.status.padEnd(9)} ${s.deps.join(', ')}`);
  }
  const count = (key) => Object.entries(Object.groupBy(all, (s) => s[key])).map(([k, v]) => `${k} ${v.length}`).join(', ');
  console.log(`\n${all.length} specs · ${count('status')} · size ${count('size')}`);
}
