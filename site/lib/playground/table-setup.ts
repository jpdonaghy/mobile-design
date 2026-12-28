import { layer } from './catalog.ts';
import { canInsert, entries, type Design, type Entry, type Table } from './model.ts';

// Start with the component's data contract. The draft lives only in Data
// until Apply, so cancelling creates neither bindings nor an undo entry.
export function setupFor(design: Design, entry: Entry) {
  const n = entry.item;
  if (n.source) return;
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

export function tableDraft(current: Design, id: () => string) {
  const design = structuredClone(current);
  const entry = entries(design.layers).find((e) => e.item.id === design.selected);
  const name = entry && setupFor(design, entry);
  if (!name || !entry) return;
  const taken = new Set(design.tables.map((t) => t.name.trim().toLowerCase()));
  const table: Table = { id: id(), name, fields: [], rows: [{}] };
  for (let i = 2; taken.has(table.name.toLowerCase()); i++) table.name = name + ' ' + i;
  const item = entry.item;
  item.source = table.id;
  if (item.type === 'timeline') {
    const date = id(), title = id(), subtitle = id();
    table.fields = [
      { id: date, name: 'Date', type: 'date' },
      { id: title, name: 'Title', type: 'text' },
      { id: subtitle, name: 'Subtitle', type: 'text' },
    ];
    item.date = date;
    item.children!.push(timelineEntry(id, title, subtitle));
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
