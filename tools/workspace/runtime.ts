// Only trusted local Gallery builds can populate this store. A database
// backup can reference a digest, but never provides executable content.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, linkSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync,
  unlinkSync, writeFileSync } from 'node:fs';
import { extname, isAbsolute, join, resolve, sep } from 'node:path';
import { Worker } from 'node:worker_threads';
import { validSlug } from '../../site/lib/playground/document.ts';
import { rendererFiles, rendererIdFromDigests } from '../renderer.ts';
import { workspaceFolder } from './settings.mjs';
import { fail, providerVersion, rendererVersion } from './validation.ts';

type Manifest = { version: 1; files: Record<string, string>; domains: Record<string, string> };
const digest = /^[a-f0-9]{64}$/;
const hash = (content: Buffer) => createHash('sha256').update(content).digest('hex');
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json',
  '.ttf': 'font/ttf', '.otf': 'font/otf',
};
const flutter = resolve('site/public/flutter');
const entrypoints = new Set(rendererFiles.map(name => 'flutter/' + name));
// Keep the engine and its bundled open fonts. Exclude external Gallery
// branding, local typefaces, source maps, debug artifacts and service workers.
function allowed(path: string) {
  return entrypoints.has(path) || ['player.html', 'player.js', 'player.css', 'flutter/flutter_bootstrap.js',
    'flutter/assets/NOTICES', 'flutter/assets/AssetManifest.bin', 'flutter/assets/AssetManifest.bin.json',
    'flutter/assets/FontManifest.json', 'flutter/assets/fonts/MaterialIcons-Regular.otf',
    'flutter/assets/fonts/Roboto-Regular-Latin.ttf', 'flutter/assets/packages/aura/fonts/figtree/figtree.ttf'].includes(path) ||
    /^flutter\/canvaskit\/(?:(?:chromium|webparagraph)\/)?(?:canvaskit|skwasm|skwasm_heavy|wimp)\.(?:wasm|js)$/.test(path) ||
    /^flutter\/assets\/(?:packages\/aura\/)?shaders\/(?:ink_sparkle|stretch_effect|liquid_lens)\.frag$/.test(path);
}

// The loader selects the engine at playback. A dual build needs the standard
// and heavy SkWasm engines as well as the CanvasKit fallback.
function retainedRenderer(files: Record<string, string>) {
  const id = rendererIdFromDigests(name => files['flutter/' + name]);
  if (files['flutter/main.dart.wasm']) {
    for (const engine of ['skwasm', 'skwasm_heavy']) {
      const base = 'flutter/canvaskit/' + engine;
      if (!files[base + '.js'] || !files[base + '.wasm']) throw Error();
    }
  }
  return id;
}
function folder() {
  const root = process.env.AURA_WORKSPACE_RUNTIME ?? join(workspaceFolder(), 'runtimes');
  const local = (p: string) => (p + sep).startsWith(realpathSync('.') + sep);
  if (!isAbsolute(root) || local(resolve(root))) throw Error();
  mkdirSync(root, { recursive: true, mode: 0o700 });
  if (local(realpathSync(root))) throw Error();
  return root;
}
function read(root: string, id: string) {
  if (typeof id !== 'string' || !digest.test(id)) throw Error();
  const path = join(root, id);
  if (!lstatSync(path).isFile()) throw Error();
  const bytes = readFileSync(path);
  if (hash(bytes) !== id) throw Error();
  return bytes;
}
// A version keeps its exact executable files, shared by byte identity with
// other versions. Publish the manifest last and never overwrite an object.
function keep(root: string, bytes: Buffer) {
  const id = hash(bytes);
  const file = join(root, id);
  if (!existsSync(file)) {
    const temp = join(root, randomUUID());
    writeFileSync(temp, bytes, { flag: 'wx', mode: 0o600 });
    try {
      linkSync(temp, file);
    } catch (error) {
      if (!existsSync(file)) throw error;
    } finally {
      unlinkSync(temp);
    }
  }
  read(root, id);
  return id;
}

