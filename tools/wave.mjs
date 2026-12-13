// One wave of builders, each in its own checkout of HEAD, so nobody's half-written file can
// break another builder's gates. The orchestrator runs this; builders never do.
//
//   node tools/wave.mjs start <dir> <id...>     a worktree per id under <dir>, ready to build in
//   node tools/wave.mjs harvest <dir> <id...>   copy each builder's own files back into this tree
//   node tools/wave.mjs built <id...>           `status: spec` becomes `built` in each spec
//   node tools/wave.mjs review <id...>          `spec` or `built` becomes `review`
//   node tools/wave.mjs clean <dir> <id...>     remove the worktrees
//
// One checkout can hold several components, for a sweep across a family: write it as
// `<name>=<id>,<id>,...` in place of an id (`rows=checkbox,switch,list-row`). The checkout is
// <dir>/<name>, and its builder owns the files of every id in it.
//
// <dir> is outside the repository. A checkout starts as this tree is now: HEAD, plus whatever
// is changed or new here and not yet committed (a spec just amended, a primitive just fixed).
// What was carried in is remembered beside the checkout, so `harvest` brings home only what the
// builder itself changed, and never puts an older copy over a file changed here since.
//
// A builder owns, for its id (hyphens as underscores in file names):
//   packages/aura/lib/src/components/<id>/
//   packages/aura_gallery/lib/specimens/<id>.dart
//   packages/aura/test/<id>_test.dart
//   packages/aura/test/goldens/<id>_light.png, <id>_dark.png, <id>__<anything>.png
// It reports by its final message, never by a file.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [verb, ...rest] = process.argv.slice(2);
const snake = (id) => id.replaceAll('-', '_');
const git = (args, cwd = root) => execFileSync('git', args, { cwd, encoding: 'utf8' });

function specOf(id) {
  const families = join(root, 'specs/components');
  for (const family of readdirSync(families)) {
    const file = join(families, family, `${id}.md`);
    if (existsSync(file)) return file;
  }
  throw new Error(`wave: no spec for ${id}`);
}

/** The generated files a builder regenerates in its own checkout; never copied back. */
const generated = new Set([
  'packages/aura/lib/src/components.g.dart',
  'packages/aura_gallery/lib/specimens.g.dart',
  'site/lib/specimens.g.json',
  '.flutter',
  'tools/node_modules',
]);
/** A builder's close-up renders: looked at, never kept. */
const scratch = (path) => path.startsWith('packages/aura/test/shots/');

function owns(id, path) {
  const s = snake(id);
  return (
    path.startsWith(`packages/aura/lib/src/components/${s}/`) ||
    path === `packages/aura_gallery/lib/specimens/${s}.dart` ||
    path === `packages/aura/test/${s}_test.dart` ||
    new RegExp(`^packages/aura/test/goldens/${s}_(light|dark)\\.png$`).test(path) ||
    new RegExp(`^packages/aura/test/goldens/${s}__[a-z0-9_]+\\.png$`).test(path)
  );
}

/** A file's content as a short name, or `gone` when it is not there. */
const print = (file) => (existsSync(file) ? createHash('sha1').update(readFileSync(file)).digest('hex') : 'gone');
const carriedFile = (base, id) => join(base, `${id}.carried.json`);
const list = (args) => git(args).split('\0').filter(Boolean);
/** `id`, or `name=id,id,...`: the checkout's name and the components it holds. */
const group = (arg) => (arg.includes('=') ? { name: arg.split('=')[0], ids: arg.split('=')[1].split(',').filter(Boolean) } : { name: arg, ids: [arg] });

