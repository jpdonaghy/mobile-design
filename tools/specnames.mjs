// Every class a spec names exists, or is on the list of those not built yet.
// A spec names a class in its name field, in backticks or as link text: `AuraButton`,
// `AuraSheet.scrimOf(context)`, `AuraList<T>`. The name is the part from `Aura` and a capital
// to the end of the letters; a trailing `<T>`, `.member` or `(...)` is dropped. A name exists
// when a Dart file under packages/aura/lib declares it (class, enum, mixin, extension, typedef,
// extension type). specs/unbuilt.json lists the names specs mention that the package lacks.
//
//   node tools/specnames.mjs                 the unbuilt names, with how many specs name each
//   node tools/specnames.mjs --check         exit 1, naming each, when a spec uses a name that
//                                            neither exists nor is listed in specs/unbuilt.json,
//                                            or the list holds a name that now exists or that
//                                            no spec mentions any more
//   node tools/specnames.mjs --write         rewrite specs/unbuilt.json from what is found now
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const listFile = join(root, 'specs/unbuilt.json');

const walk = (dir, extension) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path, extension);
    return path.endsWith(extension) ? [path] : [];
  });

const declared = new Set();
const declaration = /^\s*(?:(?:abstract|base|final|sealed|interface|mixin)\s+)*(?:class|enum|mixin|extension\s+type|extension|typedef)\s+(Aura[A-Za-z0-9_]*)/gm;
const oldTypedef = /^\s*typedef\s+[^=;\n]*?\b(Aura[A-Za-z0-9_]*)\s*(?:<[^>]*>)?\s*\(/gm;
for (const file of walk(join(root, 'packages/aura/lib'), '.dart')) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(declaration)) declared.add(m[1]);
  for (const m of text.matchAll(oldTypedef)) declared.add(m[1]);
}

const used = new Map(); // name -> Set of spec paths
const note = (name, path) => {
  if (!used.has(name)) used.set(name, new Set());
  used.get(name).add(path);
};
const lead = /^Aura[A-Z][A-Za-z0-9]*/;
for (const file of walk(join(root, 'specs'), '.md')) {
  const path = relative(root, file);
  const text = readFileSync(file, 'utf8');
  // The wiki catalog is derived from the specs. Read each class at its source.
  const name = /^name:\s*["']?(Aura[A-Z][A-Za-z0-9]*)/m.exec(text)?.[1];
  if (name) note(name, path);
  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const hit = lead.exec(m[1].trim());
    if (hit) note(hit[0], path);
  }
  for (const m of text.matchAll(/\[([^\]\n]+)\]\([^)\n]*\)/g)) {
    const hit = lead.exec(m[1].replace(/`/g, '').trim());
    if (hit) note(hit[0], path);
  }
}

const unbuilt = Object.fromEntries(
  [...used.keys()].filter((n) => !declared.has(n)).sort().map((n) => [n, [...used.get(n)].sort()]),
);
const listed = (() => {
  try { return JSON.parse(readFileSync(listFile, 'utf8')).names ?? {}; } catch { return null; }
})();

const flag = process.argv[2];
if (flag === '--write') {
  writeFileSync(listFile, `${JSON.stringify({ names: unbuilt }, null, 2)}\n`);
  console.log(`specs/unbuilt.json: ${Object.keys(unbuilt).length} names`);
} else if (flag === '--check') {
  if (listed === null) { console.error('specnames: specs/unbuilt.json is missing or unreadable (node tools/specnames.mjs --write)'); process.exit(1); }
  const problems = [];
  for (const [name, paths] of Object.entries(unbuilt)) {
    if (!(name in listed)) problems.push(`${name} is named by ${paths[0]}${paths.length > 1 ? ` and ${paths.length - 1} more` : ''}; the package has no such class and specs/unbuilt.json does not list it`);
  }
  for (const name of Object.keys(listed)) {
    if (declared.has(name)) problems.push(`${name} is in specs/unbuilt.json but the package now has it: remove it from the list`);
    else if (!used.has(name)) problems.push(`${name} is in specs/unbuilt.json but no spec names it any more: remove it from the list`);
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`specnames: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log(`specnames: ${used.size} names in specs, ${declared.size} declared, ${Object.keys(unbuilt).length} unbuilt and listed`);
} else if (flag === undefined) {
  for (const [name, paths] of Object.entries(unbuilt)) console.log(`${name.padEnd(36)} ${paths.length}`);
  console.log(`${Object.keys(unbuilt).length} unbuilt names`);
} else {
  console.error('specnames: flags are --check and --write');
  process.exit(2);
}
