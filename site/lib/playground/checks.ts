import { dollarFields, fieldProblems } from './calculations.ts';
import { alternatives, comparisons, conditionError, opposite, predicates, testCondition } from './predicates.ts';
import { outsideSource } from './compositions.ts';
import { localHour } from './time-ranges.ts';
import { conflictingConditions, stateBindings, values } from './states.ts';
import { components, layerName, type Layer } from './catalog.ts';
import {
  bindingOptions,
  bindingTable,
  cellIssue,
  decimal,
  entries,
  rowIdentity,
  sourceOf,
  type Design,
  type Entry,
  type Table,
} from './model.ts';

// A lost rule can broaden an action, change a sum to a count or silently drop an answer.
export function protectsRule(layer: Layer, key: string) {
  return (
    ['record-action', 'rollup'].includes(layer.type) ||
    (layer.type === 'modal' && (key === 'parentSource' || key === 'parentProperty')) ||
    layer.type === 'argument' ||
    key === 'template' ||
    ['where', 'andWhere', 'relation', 'countRelation', 'parentKey', 'showIf', 'limitFrom', 'maxChars', 'multipleFrom', 'failure'].includes(
      key,
    ) ||
    key.startsWith('write')
  );
}

export type Connection = {
  entry: Entry;
  key: string;
  label: string;
  previous: string;
  fallback: string;
  from?: string;
  to?: string;
  choices: () => { id: string; name: string }[];
  copy?: boolean;
};

// Work only on the proposed tree. The live document, undo history and Flutter
// preview stay unchanged until the author resolves every affected connection.
export function reviewConnections(before: Design, draft: Design) {
  const old = new Map(entries(before.layers).map((e) => [e.item.id, e]));
  const changes: Connection[] = [];
  const proposed = entries(draft.layers);
  // Resolve copied answers first. Otherwise the copy claims the original's
  // column and the review asks the author to rebind the original instead.
  for (const entry of proposed) {
    const { item } = entry;
    if (old.has(item.id) || item.type !== 'question' || !item.writeField) continue;
    const key = 'writeField';
    const choices = () => bindingOptions(entry, 'form-field', draft, key, proposed);
    if (choices().some((f) => f.id === item.writeField)) continue;
    const table = bindingTable(entry, 'form-field', draft, key);
    const previous = table?.fields.find((f) => f.id === item.writeField)?.name ?? String(item.writeField);
    const prop = components.question!.props.find((p) => p.key === key)!;
    changes.push({
      entry, key, previous, choices, copy: true, label: prop.name, fallback: prop.placeholder ?? '',
    });
    item.writeField = '';
  }
  for (const entry of proposed) {
    const { item } = entry;
    const prior = old.get(item.id);
    if (!prior) continue;
    for (const { key, binding, name, placeholder } of components[item.type]!.props) {
      const value = item[key];
      if (!binding || !value || prior.item[key] !== value || binding === 'table') continue;
      const table = bindingTable(prior, binding, before, key);
      const destination = bindingTable(entry, binding, draft, key);
      const moved = table && table.id !== destination?.id;
      const edge =
        key === 'showIf' &&
        item.type === 'step' &&
        (entry.index === 0 || entry.index === entry.parents.at(-1)!.children!.length - 1);
      const choices = () => (edge ? [] : bindingOptions(entry, binding, draft, key, proposed));
      if (!moved && (!protectsRule(item, key) || choices().some((f) => f.id === value))) continue;
      // Field IDs are local to a table. Even an identical ID in a different
      // table requires a decision. A row number has no identity across tables.
      const previous = bindingOptions(prior, binding, before, key).find((f) => f.id === value)?.name;
      changes.push({
        entry,
        key,
        label: name,
        previous: previous ?? String(value),
        from: table?.name,
        to: destination?.name,
        fallback: placeholder && !placeholder.startsWith('Choose') ? placeholder : '',
        choices,
      });
    }
  }
  for (const { entry, key } of changes) entry.item[key] = '';
  return changes;
}

export type Cell = { table: string; field: string; row: number };
export type Finding = {
  point?: string;
  scenario?: number;
  split?: boolean;
  id: string;
  key: string;
  path: string;
  message: string;
  cell?: Cell;
  standalone?: boolean;
};
const text = (value: unknown) => String(value ?? '').trim();
const parts = alternatives;
export { parts as conditionValues };
const numeric = (value: unknown) => decimal.test(text(value)) && Number.isFinite(Number(value));
export const inScope = (n: Layer, row: Record<string, string>) =>
  predicates.every(([key, op, value]) => !n[key] || testCondition(row[String(n[key])], n[op], n[value]));