async function domains() {
  const versions: Record<string, string> = {};
  for (const name of readdirSync('features').sort()) {
    const entry = resolve('features', name, 'domain.ts');
    if (validSlug(name) && existsSync(entry)) versions[name] = await providerVersion(entry);
  }
  return versions;
}

// Vite sets NODE_ENV during a standalone build. Isolate its process state
// and give the compiler no workspace credentials or other environment.
async function bundle() {
  const built = await new Promise<Map<string, Uint8Array>>((resolve, reject) => {
    const worker = new Worker(new URL('./build-player.mjs', import.meta.url), {
      env: { NODE_ENV: 'production' }, execArgv: [],
    });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', () => reject(Error()));
  });
  const files = new Map<string, Buffer>();
  for (const [name, data] of built) files.set(name, Buffer.from(data));
  if (!files.has('player.js')) throw Error();
  files.set('player.html', Buffer.from('<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Playground comparison</title>' +
    (files.has('player.css') ? '<link rel="stylesheet" href="./player.css">' : '') +
    '</head><body><script type="module" src="./player.js"></script></body></html>'));
  return files;
}

export const playerPath = (id: string) => '/sub/path/playground/runtime/' + id + '/player.html';
export async function retainRuntime() {
  const main = rendererVersion();
  if (!main) fail(409, 'Build the Gallery before sharing a fixed review.');
  try {
    const root = folder();
    const versions = await domains();
    const files: Record<string, string> = {};
    for (const [name, bytes] of await bundle()) files[name] = keep(root, bytes);
    for (const file of readdirSync(flutter, { recursive: true, encoding: 'utf8' }).sort()) {
      const name = 'flutter/' + file;
      if (!allowed(name)) continue;
      const path = join(flutter, file);
      if (!lstatSync(path).isFile() || !realpathSync(path).startsWith(flutter + sep)) throw Error();
      files[name] = keep(root, readFileSync(path));
    }
    const required = ['flutter_bootstrap.js', 'canvaskit/canvaskit.js', 'canvaskit/canvaskit.wasm',
      'canvaskit/chromium/canvaskit.js', 'canvaskit/chromium/canvaskit.wasm',
      'assets/AssetManifest.bin', 'assets/FontManifest.json', 'assets/packages/aura/fonts/figtree/figtree.ttf'];
    if (retainedRenderer(files) !== main || rendererVersion() !== main ||
        required.some(name => !files['flutter/' + name]) ||
        JSON.stringify(await domains()) !== JSON.stringify(versions)) throw Error();
    const manifest: Manifest = { version: 1, files, domains: versions };
    const renderer = keep(root, Buffer.from(JSON.stringify(manifest)));
    return { renderer, player: playerPath(renderer) };
  } catch {
    fail(409, 'Unable to retain the comparison player. Check the Gallery build and local runtime folder.');
  }
}

function manifest(root: string, id: string): Manifest {
  const data = JSON.parse(read(root, id).toString());
  if (data.version !== 1 || !data.files['player.html'] || !data.files['player.js'] ||
      !data.domains) throw Error();
  retainedRenderer(data.files);
  return data;
}
export function retainedDomains(id: string) {
  try {
    const root = folder();
    const saved = manifest(root, id);
    for (const [name, key] of Object.entries(saved.files)) {
      if (!allowed(name)) throw Error();
      read(root, key);
    }
    return saved.domains;
  } catch {
    fail(409, 'The saved renderer is missing or damaged. Restore its trusted local runtime to replay this review.');
  }
}

// Serving a specific file requires both a known manifest and the exact
// expected content. Never fall through to Vite or to a current asset.
export function runtimeFile(id: string, name: string) {
  if (!allowed(name)) return;
  try {
    const root = folder();
    const key = manifest(root, id).files[name];
    if (key) return { type: types[extname(name)] ?? 'application/octet-stream', bytes: read(root, key) };
  } catch {
    return;
  }
}
