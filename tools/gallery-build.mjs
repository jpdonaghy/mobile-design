// Builds the Flutter gallery bundle and puts it where the site serves it:
// packages/aura_gallery/build/web -> site/public/flutter (git-ignored).
//
//   node tools/gallery-build.mjs          build, then copy
//   node tools/gallery-build.mjs --copy   copy the last build only
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flutterVersion, recordBuild } from './flutter-state.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'packages/aura_gallery');
const built = join(app, 'build/web');
const served = join(root, 'site/public/flutter');

if (!process.argv.includes('--copy')) {
  const source = flutterVersion(root);
  // No CDN: every URL the engine fetches is relative to its own bootstrap script.
  const flags = ['build', 'web', '--release', '--no-web-resources-cdn', '--no-wasm-dry-run'];
  const run = spawnSync(join(root, 'tools/flutter.sh'), flags, { cwd: app, stdio: 'inherit' });
  if (run.status !== 0) process.exit(run.status ?? 1);
  if (source !== flutterVersion(root)) throw Error('Flutter inputs changed during compilation. Run npm run gallery again.');
  recordBuild(root, source);
}
if (!existsSync(join(built, 'flutter_bootstrap.js'))) {
  console.error('gallery: no build at packages/aura_gallery/build/web');
  process.exit(1);
}
rmSync(served, { recursive: true, force: true });
cpSync(built, served, { recursive: true });
console.log('gallery: bundle copied to site/public/flutter');