function relationship(
  n: Layer,
  table: Table,
  parent: Table,
  report: (key: string, message: string, cell?: Cell) => void,
) {
  const key = String(n.relation),
    from = String(n.parentKey);
  const automatic = from === rowIdentity.id;
  const field = table.fields.find((f) => f.id === key),
    link = automatic ? { ...rowIdentity, type: 'text' } : parent.fields.find((f) => f.id === from);
  if (!field || !link) return;
  if (field.type !== link.type) {
    report('parentKey', 'Choose two fields of the same type for this relationship.');
    return;
  }
  if (automatic) {
    const ids = new Set(parent.rowIds);
    const row = table.rows.findIndex((record) => !ids.has(text(record[key])));
    if (row >= 0) report('relation', 'Choose a parent record for row ' + (row + 1) + ' of ' + table.name + '.',
      { table: table.id, field: key, row });
  }
  // A reverse link such as direct reports is intentionally one-to-many.
  if (!n.singleMatch) return;
  const ids = new Map<string, number>();
  for (const [row, record] of table.rows.entries()) {
    const value = text(record[key]);
    if (!value || !inScope(n, record)) continue;
    const first = ids.get(value);
    if (first !== undefined) {
      report(
        'singleMatch',
        field.name +
          ' repeats in rows ' +
          (first + 1) +
          ' and ' +
          (row + 1) +
          '. Use a unique value for each match.',
        { table: table.id, field: key, row },
      );
      return;
    }
    ids.set(value, row);
  }
  const row = parent.rows.findIndex((record, index) => {
    const value = text(automatic ? parent.rowIds?.[index] : record[from]);
    return value && !ids.has(value);
  });
  if (row >= 0)
    report(
      'parentKey',
      link.name +
        ' in row ' +
        (row + 1) +
        ' has no match in ' +
        field.name +
        '. Correct the value or leave it blank.',
      automatic ? undefined : { table: parent.id, field: from, row },
    );
}

// A form reached from a filtered list can otherwise report a successful
// insert while leaving no way to see the new record on the caller.
function checkRelatedForm(
  form: Layer, child: Table | undefined, design: Design, callers: Layer[],
  report: (key: string, message: string, cell?: Cell) => void,
) {
  if (!form.parentSource && form.writeMode !== 'create') return;
  const parent = design.tables.find((t) => t.id === form.parentSource);
  const questions = entries([form]).map((e) => e.item).filter((q) => q.type === 'question' && q.writeField);
  if (form.parentSource) {
    if (!child || child === parent || form.writeMode !== 'create')
      report('writeMode', 'Always add a row to a different table for a related record.');
    if (!form.parentKey || !form.relation)
      report(!form.parentKey ? 'parentKey' : 'relation', 'Choose a parent key and where to save it.');
    else if (parent && child) {
      const key = String(form.parentKey), column = child.fields.find((f) => f.id === form.relation);
      const type = key === rowIdentity.id ? 'text' : parent.fields.find((f) => f.id === key)?.type;
      if (type !== column?.type || column?.states)
        report('relation', 'Save the parent key in a matching field. Record ID needs a text field.');
      if (key !== rowIdentity.id) {
        const seen = new Set<string>();
        for (const [row, record] of parent.rows.entries()) {
          const id = text(record[key]);
          if (!id || seen.has(id)) {
            report('parentKey', 'Use Record ID or give each parent record a unique key.',
              { table: parent.id, field: key, row });
            break;
          }
          seen.add(id);
        }
      }
    }
    if (!questions.length) report('source', 'Save at least one answer with the parent link.');
    if (form.parentProperty) {
      if (!text(form.parentValue) || text(form.parentValue).includes('|'))
        report('parentValue', 'Choose one value to save on the parent record.');
      if (!questions.some((q) => q.required))
        report('parentProperty', 'Require an answer before updating the parent record.');
    }
  }
  for (const page of callers) {
    if (form.parentSource && form.parentSource !== page.source) {
      report('parentSource', 'Open this form from a record in its parent table. Check ' + page.label + '.');
      continue;
    }
    const lists = entries([page]).map((e) => e.item)
      .filter((list) => list.type === 'collection' && list.source === form.source && list.relation);
    if (lists.length && !lists.some((list) =>
      (list.relation === form.relation && list.parentKey === form.parentKey && !!form.parentSource) ||
      (!form.parentSource && questions.some((q) => q.writeField === list.relation)))) {
      report('parentSource', 'Link the new row to the current record so it appears in ' + lists[0]!.label + '.');
    }
  }
}

// Only follow destinations that Preview can actually open. A sheet's backdrop
// and a hidden target left over after switching to Back are not navigation.
function activeRoute(n: Layer, key: string, form: boolean) {
  if (key === 'manyTarget') return !!n.source;
  if (key === 'filterTarget') return !!n.filter;
  if (key === 'toolTarget') return !!n.tool;
  if (n.type === 'button' && n.operation) return !!n.target;
  if (n.type === 'button') return form ? n.action === 'submit' : n.navigation === 'open';
  if (n.type === 'collection') return n.interaction === 'open';
  if (n.type === 'action-row') return n.action !== 'none';
  if (n.type === 'timeline-entry') return !!n.tappable;
  return true;
}

// Checks and the editable map must agree about inactive actions. An empty
// optional destination is an available connection, not a broken link.
export function routes(design: Design, all = entries(design.layers)) {
  const result: { entry: Entry; page: Layer; key: string; name: string; target: string; fixed: boolean }[] =
    [];
  for (const entry of all) {
    const n = entry.item,
      page = entry.parents[0] ?? n;
    if (page.type === 'screen' && n.type === 'action-row' && n.action === 'open') {
      const request = design.layers.find((p) => p.adapter === 'absence');
      if (request)
        result.push({ entry, page, key: 'target', name: n.label, target: request.id, fixed: true });
      continue;
    }
    for (const prop of components[n.type]!.props) {
      if (prop.binding !== 'destination' || !activeRoute(n, prop.key, page.type === 'modal')) continue;
      const name =
        prop.key === 'target'
          ? n.operation
            ? 'After ' + n.label
            : n.label || components[n.type]!.name
          : prop.key === 'toolTarget'
            ? String(n.tool)
            : prop.name;
      result.push({ entry, page, key: prop.key, name, target: String(n[prop.key] || ''), fixed: false });
    }
  }
  return result;
}

