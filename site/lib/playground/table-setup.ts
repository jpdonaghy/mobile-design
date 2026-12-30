import { layer, type Layer } from './catalog.ts';
import { placeInDraft, targetEntry } from './operations.ts';
import { canInsert, entries, screenSize, screenLimit, type Design, type Entry, type Field, type Table } from './model.ts';

// Generated quantities and adjacent dates need context even when they
// have identical values. The ordinary Text prefix stays editable.
export function labelListValue(item: Layer, field: Field, shown: Field[], dollars = field.money) {
  if (field.type === 'number' || (field.type === 'date' && shown.some(f => f !== field && f.type === 'date')))
    item.prefix = field.name + ' ';
  if (dollars) item.format = 'usd';
  return item;
}

// The three-column starter creates its layers before Data asks for
// field types. Apply the same labels once, when the designer accepts it.
export function labelNewList(design: Design, source: string) {
  const table = design.tables.find(t => t.id === source);
  if (!table) return;
  for (const { item } of entries(design.layers)) {
    if (item.type !== 'collection' || item.source !== source) continue;
    const values = item.children?.filter(n => n.type === 'text') ?? [];
    const shown = table.fields.filter(f => values.some(n => n.column === f.id));
    for (const text of values) {
      const field = shown.find(f => f.id === text.column);
      if (field) labelListValue(text, field, shown);
    }
  }
}

// The screen guide and Build a flow must agree about an existing detail.
export function canAddDetail(list: Layer, tables: Table[]) {
  return list.type === 'collection' && list.interaction === 'none' && list.presentation !== 'names' &&
    !list.target && tables.some(t => t.id === list.source && t.fields.length);
}

// Start with the component's data contract. The draft lives only in Data
// until Apply, so cancelling creates neither bindings nor an undo entry.
export function setupFor(design: Design, entry: Entry) {
  const n = entry.item;
  if (n.source) return;
  if (n.type === 'collection' && !n.children?.length && screenSize(entry) + 4 <= screenLimit)
    return 'List records';
  if (n.type === 'sequence-rail' && !n.firstValue && !n.secondValue) return 'Date ranges';
  if (n.type === 'timeline' && !n.children?.length && canInsert(design, entry, timelineEntry(() => 'candidate')))
    return 'Timeline entries';
}

function timelineEntry(id: () => string, title = '', subtitle = '') {
  return layer('timeline-entry', id(), {}, [
    layer('entry-title', id(), { column: title }),
    layer('entry-subtitle', id(), { column: subtitle }),
  ]);
}

// Named resources let a later edit target a freshly created list in the same batch.
type ListIds = { collection: string; table: string; title: string; detail: string; status: string };

export function tableDraft(current: Design, id: () => string, target = current.selected, searchAll = false, ids?: ListIds) {
  const design = structuredClone(current);
  const entry = targetEntry(design, target);
  const name = setupFor(design, entry);
  if (!name) return;
  design.selected = target;
  const taken = new Set(design.tables.map((t) => t.name.trim().toLowerCase()));
  const table: Table = { id: ids?.table ?? id(), name, fields: [], rows: [{}] };
  for (let i = 2; taken.has(table.name.toLowerCase()); i++) table.name = name + ' ' + i;
  const item = entry.item;
  item.source = table.id;
  if (item.type === 'collection') {
    const title = ids?.title ?? id(), detail = ids?.detail ?? id(), status = ids?.status ?? id();
    table.fields = [
      { id: title, name: 'Name', type: 'text' },
      { id: detail, name: 'Detail', type: 'text' },
      { id: status, name: 'Status', type: 'text' },
    ];
    item.nameColumn = title;
    for (const child of [
      layer('filters', id(), { searchField: searchAll ? '' : title }),
      layer('text', id(), { column: title, style: 'strong' }),
      layer('text', id(), { column: detail, muted: true, showWith: detail }),
      layer('badge', id(), { column: status, showWith: status, tone: 'neutral' }),
    ]) placeInDraft(design, target, child);
  } else if (item.type === 'timeline') {
    const date = id(), title = id(), subtitle = id();
    table.fields = [
      { id: date, name: 'Date', type: 'date' },
      { id: title, name: 'Title', type: 'text' },
      { id: subtitle, name: 'Subtitle', type: 'text' },
    ];
    item.date = date;
    placeInDraft(design, target, timelineEntry(id, title, subtitle));
  } else {
    const caption = id(), from = id(), through = id();
    table.fields = [
      { id: caption, name: 'Caption', type: 'text' },
      { id: from, name: 'From', type: 'date' },
      { id: through, name: 'Through', type: 'date' },
    ];
    item.caption = caption;
    item.dateFrom = from;
    item.dateTo = through;
    item.record = '1';
  }
  design.tables.push(table);
  return { design, table };
}

export function listDraft(current: Design, id: () => string, target = current.selected, searchAll = false, ids?: ListIds) {
  const selected = targetEntry(current, target);
  if (selected.item.type === 'collection' && setupFor(current, selected)) return tableDraft(current, id, target, searchAll, ids);
  const page = selected.parents[0] ?? selected.item;
  const list = layer('collection', ids?.collection ?? id());
  if (!canInsert(current, targetEntry(current, page.id), list)) return;
  const draft = { ...current, layers: structuredClone(current.layers) };
  placeInDraft(draft, page.id, list, 'guided');
  return tableDraft(draft, id, list.id, searchAll, ids);
}