if (verb === 'start') {
  const [dir, ...ids] = rest;
  const base = resolve(dir);
  mkdirSync(base, { recursive: true });
  // What this tree holds that HEAD does not: changed, deleted and new files, ignored ones left out.
  const uncommitted = [...new Set([...list(['diff', '--name-only', '-z', 'HEAD']), ...list(['ls-files', '--others', '--exclude-standard', '-z'])])];
  for (const { name: id, ids: held } of ids.map(group)) {
    held.forEach(specOf);
    const tree = join(base, id);
    if (existsSync(tree)) throw new Error(`wave: ${tree} is already there; clean it first`);
    git(['worktree', 'add', '--detach', tree, 'HEAD']);
    const carried = {};
    for (const path of uncommitted) {
      if (existsSync(join(root, path))) cpSync(join(root, path), join(tree, path), { recursive: true });
      else rmSync(join(tree, path), { force: true });
      carried[path] = print(join(tree, path));
    }
    writeFileSync(carriedFile(base, id), JSON.stringify(carried, null, 1));
    // What is local and git-ignored but needed to build and to check: the pinned SDK, the tools'
    // modules and the names the guard looks for.
    for (const local of ['.flutter', 'tools/node_modules', 'tools/guard.local.json']) {
      if (existsSync(join(root, local))) symlinkSync(join(root, local), join(tree, local));
    }
    for (const pkg of ['packages/aura', 'packages/aura_gallery']) {
      const got = spawnSync(join(tree, 'tools/flutter.sh'), ['pub', 'get', '--offline'], { cwd: join(tree, pkg), encoding: 'utf8' });
      if (got.status !== 0) throw new Error(`wave: pub get failed in ${pkg} for ${id}\n${got.stdout}${got.stderr}`);
    }
    console.log(`wave: ${id} ready at ${tree}${uncommitted.length > 0 ? `, ${uncommitted.length} uncommitted files carried in` : ''}`);
  }
} else if (verb === 'harvest') {
  const [dir, ...ids] = rest;
  const base = resolve(dir);
  for (const { name: id, ids: held } of ids.map(group)) {
    const tree = join(base, id);
    const carried = existsSync(carriedFile(base, id)) ? JSON.parse(readFileSync(carriedFile(base, id), 'utf8')) : {};
    // What the builder changed: everything that differs from HEAD, less what was carried in and
    // is still as it was carried.
    const changed = git(['status', '--porcelain', '--untracked-files=all'], tree)
      .split('\n')
      .filter(Boolean)
      .map((line) => line.slice(3).replace(/^"|"$/g, ''))
      .filter((path) => carried[path] === undefined || carried[path] !== print(join(tree, path)));
    const theirs = (path) => held.some((one) => owns(one, path));
    const mine = changed.filter(theirs);
    const strays = changed.filter((path) => !theirs(path) && !generated.has(path) && !scratch(path));
    for (const path of mine) {
      if (existsSync(join(tree, path))) cpSync(join(tree, path), join(root, path), { recursive: true });
      else rmSync(join(root, path), { force: true });
    }
    console.log(`wave: ${id}: ${mine.length} files home`);
    for (const path of strays) console.log(`  stray, left behind: ${path}`);
  }
} else if (verb === 'built' || verb === 'review') {
  // Forward only: `built` from `spec`; `review` from `spec` or `built`. Certifying is the owner's.
  const from = verb === 'built' ? 'spec' : 'spec|built';
  for (const id of rest) {
    const file = specOf(id);
    const text = readFileSync(file, 'utf8');
    const next = text.replace(new RegExp(`^(---\\n[\\s\\S]*?^status:\\s*)(?:${from})(\\s*$[\\s\\S]*?^---)`, 'm'), `$1${verb}$2`);
    if (next === text) console.log(`wave: ${id}: status left as it is`);
    else {
      writeFileSync(file, next);
      console.log(`wave: ${id}: ${verb}`);
    }
  }
} else if (verb === 'clean') {
  const [dir, ...ids] = rest;
  for (const { name: id } of ids.map(group)) {
    git(['worktree', 'remove', '--force', join(resolve(dir), id)]);
    rmSync(carriedFile(resolve(dir), id), { force: true });
    console.log(`wave: ${id} removed`);
  }
} else {
  console.error('wave: start <dir> <id...> | harvest <dir> <id...> | built <id...> | review <id...> | clean <dir> <id...>');
  process.exit(1);
}
