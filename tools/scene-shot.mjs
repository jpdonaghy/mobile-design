// Draws scenes to pictures without the web bundle: a phone's 360 x 720 screen at 2x, in the
// faces package:aura's tests use. For whoever writes scenes, in parallel, with no bundle built.
//
// From one scene file, which is how authors use it:
//
//   node tools/scene-shot.mjs --file packages/aura_gallery/lib/scenes/<name>.dart[:<slot>[:<specimen>[:<variant>]]]
//                             [--file …] --out <folder> [--theme light|dark|both] [--wash 0.6]
//                             [--state <id>] [--anchor <slot>] [--text <scale>] [--dir rtl]
//                             [--density compact|comfortable|spacious] [--semantics] [--verbose]
//
// It compiles that scene file and, when a specimen is named, that specimen's own file
// (lib/specimens/<id, hyphens as underscores>.dart) and nothing else: neither index, so another
// author's half-written scene does not stop it and nobody needs to run tools/scenes.mjs. The
// run's entry is written to a folder of its own under packages/aura_gallery/test/
// (`.scene-shot-<run>`, git-ignored) and removed when the run ends, so runs side by side do not
// meet. `--file` may be given more than once.
//
// Or by id, from the indexes (every listed scene and specimen):
//
//   node tools/scene-shot.mjs <scene>[:<slot>[:<specimen>[:<variant>]]] … --out <folder> […]
//
// `<scene>` alone draws the scene plain; with `:<slot>`, that slot lit with the scene's own
// component; with `:<slot>:<specimen>[:<variant>]`, a specimen's variant (its first, when none
// is named) in the slot. `--anchor` names the slot what stands in the overlay is anchored to,
// as a pick's `anchor` does; `--text`, `--dir` and `--density` draw at a text size, in a reading
// direction and at a density, as the page's settings do. Each picture is written to
// <folder>/<scene id>[-<slot>[-<specimen>[-<variant>]]]-<theme>[-text<x>][-rtl][-<density>][-wash<x>].png.
// The folder must be outside the repository; the tool never writes pictures into it.
// `--semantics` prints what assistive tech is told of each; `--verbose`, the test's own output.
//
// It runs in Chrome (the specimens need a browser), one compile for every shot asked for at
// once, so ask for them together.
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'packages/aura_gallery');
const usage = [
  'usage: node tools/scene-shot.mjs --file packages/aura_gallery/lib/scenes/<name>.dart[:<slot>[:<specimen>[:<variant>]]] … --out <folder>',
  '       node tools/scene-shot.mjs <scene>[:<slot>[:<specimen>[:<variant>]]] … --out <folder>',
  '       [--theme light|dark|both] [--wash 0.6] [--state <id>] [--anchor <slot>] [--text <scale>]',
  '       [--dir rtl] [--density compact|comfortable|spacious] [--semantics] [--verbose]',
].join('\n');

function fail(message) {
  console.error(`scene-shot: ${message}`);
  process.exit(2);
}

const args = process.argv.slice(2);
const specs = [];
const files = [];
const opt = { theme: 'light' };
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--semantics') opt.semantics = true;
  else if (arg === '--verbose') opt.verbose = true;
  else if (arg === '--file') files.push(args[++i] ?? '');
  else if (arg.startsWith('--')) opt[arg.slice(2)] = args[++i];
  else specs.push(arg);
}
if ((!specs.length && !files.length) || !opt.out) {
  console.error(usage);
  process.exit(2);
}
if (specs.length && files.length) fail('give scene ids or --file, not both');
const out = resolve(opt.out);
const inside = relative(root, out);
if (!inside.startsWith('..') && !isAbsolute(inside)) fail(`${out} is inside the repository; give a folder outside it`);
const themes = opt.theme === 'both' ? ['light', 'dark'] : [opt.theme === 'dark' ? 'dark' : 'light'];
const wash = opt.wash === undefined ? undefined : Number(opt.wash);
if (wash !== undefined && !(wash >= 0 && wash <= 1)) fail('--wash is a number from 0 to 1');
const text = opt.text === undefined ? undefined : Number(opt.text);
if (text !== undefined && !(text >= 0.5 && text <= 4)) fail('--text is a scale from 0.5 to 4');
if (opt.dir !== undefined && !['ltr', 'rtl'].includes(opt.dir)) fail('--dir is ltr or rtl');
const densities = ['compact', 'comfortable', 'spacious'];
if (opt.density !== undefined && !densities.includes(opt.density)) fail(`--density is one of ${densities.join(', ')}`);

