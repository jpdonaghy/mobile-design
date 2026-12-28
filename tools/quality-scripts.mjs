// Follow static imports in the built Playground, including re-exports and shared
// chunks. Measure each local script once regardless of browser cache or timing.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import ts from 'typescript';

export function staticScripts(html, base, read) {
  const page = new URL(base + '/playground/index.html', 'https://gallery.invalid');
  const seen = new Set();
  const hash = createHash('sha256');
  let bytes = 0;
  function visit(url) {
    if (url.origin !== page.origin || !url.pathname.startsWith(base + '/') || seen.has(url.pathname)) return;
    seen.add(url.pathname);
    const source = read(url.pathname.slice(base.length));
    bytes += gzipSync(source).length;
    hash.update(url.pathname).update(source);
    const module = ts.createSourceFile(url.pathname, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    for (const statement of module.statements) {
      if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
      const spec = statement.moduleSpecifier;
      if (spec && ts.isStringLiteral(spec)) visit(new URL(spec.text, url));
    }
  }
  for (const [, src] of html.matchAll(/<script\b[^>]*?\ssrc=["']([^"']+)["']/gi)) visit(new URL(src, page));
  return { bytes, key: hash.digest('hex') };
}
