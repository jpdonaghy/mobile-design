/**
 * The Markdown plugins for the spec documents, for Astro's Sätteri processor (the legacy
 * remark and rehype keys need a package this project does not carry).
 *
 * mdast: drops the opening title, its blockquote and the two-column table after it (the page
 * head shows those), and rewrites links between spec files to the site's routes.
 * hast: wraps every table so a wide one scrolls sideways inside itself.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const specsDir = join(root, 'specs');
const foundationPages = join(root, 'site/pages/foundations');

/** Every .md file under a folder. */
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : name.endsWith('.md') ? [path] : [];
  });
}

/** A foundation has a hand-built page when a static file stands where its route would. */
function handBuilt(id) {
  return !id.startsWith('[') && existsSync(join(foundationPages, id, 'index.astro'));
}

let known = null;
let knownAt = 0;

/** Absolute path of a spec file -> its route, for the files that are pages. Cached for a second. */
function routes() {
  if (known && Date.now() - knownAt < 1000) return known;
  const map = new Map();
  for (const path of walk(specsDir)) {
    const block = /^---\n([\s\S]*?)\n---/.exec(readFileSync(path, 'utf8'))?.[1];
    if (!block) continue;
    const id = /^id:\s*"?([^"\n]+?)"?\s*$/m.exec(block)?.[1];
    const kind = /^kind:\s*"?([^"\n]+?)"?\s*$/m.exec(block)?.[1];
    if (!id || !kind) continue;
    // The written document of each spec: a link between specs lands there.
    map.set(path, kind === 'foundation' ? (handBuilt(id) ? `foundations/${id}/spec` : `foundations/${id}`) : `components/${id}/spec`);
  }
  known = map;
  knownAt = Date.now();
  return map;
}

const isEmptyRow = (table) => {
  const cells = table.children?.[0]?.children ?? [];
  return cells.length > 0 && cells.every((cell) => !(cell.children ?? []).length);
};

/** Links to other spec files become routes; a link to a file that is not a page becomes its text. */
export function mdastSpecs({ base = '' } = {}) {
  const prefix = base.replace(/\/+$/, '');
  return {
    name: 'aura-spec-links',
    before(tree, ctx) {
      // The head shows the title, the summary and the opening table.
      const kids = tree.children ?? [];
      const at = kids.findIndex((n) => n.type === 'heading' && n.depth === 1);
      if (at < 0) return;
      let count = 1;
      if (kids[at + count]?.type === 'blockquote') count += 1;
      if (kids[at + count]?.type === 'table' && isEmptyRow(kids[at + count])) count += 1;
      for (const node of kids.slice(at, at + count)) ctx.removeNode(node);
    },
    link(node, ctx) {
      const m = /^([^:#?]+\.md)(#.*)?$/.exec(node.url ?? '');
      if (!m) return;
      const from = ctx.fileURL ? dirname(fileURLToPath(ctx.fileURL)) : specsDir;
      const route = routes().get(resolve(from, m[1].split('/').join(sep)));
      if (route) ctx.setField(node, 'url', `${prefix}/${route}/index.html${m[2] ?? ''}`);
      else ctx.replaceNode(node, node.children);
    },
  };
}

/** Every table is wrapped, so a wide one scrolls sideways inside itself. */
export function hastSpecs() {
  return {
    name: 'aura-spec-tables',
    element: {
      filter: ['table'],
      visit(node, ctx) {
        ctx.wrapNode(node, { type: 'element', tagName: 'div', properties: { className: ['doc-table'] }, children: [] });
      },
    },
  };
}
