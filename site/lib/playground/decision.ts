// Both the picker and the workspace service resolve the very same choices.
// A side names an action, never its caption or screen position.
import type { Layer } from './catalog.ts';
import { calculatedRows, decisionRecords, liveTables } from './calculations.ts';
import { testCondition } from './predicates.ts';
import { checkDesign, inScope } from './checks.ts';
import { cellIssue, entries, layouts, orient, recordLinks, type Design, type Entry, type Table } from './model.ts';
import { changeProperty, targetEntry } from './operations.ts';
import { preparePoint, visitAt, type ReviewPoint } from './points.ts';
import { domainFor, type Domain } from './provenance.ts';
import type { VisitData } from './record-review.ts';
import { projectStates, values } from './states.ts';
import { localHour, rangeText } from './time-ranges.ts';

type Start = { point?: string; row?: string; person?: string };
type ActionStart = Start & { action: string };
export type DecisionSide = ActionStart & { feature: string; id: string; revision: string };
type Option = { action: string; label: string; page: string; starts: (Start & { label: string })[] };
type Cells = Record<string, string>;
type RecordRow = { id: string; cells: Cells; number: number };
type Context = {
  design: Design; table: Table; rows: RecordRow[]; links: ReturnType<typeof recordLinks>; visit?: VisitData;
};
type Choice = {
  start: Start; label: string; point: ReviewPoint; action: Layer; page: Layer;
  details: string[]; result: string; next: string[];
};

const visible = (item: Layer, person?: string) => (!item.availableTo || item.availableTo === person) &&
  item.state !== 'disabled' && item.state !== 'loading';
const cell = (row: Cells, key: unknown) => (row[String(key)] ?? '').trim();
const localAction = (item: Layer) => item.type === 'record-action' && item.scope === 'row' &&
  item.effect === 'set' && item.pair === 'none';

// Only direct cells can be granted independently. A range reads two
// other fields and an automatic link identifies a different record.
export function decisionColumns(design: Design, action: string) {
  const item = entries(orient(design, false).layers).find(e => e.item.id === action)?.item;
  if (!item || !localAction(item)) return [];
  const table = design.tables.find(t => t.id === item.source);
  if (!table) return [];
  const links = recordLinks(layouts(design).flatMap(layout => entries(layout.layers)), table);
  return table.fields.filter(f => !links.has(f.id) && !f.derived && !f.timeRange && !f.fact)
    .map(({ id, name }) => ({ id, name }));
}

export { decisionRecords };

export function calculatedTables(design: Design, review?: Pick<VisitData, 'changes'>): Table[] {
  const tables = liveTables(design, review);
  return tables.map(t => ({ ...t, rows: calculatedRows(tables, t) }));
}

// Compare against the pre-action rows for both fixed reviews and journeys.
export function relatedBlocker(item: Layer, tables: Table[], table: Table, record: Pick<RecordRow,'id'|'cells'>) {
  const row = record.cells;
  for (const { id, parentRule: rule } of table.fields) {
    if (!rule) continue;
    const parent = tables.find(t => t.id === rule.table);
    const data = parent?.rows[parent.rowIds?.indexOf(row[id] ?? '') ?? -1];
    if (!data) return 'The linked record is unavailable.';
    if (rule.where && !testCondition(data[rule.where], 'is', rule.matches))
      return 'The linked record does not allow changes.';
    if (rule.capacity && item.writeMode === 'create' && !testCondition(data[rule.capacity], 'gt', '0'))
      return 'The linked record has no remaining capacity.';
  }
  if (item.countTable) {
    const source = tables.find(t => t.id === item.countTable);
    if (!source) return 'The required table is unavailable.';
    const total = source.rows.filter(r => !item.countRelation || cell(r, item.countRelation) === record.id).length;
    const minimum = Number(cell(row, item.minRows) || 1);
    if (total < minimum) return source.name + (item.countRelation ? ' linked to this record' : '') +
      ' · ' + total + ' of ' + minimum + ' required.';
  }
}

// Use the same half-open local intervals as the record button in Preview.
function available(item: Layer, context: Context, record: RecordRow) {
  const { design, rows, table } = context;
  const row = record.cells;
  if (relatedBlocker(item, design.tables, table, record)) return false;
  if (!inScope(item, row)) return false;
  if (item.limitField && !(cell(row, item.limitField) && Number(cell(row, item.limitField)) <= Number(item.ceiling)))
    return false;
  if (!item.checkOverlap) return true;
  const start = table.fields.find(f => f.id === item.startField);
  const end = table.fields.find(f => f.id === item.endField);
  const from = (r: Cells) => localHour(start, cell(r, item.startField));
  const to = (r: Cells) => localHour(end, cell(r, item.endField));
  const reserved = values(item.reserved);
  const group = item.overlapGroup;
  if (!(from(row) < to(row)) || !cell(row, item.dayField) || (group && !cell(row, group))) return false;
  return !rows.some(({ cells: other }) => {
    if (other === row || cell(other, item.dayField) !== cell(row, item.dayField) ||
        !reserved.includes(cell(other, item.statusField))) return false;
    if (group && !cell(other, group)) return true;
    if (group && cell(row, group) !== cell(other, group)) return false;
    return !(from(other) < to(other)) || (from(other) < to(row) && from(row) < to(other));
  });
}

