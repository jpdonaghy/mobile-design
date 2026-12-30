import { relatedFields } from './calculations.ts';
import { contextFor, proposal, type Task } from './journey.ts';
import { entries, recordLinks, rowIdentity, type Design, type Table } from './model.ts';
import type { Layer } from './catalog.ts';
import { listDraft } from './table-setup.ts';
import { stateSuggestions } from './states.ts';
import { comparisons } from './predicates.ts';

const names: Record<Task, string> = {
  list: 'Show a list', detail: 'Open details', create: 'Create a record',
  edit: 'Edit a record', change: 'Change a value', approval: 'Request approval',
};

type Choice = { id: string; name: string };
function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, type: K, text = '') {
  const node = document.createElement(type);
  node.textContent = text;
  parent.append(node);
  return node;
}
function pick(parent: HTMLElement, name: string, label: string, options: Choice[], initial?: string) {
  const select = add(add(parent, 'label', label), 'select');
  select.name = name;
  for (const option of options) select.add(new Option(option.name, option.id));
  if (initial && options.some((o) => o.id === initial)) select.value = initial;
  return select;
}
function searchScope(parent: HTMLElement, existing: boolean) {
  const scopes = [{ id: 'title', name: 'Title field' }, { id: 'all', name: 'All fields' }];
  if (existing) scopes.push({ id: '', name: 'No search' });
  pick(parent, 'search', 'Search in', scopes);
}
function check(parent: HTMLElement, name: string, label: string, checked = false, value = 'yes') {
  // Give consecutive options one shared stack so the form gap falls between groups.
  let group = parent;
  if (!(parent instanceof HTMLFieldSetElement)) {
    const last = parent.lastElementChild;
    group = last instanceof HTMLElement && last.classList.contains('pg-check-group') ? last : add(parent, 'div');
    group.classList.add('pg-check-group');
  }
  const box = add(add(group, 'label'), 'input');
  box.type = 'checkbox';
  box.name = name;
  box.checked = checked;
  box.value = value;
  box.after(label);
  return box;
}
function text(parent: HTMLElement, name: string, label: string, initial = '', required = true) {
  const input = add(add(parent, 'label', label), 'input');
  input.name = name;
  input.required = required;
  input.maxLength = 160;
  input.value = initial;
  return input;
}
function fieldList(parent: HTMLElement, table: Table, form: boolean, all: boolean, defaults: string[] = []) {
  const group = add(parent, 'fieldset');
  group.className = 'pg-flow-fields';
  add(group, 'legend', form ? 'Fields to enter' : 'Fields to show below the title');
  for (const f of table.fields) {
    check(group, 'fields', f.name, all || defaults.includes(f.id), f.id);
  }
  if (form && !group.querySelector('input')) add(group, 'p', 'Add an editable field in Data first.');
}
function conditionalQuestion(parent: HTMLElement, table: Table) {
  if (table.fields.length < 2) return;
  const enabled = check(parent, 'conditional', 'Require a field conditionally');
  const group = add(parent, 'fieldset');
  add(group, 'legend', 'Conditional answer');
  add(group, 'p', 'Hidden answers save as blank.');
  const target = pick(group, 'conditionalField', 'Field to require', []);
  const trigger = pick(group, 'conditionalOn', 'When answer to', []);
  target.required = trigger.required = true;
  const operand = text(group, 'conditionalMatches', 'Answer matches');
  const sync = () => {
    group.disabled = group.hidden = !enabled.checked;
    if (!enabled.checked) return;
    const selected = new Set([...parent.querySelectorAll<HTMLInputElement>('[name=fields]:checked:not(:disabled)')].map(input => input.value));
    for (const select of [target, trigger]) {
      const old = select.value;
      const choices = table.fields.filter(f => selected.has(f.id) && (select !== trigger || f.id !== target.value));
      select.replaceChildren(new Option('Choose a field…', ''), ...choices.map(f => new Option(f.name, f.id)));
      if (choices.some(f => f.id === old)) select.value = old;
    }
    stateSuggestions(operand, table.fields.find(f => f.id === trigger.value));
  };
  // The parent is reused when the table changes. Keep listeners on the
  // current controls so detached fields do not follow the new table.
  for (const control of parent.querySelectorAll('[name=fields], [name=relation], [name=related]'))
    control.addEventListener('change', sync);
  enabled.onchange = target.onchange = trigger.onchange = sync;
  sync();
}