// What to draw: [scene id, slot, specimen, variant], and for --file the files to compile.
const asked = [];
const sceneFiles = new Map(); // absolute path -> scene id
const specimenFiles = new Map(); // specimen id -> absolute path
if (files.length) {
  const scenesDir = join(pkg, 'lib/scenes');
  for (const value of files) {
    const match = /^(.*?\.dart)(?::(.*))?$/.exec(value);
    if (!match) fail(`--file ${value}: name a scene's .dart file`);
    const [, path, rest = ''] = match;
    const file = [resolve(path), resolve(root, path)].find((p) => existsSync(p));
    if (!file) fail(`--file ${value}: there is no ${path}`);
    if (dirname(file) !== scenesDir) fail(`--file ${value}: a scene file lives in packages/aura_gallery/lib/scenes/`);
    if (!sceneFiles.has(file)) {
      const text = readFileSync(file, 'utf8');
      const at = text.search(/final\s+Scene\s+scene\s*=\s*Scene\(/);
      const id = at < 0 ? null : /\bid:\s*'([^']+)'/.exec(text.slice(at))?.[1];
      if (!id) fail(`--file ${value}: the file declares no \`final Scene scene = Scene(id: '…', …)\``);
      sceneFiles.set(file, id);
    }
    const [slot, specimen, variant] = rest.split(':');
    if (specimen && !specimenFiles.has(specimen)) {
      const own = join(pkg, 'lib/specimens', `${specimen.replaceAll('-', '_')}.dart`);
      if (!existsSync(own)) fail(`--file ${value}: there is no specimen file ${relative(root, own)}`);
      specimenFiles.set(specimen, own);
    }
    asked.push([sceneFiles.get(file), slot, specimen, variant]);
  }
} else {
  for (const spec of specs) asked.push(spec.split(':'));
}

const shots = [];
for (const [scene, slot, specimen, variant] of asked) {
  for (const theme of themes) {
    const axes = [text === undefined ? '' : `text${text}`, opt.dir === 'rtl' ? 'rtl' : '', opt.density ?? ''];
    const name = [scene, slot, specimen, variant, theme, ...axes].filter(Boolean).join('-') + (wash === undefined ? '' : `-wash${wash}`);
    shots.push({
      name,
      scene,
      slot: slot || null,
      specimen: specimen || null,
      variant: variant || null,
      state: opt.state ?? null,
      anchor: opt.anchor ?? null,
      text: text ?? null,
      dir: opt.dir ?? null,
      density: opt.density ?? null,
      theme,
      wash: wash ?? null,
    });
  }
}

// For --file: the run's own entry, importing those files and nothing else, in a folder no other
// run uses. Removed when the run ends, however it ends.
let runDir = null;
let entry = 'test/scene_shot.dart';
if (files.length) {
  const run = `.scene-shot-${process.pid}-${randomBytes(4).toString('hex')}`;
  runDir = join(pkg, 'test', run);
  mkdirSync(runDir);
  const scenesIn = [...sceneFiles.keys()];
  const specimensIn = [...specimenFiles.values()];
  const lines = [
    '// Written by tools/scene-shot.mjs for one run, and removed when it ends.',
    "@TestOn('browser')",
    '@Timeout(Duration(minutes: 15))',
    'library;',
    '',
    "import 'package:aura_gallery/src/registry.dart';",
    "import 'package:aura_gallery/src/scene.dart';",
    "import 'package:flutter_test/flutter_test.dart';",
    ...scenesIn.map((f, i) => `import 'package:aura_gallery/scenes/${basename(f)}' as scene${i};`),
    ...specimensIn.map((f, i) => `import 'package:aura_gallery/specimens/${basename(f)}' as specimen${i};`),
    '',
    "import '../scene_shot_runner.dart';",
    '',
    'void main() => sceneShots(',
    `  SceneRegistry(<Scene>[${scenesIn.map((_, i) => `scene${i}.scene`).join(', ')}]),`,
    `  SpecimenRegistry(<Specimen>[${specimensIn.map((_, i) => `specimen${i}.specimen`).join(', ')}]),`,
    ');',
    '',
  ];
  writeFileSync(join(runDir, 'shot.dart'), lines.join('\n'));
  entry = `test/${run}/shot.dart`;
}
function cleanUp() {
  if (runDir) rmSync(runDir, { recursive: true, force: true });
  runDir = null;
}
let child = null;
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    child?.kill('SIGTERM');
    cleanUp();
    process.exit(130);
  });
}

