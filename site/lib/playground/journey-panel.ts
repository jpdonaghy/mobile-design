import { contextFor, proposal, type Task } from './journey.ts';
import type { Design, Table } from './model.ts';
import { listDraft } from './table-setup.ts';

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
function check(parent: HTMLElement, name: string, label: string, checked = false, value = 'yes') {
  const box = add(add(parent, 'label'), 'input');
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
function fieldList(parent: HTMLElement, table: Table, form: boolean, all: boolean) {
  const group = add(parent, 'fieldset');
  add(group, 'legend', form ? 'Fields to enter' : 'Fields to show below the title');
  for (const f of table.fields) {
    if (form && f.type === 'date') continue;
    check(group, 'fields', f.name, all, f.id);
  }
  if (form && !group.querySelector('input')) add(group, 'p', 'Add a text or number field in Data first.');
}
function interval(parent: HTMLElement, table: Table) {
  const enabled = check(parent, 'overlap', 'Block overlapping intervals');
  const box = add(parent, 'fieldset');
  box.disabled = box.hidden = true;
  enabled.onchange = () => { box.disabled = box.hidden = !enabled.checked; };
  add(box, 'legend', 'Availability');
  const numbers = table.fields.filter((f) => f.type === 'number');
  add(box, 'p', 'Use two number fields for the same day. Times can touch. Separate occupied values with |.');
  if (numbers.length < 2) add(box, 'p', 'Add start and end numbers in Data first.');
  pick(box, 'dayField', 'Day', table.fields, table.fields.find((f) => f.type === 'date')?.id);
  pick(box, 'overlapGroup', 'Only within the same', [{ id: '', name: 'All records' }, ...table.fields]);
  pick(box, 'startField', 'Start', numbers);
  pick(box, 'endField', 'End', numbers, numbers[1]?.id);
  text(box, 'reserved', 'Occupied values');
  text(box, 'overlapLabel', 'Show status as when blocked (optional)', 'Unavailable', false);
  add(box, 'p', 'This label replaces the displayed status in Preview. The saved value stays the same.');
  text(box, 'blocked', 'When unavailable', 'This time is taken. Choose another time.');
}
function transition(parent: HTMLElement, table: Table, approval: boolean) {
  const fields = table.fields;
  const status = fields.filter((f) => f.type === 'text');
  if (!status.length) add(parent, 'p', 'Add a text field in Data for the current state first.');
  pick(parent, 'property', 'Field to update', status, status.find((f) => /^status$/i.test(f.name))?.id);
  text(parent, 'matches', 'Only when it matches (use | for alternatives)');
  const second = pick(parent, 'andWhere', 'And where', [{ id: '', name: 'No second condition' }, ...fields]);
  const extra = text(parent, 'andMatches', 'Also matches (use | for alternatives)');
  extra.disabled = extra.parentElement!.hidden = true;
  second.onchange = () => { extra.disabled = extra.parentElement!.hidden = !second.value; };
  text(parent, 'setValue', approval ? 'Waiting value' : 'New value', approval ? 'Pending' : '');
  text(parent, 'confirm', 'Confirmation question (optional)', '', false);
  text(parent, 'toast', 'Success message', approval ? 'Request sent' : 'Updated');
  pick(parent, 'response', 'Simulate', [
    { id: 'instant', name: 'Immediate' }, { id: 'slow', name: 'Delay' },
    { id: 'fail', name: 'Fail once' }, { id: 'offline', name: 'Offline once' },
  ]);
  if (!approval) check(parent, 'undoable', 'Offer Undo');
  interval(parent, table);
  if (approval) {
    add(parent, 'p', 'The review button opens a list of waiting records from the original screen. Both decisions run in the same Preview session.');
    text(parent, 'queue', 'Review button and screen', 'Review requests');
    text(parent, 'approve', 'Value after approval', 'Approved');
    text(parent, 'decline', 'Value after refusal', 'Declined');
  }
}

export function showJourney(
  dialog: HTMLDialogElement, current: Design, id: () => string,
  apply: (design: Design) => void, setup: (draft: { table: Table; design: Design }) => void,
) {
  const { page, list, tasks, source, tables, origin } = contextFor(current);
  if (!tasks.length) return;
  const form = dialog.querySelector('form')!;
  const task = form.querySelector('select')!;
  const options = form.querySelector<HTMLElement>('[data-journey-options]')!;
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const status = form.querySelector('small')!;
  const close = () => dialog.close();
  dialog.querySelector('button')!.onclick = close;
  form.querySelector('button')!.onclick = close;
  task.replaceChildren(...tasks.map((t) => new Option(names[t], t)));
  function draw() {
    options.replaceChildren();
    status.textContent = '';
    const kind = task.value as Task;
    const choose = kind === 'list' || kind === 'create';
    const inputs = kind === 'create' || kind === 'edit';
    const picker = choose ? pick(options, 'table', 'Table', kind === 'list'
      ? [...tables, { id: '', name: 'New table…' }] : tables, String(list?.source || '')) : null;
    const body = add(options, 'div');
    function update() {
      status.textContent = '';
      body.replaceChildren();
      const table = picker ? tables.find((t) => t.id === picker.value)
        : kind === 'detail' ? tables.find((t) => t.id === list?.source) : source;
      submit.textContent = table ? 'Apply' : 'Set up in Data';
      if (!table) {
        add(body, 'p', 'Start a searchable list. Rename Name, Detail and Status, add fields and enter your records in Data. Apply there, then choose Build a flow on the list to open details.');
        return;
      }
      const help = {
        list: 'Add a collection to “' + page.label + '”. Select it and use Build a flow again to open details.',
        detail: 'Connect “' + list?.label + '” to a new screen for the chosen row. Build a flow there to add forms and actions.',
        create: 'Add a button and a form that saves a new row. Other fields use their defaults from Data.',
        edit: 'Add a button and a form that edits the current row. Closing without saving discards the changes.',
        change: 'Add a button that changes the current row. It only appears for the values you choose.',
        approval: 'Add a request action here and a review button on “' + origin?.parents[0]?.label + '”.',
      };
      add(body, 'p', help[kind]);
      const initial = { list: table.name, detail: 'Details', edit: 'Edit', create: 'Add record', change: '', approval: 'Request approval' };
      text(body, 'label', kind === 'list' ? 'List name' : kind === 'detail' ? 'Screen name' : 'Button label', initial[kind]);
      if (kind === 'change' || kind === 'approval') transition(body, table, kind === 'approval');
      if (inputs) {
        fieldList(body, table, true, false);
        check(body, 'required', 'Require answers');
        check(body, 'multiline', 'Allow multiple lines of text');
        text(body, 'toast', 'Success message', 'Saved');
      } else if (kind !== 'change') {
        const title = pick(body, 'title', 'Title field', table.fields, String(list?.nameColumn || origin?.item.nameColumn || ''));
        fieldList(body, table, false, kind === 'detail');
        const syncTitle = () => {
          for (const box of body.querySelectorAll<HTMLInputElement>('[name=fields]'))
            box.parentElement!.hidden = box.disabled = box.value === title.value;
        };
        syncTitle();
        title.onchange = syncTitle;
      }
      if (kind === 'detail') check(body, 'beside', 'Show details beside the list on wide screens');
      if (kind === 'list') {
        check(body, 'search', 'Search by title', true);
        text(body, 'empty', 'Empty message', 'No records yet.');
        text(body, 'noMatch', 'No search results', 'No matches. Try another search.');
      }
    }
    if (picker) picker.onchange = update;
    update();
  }
  task.onchange = draw;
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (task.value === 'list' && !data.get('table')) {
      const draft = listDraft(current, id);
      if (!draft) return void (status.textContent = 'Make room for a list on this screen first.');
      close();
      return setup(draft);
    }
    let next: Design;
    try {
      next = proposal(current, task.value as Task, data, id);
    } catch (error) {
      status.textContent = (error as Error).message;
      return;
    }
    close();
    apply(next);
  };
  draw();
  dialog.showModal();
}
