import { layer } from './catalog.ts';
import { screenIndex } from './screen-guide.ts';
import { canInsert, entries, screenSize, screenLimit, type Design, type Entry, type Table } from './model.ts';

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
  if (item.type === 'collection') {
    const title = id(), detail = id(), status = id();
    table.fields = [
      { id: title, name: 'Name', type: 'text' },
      { id: detail, name: 'Detail', type: 'text' },
      { id: status, name: 'Status', type: 'text' },
    ];
    item.nameColumn = title;
    item.children!.push(
      layer('filters', id(), { searchField: title }),
      layer('text', id(), { column: title, style: 'strong' }),
      layer('text', id(), { column: detail, muted: true, showWith: detail }),
      layer('badge', id(), { column: status, showWith: status, tone: 'neutral' }),
    );
  } else if (item.type === 'timeline') {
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

export function listDraft(current: Design, id: () => string) {
  const layers = structuredClone(current.layers);
  const selected = entries(layers).find((e) => e.item.id === current.selected)!;
  if (selected.item.type === 'collection' && setupFor(current, selected)) return tableDraft(current, id);
  const page = selected.parents[0] ?? selected.item;
  const list = layer('collection', id());
  if (!canInsert(current, { item: page, parents: [], index: layers.indexOf(page) }, list)) return;
  page.children!.splice(screenIndex(page, list), 0, list);
  return tableDraft({ ...current, layers, selected: list.id }, id);
}
