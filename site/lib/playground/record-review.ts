import { effectiveTables, fieldProblems, liveTables } from './calculations.ts';
// A plain design has no service to rerun. Keep the committed changes that
// produced the example, tied to the records and rules the author reviewed.
// They seed a fresh Preview, never the tables in Design.
import type { Layer } from './catalog.ts';
import { cellIssue, entries, type Design, type Field } from './model.ts';
import type { Visit } from './points.ts';
import { revision } from './provenance.ts';
import { projectStates } from './states.ts';

type Filter = {
  list: string;
  filter?: string;
  refinement?: string;
  search?: string;
  day?: string;
  reverse?: true;
  recovered?: true;
};
export type VisitData = {
  changes: { table: string; row: string; cells?: Record<string, string> }[];
  attempts: { action: string; row?: string; retry?: true }[];
  filters: Filter[];
  trail: { page: string; row?: string }[];
};
export type RecordReview = VisitData & { data: string; rules: string };
export type CapturedVisit = VisitData & {
  run: number; actor: string; page: string; row?: string; error?: string;
};

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}
export const newRowKey = (row: unknown) => typeof row === 'string' && /^preview:(0|[1-9]\d{0,7})$/.test(row);

// Older points only recorded explicit changes, filters, attempts and page
// sources. Keep their original stamps until the author replaces the point.
const visitPrefix = 'v2:';
export function validStamp(key: 'data' | 'rules', value: unknown) {
  if (typeof value !== 'string') return false;
  const digest = key === 'rules' && value.startsWith(visitPrefix) ? value.slice(visitPrefix.length) : value;
  return /^[a-f0-9]{8}$/.test(digest);
}

