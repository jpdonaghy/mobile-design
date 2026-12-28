// A guided edit proposes regular layers and connections. Only Apply changes
// the editor's document. A later edit never depends on how they were added.
import { layer, recordForm, type Layer } from './catalog.ts';
import { canInsert, entries, screenLimit, type Design } from './model.ts';
import { screenIndex } from './screen-guide.ts';

export type Task = 'list' | 'detail' | 'create' | 'edit' | 'change' | 'approval';

export function contextFor(design: Design) {
  const all = entries(design.layers);
  const selected = all.find((e) => e.item.id === design.selected)!;
  const path = [...selected.parents, selected.item];
  const page = path[0]!;
  const list = path.find((n) => n.type === 'collection');
  const tables = design.tables.filter((t) => t.fields.length);
  const source = tables.find((t) => t.id === page.source);
  const origin = all.find((e) => e.item.type === 'collection' && e.item.interaction === 'open' &&
    e.item.target === page.id && e.item.source === page.source && e.parents[0]?.type === 'board');
  const tasks: Task[] = [];
  if (list && list.interaction === 'none' && !list.target && tables.some((t) => t.id === list.source))
    tasks.push('detail');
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

export function proposal(current: Design, task: Task, data: FormData, id: () => string) {
  const design = structuredClone(current);
  const { page, list, origin, tables, tasks, source } = contextFor(design);
  if (!tasks.includes(task)) throw Error('Select the screen or collection again.');
  const value = (key: string) => String(data.get(key) ?? '').trim();
  const required = (key: string) => {
    if (!value(key)) throw Error('Fill in the required fields.');
    return value(key);
  };
  const table = task === 'list' || task === 'create' ? tables.find((t) => t.id === value('table'))
    : task === 'detail' ? tables.find((t) => t.id === list?.source) : source;
  if (!table) throw Error('Choose a table with fields.');
  const label = required('label');
  const fields = table.fields.filter((f) => data.getAll('fields').includes(f.id));
  const column = (key: string) => {
    const field = table.fields.find((f) => f.id === value(key));
    if (!field) throw Error('Choose a field from ' + table.name + '.');
    return field.id;
  };
  function append(parent: Layer, item: Layer) {
    const dest = entries(design.layers).find((e) => e.item === parent);
    if (!dest || !canInsert(design, dest, item)) throw Error('This layer cannot fit here. Check the screen and its layer limit.');
    const children = parent.children!;
    children.splice(parent.type === 'board' ? screenIndex(parent, item) : children.length, 0, item);
    return item;
  }
  function screen(next: Layer) {
    if (entries([next]).length > screenLimit) throw Error('Choose fewer fields for this screen.');
    design.layers.push(next);
    return next;
  }
  const rows = (title: string) => [
    layer('text', id(), { column: title, style: 'strong' }),
    ...fields.filter((f) => f.id !== title).map((f) => layer('text', id(), { column: f.id, muted: true })),
  ];
  if (task === 'list') {
    const title = column('title');
    const children = rows(title);
    if (data.has('search')) children.unshift(layer('filters', id(), { searchField: title }));
    design.selected = append(page, layer('collection', id(), {
      label, source: table.id, nameColumn: title, empty: value('empty'), noMatch: value('noMatch'),
    }, children)).id;
  } else if (task === 'detail' && list) {
    const title = column('title');
    const detail = screen(layer('full-page', id(), {
      label, title: label, source: table.id, titleColumn: title, record: table.rows.length ? '1' : '',
    }, fields.filter((f) => f.id !== title).map((f) =>
      layer('definition-row', id(), { label: f.name, column: f.id, value: '', wrapValue: f.type === 'text' }))));
    Object.assign(list, { interaction: 'open', target: detail.id, beside: data.has('beside') });
    design.selected = detail.id;
  } else if (task === 'edit' || task === 'create') {
    if (!fields.length || fields.some((f) => f.type === 'date')) throw Error('Choose a text or number field to enter.');
    const form = screen(recordForm(id()));
    Object.assign(form, { label, source: table.id, writeMode: task, toast: required('toast') });
    if (task === 'edit') {
      form.titleColumn = page.titleColumn || '';
      form.subtitleColumn = page.subtitleColumn || '';
    }
    const step = form.children![0]!.children![0]!;
    step.ask = label;
    for (const f of fields) {
      const question = layer('question', id(), {
        label: f.name, kind: f.type, writeField: f.id, required: data.has('required'),
        multiline: f.type === 'text' && data.has('multiline'),
      });
      const dest = entries(design.layers).find((e) => e.item === step)!;
      if (!canInsert(design, dest, question)) throw Error('Choose fewer form fields.');
      step.children!.splice(step.children!.length - 1, 0, question);
    }
    append(page, layer('button', id(), { label, target: form.id }));
    design.selected = form.id;
  } else {
    const property = column('property');
    const matches = required('matches'), setValue = required('setValue');
    const from = matches.split('|').map((v) => v.trim());
    if (!table.fields.some((f) => f.id === property && f.type === 'text')) throw Error('Choose a text field for the state.');
    if (from.includes(setValue) || setValue.includes('|')) throw Error('Choose a different single result value.');
    const action = layer('record-action', id(), {
      label, source: table.id, property, where: property, matches, setValue,
      andWhere: value('andWhere') ? column('andWhere') : '',
      andMatches: value('andWhere') ? required('andMatches') : '',
      toast: required('toast'), response: value('response') || 'instant',
      confirm: value('confirm'), undoable: data.has('undoable'),
    });
    if (data.has('overlap')) {
      const start = column('startField'), end = column('endField');
      if (start === end || [start,end].some((key) => table.fields.find((f) => f.id === key)?.type !== 'number'))
        throw Error('Choose two different number fields for start and end.');
      const occupied = required('reserved').split('|').map((v) => v.trim());
      const needed = task === 'approval' ? [setValue, required('approve')] : [setValue];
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
      const decision = (name: string, result: string, variant: string) =>
        layer('record-action', id(), {
          label: name, source: table.id, property, where: property, matches: setValue, setValue: result,
          andWhere: String(action.andWhere), andMatches: String(action.andMatches), variant,
          confirm: name + '?', toast: result, undoable: false,
        });
      const queue = required('queue');
      const inbox = screen(layer('full-page', id(), { label: queue, title: queue }, [
        layer('collection', id(), {
          label: queue, source: table.id, where: property, matches: setValue,
          andWhere: String(action.andWhere), andMatches: String(action.andMatches), empty: 'No requests waiting.',
        }, [...rows(column('title')), decision('Approve', yes, 'primary'), decision('Decline', no, 'ghost')]),
      ]));
      append(origin.parents[0]!, layer('button', id(), { label: queue, target: inbox.id }));
    }
  }
  return design;
}
