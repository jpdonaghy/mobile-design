// One identity for the Gallery build, quality checks, saves and retained reviews.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const rendererFiles = ['main.dart.js', 'main.dart.mjs', 'main.dart.wasm'] as const;

// Preserve the original digest for JS-only builds. A dual build identifies both
// paths in fixed order so neither a different fallback nor a partial copy can pass.
export function rendererIdFromDigests(digest: (name: string) => string | undefined) {
  const [js, module, wasm] = rendererFiles.map(name => digest(name));
  if (!js || Boolean(module) !== Boolean(wasm)) throw Error('Incomplete Flutter renderer.');
  return module ? createHash('sha256').update(JSON.stringify([js, module, wasm])).digest('hex') : js;
}

export function rendererId(directory: string) {
  return rendererIdFromDigests(name => {
    const path = join(directory, name);
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) return;
    if (!stat.isFile()) throw Error('Invalid Flutter renderer file.');
    return createHash('sha256').update(readFileSync(path)).digest('hex');
  });
}
