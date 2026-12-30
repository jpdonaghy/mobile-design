// The local workspace uses the same validation and runtime identity on
// ordinary saves, fixed reviews and retries. These checks stay server-side.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validSlug } from '../../site/lib/playground/document.ts';
import { rendererFiles, rendererId } from '../renderer.ts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validId = (s: unknown): s is string => typeof s === 'string' && uuid.test(s);
export const valid = (s: unknown, max: number) => typeof s === 'string' && s.trim() && s.length <= max && !s.includes('\0') && s.isWellFormed();
export const fingerprint = (values: unknown[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex');

// Match the served Flutter bundle ID in flutter-state.mjs. The Gallery can
// be rebuilt while a workspace is running. Saves must also work without it.
let rendererCache: { stamp: string; hash: string } | undefined;
export function rendererVersion() {
  const directory = resolve('site/public/flutter');
  try {
    const stamp = rendererFiles.map(name => {
      const stat = lstatSync(resolve(directory, name), { throwIfNoEntry: false });
      return stat && [stat.dev, stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs].join('/');
    }).join(':');
    if (rendererCache?.stamp !== stamp)
      rendererCache = { stamp, hash: rendererId(directory) };
    return rendererCache.hash;
  } catch {
    return null;
  }
}

export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}
// A provider can import workflow logic from other files. Hash the local
// dependency tree, independent of its checkout path, including rule changes
// that keep the same display names. Only provider-bound designs need this.
export async function providerVersion(entry: string) {
  const { preProcessFile } = await import('typescript');
  const files = new Map<string, string>();
  function read(path: string) {
    if (files.has(path)) return;
    const source = readFileSync(path, 'utf8');
    files.set(path, source);
    for (const { fileName } of preProcessFile(source).importedFiles)
      if (fileName.startsWith('.')) read(resolve(dirname(path), fileName));
  }
  read(entry);
  return fingerprint([...files].map(([path, source]) => [relative(process.cwd(), path), source]));
}

const loaded = new Map<string, string>();
export async function loadDomain(name: string | null, fixed = false) {
  const path = name && validSlug(name) && resolve('features', name, 'domain.ts');
  if (!path || !existsSync(path)) return { provider: undefined, domainVersion: 'local' };
  try {
    // Node caches imported modules. Do not stamp an old module with new
    // code after an in-place change to the local checkout.
    const previous = loaded.get(path);
    const domainVersion = !previous || fixed ? await providerVersion(path) : previous;
    if (previous && previous !== domainVersion) throw Error();
    const { domain: provider } = await import(pathToFileURL(path).href);
    if (!provider) throw Error();
    loaded.set(path, domainVersion);
    return { provider, domainVersion };
  } catch {
    fail(409, 'The domain is unavailable or changed. Restart the workspace with the matching Gallery.');
  }
}