// Match the sibling checks used to show a shared empty state in Preview.
// A filter bar, recovery prompt or empty label still occupies the list.
function occupiesSpace(list: Layer, context: Context, parent?: RecordRow) {
  if (list.type !== 'collection') return false;
  if (list.empty || list.children?.some(n => n.type === 'filters')) return true;
  const recovered = context.visit?.filters.some(f => f.list === list.id && f.recovered);
  if (!recovered && list.scenario !== 'ready') return list.scenario !== 'empty';
  const key = list.parentKey === '@row' ? parent?.id : parent && cell(parent.cells, list.parentKey);
  if (list.singleMatch && list.relation && key) return true;
  const table = context.design.tables.find(t => t.id === list.source);
  if (!table) return false;
  const rows = table === context.table ? context.rows : decisionRecords(table);
  return rows.some(r => inScope(list, r.cells) && (!list.relation || (key && cell(r.cells, list.relation) === key)));
}

// A layout's own visibility is evaluated against the enclosing record.
// Only its children receive the row of a collection or repeating layout.
function shown(parents: Layer[], context: Context, row: RecordRow, repeat?: Layer, outer?: RecordRow, outerTable?: Table) {
  const { table, links } = context;
  let current = repeat ? outer : row;
  let source = repeat ? outerTable : table;
  for (const [index, parent] of parents.entries()) {
    if (parent.showWith) {
      const field = source?.fields.find(f => f.id === parent.showWith);
      if (!current || !source || !field || (source === table && links.has(field.id)) ||
          !rangeText(source.fields, field, current.cells)) return false;
    }
    if (parent.whenListsEmpty && parents[index - 1]?.children?.some(c => occupiesSpace(c, context, current)))
      return false;
    if (parent === repeat) {
      if (parent.failure && current && cell(current.cells, parent.failure)) return false;
      current = row;
      source = table;
    }
  }
  return true;
}

function queueRows(list: Layer, { table, rows, links, visit }: Context) {
  if (list.repeat) return list.scope === 'first' ? rows.slice(0, 1) : list.scope === 'last' ? rows.slice(-1) : rows;
  const saved = visit?.filters.find(f => f.list === list.id);
  if ((!saved?.recovered && list.scenario !== 'ready') || list.interaction === 'selected' || list.relation ||
      list.presentation === 'names')
    return [];
  const controls = list.children?.find(n => n.type === 'filters');
  const facet = controls?.facet;
  const segments = controls?.segmented && facet;
  const filter = saved?.filter || (segments && (controls.firstGroup ||
    table.fields.find(f => f.id === facet)?.states?.[0]?.name || rows.map(r => cell(r.cells, facet)).find(Boolean)));
  const refine = segments && controls.refineBy;
  const value = refine && (saved?.refinement || rows.filter(r => cell(r.cells, facet) === filter)
    .map(r => cell(r.cells, refine)).find(Boolean));
  const query = controls?.searchable && saved?.search?.trim().toLowerCase();
  const visible = rows.filter(({ cells }) => inScope(list, cells) && (!filter || cell(cells, facet) === filter) &&
    (!value || cell(cells, refine) === value) && (!query || table.fields.some(field =>
      !links.has(field.id) && (!controls?.searchField || field.id === controls.searchField) &&
      rangeText(table.fields, field, cells)?.toLowerCase().includes(query))));
  const day = controls?.calendarDate;
  return day && saved?.day && visible.some(r => cell(r.cells, day) === saved.day)
    ? visible.filter(r => cell(r.cells, day) === saved.day) : visible;
}

