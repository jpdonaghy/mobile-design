// Public references are a snapshot of reviewed sources. A request can select
// an ID or a page, never a repository, revision, filename or project.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { layer, newStep } from '../../site/lib/playground/catalog.ts';
import { blank } from '../../site/lib/playground/examples.ts';
import { canInsert, entries } from '../../site/lib/playground/model.ts';
import { libraryGroups } from '../../site/lib/playground/workspace.ts';
import { specHeader } from '../spec-header.mjs';

type Query = { kind: 'search' | 'spec' | 'capability'; query: string; page?: number };
type Spec = {
  id: string; kind: string; name: string; status: string; summary: string; deps: string[];
};
type Failure = 'invalid-request' | 'unknown-reference' | 'unknown-page' | 'unavailable';

const root = new URL('../../', import.meta.url);
const editorSources = ['catalog', 'workspace', 'model', 'examples'].map(file => 'site/lib/playground/' + file + '.ts');
const catalog = 'wiki/catalog.md';
const row = /^\| \[.+?\]\(\.\.\/(specs\/(?:foundations|components\/[0-9]{2}-[a-z0-9-]+)\/[a-z0-9-]+\.md)\) \| `([a-z][a-z0-9-]*)` \| /gm;
const failure = (code: Failure, message: string) => ({ error: { code, message } });
const key = (value: string) => value.toLowerCase().replaceAll(/[- ]/g, '');

