/**
 * The Markdown plugins for the spec documents, for Astro's Sätteri processor (the legacy
 * remark and rehype keys need a package this project does not carry).
 *
 * mdast: drops the opening title, its blockquote and the two-column table after it (the page
 * head shows those), and rewrites links between spec files to the site's routes.
 * hast: wraps every table so a wide one scrolls sideways inside itself.
 */
import { readFileSync, existsSync } from 'node:fs';
import { specHeader } from '../../tools/spec-header.mjs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const specsDir = join(root, 'specs');


/** Resolve only the linked file, including a spec added during this dev session. */
function routeFor(path) {
  if (!path.startsWith(specsDir + sep) || !existsSync(path)) return;
  const { id, kind } = specHeader(path, readFileSync(path, 'utf8'));
  return (kind === 'foundation' ? 'foundations/' : 'components/') + id + '/spec';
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
      const route = routeFor(resolve(from, m[1].split('/').join(sep)));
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
