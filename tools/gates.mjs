// Every gate, in one run: the checks a change has to pass before anyone looks at it.
// Each prints one line: pass or fail, how long, and its own last line. A gate that fails prints
// the end of its output; the others still run, so one run shows everything that is wrong.
//
//   node tools/gates.mjs               every gate
//   node tools/gates.mjs --fast        all but the slow ones (marked below)
//   node tools/gates.mjs guard tests   only the ones named
//   node tools/gates.mjs --list        the gates and what each one runs
//
// `npm run verify` runs this. The Flutter gates need the SDK (tools/flutter.sh).
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const flutter = join(root, 'tools/flutter.sh');

// In order: the cheap ones that catch the most first. The guard is always first.
const GATES = [
  { name: 'guard', what: 'no origin name anywhere', run: ['node', 'tools/guard.mjs'] },
  { name: 'wiki', what: 'wiki links, source catalog and maintenance log', run: ['node', 'tools/wiki.mjs', '--check'] },
  { name: 'tokens', what: 'token files match the foundation specs', run: ['node', 'tools/tokens.mjs', '--check'] },
  { name: 'icons', what: 'the icon enum matches the iconography spec', run: ['node', 'tools/icons.mjs', '--check'] },
  { name: 'exports', what: "the package's export list is current", run: ['node', 'tools/exports.mjs', '--check'] },
  { name: 'scenes', what: 'the scene lists are current and every pick is valid', run: ['node', 'tools/scenes.mjs', '--check'] },
  { name: 'catalog', what: 'gallery dependencies, scene references and print IDs', run: ['node','tools/catalog.mjs'] },
  { name: 'pieces', what: 'usage pictures and the other page pieces name real components and variants', run: ['node', 'tools/pieces.mjs', '--check'] },
  { name: 'designs', what: 'every feature design draws, and binds only to facts, gaps, rules and requirements it has', run: ['node', 'tools/designs.mjs', '--check'] },
  { name: 'specnames', what: 'every class a spec names exists, or is listed as not built yet', run: ['node', 'tools/specnames.mjs', '--check'] },
  { name: 'analyze', what: 'flutter analyze, package:aura', run: [flutter, 'analyze'], in: 'packages/aura' },
  { name: 'analyze-gallery', what: 'flutter analyze, the gallery app', run: [flutter, 'analyze'], in: 'packages/aura_gallery' },
  { name: 'tests', what: 'flutter test, package:aura (goldens and logic)', run: [flutter, 'test'], in: 'packages/aura' },
  { name: 'specimens', what: 'the specimen index is current; every specimen loads in a browser', run: ['node', 'tools/specimens.mjs', '--check'], slow: true },
  { name: 'playground', what: 'field rules, related records and journey evidence', run: ['node', '--test',
    'tools/playground-calculations.test.mjs', 'tools/playground-related.test.mjs', 'tools/playground-proposal-operations.test.mjs',
    'tools/playground-journey-comparison.test.mjs'] },
  { name: 'preview', what: 'Flutter Playground forms, record writes and calculations', run: [flutter, 'test'], in: 'packages/aura_gallery' },
  { name: 'workspace', what: 'local workspace service types', run: ['npx', 'tsc', '-p', 'tools/tsconfig.workspace.json'] },
  { name: 'site', what: 'astro check', run: ['npx', 'astro', 'check'] },
  { name: 'chrome', what: "the chrome kit's script tests", run: ['npm', 'test', '--silent'] },
  { name: 'build', what: 'astro build', run: ['npx', 'astro', 'build'], slow: true },
  { name: 'layout', what: 'built component sections, navigation and variant links', run: ['node', 'tools/component-layout.mjs'], slow: true },
  { name: 'quality', what: 'gallery quality measurements in Chrome', run: ['node', 'tools/quality-scan.mjs'], slow: true },
];

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const named = args.filter((a) => !a.startsWith('--'));
const unknown = [...flags.filter((f) => !['--fast', '--list'].includes(f)), ...named.filter((n) => !GATES.some((g) => g.name === n))];
if (unknown.length > 0) {
  console.error(`gates: unknown ${unknown.join(', ')}. Gates: ${GATES.map((g) => g.name).join(', ')}. Flags: --fast, --list`);
  process.exit(2);
}

const width = Math.max(...GATES.map((g) => g.name.length));
if (flags.includes('--list')) {
  for (const g of GATES) console.log(`${g.name.padEnd(width)}  ${g.what}${g.slow ? ' (slow)' : ''}`);
  process.exit(0);
}

const chosen = GATES.filter((g) => (named.length > 0 ? named.includes(g.name) : !(g.slow && flags.includes('--fast'))));
const lastLine = (text) => text.trim().split('\n').map((l) => l.trim()).filter(Boolean).at(-1) ?? '';

let failed = 0;
const began = Date.now();
for (const gate of chosen) {
  const from = Date.now();
  const [command, ...rest] = gate.run;
  const result = spawnSync(command, rest, { cwd: join(root, gate.in ?? '.'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const seconds = ((Date.now() - from) / 1000).toFixed(1).padStart(5);
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const ok = result.status === 0;
  if (!ok) failed += 1;
  const note = result.error ? String(result.error.message) : lastLine(output);
  console.log(`${ok ? 'pass' : 'FAIL'}  ${gate.name.padEnd(width)} ${seconds}s  ${note.slice(0, 110)}`);
  if (!ok) console.log(output.trim().split('\n').slice(-30).map((l) => `      ${l}`).join('\n'));
}

const total = ((Date.now() - began) / 1000).toFixed(0);
const skipped = GATES.length - chosen.length;
console.log(`gates: ${chosen.length - failed} of ${chosen.length} pass in ${total}s${skipped > 0 ? `, ${skipped} not run` : ''}`);
process.exit(failed > 0 ? 1 : 0);