function comparison(parent: HTMLElement, table: Table, field: HTMLSelectElement, name: string, label: string) {
  const operator = pick(parent, name, label, []);
  const sync = () => {
    const choices = comparisons(table.fields.find(f => f.id === field.value));
    operator.replaceChildren(...Object.entries(choices).map(([id, name]) => new Option(name, id)));
    if (name === 'routeOperator' && choices.gt) operator.value = 'gt';
    operator.disabled = operator.parentElement!.hidden = !field.value;
  };
  field.addEventListener('change', sync);
  sync();
}
function interval(parent: HTMLElement, table: Table) {
  const enabled = check(parent, 'overlap', 'Block overlapping intervals');
  const box = add(parent, 'fieldset');
  box.disabled = box.hidden = true;
  enabled.onchange = () => { box.disabled = box.hidden = !enabled.checked; };
  add(box, 'legend', 'Availability');
  const bounds = table.fields.filter((f) => f.type === 'number' || f.type === 'time');
  add(box, 'p', 'Same day only. Adjacent times are allowed. Separate values with |.');
  if (bounds.length < 2) add(box, 'p', 'Add start and end fields in Data first.');
  pick(box, 'dayField', 'Day', table.fields, table.fields.find((f) => f.type === 'date')?.id);
  pick(box, 'overlapGroup', 'Only within the same', [{ id: '', name: 'All records' }, ...table.fields]);
  pick(box, 'startField', 'Start', bounds);
  pick(box, 'endField', 'End', bounds, bounds[1]?.id);
  text(box, 'reserved', 'Occupied values');
  text(box, 'overlapLabel', 'Show status as when blocked (optional)', 'Unavailable', false);
  add(box, 'p', 'This label only changes Preview.');
  text(box, 'blocked', 'When unavailable', 'This time is taken. Choose another time.');
}
function formConditions(parent: HTMLElement, table: Table) {
  const group = parent instanceof HTMLFieldSetElement ? parent : add(parent, 'fieldset');
  if (group !== parent) add(group, 'legend', 'Access to this form');
  const field = pick(group, 'allowField', 'Only allow when', [{ id: '', name: 'Always' }, ...table.fields]);
  comparison(group, table, field, 'allowOperator', 'Comparison');
  const matches = text(group, 'allowMatches', 'Matches (use | with Is or Is not)');
  const sync = () => {
    matches.disabled = matches.parentElement!.hidden = !field.value;
    stateSuggestions(matches, table.fields.find((f) => f.id === field.value));
  };
  field.onchange = sync;
  sync();
}
function relatedOptions(body: HTMLElement, source: Table, page: Layer, child?: Table) {
  const match = child && entries([page]).find(({ item }) =>
    item.type === 'collection' && item.source === child.id && item.relation && item.parentKey)?.item;
  const enabled = child && check(body, 'related', 'Link to current record in ' + source.name, !!match);
  const box = add(body, 'fieldset');
  add(box, 'legend', 'Parent record · ' + source.name);
  add(box, 'p', 'Record ID links each entry to its parent automatically.');
  const keys = (table: Table) => table.fields.filter((f) => !f.states && !f.timeRange);
  const relation = child && pick(box, 'relation', 'Save parent key in',
    [{ id: '', name: 'Choose a field' }, ...keys(child)], String(match?.relation ?? ''));
  if (child) pick(box, 'parentKey', 'Parent key', [rowIdentity, ...keys(source)], String(match?.parentKey ?? ''));
  const fields = source.fields.filter((f) => f.type === 'text' && !f.timeRange);
  const property = pick(box, 'parentProperty', 'Also update parent field', [
    { id: '', name: 'Leave parent unchanged' }, ...fields,
  ]);
  const value = text(box, 'parentValue', 'New parent value');
  const sync = () => {
    box.disabled = box.hidden = !!enabled && !enabled.checked;
    for (const input of body.querySelectorAll<HTMLInputElement>('[name=fields]')) {
      input.disabled = input.parentElement!.hidden = !box.disabled && input.value === relation?.value;
    }
    value.disabled = value.parentElement!.hidden = !property.value;
    if (property.value && !box.disabled) body.querySelector<HTMLInputElement>('[name=required]')!.checked = true;
    stateSuggestions(value, fields.find((f) => f.id === property.value));
  };
  formConditions(box, source);
  if (enabled) enabled.onchange = sync;
  if (relation) relation.onchange = sync;
  property.onchange = sync;
  sync();
}
function transition(parent: HTMLElement, table: Table, approval: boolean, roles: Choice[]) {
  const fields = table.fields;
  const status = fields.filter((f) => f.type === 'text');
  if (!status.length) add(parent, 'p', 'Add a text field in Data for the current state first.');
  const property = pick(parent, 'property', 'Field to update', status, status.find((f) => /^status$/i.test(f.name))?.id ??
    status.find((f) => f.states)?.id);
  // A control named "matches" hides the form's native Element.matches().
  text(parent, 'whenMatches', 'Only when it matches').placeholder = 'Use | for alternatives';
  const initialValue = approval && text(parent, 'initialValue', 'Initial value for new records', '', false);
  if (approval) add(parent, 'p', 'Applies to new records without this field.');
  const conditions = add(parent, 'fieldset');
  add(conditions, 'legend', 'Additional condition');
  const second = pick(conditions, 'andWhere', 'And where', [{ id: '', name: 'No second condition' }, ...fields]);
  comparison(conditions, table, second, 'andOperator', 'Second comparison');
  const extra = text(conditions, 'andMatches', 'Also matches (use | with Is or Is not)');
  extra.disabled = extra.parentElement!.hidden = true;
  second.onchange = () => {
    extra.disabled = extra.parentElement!.hidden = !second.value;
    stateSuggestions(extra, fields.find((f) => f.id === second.value));
  };
  // A single result must be a declared state when the field has a dictionary.
  function outcome(key: string, label: string, initial: string, container = parent) {
    const group = add(container, 'div');
    return (field?: Table['fields'][number]) => {
      const prior = group.querySelector<HTMLInputElement | HTMLSelectElement>('input, select')?.value || initial;
      group.replaceChildren();
      if (!field?.states) return text(group, key, label, prior);
      const choices = field.states.map((s) => ({ id: s.name, name: s.name }));
      const select = pick(group, key, label, [{ id: '', name: 'Choose a state…' }, ...choices], prior);
      select.required = true;
    };
  }
  const outcomes = [outcome('setValue', approval ? 'Waiting value' : 'New value', approval ? 'Pending' : '')];
  text(parent, 'confirm', 'Confirmation question (optional)', '', false);
  text(parent, 'toast', 'Success message', approval ? 'Request sent' : 'Updated');
  pick(parent, 'response', 'Simulate', [
    { id: 'instant', name: 'Immediate' }, { id: 'slow', name: 'Delay' },
    { id: 'fail', name: 'Fail once' }, { id: 'offline', name: 'Offline once' },
  ]);
  if (!approval) check(parent, 'undoable', 'Offer Undo');
  interval(parent, table);
  const selectors: HTMLSelectElement[] = [];
  if (approval) {
    text(parent, 'queue', 'Review button and screen', 'Review requests');
    outcomes.push(outcome('approve', 'Value after approval', 'Approved'),
      outcome('decline', 'Value after refusal', 'Declined'));
    const requireReason = check(parent, 'requireReason', 'Require a reason for declining');
    const history = add(parent, 'fieldset');
    history.disabled = history.hidden = true;
    requireReason.onchange = () => { history.disabled = history.hidden = !requireReason.checked; };
    add(history, 'legend', 'Decision history');
    add(history, 'p', 'Record each decision in the detail view.');
    text(history, 'reasonLabel', 'Reason label', 'Reason').maxLength = 100;
    text(history, 'historyName', 'History table', 'Decision history').maxLength = 80;
    const staged = check(parent, 'staged', 'Add a second approval');
    if (roles.length < 3) {
      staged.disabled = true;
      add(parent, 'p', 'Set up three Preview roles in Data for a requester and two reviewers.');
    } else {
      const notice = add(parent, 'p', 'Clear “And where” before adding a second approval.');
      notice.hidden = true;
      second.addEventListener('change', () => {
        staged.disabled = !!second.value;
        notice.hidden = !second.value;
      });
    }
    const stage = add(parent, 'fieldset');
    stage.disabled = stage.hidden = true;
    add(stage, 'legend', 'Second approval');
    add(stage, 'p', 'Forward matching records only. Either reviewer can return a record.');
    pick(stage, 'secondReviewer', 'Second reviewer', [{ id: '', name: 'Choose a role…' }, ...roles]).required = true;
    text(stage, 'secondQueue', 'Second review screen', 'Second review');
    outcomes.push(outcome('secondWaiting', 'Second waiting value', 'Awaiting second review', stage));
    const routeField = pick(stage, 'routeField', 'Second approval when',
      [{ id: '', name: 'Choose a field…' }, ...fields], fields.find(f => f.type === 'number')?.id);
    selectors.push(second, routeField);
    routeField.required = true;
    comparison(stage, table, routeField, 'routeOperator', 'Comparison');
    const operand = text(stage, 'routeValue', 'Compare with');
    routeField.onchange = () => stateSuggestions(operand, fields.find(f => f.id === routeField.value));
    text(stage, 'routeLabel', 'Forward button', 'Forward for approval');
    let previousReason = false;
    staged.onchange = () => {
      stage.disabled = stage.hidden = !staged.checked;
      conditions.hidden = conditions.disabled = staged.checked;
      if (staged.checked) previousReason = requireReason.checked;
      requireReason.checked = staged.checked || previousReason;
      requireReason.disabled = staged.checked;
      history.disabled = history.hidden = !requireReason.checked;
    };
    const wording = add(parent, 'details');
    add(wording, 'summary', 'Review buttons and empty message');
    const labels = add(wording, 'div');
    text(labels, 'approveLabel', 'Approval button', 'Approve');
    text(labels, 'declineLabel', 'Refusal button', 'Decline');
    text(labels, 'empty', 'Empty message', 'No requests waiting.');
  }
  const sync = () => {
    const field = fields.find((f) => f.id === property.value);
    if (initialValue) {
      initialValue.value = field?.defaultValue ?? '';
      initialValue.placeholder = 'Keep current default';
      stateSuggestions(initialValue, field);
    }
    for (const select of selectors) {
      for (const option of select.options) option.disabled = !!option.value && option.value === property.value;
      if (select.value && select.value === property.value) {
        select.value = '';
        if (select === second) extra.value = '';
        select.dispatchEvent(new Event('change'));
      }
    }
    for (const render of outcomes) render(field);
    for (const key of ['whenMatches', 'reserved']) {
      const control = parent.querySelector<HTMLInputElement>('input[name="' + key + '"]');
      if (control) stateSuggestions(control, field);
    }
  };
  property.onchange = sync;
  sync();
}

