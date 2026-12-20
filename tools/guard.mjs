// The project names no origin company, product, repository or ticket. This fails the build if
// one slips in: it reads every tracked file's path and text.
//   node tools/guard.mjs
// The names it looks for are not written here, since that would name them. They are in
// tools/guard.local.json, which git ignores: a list of { "pattern", "flags"?, "why"? }, each a
// regular expression. Where that file is absent there is nothing to look for: the guard says so
// and passes.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const NAMES = resolve(root, 'tools/guard.local.json');
if (!existsSync(NAMES)) {
  console.log('guard: nothing checked, tools/guard.local.json is not here');
  process.exit(0);
}
const patterns = JSON.parse(readFileSync(NAMES, 'utf8')).map(({ pattern, flags }) => new RegExp(pattern, flags ?? ''));
const binary = /\.(png|jpe?g|gif|webp|mp4|ico|otf|ttf|woff2?|zip|wasm|lock)$/i;

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean);
const hits = [];
for (const file of files) {
  if (patterns.some((p) => p.test(file))) hits.push(`${file}: in the file name`);
  if (binary.test(file) || file === 'package-lock.json' || file.endsWith('/package-lock.json')) continue;
  let text;
  try { text = readFileSync(resolve(root, file), 'utf8'); } catch { continue; }
  text.split('\n').forEach((line, i) => {
    if (patterns.some((p) => p.test(line))) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
  });
}
if (hits.length) {
  console.error(`guard: ${hits.length} reference(s) to the origin that must not be here\n` + hits.slice(0, 40).join('\n'));
  process.exit(1);
}
console.log(`guard: clean (${files.length} files)`);