function following(entry: Entry, context: Context, record: RecordRow, person?: string) {
  const { design, table, rows } = context;
  const row = record.cells;
  const page = entry.parents[0]!;
  if (entry.item.closeAfter || page.source !== table.id || entry.parents.some(p => p.type === 'collection' || p.repeat))
    return [];
  const after = { ...row, [String(entry.item.property)]: String(entry.item.setValue) };
  const result = { ...record, cells: after };
  const updated = rows.map(r => r === record ? result : r);
  return entries([page]).flatMap(({ item, parents }) => {
    if (item === entry.item || !visible(item, person) || parents.some(p => p.type === 'collection' || p.repeat) ||
        !shown(parents, { ...context, rows: updated }, result))
      return [];
    if (localAction(item) && item.source === table.id && available(item, { ...context, rows: updated }, result))
      return [{ label: item.label, priority: 0 }];
    if (item.type !== 'button' || item.navigation !== 'open' || item.state !== 'enabled' || !inScope(item, after))
      return [];
    const target = design.layers.find(p => p.id === item.target);
    if (!target || !visible(target, person) || target.type !== 'modal' ||
        (target.parentSource || target.source) !== table.id || !inScope(target, after)) return [];
    const specific = [item, target].some(n => n.where === entry.item.property && testCondition(entry.item.setValue, n.operator, n.matches));
    return [{ label: item.label, priority: specific ? 1 : inScope(item, row) && inScope(target, row) ? 3 : 2 }];
  }).sort((a, b) => a.priority - b.priority).map(a => a.label);
}

// Present the available starting rows, but leave all execution to Preview.
// Fixed links and the picker use stable IDs even when captions coincide.
function* choices(input: Design, base?: Domain, pick?: ActionStart): Generator<Choice> {
  const design = orient(input, false);
  const domain = base && domainFor(base, design);
  const all = entries(design.layers);
  const issues = new Set(checkDesign(design).filter(f => !f.standalone).map(f => f.id));
  const hasOperations = all.some(e => e.item.operation);
  for (const entry of all) {
    const { item: action, parents } = entry;
    const page = parents[0];
    if (!page || (pick && action.id !== pick.action) || issues.has(action.id) ||
        !['board', 'full-page', 'sheet'].includes(page.type)) continue;
    const list = parents.find(p => p.type === 'collection' || p.repeat);
    const table = design.tables.find(t => t.id === action.source);
    const field = table?.fields.find(f => f.id === action.property);
    const service = !!action.operation;
    if (!service && (!localAction(action) || !field || !table || field.derived ||
        (list ? (list.source || list.repeat) !== action.source || issues.has(list.id) : page.source !== action.source) ||
        recordLinks(all, table).has(field.id) || !action.setValue || cellIssue(field, String(action.setValue)))) continue;
    if (service && (!domain || list)) continue;

    function* starts(point?: ReviewPoint): Generator<Choice> {
      const roles = point ? [{ id: point.start.person }] : design.roles ?? [{ id: undefined }];
      const prepared = point && preparePoint(design, domain, point);
      prepared?.run?.close();
      const visit = prepared?.review;
      const live = { ...design, tables: calculatedTables(design, visit) };
      const active = live.tables.find(t => t.id === table?.id);
      const outerTable = list && point?.start.record && live.tables.find(t => t.id === point.start.record?.table);
      const outer = outerTable && decisionRecords(outerTable).find(r => r.id === point?.start.record?.row);
      const context = active && { design: live, table: active, rows: decisionRecords(active), links: recordLinks(all, active), visit };
      const candidates = context && (list ? queueRows(list, context) : context.rows);
      for (const { id: person } of roles) {
        if (!visible(action, person)) continue;
        const actor = (domain?.participants ?? design.roles)?.find(p => p.id === person)?.name;
        if (service) {
          const operation = domain?.operations[String(action.operation)];
          if (point && operation && point.actions.some(a => a.button === action.id))
            yield { start: { point: point.id }, label: [point.name, actor].filter(Boolean).join(' · '),
              point, action, page: page!, details: [point.name, actor].filter((s): s is string => !!s),
              result: operation.name, next: [] };
          continue;
        }
        if (!context || !candidates) continue;
        const { links } = context;
        const title = String((list ? list.nameColumn : page!.titleColumn) || table!.fields.find(f => !links.has(f.id))?.id || '');
        for (const record of candidates) {
          const { id: row, number, cells } = record;
          if (!list && point && point.start.record?.row !== row) continue;
          if (pick?.row && row !== pick.row) continue;
          if (!available(action, context, record) || !shown(parents, context, record, list, outer, outerTable)) continue;
          const start = point ? { point: point.id, ...(list ? { row } : {}) } : { row, ...(person ? { person } : {}) };
          const name = (!links.has(title) && cell(cells, title)) || 'Row ' + number;
          const status = cell(cells, field!.id);
          const label = [point?.name, name, status, actor, 'Row ' + number].filter(Boolean).join(' · ');
          const details = [name, field!.name + ' · ' + (status || 'Empty')];
          for (const f of table!.fields) {
            if (f === field || f.id === title || links.has(f.id)) continue;
            const text = rangeText(table!.fields, f, cells);
            if (text && details.length < 5) details.push(f.name + ' · ' + text);
          }
          if (actor) details.push('Starts as · ' + actor);
          yield { start, label, page: page!, action, details, result: String(action.setValue),
            next: pick ? following(entry, context, record, person) : [],
            point: point ?? { id: action.id, name, actions: [], steps: [],
              start: visitAt(design, page!, list ? null : number - 1, person) } };
        }
      }
    }
    for (const point of design.points ?? []) {
      if (point.start.page !== page.id || (pick && pick.point !== point.id)) continue;
      try {
        yield* starts(point);
      } catch (e) {
        if (pick) throw e; // A stale point cannot silently fall back to authored records.
      }
    }
    if (!service && !hasOperations && !pick?.point && !(list && page.source) &&
        !entries([page]).some(e => e.item.interaction === 'selected')) yield* starts();
  }
}

