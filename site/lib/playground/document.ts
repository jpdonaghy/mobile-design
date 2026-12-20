// One file per design. The path owns identity, the file owns content.
// Only the renderer needs one-based indexes and a currently selected tree.
import type { Finding } from './checks.ts';
import { components, type Layer } from './catalog.ts';
import { entries, orient, sourceOf, type Design, type Table } from './model.ts';

export type Scenario = {
  conditions?: Record<string, string>;
  layout: 'phone' | 'split';
  page: string;
  part: string;
  name: string;
  states: Record<string, string>;
  long: boolean;
};
type StoredTable = Omit<Table, 'rows' | 'rowIds'> & { rows: { id: string; cells: Record<string, string> }[] };
export type Document = {
  version: 1;
  name: string;
  layouts: { phone: Layer[]; split: Layer[] };
  tables: StoredTable[];
  parts: Layer[];
  scenarios: Scenario[];
};
export const limit = 1024 * 1024;
export const validSlug = (s: string) => typeof s === 'string' && /^[a-z][a-z0-9-]{0,62}$/.test(s);
export const format = (doc: Document) => JSON.stringify(doc, null, 2) + '\n';

function requireValue(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
const identifier = (id: unknown): id is string =>
  typeof id === 'string' && /^[\w-]{1,160}$/.test(id) && !Object.hasOwn(Object.prototype, id);
function unique(id: string, ids: Set<string>) {
  requireValue(identifier(id) && !ids.has(id), 'Invalid or repeated ID ' + String(id).slice(0, 80));
  ids.add(id);
}
function object(value: unknown) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function validateLayers(layers: Layer[], ids: Set<string>, depth = 0) {
  requireValue(Array.isArray(layers) && depth < 48, 'Invalid layer tree.');
  for (const item of layers) {
    requireValue(object(item) && typeof item.label === 'string', 'Invalid layer.');
    unique(item.id, ids);
    requireValue(
      typeof item.type === 'string' && Object.hasOwn(components, item.type),
      'Unknown layer type.',
    );
    const def = components[item.type]!;
    for (const [key, value] of Object.entries(item)) {
      if (key === 'children') continue;
      requireValue(
        identifier(key) && ['string', 'boolean', 'number'].includes(typeof value),
        'Invalid layer property.',
      );
    }
    for (const prop of def.props) {
      const value = item[prop.key];
      if (value === undefined && prop.legacyDefault) continue;
      requireValue(typeof value === typeof prop.initial, 'Invalid ' + prop.key + ' on ' + item.id);
      if (prop.choices)
        requireValue(Object.hasOwn(prop.choices, String(value)), 'Unknown choice on ' + item.id);
    }
    if (def.accepts || ['modal', 'field-shell'].includes(item.type))
      validateLayers(item.children!, ids, depth + 1);
    else requireValue(item.children === undefined, 'Unexpected children on ' + item.id);
    if (item.type === 'modal')
      requireValue(
        item.children?.[0]?.type === 'steps' && item.children[0].children?.length,
        'Form needs steps.',
      );
    if (item.operation !== undefined)
      requireValue(item.type === 'button' && typeof item.operation === 'string', 'Invalid operation.');
  }
}

// Structural errors must never reach the renderer. Dangling connections, in
// contrast, belong in Checks and can be saved while the author repairs them.
export function validate(doc: Document) {
  requireValue(doc?.version === 1, 'Unsupported design format. Open this file with a compatible Gallery.');
  requireValue(
    typeof doc.name === 'string' && doc.name.trim() && doc.name.length <= 80,
    'Give the design a name of up to 80 characters.',
  );
  const ids = new Set<string>();
  validateLayers(doc.layouts?.phone, ids);
  validateLayers(doc.layouts?.split, ids);
  const { phone, split } = doc.layouts;
  requireValue(
    phone.length && phone.every((p) => ['board', 'screen', 'sheet', 'modal', 'full-page'].includes(p.type)),
    'Invalid phone layout.',
  );
  if (phone.some((p) => p.type === 'screen'))
    requireValue(
      phone.length === 2 && phone[0]?.type === 'screen' && phone[1]?.type === 'modal',
      'Invalid request layout.',
    );
  requireValue(split.length > 0 && split.every((p) => p.type === 'split'), 'Invalid split layout.');
  requireValue(
    Array.isArray(doc.parts) && Array.isArray(doc.tables) && Array.isArray(doc.scenarios),
    'Missing design content.',
  );
  for (const part of doc.parts) validateLayers([part], new Set());
  const tables = new Set<string>();
  for (const t of doc.tables) {
    unique(t.id, tables);
    requireValue(
      typeof t.name === 'string' && Array.isArray(t.fields) && Array.isArray(t.rows),
      'Invalid table.',
    );
    const columns = new Set<string>(),
      rows = new Set<string>();
    for (const f of t.fields) {
      unique(f.id, columns);
      requireValue(
        typeof f.name === 'string' && ['text', 'number', 'date'].includes(f.type),
        'Invalid column.',
      );
      if (f.fact !== undefined)
        requireValue(typeof f.fact === 'string' && /^[\w.-]+$/.test(f.fact), 'Invalid fact reference.');
      if (f.reviewed !== undefined) requireValue(typeof f.reviewed === 'string', 'Invalid source revision.');
    }
    for (const row of t.rows) {
      unique(row.id, rows);
      requireValue(
        object(row.cells) &&
          Object.entries(row.cells).every(([k, v]) => columns.has(k) && typeof v === 'string'),
        'Invalid row in ' + t.name,
      );
    }
  }
  for (const page of phone)
    if (page.duo !== undefined)
      requireValue(page.duo === '' || identifier(page.duo), 'Invalid Duo destination.');
  const scopes = new Set<string>();
  for (const s of doc.scenarios) {
    const key = JSON.stringify([s.layout, s.page, s.part, s.name]);
    requireValue(
      !scopes.has(key) &&
        ['phone', 'split'].includes(s.layout) &&
        identifier(s.page) &&
        identifier(s.part) &&
        typeof s.name === 'string' &&
        s.name.trim() &&
        typeof s.long === 'boolean' &&
        object(s.states) &&
        Object.entries(s.states).every(([k, v]) => identifier(k) && typeof v === 'string'),
      'Invalid or repeated scenario.',
    );
    if (s.conditions !== undefined)
      requireValue(
        object(s.conditions) &&
          Object.entries(s.conditions).every(([k, v]) => identifier(k) && typeof v === 'string'),
        'Invalid review conditions.',
      );
    scopes.add(key);
  }
  return doc;
}

function records(layers: Layer[], tables: Table[], storing: boolean) {
  for (const entry of entries(layers)) {
    const { item } = entry;
    if (!item.record) continue;
    const ids = sourceOf(entry, tables)?.rowIds ?? [];
    const value = String(item.record);
    if (storing) item.record = ids[Number(value) - 1] ?? value.replace(/^missing:/, '');
    else item.record = ids.includes(value) ? String(ids.indexOf(value) + 1) : 'missing:' + value;
  }
}

export function serialize(name: string, design: Design, saved: Layer[], scenarios: Scenario[]): Document {
  const { layers: phone, alternate, tables } = structuredClone(orient(design, false));
  const split = alternate!.layers,
    parts = structuredClone(saved);
  for (const table of tables) table.rowIds ??= table.rows.map((_, i) => 'row-' + (i + 1));
  for (const tree of [phone, split, parts]) records(tree, tables, true);
  return {
    version: 1,
    name,
    layouts: { phone, split },
    tables: tables.map(({ rowIds, rows, ...t }) => ({
      ...t,
      rows: rows.map((cells, i) => ({ id: rowIds![i]!, cells })),
    })),
    parts,
    scenarios: structuredClone(scenarios),
  };
}
export function deserialize(input: Document) {
  const {
    layouts: { phone, split },
    tables: stored,
    parts,
    scenarios,
  } = structuredClone(validate(input));
  const tables = stored.map(({ rows, ...t }) => ({
    ...t,
    rows: rows.map((r) => r.cells),
    rowIds: rows.map((r) => r.id),
  }));
  for (const tree of [phone, split, parts]) records(tree, tables, false);
  const design: Design = {
    layers: phone,
    selected: phone[0]!.id,
    alternate: { layers: split, selected: split[0]!.id },
    tables,
  };
  return { design, parts, scenarios };
}

// Invalid destinations remain editable. File validation only checks the shape.
export function scenarioDestinations(design: Design, scenario: Scenario) {
  const pages = orient(design, scenario.layout === 'split').layers;
  return pages.flatMap((page) => {
    const parts = page.type === 'modal' ? page.children![0]!.children! : [page];
    return parts
      .filter((part) => !scenario.conditions || entries([part]).some((e) => e.item.operation))
      .map((part) => ({
        page: page.id,
        part: part.id,
        label: page === part ? page.label : page.label + ' / ' + part.label,
        nodes: new Set(entries([part]).map((e) => e.item.id)),
      }));
  });
}

export function scenarioFindings(design: Design, scenarios: Scenario[]): Finding[] {
  const result: Finding[] = [];
  for (const [index, scenario] of scenarios.entries()) {
    const destination = scenarioDestinations(design, scenario).find(
      (d) => d.page === scenario.page && d.part === scenario.part,
    );
    const missing = Object.keys(scenario.states).filter((key) => !destination?.nodes.has(key));
    if (destination && !missing.length) continue;
    result.push({
      key: 'scenario',
      scenario: index,
      split: scenario.layout === 'split',
      id: scenario.page,
      path: 'States / ' + scenario.name,
      message: destination
        ? 'A saved layer is missing. Review the affected states.'
        : 'This screen or step is missing. Reconnect the scenario before playing it.',
    });
  }
  return result;
}