// Read only the controls in this draft. Applying the flow still goes through proposal().
function flowPath(form: HTMLFormElement, task: Task, screen: string, source?: string) {
  const path = form.querySelector<HTMLOListElement>('[data-flow-path]')!;
  const icons = form.querySelector<HTMLTemplateElement>('[data-flow-icons]')!.content;
  const field = (key: string) => form.querySelector<HTMLInputElement | HTMLSelectElement>('[name="' + key + '"]');
  const value = (key: string) => {
    const el = field(key);
    if (!el || el.matches(':disabled')) return '';
    return el instanceof HTMLSelectElement ? el.selectedOptions[0]?.textContent ?? '' : el.value.trim();
  };
  const enabled = (key: string) => field(key)?.matches(':checked:not(:disabled)');
  const step = (icon: string, name: string, detail: string) => {
    const row = add(path, 'li');
    row.append(icons.querySelector('[data-kind=' + icon + ']')!.cloneNode(true));
    add(row, 'strong', name);
    if (detail) add(row, 'span', detail);
  };
  path.replaceChildren();
  const label = value('label') || names[task];
  const table = value('tableName') || value('table') || source || 'New table';
  if (task === 'list') {
    step('data', table, 'Data');
    step('layers', value('label') || 'List', screen);
  } else if (task === 'detail') {
    step('data', source || screen, 'Selected record');
    step('layers', label, enabled('beside') ? 'Side by side on wide screens' : 'Details');
  } else if (task === 'approval') {
    step('design', value('availableTo') || screen, label);
    step('flow', value('reviewer') || 'Review', value('queue'));
    if (enabled('staged')) {
      const rule = [value('routeField'), value('routeOperator').toLowerCase(), value('routeValue') || '…'].join(' ');
      step('flow', value('secondReviewer') || 'Second review', rule);
    }
    step('check', 'Outcomes', [value('approve'), value('decline')].filter(Boolean).join(' / '));
  } else if (task === 'change') {
    step('design', label, value('availableTo') || screen);
    step('data', value('property'), value('setValue'));
  } else {
    step('design', label, value('availableTo') || screen);
    if (enabled('conditional')) {
      step('flow', value('conditionalField'), value('conditionalOn') + ' = ' + (value('conditionalMatches') || '…'));
    }
    step('data', table, task === 'edit' ? 'Update record' : 'New record');
  }
}