export function decisionOptions(design: Design, domain?: Domain): Option[] {
  const options = new Map<string, Option>();
  for (const { start, action, page, label } of choices(design, domain)) {
    if (!options.has(action.id))
      options.set(action.id, { action: action.id, label: action.label, page: page.label, starts: [] });
    options.get(action.id)!.starts.push({ ...start, label });
  }
  return [...options.values()];
}

export function decision(design: Design, side: ActionStart, domain?: Domain) {
  for (const { start, ...choice } of choices(design, domain, side)) {
    if (start.point !== side.point || start.row !== side.row || start.person !== side.person) continue;
    if (!side.point) preparePoint(design, domain, choice.point).run?.close();
    return choice;
  }
  throw Error('Choose an available action and its exact starting record or review point.');
}

function rule(design: Design, id: string) {
  const entry = targetEntry(design, id);
  const action = entry.item;
  const field = design.tables.find(t => t.id === action.source)?.fields.find(f => f.id === action.property);
  if (!field || !localAction(action) || field.type !== 'text' || field.timeRange)
    throw Error('Choose a single record action that sets a text field.');
  return { action, field, entry };
}

export function adoptionChoices(design: Design, target: string) {
  return rule(orient(design, false), target).field.states?.map(s => s.name) ?? [];
}

// Compare rule inputs by identity. A new label, success message or question
// stays in the current design, while a divergent condition requires review.
function ruleIdentity(design: Design, target: string) {
  const snapshot = structuredClone(design);
  projectStates(snapshot, [], true);
  const { action, entry } = rule(snapshot, target);
  const keys = Object.keys(action).filter(k =>
    !['label', 'toast', 'blocked', 'overlapLabel', 'variant', 'confirm'].includes(k)).sort();
  const guards = entry.parents.map(p => [p.id, p.source, p.repeat, p.scope, p.showWith, p.whenListsEmpty,
    p.where, p.operator ?? 'is', p.matches, p.andWhere, p.andOperator ?? 'is', p.andMatches, p.availableTo, p.interaction, p.scenario]);
  return JSON.stringify([guards, !!action.confirm,
    keys.map(k => [k, action[k]])]);
}

// A proposal changes only the selected outcome. The caller applies this
// ordinary draft through the editor's connection review and Undo history.
export function adoptRule(current: Design, base: Design, target: string, other: Design, source: string,
  mappedValue?: string) {
  const phone = orient(current, false);
  const reviewed = orient(base, false);
  if (ruleIdentity(phone, target) !== ruleIdentity(reviewed, target))
    throw Error('This rule changed after review. Compare the latest revision first.');
  const { action, field } = rule(phone, target);
  const original = rule(reviewed, target).field;
  const proposal = rule(orient(other, false), source);
  const value = String(proposal.action.setValue || '');
  if (!value || value.includes('|') || cellIssue(proposal.field, value))
    throw Error('Choose an action with a single valid outcome.');
  const state = proposal.field.states?.find(s => s.name === value);
  const related = action.source === proposal.action.source && field.id === proposal.field.id;
  // Map against the reviewed vocabulary first. A later rename or swap must
  // follow the chosen state's identity, never the text it used to have.
  const matched = original.states?.find(s => related && state ? s.id === state.id : s.name === value);
  const chosen = mappedValue ? original.states?.find(s => s.name === mappedValue) : matched;
  if (mappedValue && matched && chosen !== matched) throw Error('Choose the matching state in the current design.');
  const result = field.states ? field.states.find(s => s.id === chosen?.id)?.name : value;
  if (!result || cellIssue(field, result) || (mappedValue && !field.states))
    throw Error('Choose the matching state in the current design.');
  if (action.setValue === result) throw Error('This action already uses that result.');
  if ((action.where === field.id && testCondition(result, action.operator, action.matches)) ||
      (action.andWhere === field.id && testCondition(result, action.andOperator, action.andMatches)))
    throw Error('The new result must move the record out of its starting state.');
  const draft = changeProperty(phone, target, 'setValue', result);
  const prior = checkDesign(phone);
  const problem = checkDesign(draft).find(f => !prior.some(p => p.id === f.id && p.key === f.key && p.message === f.message));
  if (problem) throw Error(problem.message);
  return draft;
}