// Use the same write restrictions in Checks, Preview and the retained player.
// Editing the design is still possible even when Preview refuses an unsafe route.
export function decisionConflicts(design: Design, all = entries(design.layers)): Finding[] {
  const logs = all.filter(({ item: n }) => n.type === 'record-action' && n.historyTable);
  const requests = all.filter(({ item: n }) => n.type === 'record-action' &&
    (n.routeAction || n.reasonAction || (n.reviewQueue && logs.some(e => e.parents.some(p => p.id === n.reviewQueue)))));
  if (!logs.length && !requests.length) return [];
  const histories = new Set(logs.map(e => e.item.historyTable));
  const issues = new Map<string, Finding>();
  function stop(item: Layer, key: string, message: string) {
    issues.set(item.id, { id: item.id, path: item.label, key, message });
  }
  const writers = all.map(e => e.item).filter(n =>
    (n.type === 'record-action' && n.effect !== 'notice') || n.type === 'modal');
  for (const item of writers) {
    if (histories.has(item.source) || (item.parentProperty && histories.has(item.parentSource)))
      stop(item, 'source', 'Only decisions can add to history. Choose a different table for edits or removal.');
  }
  const byId = new Map(all.map(e => [e.item.id, e.item]));
  // Only the explicitly linked queues may share a result. Independent
  // actions that happen to spell "Approved" the same way remain blocked.
  const linked = new Set(requests.map(e => e.item.routeAction).filter(Boolean));
  for (const { item: request } of requests) {
    const route = byId.get(String(request.routeAction));
    if (linked.has(request.id) && !request.routeAction) continue;
    const field = request.property, source = request.source;
    const table = design.tables.find(t => t.id === source);
    const outcomes: Layer[] = [];
    const roles = new Set([request.availableTo]);
    const reject = byId.get(String(request.reasonAction));
    const approve = byId.get(String(request.approvalAction));
    const sameLog = (d: Layer) => reject?.historyTable &&
      ['historyTable', 'historyParent', 'historyResult', 'historyReason', 'historyActor']
        .every(k => (d[k] || '') === (reject[k] || ''));
    function stage(entry: Layer, forward?: Layer) {
      const yes = byId.get(String(entry.approvalAction)), no = byId.get(String(entry.reasonAction));
      const queued = logs.filter(e => e.parents.some(p => p.id === entry.reviewQueue)).map(e => e.item);
      const group = [...new Set([no, yes, forward, ...queued].filter((d): d is Layer => d?.type === 'record-action'))];
      outcomes.push(...group);
      if (!yes || !no || group.length !== (forward ? 3 : 2) || !text(no.reasonLabel) || text(yes.reasonLabel) ||
          !text(entry.setValue) || text(yes.setValue) === text(no.setValue)) return false;
      if (design.roles?.length && (!request.availableTo || !yes.availableTo || roles.has(yes.availableTo))) return false;
      roles.add(yes.availableTo);
      return group.every(d => queued.includes(d) && sameLog(d) && d.availableTo === yes.availableTo &&
        d.effect === 'set' && d.scope === 'row' && d.pair === 'none' && !d.undoable &&
        d.source === source && d.property === field && d.where === field && (d.operator ?? 'is') === 'is' &&
        text(d.matches) === text(entry.setValue) && text(d.setValue) && text(d.setValue) !== text(entry.setValue));
    }
    let valid = stage(request, route);
    if (request.routeAction) {
      const key = route?.andWhere, selector = table?.fields.find(f => f.id === key);
      const second = route && stage(route);
      const finalYes = byId.get(String(route?.approvalAction)), finalNo = byId.get(String(route?.reasonAction));
      const complementary = route && selector && key !== field && !request.andWhere &&
        approve?.andWhere === key && (approve?.andOperator ?? 'is') === opposite(route.andOperator) &&
        text(approve?.andMatches) === text(route.andMatches) && text(route.andMatches) &&
        !text(route.andMatches).includes('|') && !conditionError(selector, route.andOperator, route.andMatches);
      valid = !!(valid && second && complementary && !route.routeAction && !route.reasonLabel && route.historyActor &&
        request.where === field && (request.operator ?? 'is') === 'is' && request.effect === 'set' &&
        request.scope === 'row' && request.pair === 'none' && roles.size === 3 &&
        [...roles].every(id => design.roles?.some(r => r.id === id)) && !reject?.andWhere && !finalYes?.andWhere && !finalNo?.andWhere &&
        finalYes?.setValue === approve?.setValue && finalNo?.setValue === reject?.setValue &&
        new Set([request.setValue, route.setValue, approve?.setValue, reject?.setValue].map(text)).size === 4 &&
        [request, route, approve].every(d => d && !testCondition(d.setValue, request.operator, request.matches)));
      if (route && !complementary) stop(route, 'andMatches', 'Use opposite comparisons on the same field and value for approval and forwarding.');
    }
    if (!valid) {
      for (const d of outcomes) if (!issues.has(d.id))
        stop(d, 'historyTable', 'Check the approval pair, waiting state, roles and linked history.');
      stop(request, request.routeAction ? 'routeAction' : 'reasonAction', request.routeAction
        ? 'Check both queues, three different roles, complementary routes and a shared decision history.'
        : 'Connect the required answer and approval to two decisions for the same waiting state.');
    }
    const results = new Set(outcomes.map(d => text(d.setValue)).filter(Boolean));
    const status = design.tables.find(t => t.id === source)?.fields.find(f => f.id === field);
    function writesOutcome(item: Layer) {
      if (item.source !== source) return false;
      if (item.type === 'modal') {
        if (item.writeMode !== 'edit' && results.has(text(status?.defaultValue))) return true;
        return entries([item]).some(({ item: question }) => question.writeField === field);
      }
      if (item.effect === 'exclusive' && item.property === field)
        return results.has(text(item.setValue)) || results.has(text(item.otherValue));
      if (item.effect !== 'set') return false;
      if (item.property === field && results.has(text(item.setValue))) return true;
      if (item.pair === 'none' || item.scope !== 'row') return false;
      return item.pairWrite === field || (item.pairField === field && results.has(text(item.pairSet)));
    }
    for (const item of writers) {
      if (outcomes.includes(item)) continue;
      const form = item.type === 'modal';
      // A change to the routing field after submission can invalidate a
      // pending decision, or turn a final result into one needing review.
      if (route?.andWhere && item.source === source && (
        (form && item.writeMode === 'edit' && entries([item]).some(e => e.item.writeField === route.andWhere)) ||
        (!form && item.property === route.andWhere && ['set', 'exclusive'].includes(String(item.effect)))
      )) {
        const editable = predicates.some(([key, op, value]) => item[key] === field &&
          (item[op] ?? 'is') === 'is' && parts(item[value]).every(v => testCondition(v, request.operator, request.matches)));
        if (!editable || (!form && item.scope !== 'row'))
          stop(item, 'where', 'Only allow edits to the review condition before submission or after a return.');
      }
      const parent = form && item.parentSource === source && item.parentProperty === field && results.has(text(item.parentValue));
      const extra = item.historyTable && item.historyTable === reject?.historyTable;
      if (writesOutcome(item) || parent || extra) stop(item, form ? 'source' : 'setValue',
        'This route can bypass the required decision. Use the review queue to save the result and its history.');
    }
  }
  return [...issues.values()];
}

