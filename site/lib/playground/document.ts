// One file per design. The path owns identity, the file owns content.
// Only the renderer needs one-based indexes and a currently selected tree.
import type { ReviewAction, ReviewPoint, Visit } from './points.ts';
import type { Finding } from './checks.ts';
import { projectStates } from './states.ts';
import { components, type Layer } from './catalog.ts';
import { cellIssue, entries, orient, sourceOf, type Design, type Table } from './model.ts';
import { rangeIssue } from './time-ranges.ts';
import { newRowKey, validStamp } from './record-review.ts';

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
  version: 1 | 2 | 3 | 4;
  name: string;
  layouts: { phone: Layer[]; split: Layer[] };
  tables: StoredTable[];
  parts: Layer[];
  scenarios: Scenario[];
  points?: ReviewPoint[];
  roles?: Design['roles'];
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
    if (item.samplePoint !== undefined || item.samplePerson !== undefined)
      requireValue(
        depth === 0 && ['board', 'sheet', 'full-page'].includes(item.type) &&
          identifier(item.samplePoint) && identifier(item.samplePerson),
        'A screen sample needs a review point and a participant.',
      );
  }
}

// Structural errors must never reach the renderer. Dangling connections, in
// contrast, belong in Checks and can be saved while the author repairs them.
export function validate(doc: Document) {
  // Older players must not silently open a saved handoff on the original rows.
  requireValue(
    doc?.version === 1
      ? doc.points === undefined
      : doc?.version === 3 || (doc?.version === 2 && Array.isArray(doc.points) && doc.points.length) ||
        (doc?.version === 4 && (doc.roles?.length || (Array.isArray(doc.points) && doc.points.some((p) => p?.records)))),
    'Unsupported design format. Open this file with a compatible Gallery.',
  );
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
        typeof f.name === 'string' && ['text', 'number', 'date', 'time'].includes(f.type),
        'Invalid column.',
      );
      if (f.money !== undefined)
        requireValue(typeof f.money === 'boolean' && f.type === 'number', 'Invalid amount in ' + f.name + '.');
      if (f.notBefore !== undefined)
        requireValue(f.type === 'date' && identifier(f.notBefore), 'Invalid date rule in ' + f.name + '.');
      if (f.parentRule !== undefined) {
        const r = f.parentRule;
        requireValue(object(r) && f.type === 'text' && (r.where || r.capacity) && identifier(r.table) &&
          (r.where === undefined ? r.matches === undefined : identifier(r.where) && typeof r.matches === 'string') &&
          (r.capacity === undefined || identifier(r.capacity)), 'Invalid parent rule in ' + f.name + '.');
      }
      if (f.derived !== undefined) {
        const d = f.derived;
        requireValue(object(d) && f.type === 'number' && !f.fact && !f.defaultValue &&
          ['count', 'sum', 'remaining'].includes(d.kind) && identifier(d.table) && identifier(d.relation) &&
          (d.kind === 'sum' ? identifier(d.field) : d.field === undefined) &&
          (d.kind === 'remaining' ? identifier(d.capacity) : d.capacity === undefined),
          'Invalid calculation in ' + f.name + '.');
      }
      if (f.timeRange !== undefined)
        requireValue(
          object(f.timeRange) && identifier(f.timeRange.start) && identifier(f.timeRange.end) &&
            !rangeIssue(t.fields, f),
          'Invalid time range in ' + f.name + '.',
        );
      if (f.fact !== undefined)
        requireValue(typeof f.fact === 'string' && /^[\w.-]+$/.test(f.fact), 'Invalid fact reference.');
      if (f.reviewed !== undefined) requireValue(typeof f.reviewed === 'string', 'Invalid source revision.');
      if (f.states !== undefined) {
        requireValue(doc.version >= 3 && f.type === 'text' && !f.fact &&
          Array.isArray(f.states) && f.states.length, 'Invalid states for ' + f.name + '.');
        const keys = new Set<string>(), names = new Set<string>();
        for (const state of f.states) {
          requireValue(object(state) && typeof state.name === 'string' && state.name.trim() &&
            state.name.trim() === state.name && !state.name.includes('|') && !state.name.startsWith('@state:') &&
            !names.has(state.name.toLowerCase()), 'Invalid or repeated state name.');
          unique(state.id, keys);
          names.add(state.name.toLowerCase());
        }
      }
      if (f.defaultValue !== undefined)
        requireValue(
          typeof f.defaultValue === 'string' && (f.states
            ? f.states.some((s) => '@state:' + s.id === f.defaultValue)
            : !cellIssue(f, f.defaultValue)),
          'Invalid new row default for ' + f.name + '.',
        );
    }
    for (const row of t.rows) {
      unique(row.id, rows);
      requireValue(
        object(row.cells) &&
          Object.entries(row.cells).every(([k, v]) => columns.has(k) && typeof v === 'string'),
        'Invalid row in ' + t.name,
      );
      for (const field of t.fields) if (field.states && row.cells[field.id])
        requireValue(field.states.some((s) => '@state:' + s.id === row.cells[field.id]),
          'Missing state in ' + field.name + '.');
    }
  }
  for (const page of phone)
    if (page.duo !== undefined)
      requireValue(page.duo === '' || identifier(page.duo), 'Invalid Duo destination.');
  if (doc.roles !== undefined) {
    requireValue(doc.version === 4 && Array.isArray(doc.roles) && doc.roles.length >= 2, 'Invalid preview roles.');
    const ids = new Set<string>(), names = new Set<string>();
    for (const role of doc.roles) {
      requireValue(object(role) && typeof role.name === 'string' && role.name.trim() &&
        role.name.length <= 48 && !names.has(role.name.trim().toLowerCase()), 'Invalid or repeated preview role.');
      unique(role.id, ids);
      names.add(role.name.trim().toLowerCase());
    }
  }
  if (doc.points !== undefined) {
    requireValue(Array.isArray(doc.points), 'Invalid review points.');
    const points = new Set<string>();
    const strings = (o: unknown) =>
      object(o) && Object.entries(o as object).every(([k, v]) => identifier(k) && typeof v === 'string');
    const visit = (v: Visit, local = false) =>
      object(v) &&
      identifier(v.page) &&
      (v.person === undefined || identifier(v.person)) &&
      (v.under === undefined || identifier(v.under)) &&
      (v.record === undefined ||
        (identifier(v.record?.table) &&
          (identifier(v.record.row) || (local && newRowKey(v.record.row))) &&
          (v.record.collection === undefined ||
            (typeof v.record.collection === 'string' && /^[\w.-]+$/.test(v.record.collection) &&
              typeof v.record.key === 'string' && !!v.record.key)) &&
          (v.record.key === undefined || typeof v.record.key === 'string')));
    const action = (s: ReviewAction) =>
      object(s) &&
      identifier(s.button) &&
      typeof s.operation === 'string' &&
      /^[\w.-]+$/.test(s.operation) &&
      (s.target === undefined || identifier(s.target));
    for (const p of doc.points) {
      requireValue(
        object(p) &&
          identifier(p.id) &&
          typeof p.name === 'string' &&
          p.name.trim() &&
          p.name.length <= 80 &&
          (p.hint === undefined || (typeof p.hint === 'string' && p.hint.length <= 160)) &&
          visit(p.start, !!p.records) &&
          Array.isArray(p.actions) &&
          p.actions.every(action) &&
          (p.conditions === undefined || strings(p.conditions)) &&
          Array.isArray(p.steps),
        'Invalid review point.',
      );
      unique(p.id, points);
      if (p.records !== undefined) {
        const r = p.records;
        const row = (v: unknown) => identifier(v) || newRowKey(v);
        const changed = new Set<string>();
        requireValue(
          doc.version === 4 && !p.conditions && !p.start.record?.key &&
          !p.start.record?.collection && !p.steps.length && !p.actions.length &&
          object(r) && validStamp('data', r.data) && validStamp('rules', r.rules) &&
          Array.isArray(r.changes) && r.changes.every((c) => {
            if (!object(c) || !identifier(c.table) || !row(c.row)) return false;
            const key = c.table + '/' + c.row;
            if (changed.has(key)) return false;
            changed.add(key);
            return c.cells === undefined ? !newRowKey(c.row) : strings(c.cells);
          }) &&
          Array.isArray(r.attempts) && r.attempts.every((a) =>
            object(a) && identifier(a.action) && (a.row === undefined || row(a.row)) &&
            (a.retry === undefined || a.retry === true)) && r.attempts.filter((a) => a.retry).length <= 1 &&
          Array.isArray(r.filters) && r.filters.every((f) =>
            object(f) && identifier(f.list) &&
            [f.search, f.filter, f.refinement].every((v) => v === undefined || typeof v === 'string') &&
            [f.reverse, f.recovered].every((v) => v === undefined || v === true) &&
            (f.day === undefined || (typeof f.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(f.day)))) &&
          Array.isArray(r.trail) && r.trail.every((v) =>
            object(v) && identifier(v.page) && (v.row === undefined || row(v.row))),
          'Invalid record handoff.',
        );
      }
      for (const s of p.steps) {
        requireValue(
          visit(s) &&
            action(s) &&
            (s.refused === undefined || s.refused === true) &&
            (s.answers === undefined || strings(s.answers)) &&
            (s.selection === undefined ||
              (identifier(s.selection?.table) &&
                Array.isArray(s.selection.rows) &&
                s.selection.rows.every((r) => identifier(r?.row) && typeof r.key === 'string'))),
          'Invalid review action.',
        );
      }
    }
  }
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