// Compare rule bindings, not the styling or the wording of a button.
// Use IDs for named states, even when referenced by a compound condition.
const ruleKeys = new Set([
  'id', 'type', 'source', 'interaction', 'target', 'navigation', 'action', 'scope', 'availableTo',
  'where', 'matches', 'andWhere', 'andMatches', 'property', 'setValue', 'otherValue',
  'effect', 'response', 'reviewQueue', 'pair', 'pairField', 'pairValue', 'pairWrite',
  'closeAfter', 'undoable', 'searchField', 'calendarDate', 'sortBy', 'groupBy',
  'pairName', 'pairSet', 'limitField', 'ceiling', 'countTable', 'minRows', 'checkOverlap',
  'statusField', 'reserved', 'dayField', 'startField', 'endField', 'overlapGroup',
  'parentKey', 'parentSource', 'parentProperty', 'parentValue', 'relation', 'singleMatch',
  'writeMode', 'writeField', 'kind', 'required', 'showIf', 'equals', 'facet', 'refineBy',
  'firstGroup', 'segmented', 'searchable', 'scenario', 'copyTo', 'clearField', 'behavior',
]);
const visitKeys = new Set([
  'closeTarget', 'state', 'whenChosen', 'nameColumn', 'titleColumn', 'subtitleColumn', 'badgeColumn',
  'column', 'showWith',
]);
const ruleTypes = new Set(['record-action', 'collection', 'filters', 'modal', 'question', 'button', 'sheet-actions']);
function revisions(design: Design, visit: VisitData, start: Visit, includeVisit: boolean) {
  const { layers, tables } = structuredClone({ layers: design.layers, tables: design.tables });
  projectStates({ layers, tables, selected: '' }, [], true);
  const all = entries(layers);
  const byId = new Map(all.map((e) => [e.item.id, e.item]));
  const sources = new Set(visit.changes.map((c) => c.table));
  const remember = (layer?: Layer) => {
    if (layer?.source) sources.add(String(layer.source));
  };
  const pages = new Set([start.page, ...visit.trail.map((frame) => frame.page)]);
  for (const id of pages) remember(byId.get(id));
  for (const f of visit.filters) remember(byId.get(f.list));
  for (const a of visit.attempts) remember(byId.get(a.action));
  // A queue often has no page record. Its list can already contain
  // waiting rows before anyone makes a change in Preview.
  if (includeVisit) {
    for (const { item, parents } of all)
      if (item.type === 'collection' && parents[0]?.id === start.page) remember(item);
  }
  for (const { item } of all) {
    if (item.historyTable && sources.has(String(item.source))) sources.add(String(item.historyTable));
  }
  // A saved choice depends on the linked rows, even if the visit never
  // opened the related list. Include their source cells in the stamp.
  for (const source of sources) {
    for (const f of tables.find(t => t.id === source)?.fields ?? []) {
      if (f.derived) sources.add(f.derived.table);
      if (f.parentRule) sources.add(f.parentRule.table);
    }
    for (const { item } of all)
      if (item.source === source && item.countRelation) sources.add(String(item.countTable));
  }
  // Sort by identity so moving a row or column cannot move the handoff.
  const data = tables.filter((t) => sources.has(t.id)).map((t) => {
    const fields = t.fields.map((f) => [f.id, f.type, f.defaultValue, f.timeRange, f.states?.map((s) => s.id),
      ...(f.money || f.notBefore || f.derived || f.parentRule ? [f.money, f.notBefore, f.derived, f.parentRule] : [])]).sort();
    const rows = t.rows.map((r, i) => [t.rowIds?.[i], Object.entries(r).sort()]).sort();
    return [t.id, fields, rows];
  }).sort();
  const rules = all.flatMap(({ item, parents }) => {
    const visited = pages.has((parents[0] ?? item).id);
    // A different screen may share this table. Its exit or display fields
    // cannot redirect the captured visit or its return path.
    const view = includeVisit && visited;
    const binding = view && (item.type === 'full-page' || item.type === 'board' || item.column);
    if (!ruleTypes.has(item.type) && !binding) return [];
    if (!visited && ![...parents, item].some((p) =>
      sources.has(String(p.source)) || sources.has(String(p.parentSource)))) return [];
    const rule = Object.entries(item).filter(([key]) => ruleKeys.has(key) || (view && visitKeys.has(key)));
    // Omitted and empty history settings must preserve older point stamps.
    for (const key of ['countRelation', 'approvalAction', 'reasonAction', 'routeAction', 'historyTable', 'historyParent', 'historyResult', 'historyReason', 'historyActor'])
      if (item[key]) rule.push([key, item[key]]);
    for (const key of ['operator', 'andOperator'])
      if (item[key] && item[key] !== 'is') rule.push([key, item[key]]);
    if (item.reasonLabel) rule.push(['reasonLabel', true]);
    if (item.confirm) rule.push(['confirm', true]);
    rule.sort();
    return [[item.id, parents.map((p) => p.id), rule]];
  }).sort();
  // A literal search matches displayed names. A rename matters only when
  // it changes which states or conflict labels match the captured query.
  const searches = visit.filters.flatMap((f) => {
    const text = f.search?.trim().toLowerCase();
    if (!text) return [];
    const list = byId.get(f.list);
    const field = list?.children?.find((n) => n.type === 'filters')?.searchField;
    const matches = (value: string) => value.toLowerCase().includes(text);
    const table = tables.find((t) => t.id === list?.source);
    const states = table?.fields.filter((c) => !field || field === c.id)
      .flatMap((c) => c.states?.filter((s) => matches(s.name)).map((s) => [c.id, s.id]) ?? []).sort();
    const conflicts = [...byId.values()].filter((n) => n.checkOverlap && n.source === list?.source &&
      (!field || n.statusField === field) && matches(String(n.overlapLabel || ''))).map((n) => n.id).sort();
    return [[f.list, states, conflicts]];
  });
  return {
    data: revision(searches.length ? [data, searches] : data),
    rules: (includeVisit ? visitPrefix : '') + revision(rules),
  };
}

