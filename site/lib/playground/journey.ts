import { canAddDetail, labelListValue } from './table-setup.ts';
import { dollarFields, relatedFields } from './calculations.ts';
import { conflictingConditions, requireStates } from './states.ts';
// A guided edit proposes regular layers and connections. Only Apply changes
// the editor's document. A later edit never depends on how they were added.
import { components, layer, recordForm, type Layer } from './catalog.ts';
import { cellIssue, entries, recordLinks, rowIdentity, screenLimit, type Design, type Field, type Table } from './model.ts';
import { placeInDraft, screenInDraft, targetEntry } from './operations.ts';
import { conditionError, opposite } from './predicates.ts';

export type Task = 'list' | 'detail' | 'create' | 'edit' | 'change' | 'approval';
export const secondReviewFields = ['secondReviewer', 'secondQueue', 'secondWaiting', 'routeField', 'routeOperator', 'routeValue'];

export function contextFor(design: Design, target = design.selected) {
  const all = entries(design.layers);
  const selected = targetEntry(design, target);
  const path = [...selected.parents, selected.item];
  const page = path[0]!;
  const list = path.find((n) => n.type === 'collection');
  const tables = design.tables.filter((t) => t.fields.length);
  const source = tables.find((t) => t.id === page.source);
  const origin = all.find((e) => e.item.type === 'collection' && e.item.interaction === 'open' &&
    e.item.target === page.id && e.item.source === page.source && e.parents[0]?.type === 'board');
  const tasks: Task[] = [];
  if (list && canAddDetail(list, tables)) tasks.push('detail');
  if (source) {
    tasks.push('edit', 'change');
    if (origin) tasks.push('approval');
  }
  if (page.type === 'board' || page.type === 'full-page') {
    if (tables.length) tasks.push('create');
    tasks.push('list');
  } else tasks.length = 0;
  return { page, list, origin, tables, tasks, source };
}

// Form controls adapt to the same plain values used by the design model.
// An omitted checkbox is false. The particular visible layer is a UI choice.
export function proposal(current: Design, task: Task, data: FormData, id: () => string, target = current.selected) {
  const options: Record<string, string> = {};
  for (const [key, value] of data) if (key !== 'fields') options[key] = String(value);
  return buildFlow(current, target, task, { ...options, fields: data.getAll('fields').map(String) }, id);
}

