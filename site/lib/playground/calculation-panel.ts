import { relatedFields, dollarFields } from './calculations.ts';
import type { Calculation, Design, Field, Table } from './model.ts';

export function editCalculation(dialog: HTMLDialogElement, design: Design, parent: Table, id: () => string, done: (f: Field) => void, field?: Field) {
  const form = dialog.querySelector('form')!;
  const select = (key: string) => form.elements.namedItem(key) as HTMLSelectElement;
  const name = form.elements.namedItem('title') as HTMLInputElement;
  const link = select('link'), kind = select('kind'), amount = select('amount'), capacity = select('capacity');
  const hint = form.querySelector('[data-calculation-hint]')!;
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const choices = relatedFields(design, parent);
  const d = field?.derived;
  const dollars = dollarFields(design);
  submit.textContent = field ? 'Apply' : 'Add calculation';
  name.value = field?.name ?? '';
  link.replaceChildren(...choices.map(c => new Option(c.name, c.id)));
  if (d) link.value = d.table + '/' + d.relation;
  kind.value = d?.kind ?? 'count';
  function update() {
    const source = choices.find(c => c.id === link.value);
    const fields = (table?: Table) => table?.fields.filter(f => !f.derived && f.type === 'number') ?? [];
    function options(box: HTMLSelectElement, enabled: boolean, columns: Field[], selected?: string) {
      box.parentElement!.hidden = !enabled;
      box.disabled = !enabled;
      box.replaceChildren(...columns.map(f => new Option(f.name, f.id)));
      if (selected && columns.some(f => f.id === selected)) box.value = selected;
      return enabled && !columns.length;
    }
    const missingAmount = options(amount, kind.value === 'sum', fields(source?.table), d?.field);
    const missingCapacity = options(capacity, kind.value === 'remaining', fields(parent).filter(f => !dollars.has(f)), d?.capacity);
    hint.textContent = missingAmount ? 'Add a number or dollar field to ' + source?.table.name + '.' :
      missingCapacity ? 'Add a whole number field to ' + parent.name + ' for capacity.' :
      kind.value === 'remaining' ? 'Subtract the linked count from capacity. Choose this field under Capacity on the link to stop new records at zero.' :
      'Each row in ' + parent.name + ' uses only its own linked records.';
    submit.disabled = !source || missingAmount || missingCapacity;
  }
  link.onchange = kind.onchange = update;
  for (const close of dialog.querySelectorAll<HTMLButtonElement>('[type=button]')) close.onclick = () => dialog.close();
  form.onsubmit = e => {
    e.preventDefault();
    const source = choices.find(c => c.id === link.value);
    if (!source || !name.value.trim() || submit.disabled) return;
    const column: Field = field ?? { id: id(), type: 'number', name: '' };
    column.name = name.value.trim();
    column.derived = {
      kind: kind.value as Calculation['kind'], table: source.table.id, relation: source.field.id,
      ...(kind.value === 'sum' && { field: amount.value }),
      ...(kind.value === 'remaining' && { capacity: capacity.value }),
    };
    if (!field) parent.fields.push(column);
    dialog.close();
    done(column);
  };
  update();
  dialog.showModal();
  name.select();
}

export function fieldRules(th: HTMLElement, table: Table, f: Field, parent: Table | undefined,
    draw: () => void, validate: () => void) {
  function select(label: string, options: Field[], value: string | undefined, run: (value: string) => void) {
    const box = document.createElement('select');
    box.ariaLabel = box.title = label;
    box.add(new Option(label + '…', ''));
    for (const option of options) box.add(new Option(option.name, option.id));
    box.value = value ?? '';
    box.onchange = () => { run(box.value); draw(); };
    th.append(box);
  }
  const dates = table.fields.filter(c => c !== f && c.type === 'date');
  if (f.type === 'date' && (dates.length || f.notBefore))
    select('Not before', dates, f.notBefore, value => {
      if (value) f.notBefore = value;
      else delete f.notBefore;
    });
  if (!parent) return;
  const rule = f.parentRule ?? { table: parent.id };
  function commit() {
    if (rule.where || rule.capacity) f.parentRule = rule;
    else delete f.parentRule;
  }
  const states = parent.fields.filter(c => c.type === 'text' && !c.timeRange);
  if (states.length || rule.where)
    select('Allow changes when', states, rule.where, value => {
      if (value) { rule.where = value; rule.matches = ''; }
      else { delete rule.where; delete rule.matches; }
      commit();
    });
  if (rule.where) {
    const input = document.createElement('input');
    input.ariaLabel = 'Allowed values';
    input.title = 'Separate values with |';
    input.placeholder = 'Allowed values · separate with |';
    input.value = rule.matches ?? '';
    input.oninput = () => { rule.matches = input.value; validate(); };
    th.append(input);
  }
  const limits = parent.fields.filter(c => c.derived?.kind === 'remaining' &&
    c.derived.table === table.id && c.derived.relation === f.id);
  if (limits.length || rule.capacity)
    select('Capacity', limits, rule.capacity, value => {
      if (value) rule.capacity = value;
      else delete rule.capacity;
      commit();
    });
}