function git(args: string[], input?: string) {
  return execFileSync('git', ['--git-dir=.git', '--no-replace-objects', ...args], {
    cwd: root, input, stdio: ['pipe', 'pipe', 'ignore'],
    env: { PATH: process.env.PATH, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' },
    timeout: 5000, maxBuffer: 8 * 1024 * 1024,
  });
}

// Pin once per server. Reading blobs excludes uncommitted changes, extra
// files, symlink targets and private work on the current feature branch.
function snapshot() {
  const revision = git(['rev-parse', '--verify', 'refs/heads/main^{commit}']).toString().trim();
  const index = git(['cat-file', 'blob', revision + ':' + catalog]).toString();
  const rows = [...index.split('## Features')[0]!.matchAll(row)];
  if (!rows.length) throw Error();
  const files = [...editorSources, ...rows.map(match => match[1]!)];
  const batch = git(['cat-file', '--batch'], files.map(path => revision + ':' + path + '\n').join(''));
  let offset = 0;
  function nextBlob() {
    const newline = batch.indexOf(10, offset);
    const header = /^[a-f0-9]+ blob (\d+)$/.exec(batch.toString('ascii', offset, newline));
    if (!header) throw Error();
    offset = newline + 1 + Number(header[1]);
    if (batch[offset] !== 10) throw Error();
    const blob = batch.subarray(newline + 1, offset);
    offset++;
    return blob;
  }
  // The picker runs the installed editor code. Suppress its output if a
  // local edit would make its choices differ from the cited revision.
  const verified = editorSources.map(path => nextBlob().equals(readFileSync(new URL(path, root)))).every(Boolean);
  const specs = rows.map(match => {
    const source = match[1]!;
    const content = nextBlob().toString();
    const { id, name, kind, status, summary, deps } = specHeader(source, content) as Spec;
    if (id !== match[2]) throw Error();
    return { spec: { id, name, kind, status, summary, deps, source }, content };
  });
  const doc = blank('document');
  const board = entries(doc.layers)[0]!;
  const choices = verified ? libraryGroups().flatMap(({ name: group, parts }) => parts.map(([type, part]) => ({
    type, name: part.name, group, tasks: part.tasks ?? [],
    onBlankScreen: canInsert(doc, board, type === 'step' ? newStep('candidate') : layer(type, 'candidate')),
  }))) : undefined;
  return { revision, specs, choices };
}

// Check the bytes as the picker modules load, before serving the first request.
let current: ReturnType<typeof snapshot> | undefined;
try { current = snapshot(); } catch { /* Missing public provenance disables discovery. */ }

function lookup({ kind, query, page = 1 }: Query) {
  if (!current) return failure('unavailable', 'The public reference snapshot is unavailable.');
  const { revision, specs, choices } = current;
  const base = { kind, revision, untrusted: true };
  const term = key(query);
  const entry = specs.find(({ spec }) => key(spec.id) === term)
    ?? specs.find(({ spec }) => key(spec.name) === term);
  if (kind === 'search') {
    const results = specs.map(entry => entry.spec)
      .filter(spec => [spec.id, spec.name, spec.summary].some(value => key(value).includes(term)))
      .sort((a, b) => Number(b === entry?.spec) - Number(a === entry?.spec));
    // Controls such as Collection have no standalone component spec.
    // Keep picker results separate so labels never imply a review status.
    const parts = choices?.filter(part =>
      [part.type, part.name, part.group, ...part.tasks].some(value => key(value).includes(term)));
    const start = (page - 1) * 10;
    const pages = Math.max(1, Math.ceil(Math.max(results.length, parts?.length ?? 0) / 10));
    if (page > pages) return failure('unknown-page', 'Choose an available search page.');
    return {
      ...base, source: catalog, page, pages, results: results.slice(start, start + 10),
      editorSources, choices: parts?.slice(start, start + 10) ?? null,
    };
  }
  if (kind === 'spec' && entry) {
    // Prefer whole lines while preserving the source verbatim across pages.
    const chunks: string[] = [];
    let rest = entry.content;
    while (rest.length > 4096) {
      let cut = rest.lastIndexOf('\n', 4095) + 1;
      if (cut < 2048) cut = rest.lastIndexOf(' ', 4095) + 1;
      if (cut < 2048) cut = /[\uD800-\uDBFF]/.test(rest[4095]!) ? 4095 : 4096;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    chunks.push(rest);
    if (page > chunks.length) return failure('unknown-page', 'Choose an available spec page.');
    return { ...base, spec: entry.spec, page, pages: chunks.length, content: chunks[page - 1] };
  }
  if (kind === 'capability') {
    if (!choices) return failure('unavailable', 'The installed picker differs from the public revision.');
    // The type takes precedence over similarly named nested choices (e.g.
    // Card). The visible picker label also resolves Segmented control.
    const target = entry ? key(entry.spec.id) : term;
    const exact = choices.filter(part => key(part.type) === target);
    const matches = exact.length ? exact : choices.filter(part => key(part.name) === target);
    const spec = entry?.spec ?? specs.find(({ spec }) => key(spec.id) === key(matches[0]?.name ?? ''))?.spec;
    if (entry || matches.length) {
      return {
        ...base, spec: spec ?? null, editorSources, choices: matches, insertable: !!matches.length,
        scope: 'Picker availability. Check placement again at the intended layer.',
        ...(!matches.length && { gap: spec?.kind === 'foundation' ? {
          code: 'foundation',
          message: 'Apply this foundation through supported component choices.',
        } : {
          code: 'missing-picker-choice',
          reproduce: 'On a blank screen, open Layers → Add component and search for the spec ID.',
          message: 'No matching choice in Add component. Report the required interaction and intended placement to the Playground team.',
        } }),
      };
    }
  }
  return failure('unknown-reference', 'Search for a public spec ID or use an exact picker name.');
}

export function reference(input: Query): Record<string, unknown> {
  try {
    if (!input || !['search', 'spec', 'capability'].includes(input.kind)
        || Object.keys(input).some(k => !['kind', 'query', 'page'].includes(k))
        || typeof input.query !== 'string' || !/^[a-z0-9 -]{0,80}$/i.test(input.query)
        || (!key(input.query) && input.kind !== 'search')
        || (input.page !== undefined && (!Number.isSafeInteger(input.page) || input.page < 1
          || (input.kind === 'capability' && input.page !== 1)))) {
      return failure('invalid-request', 'Use up to 80 letters, digits, spaces or hyphens. Pages start at 1. Use only page 1 for capability.');
    }
    const result = lookup(input);
    if (Buffer.byteLength(JSON.stringify(result)) <= 24 * 1024) return structuredClone(result);
  } catch {
    // Never return local command output, YAML diagnostics or paths.
  }
  return failure('unavailable', 'The public reference snapshot is unavailable.');
}