type FlowOptions = { fields?: string[]; [key: string]: string | string[] | boolean | undefined };
export function buildFlow(current: Design, target: string, task: Task, data: FlowOptions, id: () => string, rootId?: string) {
  const design = structuredClone(current);
  const { page, list, origin, tables, tasks, source } = contextFor(design, target);
  if (!tasks.includes(task)) throw Error('Select the screen or collection again.');
  const value = (key: string) => {
    const input = data[key];
    return typeof input === 'string' ? input.trim() : '';
  };
  const access = (key = 'availableTo'): Record<string, string> => {
    const role = value(key);
    if (!role) return {};
    if (!design.roles?.some((r) => r.id === role)) throw Error('Choose an available preview role.');
    return { availableTo: role };
  };
  const required = (key: string) => {
    if (!value(key)) throw Error('Fill in the required fields.');
    return value(key);
  };
  const money = dollarFields(design);
  const comparison = (key: string, field: Field, matches: string) => {
    const operator = value(key) || 'is';
    const error = conditionError(money.has(field) ? { ...field, money: true } : field, operator, matches);
    if (error) throw Error(error);
    requireStates(field, matches);
    return operator;
  };
  const newChild = task === 'create' && value('table') === '@related';
  function createChildTable(): Table {
    const name = required('tableName'), field = required('fieldName');
    if (design.tables.some((t) => t.name.trim().toLowerCase() === name.toLowerCase()))
      throw Error('Give the new table a unique name.');
    const child: Table = { id: id(), name, fields: [
      { id: id(), name: field, type: 'text' },
      { id: id(), name: field.toLowerCase() === 'parent record' ? 'Record link' : 'Parent record', type: 'text' },
    ], rows: [] };
    design.tables.push(child);
    return child;
  }
  const table = newChild ? createChildTable()
    : task === 'list' || task === 'create' ? tables.find((t) => t.id === value('table'))
    : task === 'detail' ? tables.find((t) => t.id === list?.source) : source;
  if (!table) throw Error('Choose a table with fields.');
  const label = required('label');
  const fields = newChild ? [table.fields[0]!] : table.fields.filter((f) => data.fields?.includes(f.id));
  if (!newChild && fields.length !== (data.fields?.length ?? 0))
    throw Error('Choose fields from ' + table.name + '.');
  const links = recordLinks(entries(design.layers), table);
  if (fields.some((f) => links.has(f.id))) throw Error('The parent key is filled in automatically.');
  const column = (key: string) => {
    const field = table.fields.find((f) => f.id === value(key));
    if (!field || (key !== 'relation' && links.has(field.id))) throw Error('Choose a field from ' + table.name + '.');
    return field.id;
  };
  function append(parent: Layer, item: Layer) {
    return placeInDraft(design, parent.id, item, 'guided');
  }
  function rows(title: string) {
    const shown = [table!.fields.find(f => f.id === title)!, ...fields.filter(f => f.id !== title)];
    return shown.map((field, index) => labelListValue(layer('text', id(), {
      column: field.id, ...(index ? { muted: true } : { style: 'strong' }),
    }), field, shown, money.has(field)));
  }
  if (task === 'list') {
    const title = column('title');
    const children = rows(title);
    if (data.search) children.unshift(layer('filters', id(), { searchField: data.search === 'all' ? '' : title }));
    design.selected = append(page, layer('collection', rootId ?? id(), {
      label, source: table.id, nameColumn: title, empty: value('empty'), noMatch: value('noMatch'),
    }, children)).id;
  } else if (task === 'detail' && list) {
    if (data.beside && page.type !== 'board') throw Error('Choose a list on a main screen to show details beside it.');
    const title = column('title');
    const detail = screenInDraft(design, layer('full-page', rootId ?? id(), {
      label, title: label, source: table.id, titleColumn: title, record: table.rows.length ? '1' : '',
    }, fields.filter((f) => f.id !== title).map((f) =>
      layer('definition-row', id(), { label: f.name, column: f.id, value: '', wrapValue: f.type === 'text' }))));
    Object.assign(list, { interaction: 'open', target: detail.id, beside: !!data.beside });
    design.selected = detail.id;
  } else if (task === 'edit' || task === 'create') {
    if (fields.some(f => f.derived)) throw Error('Calculated fields are read-only.');
    if (!fields.length) throw Error('Choose at least one field to enter.');
    const form = screenInDraft(design, recordForm(rootId ?? id()));
    Object.assign(form, { label, source: table.id, writeMode: task, toast: required('toast'), ...access() });
    if (task === 'create' && (newChild || data.related)) {
      if (!source || source === table) throw Error('Choose a separate table for the related records.');
      const parentKey = newChild ? rowIdentity.id : required('parentKey');
      const relation = newChild ? table.fields[1]!.id : column('relation');
      const kind = parentKey === rowIdentity.id ? 'text' :
        source.fields.find((f) => f.id === parentKey && !f.states && !f.timeRange)?.type;
      if (!kind || !table.fields.some((f) => f.id === relation && f.type === kind && !f.states && !f.timeRange))
        throw Error('Choose matching types for the parent link. Record ID needs a text field.');
      if (fields.some((f) => f.id === relation)) throw Error('The parent key is filled in automatically.');
      if (parentKey === rowIdentity.id) source.rowIds ??= source.rows.map(() => id());
      Object.assign(form, { parentSource: source.id, parentKey, relation });
      if (!entries([page]).some(({ item }) => item.type === 'collection' &&
          item.source === table.id && item.relation === relation)) {
        const column = fields[0]!.id;
        append(page, layer('collection', id(), {
          label: table.name, source: table.id, relation, parentKey, nameColumn: column,
          listHeading: table.name, empty: value('empty'),
        }, rows(column)));
      }
      if (value('parentProperty')) {
        const field = source.fields.find((f) => f.id === value('parentProperty') && f.type === 'text' && !f.timeRange);
        if (!field || field.id === parentKey) throw Error('Update a different field from the parent key.');
        if (!data.required) throw Error('Require answers before updating the parent record.');
        form.parentProperty = field.id;
        form.parentValue = required('parentValue');
        if (form.parentValue.includes('|')) throw Error('Choose a single new value for the parent.');
        requireStates(field, form.parentValue);
      }
    }
    if (task === 'edit' || form.parentSource) {
      form.titleColumn = page.titleColumn || '';
      form.subtitleColumn = page.subtitleColumn || '';
    }
    if (value('allowField')) {
      const guard = source?.fields.find((f) => f.id === value('allowField'));
      if (!guard || (task !== 'edit' && !form.parentSource))
        throw Error('Choose a field on the current record.');
      form.where = guard.id;
      form.matches = required('allowMatches');
      form.operator = comparison('allowOperator', guard, form.matches);
    }
    const step = form.children![0]!.children![0]!;
    step.ask = label;
    // A question can only depend on an earlier answer in this form. Put
    // the dependent question just after its answer if the table puts it first.
    const conditional = value('conditionalField');
    if (data.conditional || conditional || data.conditionalOn || data.conditionalMatches) {
      const target = fields.find(f => f.id === conditional);
      const trigger = fields.find(f => f.id === value('conditionalOn'));
      if (!target || !trigger || trigger === target)
        throw Error('Choose two different fields from Fields to enter.');
      const answer = required('conditionalMatches');
      const issue = cellIssue(trigger, answer);
      if (issue) throw Error('Answer matches needs ' + issue + '.');
      if (fields.indexOf(target) < fields.indexOf(trigger)) {
        fields.splice(fields.indexOf(target), 1);
        fields.splice(fields.indexOf(trigger) + 1, 0, target);
      }
    }
    let triggerId = '';
    for (const f of fields) {
      const question = layer('question', id(), {
        label: f.name, kind: f.type, writeField: f.id, required: !!data.required,
        multiline: f.type === 'text' && !!data.multiline,
      });
      if (money.has(f)) question.format = 'usd';
      if (f.states) Object.assign(question, {
        kind: 'choices', options: f.states.map((s) => s.name).join('|'), multiline: false,
      });
      if (f.id === value('conditionalOn')) triggerId = question.id;
      if (f.id === conditional) Object.assign(question, {
        showIf: triggerId, equals: value('conditionalMatches'), required: true,
      });
      if (entries([form]).length >= screenLimit) throw Error('Choose fewer form fields.');
      placeInDraft(design, step.id, question);
    }
    append(page, layer('button', id(), { label, target: form.id }));
    design.selected = form.id;
  } else {
    const property = column('property');
    if (task === 'approval' && value('andWhere') === property)
      throw Error('Use a different field for the second condition. The request changes this field.');
    const matches = required('matches'), setValue = required('setValue');
    const from = matches.split('|').map((v) => v.trim());
    if (!table.fields.some((f) => f.id === property && f.type === 'text')) throw Error('Choose a text field for the state.');
    if (from.includes(setValue) || setValue.includes('|')) throw Error('Choose a different single result value.');
    const field = table.fields.find((f) => f.id === property)!;
    requireStates(field, matches, setValue);
    if (task === 'approval') requireStates(field, required('approve'), required('decline'));
    if (data.overlap) requireStates(field, required('reserved'));
    const response = value('response') || 'instant';
    if (!Object.hasOwn(components['record-action']!.props.find((p) => p.key === 'response')!.choices!, response))
      throw Error('Choose an available response.');
    const andWhere = value('andWhere') ? column('andWhere') : '';
    const andMatches = andWhere ? required('andMatches') : '';
    const andOperator = andWhere ? comparison('andOperator', table.fields.find(f => f.id === andWhere)!, andMatches) : 'is';
    const condition = { andWhere, andOperator, andMatches };
    const action = layer('record-action', rootId ?? id(), {
      label, source: table.id, property, where: property, matches, setValue,
      ...access(),
      ...condition,
      toast: required('toast'), response,
      confirm: value('confirm'), undoable: !!data.undoable,
    });
    if (value('requireRelated')) {
      const related = relatedFields(design, table).find(c => c.id === value('requireRelated'));
      if (!related) throw Error('Choose records linked to ' + table.name + '.');
      action.countTable = related.table.id;
      action.countRelation = related.field.id;
    }
    if (conflictingConditions(action))
      throw Error('No record can match both conditions. Use | for alternatives or choose another field.');
    if (data.overlap) {
      const start = column('startField'), end = column('endField');
      if (start === end || [start, end].some((key) =>
        !table.fields.some((f) => f.id === key && ['number', 'time'].includes(f.type))))
        throw Error('Choose two different number or time fields for start and end.');
      const occupied = required('reserved').split('|').map((v) => v.trim());
      const needed = task === 'approval' ? [setValue, required('approve')] : [setValue];
      if (value('secondWaiting')) needed.push(value('secondWaiting'));
      if (!needed.every((v) => occupied.includes(v)))
        throw Error('Include ' + needed.join(' and ') + ' in Occupied values.');
      Object.assign(action, {
        checkOverlap: true, dayField: column('dayField'), startField: start, endField: end,
        statusField: property, reserved: required('reserved'), blocked: required('blocked'),
        overlapLabel: value('overlapLabel'),
        overlapGroup: value('overlapGroup') ? column('overlapGroup') : '',
      });
    }
    design.selected = append(page, action).id;
    if (task === 'approval' && origin) {
      const yes = required('approve'), no = required('decline');
      if (new Set([yes, no, setValue]).size !== 3 || [yes,no].some((v) => v.includes('|')))
        throw Error('Pending and both results need distinct single values.');
      const decision = (name: string, result: string, variant: string, second = false) =>
        layer('record-action', id(), {
          label: name, source: table.id, property, where: property, variant,
          matches: second ? required('secondWaiting') : setValue, setValue: result,
          ...access(second ? 'secondReviewer' : 'reviewer'), ...condition,
          confirm: name + '?', toast: result, undoable: false,
        });
      const queue = required('queue'), title = column('title');
      const accept = value('approveLabel') || 'Approve', reject = value('declineLabel') || 'Decline';
      if (accept.toLowerCase() === reject.toLowerCase()) throw Error('Give each decision a different button label.');
      const approve = decision(accept, yes, 'primary');
      // Retain generated IDs for replay of existing proposal commands.
      const inboxId = id(), listId = id(), columns = rows(title);
      const decline = decision(reject, no, 'ghost');
      const staged = data.staged || data.routeLabel || secondReviewFields.some(key => data[key] !== undefined);
      const secondReview = () => {
        if (andWhere) throw Error('Clear And where before adding a second approval.');
        if (!value('reasonLabel')) throw Error('Require a reason for declining to save both reviews in the same history.');
        if (!value('routeOperator')) throw Error('Choose a comparison for the second approval.');
        const roles = [required('availableTo'), required('reviewer'), required('secondReviewer')];
        if (new Set(roles).size !== 3) throw Error('Choose a different role for the requester and each reviewer.');
        const waiting = required('secondWaiting');
        if ([setValue, yes, no, ...from].includes(waiting) || waiting.includes('|'))
          throw Error('Give the second review its own waiting value.');
        requireStates(field, waiting);
        const name = required('secondQueue');
        if (name.toLowerCase() === queue.toLowerCase()) throw Error('Give each review screen a different name.');
        const routeLabel = value('routeLabel') || 'Forward for approval';
        if ([accept, reject].some(label => label.toLowerCase() === routeLabel.toLowerCase()))
          throw Error('Give the forward button a different label from both decisions.');
        const route = column('routeField'), operand = required('routeValue');
        if (route === property) throw Error('Choose another field for the second approval condition.');
        if (operand.includes('|')) throw Error('Compare with a single value.');
        const operator = comparison('routeOperator', table.fields.find(f => f.id === route)!, operand);
        const forward = decision(routeLabel, waiting, 'primary');
        // The first review always permits a return. Its two affirmative
        // actions are complementary, including the threshold itself.
        Object.assign(approve, { andWhere: route, andOperator: opposite(operator), andMatches: operand });
        Object.assign(forward, { andWhere: route, andOperator: operator, andMatches: operand });
        action.routeAction = forward.id;
        const approveNext = decision(accept, yes, 'primary', true);
        const declineNext = decision(reject, no, 'ghost', true);
        forward.approvalAction = approveNext.id;
        forward.reasonAction = declineNext.id;
        return { name, forward, approveNext, declineNext };
      };
      const next = staged ? secondReview() : undefined;
      const initial = value('initialValue');
      if (initial && initial !== field.defaultValue) {
        if (initial.includes('|') || !from.includes(initial))
          throw Error('Choose one of the values that allows a new record to request approval.');
        requireStates(field, initial);
        field.defaultValue = initial;
      }
      if (data.reasonLabel !== undefined || data.historyName !== undefined) {
        const reason = required('reasonLabel'), name = value('historyName') || 'Decision history';
        if (reason.length > 100 || name.length > 80 || /[\r\n]/.test(reason + name))
          throw Error('Use a single line, up to 100 characters for the reason label and 80 for the table name.');
        if (design.tables.some(t => t.name.trim().toLowerCase() === name.toLowerCase()))
          throw Error('Give the history table a unique name.');
        if (design.roles?.length && (!action.availableTo || !decline.availableTo || action.availableTo === decline.availableTo))
          throw Error('Choose different roles for requesting and reviewing this decision.');
        // History is ordinary related data. A status change and its answer
        // share one write, even if two records have the same title.
        const history: Table = { id: id(), name, rows: [], rowIds: [], fields: [
          { id: id(), name: 'Decision', type: 'text' },
          { id: id(), name: 'Reason', type: 'text' },
          { id: id(), name: 'Parent record', type: 'text' },
        ] };
        const historyResult = history.fields[0]!.id, historyReason = history.fields[1]!.id;
        const historyParent = history.fields[2]!.id;
        const actor: Field | undefined = next && { id: id(), name: 'Reviewer', type: 'text' };
        if (actor) history.fields.push(actor);
        design.tables.push(history);
        table.rowIds ??= table.rows.map(() => id());
        const outcomes = [approve, decline];
        if (next) {
          outcomes.push(next.forward, next.approveNext, next.declineNext);
          next.declineNext.reasonLabel = reason;
        }
        for (const outcome of outcomes)
          Object.assign(outcome, { historyTable: history.id, historyParent, historyResult, historyReason,
            ...(actor && { historyActor: actor.id }) });
        decline.reasonLabel = reason;
        action.reasonAction = decline.id;
        action.approvalAction = approve.id;
        append(page, layer('collection', id(), {
          label: name, source: history.id, relation: historyParent, parentKey: rowIdentity.id,
          nameColumn: historyResult, listHeading: name, empty: 'No decisions yet.',
        }, [
          layer('text', id(), { column: historyResult, style: 'strong' }),
          ...(actor ? [layer('text', id(), { column: actor.id, muted: true })] : []),
          layer('text', id(), { column: historyReason, showWith: historyReason, muted: true }),
        ]));
      }
      const addQueue = (request: Layer, name: string, reviewer: string, screenId: string, collectionId: string, children: Layer[]) => {
        const inbox = screenInDraft(design, layer('full-page', screenId, { label: name, title: name }, [
          layer('collection', collectionId, {
            label: name, source: table.id, nameColumn: title, where: property, matches: String(request.setValue),
            ...condition, empty: value('empty') || 'No requests waiting.',
          }, children),
        ]));
        request.reviewQueue = collectionId;
        append(origin.parents[0]!, layer('button', id(), { label: name, target: inbox.id, ...access(reviewer) }));
      };
      addQueue(action, queue, 'reviewer', inboxId, listId, [...columns, approve, ...(next ? [next.forward] : []), decline]);
      if (next) addQueue(next.forward, next.name, 'secondReviewer', id(), id(), [...rows(title), next.approveNext, next.declineNext]);
      if (action.checkOverlap) action.approvalAction = approve.id;
    }
  }
  return design;
}
