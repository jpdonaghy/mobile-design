// Zips the deliverables as gallery-chrome/ into gallery-chrome.zip at the repo root, or into
// the file named: `node tools/pack.mjs /somewhere/else.zip` is a rehearsal that leaves the
// repo as it was. Exclude local configuration, node_modules and the site's licensed fonts.
//   npm run pack
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const include = ['package.json', 'package-lock.json', 'astro.config.mjs', 'tsconfig.json', 'README.md', 'THIRD-PARTY-NOTICES.md', 'wiki', 'chrome', 'site', 'tools'];
const stage = mkdtempSync(join(tmpdir(), 'gallery-chrome-'));
const target = join(stage, 'gallery-chrome');
mkdirSync(target);
for (const name of include) {
  if (!existsSync(join(root, name))) throw new Error(`missing deliverable: ${name}`);
  cpSync(join(root, name), join(target, name), {
    recursive: true,
    filter: source => !source.endsWith('.DS_Store') && !source.endsWith('.local.json')
      && !/[\\/]node_modules([\\/]|$)/.test(source)
      && !/[\\/]site[\\/]fonts[\\/].+\.(otf|ttf|woff2?)$/.test(source),
  });
}
const out = resolve(process.argv[2] ?? join(root, 'gallery-chrome.zip'));
rmSync(out, { force: true });
execFileSync('zip', ['-rqX', out, 'gallery-chrome'], { cwd: stage });
rmSync(stage, { recursive: true, force: true });
console.log(out);
