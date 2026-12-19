// Provenance stays with the local build and never goes into the published gallery.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dirs = ['packages/aura/lib', 'packages/aura/fonts', 'packages/aura/shaders',
  'packages/aura_gallery/lib', 'packages/aura_gallery/fonts', 'packages/aura_gallery/web'];
// The app resolves both packages. Analyzing the library separately creates an
// ignored library lockfile which has no effect on the compiled gallery.
const manifests = ['packages/aura/pubspec.yaml', 'packages/aura_gallery/pubspec.yaml', 'packages/aura_gallery/pubspec.lock'];
const stamp = 'packages/aura_gallery/build/aura-source.json';
const bundle = 'site/public/flutter/main.dart.js';

export function flutterInput(path) {
  return manifests.includes(path) || dirs.some(dir => path.startsWith(dir + '/') && !path.endsWith('.DS_Store'));
}

export function flutterVersion(root = '.') {
  const hash = createHash('sha256');
  for (const file of manifests) if (existsSync(join(root, file))) hash.update(file).update(readFileSync(join(root, file)));
  for (const dir of dirs) {
    if (!existsSync(join(root, dir))) continue;
    const files = readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
      .filter(item => item.isFile() && item.name !== '.DS_Store')
      .map(item => join(item.parentPath, item.name)).sort();
    for (const file of files) hash.update(file.slice(join(root, dir).length)).update(readFileSync(file));
  }
  return hash.digest('hex');
}

function bundleId(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

export function recordBuild(root, source) {
  const output = bundleId(join(root, 'packages/aura_gallery/build/web/main.dart.js'));
  writeFileSync(join(root, stamp), JSON.stringify({ source, output }) + '\n');
}

export function flutterStatus(root = '.') {
  if (!existsSync(join(root, bundle)) || !existsSync(join(root, 'site/public/flutter/flutter_bootstrap.js'))) return 'missing';
  if (!existsSync(join(root, stamp))) return 'unverified';
  const saved = JSON.parse(readFileSync(join(root, stamp), 'utf8'));
  if (saved.output !== bundleId(join(root, bundle))) return 'unverified';
  return saved.source === flutterVersion(root) ? 'current' : 'stale';
}