export function showJourney(
  dialog: HTMLDialogElement, current: Design, id: () => string,
  apply: (design: Design) => void, setup: (draft: { table: Table; design: Design }) => void,
  allowRoles: boolean,
) {
  const target = current.selected;
  const { page, list, tasks, source, tables, origin } = contextFor(current, target);
  const content = (table: Table) => {
    const links = recordLinks(entries(current.layers), table);
    return { ...table, fields: table.fields.filter((f) => !links.has(f.id)) };
  };
  if (!tasks.length) return;
  const form = dialog.querySelector('form')!;
  const task = form.querySelector('select')!;
  const options = form.querySelector<HTMLElement>('[data-journey-options]')!;
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const status = form.querySelector('footer small')!;
  const close = () => dialog.close();
  dialog.querySelector('button')!.onclick = close;
  form.querySelector('button')!.onclick = close;
  task.replaceChildren(...tasks.map((t) => new Option(names[t], t)));
  const preview = () => flowPath(form, task.value as Task, page.label, tables.find(t => t.id === list?.source)?.name ?? source?.name);
  form.oninput = preview;
  form.onchange = preview;
  // Keep each task and its table choices for this dialog session. Detach
  // inactive controls so they keep listeners but cannot validate or submit.
  function keepDrafts(select: HTMLSelectElement, host: HTMLElement, render: () => void) {
    const drafts = new Map<string, { controls: ChildNode[]; submit: string }>();
    let visible = select.value;
    select.onchange = () => {
      drafts.set(visible, { controls: [...host.childNodes], submit: submit.textContent ?? '' });
      visible = select.value;
      options.scrollTop = 0;
      status.textContent = '';
      const draft = drafts.get(visible);
      host.replaceChildren(...(draft?.controls ?? []));
      if (draft) submit.textContent = draft.submit;
      else render();
    };
    render();
  }
  function draw() {
    const kind = task.value as Task;
    const choose = kind === 'list' || kind === 'create';
    const inputs = kind === 'create' || kind === 'edit';
    const choices = kind === 'list' ? [...tables, { id: '', name: 'New table…' }]
      : source ? [...tables, { id: '@related', name: 'New related table…' }] : tables;
    const picker = choose ? pick(options, 'table', 'Table', choices, String(list?.source || '')) : null;
    const body = add(options, 'div');
    function update() {
      const raw = picker ? tables.find((t) => t.id === picker.value)
        : kind === 'detail' ? tables.find((t) => t.id === list?.source) : source;
      const table = raw && content(raw);
      const roles = [{ id: '', name: 'All preview roles' }, ...(current.roles ?? [])];
      submit.textContent = table ? 'Apply' : 'Set up in Data';
      if (kind === 'create' && source && picker?.value === '@related') {
        submit.textContent = 'Apply';
        add(body, 'p', 'Add a related list and entry form.');
        text(body, 'tableName', 'Table name');
        text(body, 'fieldName', 'Field name');
        text(body, 'empty', 'Empty message', 'No records yet.', false);
        text(body, 'label', 'Button label', 'Add record');
        if (current.roles?.length) pick(body, 'availableTo', 'Available to', roles);
        check(body, 'required', 'Require answers', true);
        check(body, 'multiline', 'Allow multiple lines of text', true);
        relatedOptions(body, content(source), page);
        text(body, 'toast', 'Success message', 'Saved');
        return;
      }
      if (!table) {
        searchScope(body, false);
        add(body, 'p', 'Name your fields and add example records in Data.');
        return;
      }
      if (allowRoles && !current.roles?.length && kind === 'approval')
        add(body, 'p', 'Everyone can review. Choose Preview roles in Data to limit access.');
      const initial = { list: table.name, detail: 'Details', edit: 'Edit', create: 'Add record', change: '', approval: 'Request approval' };
      text(body, 'label', kind === 'list' ? 'List name' : kind === 'detail' ? 'Screen name' : 'Button label', initial[kind]);
      if (current.roles?.length && !['list', 'detail'].includes(kind)) {
        if (kind === 'approval') {
          // Keep All as a deliberate choice. Role order has no workflow meaning.
          for (const [key, label] of [['availableTo', 'Who can request'], ['reviewer', 'Who can review']] as const) {
            const role = pick(body, key, label, roles);
            role.prepend(new Option('Choose a role…', '', true, true));
            role.required = true;
          }
        } else pick(body, 'availableTo', 'Available to', roles);
      }
      if (kind === 'change' || kind === 'approval') {
        const related = relatedFields(current, table);
        if (related.length) pick(body, 'requireRelated', 'Require related records', [
          { id: '', name: 'No requirement' }, ...related,
        ]);
        transition(body, table, kind === 'approval', current.roles ?? []);
      }
      if (inputs) {
        const writable = { ...table, fields: table.fields.filter(f => !f.derived) };
        fieldList(body, writable, true, false);
        check(body, 'required', 'Require answers');
        check(body, 'multiline', 'Allow multiple lines of text');
        if (kind === 'edit') formConditions(body, table);
        if (kind === 'create' && source && source !== raw) relatedOptions(body, content(source), page, raw);
        conditionalQuestion(body, writable);
        text(body, 'toast', 'Success message', 'Saved');
      } else if (kind !== 'change') {
        const title = pick(body, 'title', 'Title field', table.fields, String(list?.nameColumn || origin?.item.nameColumn || ''));
        const shown = kind === 'approval'
          ? origin?.item.children?.filter((n) => n.type === 'text').map((n) => String(n.column)) : [];
        fieldList(body, table, false, kind === 'detail', shown);
        const syncTitle = () => {
          for (const box of body.querySelectorAll<HTMLInputElement>('[name=fields]'))
            box.parentElement!.hidden = box.disabled = box.value === title.value;
        };
        syncTitle();
        title.onchange = syncTitle;
      }
      if (kind === 'detail' && page.type === 'board') check(body, 'beside', 'Show details beside the list on wide screens');
      if (kind === 'list') {
        searchScope(body, true);
        text(body, 'empty', 'Empty message', 'No records yet.');
        text(body, 'noMatch', 'No search results', 'No matches. Try another search.');
      }
    }
    if (picker) keepDrafts(picker, body, update);
    else update();
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (data.has('whenMatches')) data.set('matches', String(data.get('whenMatches')));
    if (task.value === 'list' && !data.get('table')) {
      const draft = listDraft(current, id, target, data.get('search') === 'all');
      if (!draft) return void (status.textContent = 'Make room for a list on this screen first.');
      close();
      return setup(draft);
    }
    let next: Design;
    try {
      next = proposal(current, task.value as Task, data, id, target);
    } catch (error) {
      status.textContent = (error as Error).message;
      return;
    }
    close();
    apply(next);
  };
  options.replaceChildren();
  status.textContent = '';
  keepDrafts(task, options, draw);
  preview();
  dialog.showModal();
  options.scrollTop = 0;
}