export function checkDesign(design: Design): Finding[] {
  const all = entries(design.layers);
  const byId = new Map(all.map(({ item }) => [item.id, item]));
  const pages = new Map(design.layers.map((n) => [n.id, n]));
  const links = new Map(design.layers.map((n) => [n.id, new Set<string>()]));
  const money = dollarFields(design);
  const findings = decisionConflicts(design, all);
  for (const { message, ...cell } of fieldProblems(design))
    findings.push({ id: design.layers[0]?.id ?? '', key: 'data', path: 'Data', message, cell });
  const navigation = routes(design, all);
  for (const { entry, page, key, target } of navigation) {
    if (!target) continue;
    if (pages.has(target)) links.get(page.id)!.add(target);
    else
      findings.push({
        id: entry.item.id,
        key,
        path: page.label + ' / ' + (entry.item.label || components[entry.item.type]!.name),
        message: 'Choose a screen that still exists.',
      });
  }
  const outside = outsideSource(design, all);
  const originals = new Set(all.filter((e) => e.item.template).map((e) => e.item.template));
  const selectable = new Set(
    all
      .filter(({ item: n }) => n.type === 'collection' && n.interaction === 'multiple')
      .map(({ item: n }) => n.source),
  );
  for (const e of all) {
    const n = e.item,
      page = e.parents[0] ?? n;
    const name = layerName(n);
    const path = n === page ? name : page.label + '  /  ' + name;
    const report = (key: string, message: string, cell?: Cell) => {
      findings.push({ id: n.id, key, path, message, cell });
    };
    for (const [key, field] of stateBindings(e, design)) {
      if (!field.states) continue;
      const unknown = values(n[key]).find((v) => !field.states!.some((s) => s.name === v));
      if (unknown) report(key, '“' + unknown + '” is not a state of ' + field.name +
        '. Choose a listed state or rename it everywhere in Data → States.');
      if (key === 'setValue' && values(n[key]).length !== 1)
        report(key, 'Choose one new state.');
    }
    for (const [key, op, value] of predicates) {
      if (!n[key]) continue;
      const kind = ['modal', 'button'].includes(n.type) ? 'current-field' : 'field';
      const column = bindingTable(e, kind, design, key)?.fields.find(f => f.id === n[key]);
      if (column && !Object.hasOwn(comparisons(column), String(n[op] ?? 'is')))
        report(op, 'Choose a comparison available for ' + column.name + '.');
      else if (column && !column.states) {
        const issue = conditionError(money.has(column) ? { ...column, money: true } : column, n[op], n[value]);
        if (issue) report(value, issue);
      }
    }
    if (conflictingConditions(n))
      report('andMatches', 'No record can match both conditions on this field. Use | for alternatives or choose another field.');
    if (['button', 'modal'].includes(n.type)) {
      const target = pages.get(String(n.target));
      if (n.type === 'button' && n.navigation === 'open' && n.availableTo && target?.availableTo &&
          n.availableTo !== target.availableTo)
        report('availableTo', 'Choose the same preview role on this button and its form.');
      if (n.where && !values(n.matches).length) report('matches', 'Specify which records allow this action.');
      if (n.andWhere && !values(n.andMatches).length) report('andMatches', 'Complete the second condition.');
    }
    for (const { key, binding, name: property } of components[n.type]!.props) {
      if (!binding || !n[key] || binding === 'destination') continue;
      // A starter can be checked before Flutter supplies its initial rows.
      // Persisted references carry a stable ID even when the table is empty.
      if (
        binding === 'record' &&
        !sourceOf(e, design.tables)?.rows.length &&
        !String(n[key]).startsWith('missing:')
      )
        continue;
      if (!bindingOptions(e, binding, design, key, all).some((option) => option.id === n[key]))
        report(
          key,
          property +
            ' points to a missing or incompatible ' +
            (binding === 'record' ? 'row' : 'source') +
            '.',
        );
    }
    if (
      n.type === 'text' &&
      n.column &&
      n.format !== 'plain' &&
      !bindingOptions(e, 'field', design, 'column', all).some((f) => f.id === n.column)
    )
      report('format', 'Choose As written for text or connect a number field.');
    const table = sourceOf(e, design.tables);
    if (n.type === 'timeline-entry' && !n.children?.some((child) => child.type === 'entry-title'))
      report('children', 'Add a title to identify each entry.');
    if (n.type === 'entry-title' && !n.column && table)
      report('column', 'Choose the field to show as the entry title.');
    const form = page.type === 'modal';
    if (n.type === 'modal' && (n.parentSource || n.writeMode === 'create'))
      checkRelatedForm(n, table, design, design.layers.filter((p) => links.get(p.id)!.has(n.id)), report);
    if (
      !(page.type === 'screen' && n.type === 'action-row' && n.action === 'open') &&
      !n.target &&
      !n.operation &&
      ((n.type === 'collection' && n.interaction === 'open') ||
        (n.type === 'action-row' && n.action !== 'none') ||
        (n.type === 'button' && !form && n.navigation === 'open' && page.type !== 'screen'))
    ) {
      report('target', 'Choose the screen this control opens.');
    }
    if (n.showIf && text(n.equals)) {
      const field = byId.get(String(n.showIf));
      if (
        field &&
        ['choices', 'attachment'].includes(String(field.kind)) &&
        !parts(field.options).includes(String(n.equals))
      )
        report('equals', 'Use an available answer from ' + field.label + ' or clear the match.');
    }
    if (n.type === 'split' && n.children?.length) {
      if (!table) report('source', 'Choose the records shared by both panes.');
      else if (!n.date) report('date', 'Choose the date for each record.');
    }
    if (n.type === 'sequence-rail') {
      // Older drawings can request a pin on a sheet or on several rails.
      // Keep the drawing editable and point to the pin the screen cannot use.
      if (n.pin) {
        const parent = e.parents.at(-1);
        if (parent?.type !== 'board') report('pin', 'Turn off Pin or move this rail to a screen.');
        else if (parent.children?.find((part) => part.type === 'sequence-rail' && part.pin) !== n)
          report('pin', 'Only one rail can stay pinned. Turn off Pin on one of the rails.');
      }
      if (!n.source) {
        const missing = ['firstValue', 'secondValue'].find((key) => !text(n[key]));
        if (missing) report(missing, 'Enter both rail values or choose a table of date ranges.');
      }
    }
    if (n.type === 'range-nav' || (n.type === 'sequence-rail' && n.source)) {
      if (!table) report('source', 'Choose a table of date ranges.');
      else if (!n.dateFrom || !n.dateTo)
        report(!n.dateFrom ? 'dateFrom' : 'dateTo', 'Choose the first and last dates of each range.');
      else {
        const from = String(n.dateFrom),
          to = String(n.dateTo);
        const row = table.rows.findIndex((r) => !r[from] || !r[to] || r[from]! > r[to]!);
        if (row >= 0)
          report('dateTo', 'Row ' + (row + 1) + ' needs a valid date range in ' + table.name + '.', {
            table: table.id,
            field: !table.rows[row]![from] ? from : to,
            row,
          });
        else if (!n.record && table.rows.length && n.type === 'sequence-rail')
          report('record', 'Choose the range to show first.');
      }
    }
    if (n.optionTable && !n.optionDate) report('optionDate', 'Choose the date for each selection.');
    if (n.calendarDate && !n.calendarAnchor)
      report('calendarAnchor', 'Choose a starting week for the date filter.');
    if (n.sumSource) {
      const missing = ['sumDate', 'sumStart', 'sumEnd'].find((key) => !n[key]);
      if (missing) report(missing, 'Choose a date, start and end to total these intervals.');
      else if (n.sumStart === n.sumEnd) report('sumEnd', 'The start and end must use different fields.');
    }
    if (n.type === 'instance' && !n.template)
      report('template', 'Choose the original card or layout to display.');
    if (n.type === 'argument' && !n.input)
      report('input', 'Choose the input to override or remove this override.');
    if (n.reusable || originals.has(n.id)) {
      const names = new Set<string>();
      for (const { item } of entries(n.children ?? [])) {
        if (!item.port) continue;
        const name = String(item.port).trim().toLowerCase();
        if (names.has(name)) {
          report('inputs', 'Give each input a unique name. “' + item.port + '” is used more than once.');
          break;
        }
        names.add(name);
      }
    }
    if (n.type === 'instance' && outside[n.id]) {
      const source = byId.get(String(n.template));
      const unbound = entries(source?.children ?? []).filter(({ item, parents }) => {
        if (parents.some((p) => p.repeat)) return false;
        const override = n.children?.find((a) => a.input === item.id);
        return (
          (item.termColumn && !override?.label) ||
          (item.column &&
            !override?.column &&
            !override?.answer &&
            !override?.value &&
            !(item.type !== 'definition-row' && override?.label))
        );
      });
      if (unbound.length) {
        const unnamed = unbound.some((e) => !e.item.port);
        report(
          unnamed ? 'template' : 'inputs',
          'This instance is outside ' +
            outside[n.id] +
            '. ' +
            (unnamed
              ? 'Name the original’s row inputs or use it in its own table.'
              : 'Connect ' + unbound.map((e) => e.item.port).join(', ') + ' here.'),
        );
      }
    }
    if (n.type === 'transition' && !n.nextState)
      report('nextState', 'Choose the state to enter after this action.');
    if (n.type === 'question') {
      if (n.kind === 'date' || n.kind === 'time' || n.kind === 'number') {
        const bound = table?.fields.find(f => f.id === n.writeField);
        const issue = cellIssue({ id: n.id, name: n.label, type: n.kind }, text(n.initial),
          n.format === 'usd' || (!!bound && money.has(bound)));
        if (issue) report('initial', 'Enter ' + issue + ' or clear the starting answer.');
      }
      if (n.kind === 'select' && (!n.source || !n.option))
        report(n.source ? 'option' : 'source', 'Connect a table and its option label.');
      if (n.kind === 'number') {
        if (n.minimum && !numeric(n.minimum)) report('minimum', 'Enter a number or clear the minimum.');
        if (n.maximum && !numeric(n.maximum)) report('maximum', 'Enter a number or clear the maximum.');
        if (numeric(n.minimum) && numeric(n.maximum) && Number(n.minimum) > Number(n.maximum))
          report('maximum', 'The maximum is below the minimum. No answer can pass.');
      }
    }
    if (n.type === 'date-block' && !n.column) report('column', 'Choose a date for the date block.');
    if (n.type === 'week-strip' && !n.anchorDate)
      report('anchorDate', 'Choose the date that anchors the week.');
    if (n.type === 'quick-link' && n.source) {
      const target = pages.get(String(n.target));
      if (target?.source && target.source !== n.source)
        report('target', 'Use the same table on the destination to open the matching record.');
      const many = pages.get(String(n.manyTarget));
      if (many) {
        const lists = entries([many]).flatMap(({ item }) =>
          item.type === 'collection' && item.source === n.source && item.interaction === 'open' ? [item] : [],
        );
        if (many.source || !lists.length) {
          report('manyTarget', 'Choose a screen with an Open collection on this table and no screen record.');
        } else if (n.where && lists.every((list) => list.where === n.where)) {
          // Multiple lists can partition a queue. Only a shared filter field
          // proves a value is excluded, independently of the current sample.
          const included = new Set(lists.flatMap((list) => parts(list.matches)));
          const missing = parts(n.matches).find((value) => !included.has(value));
          if (missing !== undefined) {
            const value = missing ? '“' + missing + '”' : 'a blank value';
            report(
              'manyTarget',
              `No Open collection on ${many.label} includes ${value}. Check Matches on the link and its destination.`,
            );
          }
        }
      }
    }
    if (
      (n.operationError || n.whenChosen === 'refused' || n.whenChosen === 'ready') &&
      !page.children?.some((c) => c.operation && c.whenChosen !== 'refused')
    )
      report(
        n.operationError ? 'operationError' : 'whenChosen',
        'Connect a button to a domain operation that can run before a refusal.',
      );
    if (
      n.type === 'button' &&
      (n.whenChosen === 'some' || n.whenChosen === 'empty') &&
      page.children?.filter((c) => c.type === 'collection' && c.interaction === 'multiple').length !== 1
    )
      report('whenChosen', 'Use one Select many collection on this page for a selection-dependent button.');
    if (n.type === 'full-page' && !!n.subStart !== !!n.subEnd)
      report(n.subStart ? 'subEnd' : 'subStart', 'Choose both fields for the time range.');
    if (!['collection', 'rollup', 'record-action', 'timeline'].includes(n.type)) continue;
    if (!table) {
      report('source', 'Choose a table for this layer.');
      continue;
    }
    if (n.type === 'alert' && n.multipleFrom && !selectable.has(n.multipleFrom))
      report('multipleFrom', 'Add a Select many collection for the same table.');
    if (n.type === 'timeline') {
      if (!n.date) report('date', 'Choose the date for each timeline entry.');
      else if (!n.children?.length) report('children', 'Add an entry to show a row on the timeline.');
    }
    if (n.type === 'collection') {
      if (n.presentation === 'names' && (!n.nameColumn || n.interaction !== 'selected'))
        report(
          !n.nameColumn ? 'nameColumn' : 'interaction',
          'Names in a line needs a row label and Show selected rows.',
        );
      const parent = design.tables.find((t) => t.id === page.source);
      if (n.relation && (!parent || !n.parentKey))
        report(parent ? 'parentKey' : 'relation', 'Match this field to a field on the detail screen.');
      else if (n.relation && parent) relationship(n, table, parent, report);
      const target = pages.get(String(n.target));
      if (n.interaction === 'selected' && !selectable.has(n.source))
        report('interaction', 'Add a Select many collection for the same table.');
      if (n.interaction === 'open' && target?.source && target.source !== n.source)
        report('target', 'The destination uses another table. Use the same table to pass the selected row.');
    }
    if (n.type === 'rollup' && n.factorTable && !n.unitCost)
      report('unitCost', 'Choose the rate to add for each related row.');
    if (n.type !== 'record-action') continue;
    // A pure set that can only write its current value must not masquerade
    // as a successful transition. Paired writes and logging have other effects.
    const writes = n.effect === 'set' && n.pair === 'none' && !!n.property;
    if (writes && !n.historyTable && predicates.some(([key, op, values]) =>
      (n[op] ?? 'is') === 'is' && n[key] === n.property && parts(n[values]).every(v => v === text(n.setValue))))
      report('setValue', 'This action always writes the current value. Choose a different result or change the condition.');
    const historyKeys = ['historyParent', 'historyResult', 'historyReason', ...(n.historyActor ? ['historyActor'] : [])];
    if (n.historyTable || text(n.reasonLabel) || historyKeys.some(key => n[key])) {
      const log = design.tables.find(t => t.id === n.historyTable);
      if (!writes || n.scope !== 'row' || n.undoable || !text(n.setValue))
        report('historyTable', 'Record decisions on one row with a single result and no Undo.');
      if (!log || log === table) report('historyTable', 'Choose a separate table for decision history.');
      else if (new Set(historyKeys.map(key => n[key])).size !== historyKeys.length || historyKeys.some(key =>
        !log.fields.some(f => f.id === n[key] && f.type === 'text' && !f.states && !f.timeRange)))
        report('historyParent', 'Choose different plain text fields for the record ID, result, answer and any reviewer.');
    }
    if (n.reviewQueue) {
      const state = table.fields.find(f => f.id === n.property);
      const initial = text(state?.defaultValue);
      if (state && !n.historyTable && n.property === n.where && !testCondition(initial, n.operator, n.matches) &&
        !all.some(({ item }) => item.type === 'record-action' && item !== n && item.source === n.source &&
          item.property === n.property && item.effect === 'set' && item.setValue !== initial &&
          (!item.where || item.where !== n.property || testCondition(initial, item.operator, item.matches)))) {
        for (const form of design.layers) {
          if (form.type !== 'modal' || form.source !== n.source || form.writeMode !== 'create' ||
              entries([form]).some(({ item }) => item.writeField === n.property)) continue;
          findings.push({ id: form.id, path: form.label, key: 'initialState',
            cell: { table: table.id, field: state.id, row: -1 },
            message: (initial ? 'New records start with ' + state.name + ' set to “' + initial + '”' :
              'New records start with a blank ' + state.name) + '. Set a new row default in Data so “' +
              n.label + '” can start from ' + parts(n.matches).join(' or ') + '.' });
        }
      }
      const queue = byId.get(String(n.reviewQueue));
      if (queue?.type === 'collection') {
        const waiting = text(n.setValue);
        // A second predicate copied onto the queue is evaluated *after*
        // the request has changed the record's state.
        const accepts = (item: Layer) =>
          item.source === n.source && item.where === n.property && testCondition(waiting, item.operator, item.matches) &&
          (!item.andWhere || (item.andWhere === n.property
            ? testCondition(waiting, item.andOperator, item.andMatches)
            : !!n.routeAction && (item.id === n.approvalAction || item.id === n.routeAction) ||
              (item.andWhere === n.andWhere && (item.andOperator ?? 'is') === (n.andOperator ?? 'is') &&
                parts(n.andMatches).every(v => parts(item.andMatches).includes(v)))));
        const decisions = entries([queue]).map((entry) => entry.item)
          .filter((action) => action.type === 'record-action' && action.effect === 'set' &&
            action.scope === 'row' && action.property === n.property && accepts(action));
        if (n.reasonAction) {
          const required = decisions.find(d => d.id === n.reasonAction);
          if (!required || !decisions.some(d => d.id === n.approvalAction))
            report('reviewQueue', 'Put both decisions in this queue and match the request conditions.');
          else if (!all.some(({ item, parents }) => item.type === 'collection' && item.scenario !== 'empty' &&
            item.source === required.historyTable && item.relation === required.historyParent &&
            item.parentKey === rowIdentity.id && parents[0]?.source === n.source))
            report('reviewQueue', 'Show the linked decision history on the record details screen.');
        }
        const outcomes = new Set(decisions.map((action) => text(action.setValue)).filter(Boolean));
        const review = all.find((e) => e.item === queue)?.parents[0];
        const reachable = (design.roles ?? [{ id: '' }]).some((role) => {
          const visible = (item: Layer) => !item.availableTo || item.availableTo === role.id;
          const seen = new Set([design.layers[0]!.id]);
          for (const screen of seen) for (const { page, entry, target } of navigation) {
            const next = pages.get(target);
            const link = entry.item;
            if (link.type === 'button' && link.state !== 'enabled') continue;
            if (page.id === screen && next && visible(link) && visible(next)) seen.add(target);
          }
          return review && seen.has(review.id) && new Set(decisions.filter(visible).map((d) => d.setValue)).size >= 2;
        });
        if (n.effect !== 'set' || n.scope !== 'row' || !waiting || !accepts(queue))
          report('reviewQueue', 'The request must enter the approval queue. Check the new value and both filters.');
        else if (queue.scenario === 'empty')
          report('reviewQueue', 'The approval queue always shows its empty state. Set the collection to Ready to see requests.');
        else if (outcomes.has(waiting) || outcomes.size < 2)
          report('reviewQueue', 'The approval queue needs two different decisions for the waiting state.');
        else if (!reachable)
          report('reviewQueue', 'Give a reviewer a route from the first screen to the queue and both decisions.');
        else if (n.checkOverlap) {
          const approval = decisions.find((action) => action.id === n.approvalAction);
          if (!approval) report('approvalAction', 'Choose the action that approves the request in the queue.');
          else if (n.statusField !== n.property || !parts(n.reserved).includes(text(approval.setValue)))
            report('reserved', 'Check the request state field and include the approved state in occupied values.');
        }
      }
    }
    if (n.scope === 'selected' && !selectable.has(n.source))
      report(
        'scope',
        'Add a Select many collection for ' + table.name + ' or change which rows this acts on.',
      );
    if (n.scope === 'row') {
      const host = [...e.parents].reverse().find((p) => p.type === 'collection' || p.repeat) ?? page;
      if ((host.source || host.repeat) !== n.source)
        report('source', 'Use the table that supplies the current row or change which rows this acts on.');
    }
    if (['set', 'exclusive'].includes(String(n.effect)) && !n.property)
      report('property', 'Choose the field this action updates.');
    if (n.effect === 'exclusive' && n.scope !== 'row')
      report('scope', 'Choose one needs a single current row.');
    if (n.limitField && !numeric(n.ceiling))
      report('ceiling', 'Enter a numeric maximum or remove the total check.');
    if (n.checkOverlap) {
      if (n.effect === 'set' && n.property === n.statusField && !parts(n.reserved).includes(text(n.setValue)))
        report('reserved', 'Include the new state in occupied values so overlapping records stay blocked.');
      const missing = ['dayField', 'startField', 'endField', 'statusField'].find((k) => !n[k]);
      if (missing)
        report(missing, 'Choose the day, start, end and status fields to check overlapping intervals.');
      else if (n.startField === n.endField)
        report('endField', 'The start and end must use different fields.');
      else if (!text(n.reserved)) report('reserved', 'Enter the values that occupy an interval.');
      else {
        const group = String(n.overlapGroup || '');
        const from = String(n.startField), to = String(n.endField), day = String(n.dayField);
        const start = table.fields.find((f) => f.id === from), end = table.fields.find((f) => f.id === to);
        for (const [row, r] of table.rows.entries()) {
          if (!inScope(n, r) && !parts(n.reserved).includes(text(r[String(n.statusField)]))) continue;
          const a = localHour(start, r[from]), b = localHour(end, r[to]);
          const field = [group, day].find((k) => k && !text(r[k])) ||
            (!Number.isFinite(a) ? from : !Number.isFinite(b) || a >= b ? to : '');
          if (field) {
            report('checkOverlap', 'Check the interval and group in row ' + (row + 1) + ' of ' + table.name + '.',
              { table: table.id, row, field });
            break;
          }
        }
      }
    }
    if (n.effect === 'set' && n.scope === 'row' && n.pair !== 'none') {
      const missing = ['pairField', 'pairName', 'pairWrite'].find((k) => !n[k]);
      if (missing)
        report(missing, 'Choose the related rows, a unique label and a field for the saved choice.');
      else if (n.pairWrite === n.property)
        report('pairWrite', 'Save the related choice in a separate field from the update.');
      else {
        const labels = new Set<string>();
        for (const [row, record] of table.rows.entries()) {
          if (!parts(n.pairValue).includes(text(record[String(n.pairField)]))) continue;
          const label = text(record[String(n.pairName)]);
          if (!label || labels.has(label)) {
            report(
              'pairName',
              'Give each eligible choice a unique, nonempty label. Check row ' + (row + 1) + '.',
              { table: table.id, field: String(n.pairName), row },
            );
            break;
          }
          labels.add(label);
        }
      }
    }
  }
  if (design.layers[0]?.type === 'split') return findings;
  const reached = new Set<string>();
  if (design.layers.length) reached.add(design.layers[0]!.id);
  for (const page of reached) for (const id of links.get(page) ?? []) reached.add(id);
  for (const page of design.layers)
    if (!reached.has(page.id))
      findings.push({
        id: page.id,
        key: '',
        path: page.label,
        standalone: true,
        message:
          'No path from ' +
          design.layers[0]!.label +
          '. Link a control to this screen if it belongs in the flow.',
      });
  return findings;
}