function convert(design: Design, input: VisitData, store: boolean): VisitData {
  const { changes, attempts, filters, trail } = input;
  const visit = structuredClone({ changes, attempts, filters, trail });
  const tables = new Map(effectiveTables(design).map((t) => [t.id, t]));
  const nodes = new Map(entries(design.layers).map((e) => [e.item.id, e.item]));
  function value(field: Field | undefined, text: string) {
    check(field, 'A saved field is missing. Check Data.');
    if (!text) return text;
    if (field.states) {
      const state = field.states.find((s) => (store ? s.name : '@state:' + s.id) === text);
      check(state, 'A saved state of ' + field.name + ' is missing. Check Data → States.');
      return store ? '@state:' + state.id : state.name;
    }
    check(!cellIssue(field, text), 'Review the saved value of ' + field.name + '.');
    return text;
  }
  for (const c of visit.changes) {
    const table = tables.get(c.table);
    check(table, 'A saved table is missing. Check Data.');
    if (c.cells) for (const [key, raw] of Object.entries(c.cells)) {
      const field = table.fields.find(f => f.id === key);
      check(!field?.derived, 'A calculated field cannot be saved. Replace this point from Preview.');
      c.cells[key] = value(field, raw);
    }
  }
  if (visit.changes.length) {
    const live = { ...design, tables: liveTables(design, store ? input : visit) };
    const issue = fieldProblems(live)[0];
    check(!issue, issue?.message ?? 'Check the changed rows in Data.');
  }
  for (const f of visit.filters) {
    const list = nodes.get(f.list);
    check(list?.type === 'collection', 'A saved list is missing.');
    const controls = list.children?.find((n) => n.type === 'filters');
    const fields = tables.get(String(list.source))?.fields;
    if (f.filter) f.filter = value(fields?.find((c) => c.id === controls?.facet), f.filter);
    if (f.refinement) f.refinement = value(fields?.find((c) => c.id === controls?.refineBy), f.refinement);
  }
  return visit;
}

export function captureRecords(design: Design, input: CapturedVisit) {
  const page = design.layers.find((p) => p.id === input.page);
  check(page, 'Open a screen in Preview first.');
  const start: Visit = { page: page.id };
  if (design.roles?.length) start.person = input.actor;
  if (page.type === 'sheet' && page.under) start.under = String(page.under);
  if (page.source) {
    check(input.row, 'Open a record before adding this point.');
    start.record = { table: String(page.source), row: input.row };
  }
  const visit = convert(design, input, true);
  if (!visit.changes.length && !visit.attempts.length && !visit.filters.length && !visit.trail.length &&
    !entries([page]).some(({ item }) => item.type === 'collection' && item.source))
    return { start };
  const records = { ...visit, ...revisions(design, visit, start, true) };
  return { start, records };
}

export function prepareRecords(design: Design, start: Visit, records: RecordReview) {
  const visit = convert(design, records, false);
  const nodes = new Map(entries(design.layers).map((e) => [e.item.id, e]));
  const rows = new Map(design.tables.map((t) => [t.id, [...(t.rowIds ?? [])]]));
  for (const change of visit.changes) {
    const ids = rows.get(change.table)!;
    if (newRowKey(change.row)) {
      check(change.cells && !ids.includes(change.row), 'Check the new record in this review point.');
      ids.push(change.row);
    } else {
      const i = ids.indexOf(change.row);
      check(i >= 0, 'An edited record is missing. Check Data.');
      if (!change.cells) ids[i] = ''; // preserve the immutable Preview index
    }
  }
  function position(table: unknown, row: string) {
    const index = rows.get(String(table))?.indexOf(row) ?? -1;
    check(index >= 0, 'A reviewed record is missing. Check Data.');
    return index;
  }
  for (const frame of visit.trail) {
    const page = design.layers.find((p) => p.id === frame.page);
    check(page && ['board', 'full-page'].includes(page.type), 'A screen in the return path is missing.');
    if (frame.row) position(page.source, frame.row);
  }
  for (const attempt of visit.attempts) {
    const entry = nodes.get(attempt.action);
    const action = entry?.item;
    check(action?.type === 'record-action' && ['fail', 'offline'].includes(String(action.response)) &&
      (action.scope === 'row') === !!attempt.row, 'The failed action changed. Replace this point from Preview.');
    if (attempt.row) position(action.source, attempt.row);
    if (attempt.retry) {
      check(entry!.parents[0]?.id === start.page && (!action.availableTo || action.availableTo === start.person),
        'Open the screen with the failed action before capturing Retry.');
      if (attempt.row && !entry!.parents.some((p) => p.type === 'collection'))
        check(attempt.row === start.record?.row, 'Open the record with the failed action before capturing Retry.');
    }
  }
  const index = start.record ? position(start.record.table, start.record.row) : null;
  const stamps = revisions(design, records, start, records.rules.startsWith(visitPrefix));
  check(stamps.data === records.data, 'The reviewed data changed. Verify the records and replace this point from Preview.');
  check(stamps.rules === records.rules, 'The reviewed workflow changed. Check the rules and replace this point from Preview.');
  return { visit, index };
}