// The faces package:aura's tests draw in: its own, and the icon font from the Flutter SDK. A
// test in the browser has no asset bundle, so they are served to it from here.
function sdkFonts() {
  const pinned = join(root, '.flutter/bin/cache/artifacts/material_fonts');
  if (existsSync(pinned)) return pinned;
  const flutter = realpathSync(execFileSync('which', ['flutter'], { encoding: 'utf8' }).trim());
  return join(dirname(flutter), 'cache/artifacts/material_fonts');
}
const faces = {
  '/figtree.ttf': join(root, 'packages/aura/fonts/figtree/figtree.ttf'),
  '/MaterialIcons-Regular.otf': join(sdkFonts(), 'MaterialIcons-Regular.otf'),
};
const server = createServer((request, response) => {
  const file = faces[new URL(request.url ?? '/', 'http://x').pathname];
  if (!file || !existsSync(file)) {
    response.writeHead(404, { 'access-control-allow-origin': '*' }).end();
    return;
  }
  response.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'font/ttf' }).end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const fonts = `http://127.0.0.1:${server.address().port}/`;

const started = Date.now();
const request = Buffer.from(JSON.stringify(shots)).toString('base64');
let run;
try {
  run = await new Promise((done) => {
    child = spawn(
      join(root, 'tools/flutter.sh'),
      [
        'test',
        '--platform',
        'chrome',
        '--reporter',
        'expanded',
        `--dart-define=SCENE_SHOTS=${request}`,
        `--dart-define=SCENE_FONTS=${fonts}`,
        ...(opt.semantics ? ['--dart-define=SCENE_SEMANTICS=1'] : []),
        entry,
      ],
      { cwd: pkg },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (status) => done({ status, stdout, stderr }));
  });
} finally {
  child = null;
  server.close();
  cleanUp();
}
const said = `${run.stdout}\n${run.stderr}`;
if (opt.verbose) process.stderr.write(said.replace(/<<<SHOT (\S+) \S+ SHOT>>>/g, '<<<SHOT $1 …>>>'));
// The browser's console is echoed beside the test's own output: each picture once, by name.
const pictures = [...new Map([...said.matchAll(/<<<SHOT (\S+) (\S+) SHOT>>>/g)].map((m) => [m[1], m])).values()];
const errors = [...new Set([...said.matchAll(/<<<SHOT-ERROR ([\s\S]*?) SHOT-ERROR>>>/g)].map((m) => m[1]))];
if (run.status !== 0 && !pictures.length) {
  process.stderr.write(said);
  console.error('scene-shot: the test did not run (see above)');
  process.exit(1);
}
mkdirSync(out, { recursive: true });
for (const [, name, png] of pictures) {
  if (png === 'null') {
    errors.push(`${name}: no picture`);
    continue;
  }
  const file = join(out, `${name}.png`);
  writeFileSync(file, Buffer.from(png, 'base64'));
  console.log(file);
}
if (opt.semantics) {
  for (const text of new Set([...said.matchAll(/<<<SHOT-SEMANTICS ([\s\S]*?) SHOT-SEMANTICS>>>/g)].map((m) => m[1]))) console.log(text);
}
for (const error of errors) console.error(`scene-shot: ${error}`);
// Anything the framework reported while drawing, such as an overflow.
const reported = [...said.matchAll(/══╡ EXCEPTION CAUGHT BY ([^╞]*)╞[\s\S]*?\n(The following [^\n]*\n[^\n]*)/g)].map((m) => `${m[1].trim()}: ${m[2].replace(/\s+/g, ' ')}`);
for (const line of reported) console.error(`scene-shot: ${line}`);
console.log(`scene-shot: ${pictures.length} of ${shots.length} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(errors.length || pictures.length < shots.length ? 1 : 0);