export function documentVersion({ roles, points, tables }: Pick<Document, 'roles' | 'points' | 'tables'>): Document['version'] {
  return roles?.length || points?.some(p => p.records) ? 4 :
    tables.some(t => t.fields.some(f => f.states)) ? 3 : points?.length ? 2 : 1;
}

export function serialize(name: string, design: Design, saved: Layer[], scenarios: Scenario[]): Document {
  const { layers: phone, alternate, tables } = structuredClone(orient(design, false));
  const split = alternate!.layers,
    parts = structuredClone(saved);
  for (const table of tables) table.rowIds ??= table.rows.map((_, i) => 'row-' + (i + 1));
  for (const tree of [phone, split, parts]) records(tree, tables, true);
  projectStates({ layers: phone, selected: '', alternate, tables }, parts, true);
  const stored = tables.map(({ rowIds, rows, ...t }) => ({
    ...t, rows: rows.map((cells, i) => ({ id: rowIds![i]!, cells })),
  }));
  return {
    version: documentVersion({ roles: design.roles, points: design.points, tables: stored }),
    name,
    layouts: { phone, split },
    tables: stored,
    parts,
    scenarios: structuredClone(scenarios),
    ...(design.roles?.length ? { roles: structuredClone(design.roles) } : {}),
    ...(design.points?.length ? { points: structuredClone(design.points) } : {}),
  };
}
export function deserialize(input: Document) {
  const {
    layouts: { phone, split },
    tables: stored,
    parts,
    scenarios,
    points,
    roles,
  } = structuredClone(validate(input));
  const tables = stored.map(({ rows, ...t }) => ({
    ...t,
    rows: rows.map((r) => r.cells),
    rowIds: rows.map((r) => r.id),
  }));
  for (const tree of [phone, split, parts]) records(tree, tables, false);
  const design: Design = {
    ...(roles ? { roles } : {}),
    ...(points?.length ? { points } : {}),
    layers: phone,
    selected: phone[0]!.id,
    alternate: { layers: split, selected: split[0]!.id },
    tables,
  };
  projectStates(design, parts, false);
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
