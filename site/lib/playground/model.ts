import type { ReviewPoint } from './points.ts';
import { components, pinned, type Layer } from './catalog.ts';
import { emptyPages, sampleTables, timeOff } from './time-off.ts';

export const decimal = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
export type Calculation = {
  kind: 'count' | 'sum' | 'remaining';
  table: string;
  relation: string;
  field?: string;
  capacity?: string;
};
export type Field = {
  derived?: Calculation;
  money?: boolean;
  notBefore?: string;
  parentRule?: { table: string; where?: string; matches?: string; capacity?: string };
  timeRange?: { start: string; end: string };
  states?: { id: string; name: string }[];
  defaultValue?: string;
  fact?: string;
  reviewed?: string;
  id: string;
  name: string;
  type: 'text' | 'number' | 'date' | 'time';
};
export type Table = {
  rowIds?: string[];
  id: string;
  name: string;
  fields: Field[];
  rows: Record<string, string>[];
};
// Field IDs cannot contain @. This option reads the selected row's own
// identity, even when two records have identical displayed values.
export const rowIdentity = { id: '@row', name: 'Record ID (automatic)' };
export function parentLink({ item, parents }: Entry) {
  if (item.type === 'record-action' && item.historyTable && item.historyParent)
    return { table: item.historyTable, field: item.historyParent, source: item.source };
  if (item.parentKey === rowIdentity.id && item.relation)
    return { table: item.source, field: item.relation, source: item.parentSource || parents[0]?.source };
}
export function recordLinks(nodes: Entry[], table: Table) {
  const links = new Map<string, string>();
  for (const entry of nodes) {
    const link = parentLink(entry);
    if (link?.table === table.id) links.set(String(link.field), String(link.source ?? ''));
  }
  return links;
}
export function newRow(table: Table): Record<string, string> {
  return Object.fromEntries(table.fields.flatMap((f) => (f.defaultValue ? [[f.id, f.defaultValue]] : [])));
}
export function cellIssue(field: Field, raw = '', money = false) {
  const value = raw.trim();
  if (!value) return '';
  if (field.type === 'time' && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))
    return 'a 24-hour time in HH:mm format';
  if (field.states && !field.states.some((state) => state.name === raw)) return 'a state listed in Data → States';
  if (field.type === 'number') {
    if (!decimal.test(value) || !Number.isFinite(Number(value))) return 'a number';
    // Beyond 2^46 a double cannot distinguish adjacent cents.
    if ((money || field.money) && (!/^-?(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(value) || Math.abs(Number(value)) >= 2 ** 46))
      return 'a USD amount accurate to cents';
  }
  if (
    field.type === 'date' &&
    (!/^\d{4}-\d\d-\d\d$/.test(value) ||
      isNaN(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value)
  )
    return 'a date in YYYY-MM-DD format';
  return '';
}
export type Layout = { layers: Layer[]; selected: string };
export type PreviewRole = { id: string; name: string };
export type Design = Layout & { tables: Table[]; alternate?: Layout; points?: ReviewPoint[]; roles?: PreviewRole[] };
export const isSplit = (d: Layout) => d.layers[0]?.type === 'split';
export const layouts = (d: Design) => (d.alternate ? [d, d.alternate] : [d]);
// Both layouts share the same table identities and one undo history.
export function orient(d: Design, duo: boolean): Design {
  if (!d.alternate || isSplit(d) === duo) return d;
  const { layers, selected, tables, alternate } = d;
  const from = selectedScreen(d);
  const to = selectedScreen(alternate);
  // Several phone destinations may use one Duo composition. Preserve the
  // original phone selection when returning from such a shared view.
  let target = to;
  if (duo && from.duo) target = alternate.layers.find((p) => p.id === from.duo) ?? to;
  if (!duo && to.duo !== from.id) target = alternate.layers.find((p) => p.duo === from.id) ?? to;
  return {
    ...d,
    layers: alternate.layers,
    selected: target === to ? alternate.selected : target.id,
    tables,
    alternate: { layers, selected },
  };
}
export function selectedScreen(layout: Layout) {
  return (
    layout.layers.find(
      (page) =>
        page.id === layout.selected || entries([page]).some(({ item }) => item.id === layout.selected),
    ) ?? layout.layers[0]!
  );
}
export const screenLimit = 120;
export const screenSize = (e: Entry) => entries([e.parents[0] ?? e.item]).length;

export const initial = (samples?: string[][][]): Design => ({
  layers: timeOff(),
  selected: 'legend',
  tables: sampleTables(samples),
});
export const empty = (): Design => ({ layers: emptyPages(), selected: 'balances', tables: [] });
export type Entry = { item: Layer; parents: Layer[]; index: number };

export function entries(list: Layer[], parents: Layer[] = []): Entry[] {
  return list.flatMap((item, index) => [
    { item, index, parents },
    ...entries(item.children ?? [], [...parents, item]),
  ]);
}

// Keep page positions and navigation targets stable on the design canvas.
// Only send the active tree and its referenced originals, questions and
// underlays. Preview receives all routes so Flutter can navigate locally.
export function canvasDesign(design: Design, page: Layer): Design {
  const nodes = entries(design.layers);
  if (nodes.length <= screenLimit || isSplit(design)) return design;
  const pages = new Map(nodes.map((e) => [e.item.id, e.parents[0] ?? e.item]));
  const needed = new Set([pages.get(page.id)!]);
  for (const root of needed) {
    for (const { item } of entries([root])) {
      for (const key of ['template', 'answer', 'showIf', 'under', 'input', 'range', 'rail', 'segments']) {
        const other = pages.get(String(item[key] ?? ''));
        if (other) needed.add(other);
      }
    }
  }
  return { ...design, layers: design.layers.map((p) => (needed.has(p) ? p : { ...p, children: [] })) };
}

export function duplicate(item: Layer, id: () => string): Layer {
  const copy = structuredClone(item);
  const children = entries([copy]);
  const ids = new Map(children.map(({ item }) => [item.id, id()]));
  for (const { item } of children) {
    item.id = ids.get(item.id)!;
    for (const key of ['range', 'rail', 'segments', 'nextState', 'showIf', 'answer', 'template', 'input', 'reviewQueue', 'approvalAction', 'reasonAction']) {
      const old = item[key];
      if (typeof old === 'string' && ids.has(old)) item[key] = ids.get(old)!;
    }
  }
  return copy;
}

// Insertion, dragging and saved compositions use the same containment rules.
// A layout inside a card cannot smuggle another card or interactive form into it.
export const isSlot = (n: Layer) => n.type === 'timeline-entry' || n.type.startsWith('entry-');
export const singleton = (item: Layer) =>
  isSlot(item) ||
  [
    'filters',
    'action-stack',
    'fab',
    'slide-confirm',
    'close-action',
    'activity-row',
    'activity-list',
    'list-pane',
    'detail-pane',
    'pane-nav',
    'range-nav',
    'date-list',
    'pane-title',
    'panel-title',
    'empty-state',
    'event-list',
    'sheet-actions',
    'sheet-header',
    'top-nav',
    'sequence-rail',
    'nav-pill',
  ].includes(item.type);
const containers = new Map<string, string[]>();
for (const block of Object.values(components)) {
  for (const type of block.accepts ?? []) {
    if (!containers.has(type)) containers.set(type, []);
    containers.get(type)!.push(block.name);
  }
}
export function accepts(parent: Entry, child: Layer) {
  return !placementProblem(parent, child);
}
export function placementProblem(parent: Entry, child: Layer): string | undefined {
  const { item, parents } = parent;
  if (pinned(child)) return 'This layer has a fixed position.';
  if (item === child || parents.includes(child)) return 'A layer cannot contain itself.';
  if (child.type === 'sequence-rail' && child.pin && item.type !== 'board')
    return 'A pinned rail belongs directly on a screen. Turn off Pin to move it here.';
  if (!components[item.type]!.accepts?.includes(child.type)) {
    if (item.type === 'card' && child.type === 'card')
      return 'Cards cannot nest. Use a Layout to group content inside this card.';
    const allowed = containers.get(child.type);
    const hint = allowed?.length === 1 ? ' Add it inside ' + allowed[0] + ' instead.' : '';
    return components[item.type]!.name + ' cannot contain ' + components[child.type]!.name + '.' + hint;
  }
  if (item.type === 'milestones' && item.children!.length >= 7 && !item.children!.includes(child))
    return 'A milestone list holds up to seven steps.';
  if (
    ['action-stack', 'fab'].includes(child.type) &&
    item.children!.some((c) => c !== child && ['action-stack', 'fab'].includes(c.type))
  )
    return 'Use one action stack or floating button per screen.';
  if (singleton(child) && item.children!.some((c) => c.type === child.type && c !== child))
    return 'This container already has a ' + components[child.type]!.name + '. Edit the existing layer.';
  if (item.type === 'steps' && item.children!.length >= 7 && !item.children!.includes(child))
    return 'A form holds up to seven steps.';
  const path = [...parents, item];
  // Time Off's source adapter owns its date and policy slots.
  if (child.type === 'field-shell' && parents[0]?.adapter !== 'absence')
    return 'Use a Form field for this form.';
  const subtree = entries([child]);
  if (
    path.some((p) => p.type === 'collection' || p.repeat) &&
    subtree.some(({ item: n }) => n.type === 'collection' || n.repeat)
  )
    return 'A repeating row cannot contain another collection or repeat.';
  if (
    path.some((p) => p.type === 'collection') &&
    subtree.some(
      ({ item: n }) =>
        !components.collection!.accepts!.includes(n.type) && !['argument', 'milestone'].includes(n.type),
    )
  )
    return 'This composition contains a layer that cannot repeat inside a collection.';
  if (Math.max(...subtree.map((e) => e.parents.length)) + path.length > 8)
    return 'Move up a level. A screen supports eight nested layers.';
  if (
    path.some((p) => p.type === 'card') &&
    subtree.some((e) => e.item.type !== 'milestone' && !components.card!.accepts!.includes(e.item.type))
  )
    return 'A card can contain only card content, even inside a layout.';
  if (path.some((p) => p.repeat) && subtree.some((e) => e.item.repeat || e.item.type === 'timeline'))
    return 'Place a timeline outside the repeating layout.';
  if (
    item.direction === 'row' &&
    ![
      'layout',
      'badge',
      'shape',
      'text',
      'progress-ring',
      'date-block',
      'icon',
      'avatar',
      'record-action',
      'button',
    ].includes(child.type)
  )
    return 'Switch the layout to Column to add this component.';
}

export function bounds(parent: Layer) {
  const list = parent.children!;
  const first = parent.type === 'screen' ? 1 : 0;
  const end = list.length - Number(['screen', 'step'].includes(parent.type));
  return { first, end };
}

export function move(design: Design, id: string, destination: string, position: number): Design | undefined {
  const layers = structuredClone(design.layers);
  const all = entries(layers);
  const source = all.find((e) => e.item.id === id);
  const target = all.find((e) => e.item.id === destination);
  const before = source?.parents.at(-1);
  if (!source || !before || !target || !accepts(target, source.item)) return;
  if (
    source.parents[0] !== (target.parents[0] ?? target.item) &&
    screenSize(target) + entries([source.item]).length > screenLimit
  )
    return;
  if (before !== target.item && before.type === 'page-footer' && before.children!.length === 1) return;
  const { first, end } = bounds(target.item);
  if (position < first || position > end) return;
  const to = position - Number(before === target.item && source.index < position);
  if (before === target.item && source.index === to) return;
  before.children!.splice(source.index, 1);
  target.item.children!.splice(to, 0, source.item);
  return { ...design, layers, selected: id };
}

// One undo step per typing or slider gesture. Selection and previewing never
// create history entries. Starting a new edit after Undo discards the redo path.
export class History {
  current: Design;
  constructor(current = initial()) {
    this.current = current;
  }
  past: Design[] = [];
  future: Design[] = [];
  private group?: string;
  end() {
    this.group = undefined;
  }
  change(next: Design, group?: string) {
    if (!group || this.group !== group) this.past = [...this.past.slice(-49), this.current];
    this.future = [];
    this.group = group;
    this.current = next;
  }
  step(redo: boolean) {
    this.end();
    const next = (redo ? this.future : this.past).pop();
    if (!next) return;
    (redo ? this.past : this.future).push(this.current);
    this.current = next;
  }
}

// A binding has one author. Its value may be read any number of times.
export function canInsert(design: Design, parent: Entry, part: Layer) {
  const all = entries(design.layers),
    incoming = entries([part]);
  const inUse = new Set(all.map(({ item }) => item.key).filter(Boolean));
  return (
    screenSize(parent) + incoming.length <= screenLimit &&
    accepts(parent, part) &&
    !(singleton(part) && parent.item.children!.some((c) => c.type === part.type)) &&
    !(parent.item.type === 'steps' && parent.item.children!.length >= 7) &&
    !incoming.some(({ item }) => inUse.has(item.key))
  );
}

export function owner(entry: Entry) {
  return [...entry.parents, entry.item]
    .reverse()
    .find((n) => ('source' in n && (n.type !== 'quick-link' || !!n.source)) || n.repeat);
}
export function sourceOf(e: Entry, tables: Table[]) {
  const n = owner(e);
  return tables.find((t) => t.id === (n?.source || n?.repeat));
}

// Resolve the same source for the inspector, data lineage and validation.
export function bindingTable(e: Entry, kind: string, design: Design, key: string) {
  if (kind === 'queue' || kind === 'role' || kind === 'approval') return;
  if (kind === 'count-link') return design.tables.find(t => t.id === e.item.countTable);
  if (kind === 'history-field') return design.tables.find((t) => t.id === e.item.historyTable);
  if (e.item.type === 'modal' && (key === 'parentKey' || key === 'parentProperty' ||
      (e.item.parentSource && ['titleColumn', 'subtitleColumn'].includes(key))))
    return design.tables.find((t) => t.id === e.item.parentSource);
  if (kind === 'current-field') {
    if (e.item.type === 'modal') {
      const source = e.item.parentSource || (e.item.writeMode !== 'create' && e.item.source);
      return design.tables.find((t) => t.id === source);
    }
    if (e.parents[0]?.type === 'modal') return;
    const scope = [...e.parents].reverse().find((p) => p.repeat || p.source);
    return design.tables.find((t) => t.id === (scope?.repeat || scope?.source));
  }
  if (
    [
      'answer',
      'condition',
      'template',
      'input',
      'segments',
      'range',
      'under',
      'destination',
      'rail',
      'next-state',
    ].includes(kind)
  )
    return;
  if (kind === 'form-field' || kind === 'parent-field')
    return design.tables.find((t) => t.id === e.parents[0]?.source);
  if (kind === 'table') return design.tables.find((t) => t.id === e.item[key]);
  if (kind === 'option-date') return design.tables.find((t) => t.id === e.item.optionTable);
  if (kind.startsWith('sum-')) return design.tables.find((t) => t.id === e.item.sumSource);
  if (kind === 'rail-field') {
    const rail = entries([e.parents[0] ?? e.item]).find((x) => x.item.id === e.item.rail);
    return rail ? sourceOf(rail, design.tables) : undefined;
  }
  return sourceOf(e, design.tables);
}
// Only self-contained content can be linked. A layout that includes an
// instance cannot become another original, even via a nested card.
export function linkable(item: Layer) {
  return (
    item.type === 'card' ||
    (item.type === 'layout' &&
      entries([item]).every(
        ({ item: n }) => n.type === 'milestone' || components.card!.accepts!.includes(n.type),
      ))
  );
}
// A field from an outer row cannot drive the inside of a second repeat.
// Time ranges also depend on a second field that belongs to the original table.
export function inputFields(t: Table | undefined, item: Layer, localRepeat: boolean, original?: string) {
  if (!t || localRepeat || (item.until && original !== t.id)) return [];
  return item.type === 'text' && item.format !== 'plain'
    ? t.fields.filter((f) => f.type === 'number' ||
        (f.type === 'time' && ['span', 'duration', 'clock'].includes(String(item.format))))
    : t.fields;
}
export function bindingOptions(e: Entry, kind: string, design: Design, key = '', nodes?: Entry[]) {
  const choices = optionsFor(e, kind, design, key);
  // An automatic parent key is a connection, never a display value or an
  // answer. Keep it selectable in the relationship editor itself.
  if (key === 'relation' || !['field', 'text', 'current-field', 'form-field', 'parent-field'].includes(kind))
    return choices;
  const table = bindingTable(e, kind, design, key);
  if (!table) return choices;
  const links = recordLinks(nodes ?? entries(design.layers), table);
  return links.size ? choices.filter((choice) => !links.has(choice.id)) : choices;
}
function optionsFor(e: Entry, kind: string, design: Design, key: string) {
  if (kind === 'count-link' || kind === 'related-link') {
    const child = bindingTable(e, kind, design, key);
    if (!child) return [];
    const parent = kind === 'count-link' ? e.item.source : e.parents[0]?.source;
    const links = recordLinks(entries(design.layers), child);
    return child.fields.filter(f => !!parent && links.get(f.id) === parent);
  }
  if (kind === 'role') return design.roles ?? [];
  if (kind === 'history-field') {
    const target = bindingTable(e, kind, design, key);
    if (!target) return [];
    const used = ['historyParent', 'historyResult', 'historyReason', 'historyActor'].filter(k => k !== key).map(k => e.item[k]);
    const links = recordLinks(entries(design.layers), target);
    return target.fields.filter(f => f.type === 'text' && !f.states && !f.timeRange && !f.fact &&
      !used.includes(f.id) && (!links.has(f.id) || (key === 'historyParent' && links.get(f.id) === e.item.source)));
  }
  if (kind === 'approval') {
    const queue = entries(design.layers).find(({ item }) => item.id === e.item.reviewQueue)?.item;
    if (queue?.type !== 'collection') return [];
    return entries([queue]).filter(({ item }) => item.type === 'record-action' &&
      item.source === e.item.source && item.scope === 'row' && item.effect === 'set' &&
      item.property === e.item.property).map(({ item }) => ({ id: item.id, name: item.label }));
  }
  if (kind === 'queue')
    return entries(design.layers).filter(({ item }) => item.type === 'collection' &&
      item.source === e.item.source && !e.parents.includes(item))
      .map(({ item, parents }) => ({ id: item.id, name: parents[0]!.label + ' / ' + item.label }));
  if (key === 'parentKey') {
    const parent = bindingTable(e, kind, design, key);
    if (!parent) return [];
    return [rowIdentity, ...parent.fields.filter((f) => e.item.type !== 'modal' || (!f.states && !f.timeRange && !f.derived))];
  }
  if (key === 'parentProperty')
    return bindingTable(e, kind, design, key)?.fields.filter((f) =>
      f.type === 'text' && !f.timeRange && f.id !== e.item.parentKey) ?? [];
  if (e.item.type === 'modal' && e.item.parentSource && ['titleColumn', 'subtitleColumn'].includes(key))
    return bindingTable(e, kind, design, key)?.fields ?? [];
  if (key === 'relation' && e.item.type === 'modal')
    return sourceOf(e, design.tables)?.fields.filter((f) => !f.timeRange && !f.states && !f.derived) ?? [];
  if (kind === 'current-field') return bindingTable(e, kind, design, key)?.fields ?? [];
  // Direct text and linked text inputs share the same formatter contract.
  if (e.item.type === 'text' && key === 'column') {
    const table = sourceOf(e, design.tables);
    return inputFields(table, e.item, false, table?.id);
  }
  if (kind === 'table') return design.tables.filter(t => key !== 'historyTable' ||
    (t.id !== e.item.source && !t.fields.some(f => f.fact))).map((t) => ({ id: t.id, name: t.name + ' · ' + t.rows.length }));
  const page = e.parents[0] ?? e.item;
  if (kind === 'parent-field' || kind === 'form-field') {
    const fields = bindingTable(e, kind, design, key)?.fields ?? [];
    if (kind === 'parent-field')
      return ['calendarAnchor', 'calendarWork'].includes(key)
        ? fields.filter((f) => f.type === 'date')
        : ['maxChars', 'limitFrom'].includes(key)
          ? fields.filter((f) => f.type === 'number')
          : fields;
    const used = new Set(
      entries([page])
        .filter((x) => x.item !== e.item && x.item.type === 'question')
        .map((x) => x.item.writeField),
    );
    if (page.parentSource) used.add(page.relation);
    const type = ['number', 'date', 'time'].includes(String(e.item.kind)) ? e.item.kind : 'text';
    return fields.filter((f) => !f.derived && !used.has(f.id) && f.type === type);
  }
  if (e.item.type === 'argument' && e.item.input && (kind === 'field' || kind === 'answer')) {
    const port = entries(design.layers).find((x) => x.item.id === e.item.input);
    if (port && kind === 'field') {
      const index = port.parents.findIndex((p) => p.id === e.parents.at(-1)?.template);
      return inputFields(
        sourceOf(e, design.tables),
        port.item,
        port.parents.slice(index).some((n) => !!n.repeat),
        sourceOf(port, design.tables)?.id,
      );
    }
    if (port && kind === 'answer' && port.item.type === 'text' && port.item.format !== 'plain')
      return entries(design.layers)
        .filter((x) => x.item.type === 'question' && x.item.kind === 'number')
        .map(({ item, parents }) => ({ id: item.id, name: parents[0]!.label + ' · ' + item.label }));
  }
  if (kind === 'answer' || kind === 'condition') {
    // Conditions may only point backwards in the same form. Other screens
    // read submitted answers, so a draft can never create a dependency cycle.
    const all = entries(design.layers);
    const index = all.findIndex((x) => x.item === e.item);
    return all
      .filter(
        (x, i) => x.item.type === 'question' && (x.parents[0] !== page || kind === 'answer' || i < index),
      )
      .map(({ item, parents }) => ({ id: item.id, name: parents[0]!.label + ' · ' + item.label }));
  }
  if (kind === 'template')
    return entries(design.layers)
      .filter(({ item }) => linkable(item))
      .map(({ item, parents }) => ({ id: item.id, name: parents[0]!.label + ' · ' + item.label }));
  if (kind === 'input') {
    const instance = e.parents.at(-1);
    const template = entries(design.layers).find((x) => x.item.id === instance?.template);
    const used = instance?.children?.filter((n) => n !== e.item).map((n) => n.input) ?? [];
    return entries(template?.item.children ?? [])
      .filter(({ item }) => item.port && !used.includes(item.id))
      .map(({ item }) => ({ id: item.id, name: String(item.port) }));
  }
  if (kind === 'next-state')
    return (e.parents.at(-2)?.children ?? [])
      .filter((n) => n.type === 'action-state')
      .map((n, i) => ({ id: n.id, name: i + 1 + ' · ' + n.label }));
  if (kind === 'under' || kind === 'destination')
    return design.layers
      .filter(
        (p) =>
          (p !== page || (e.item.type === 'collection' && !!e.item.relation && page.type === 'full-page')) &&
          (kind === 'under'
            ? ['board', 'full-page'].includes(p.type)
            : ['sheet', 'full-page', 'board', 'modal'].includes(p.type)),
      )
      .map((p) => ({ id: p.id, name: p.label }));
  if (kind === 'rail' || kind === 'segments')
    return entries([page])
      .filter(
        (x) =>
          x.item !== e.item &&
          (kind === 'rail'
            ? x.item.type === 'range-nav' || (x.item.type === 'sequence-rail' && !!x.item.source)
            : x.item.type === 'segments') &&
          !x.parents.some((p) => p.repeat),
      )
      .map(({ item }, i) => ({ id: item.id, name: i + 1 + ' · ' + item.label }));
  if (kind === 'record') {
    const t = sourceOf(e, design.tables);
    if (!t) return [];
    const hidden = recordLinks(entries(design.layers), t);
    const columns = t.fields.filter((f) => !hidden.has(f.id)).slice(0, 2);
    return t.rows.map((row, i) => ({
      id: String(i + 1),
      name: [String(i + 1), ...columns.map((f) => row[f.id])].join(' · '),
    }));
  }
  if (kind === 'option-date')
    return bindingTable(e, kind, design, key)?.fields.filter((f) => f.type === 'date') ?? [];
  if (kind.startsWith('sum-') || kind === 'rail-field')
    return (
      bindingTable(e, kind, design, key)?.fields.filter(
        (f) => kind === 'rail-field' || f.type === kind.slice(4),
      ) ?? []
    );
  if (kind === 'range')
    return entries(design.layers)
      .filter(
        (x) =>
          x.item.type === 'range-picker' &&
          !x.parents.some((parent) => parent.repeat) &&
          x.parents.find((p) => ['step', 'screen', 'board', 'sheet', 'full-page'].includes(p.type)) ===
            e.parents.find((p) => ['step', 'screen', 'board', 'sheet', 'full-page'].includes(p.type)),
      )
      .map(({ item }, i) => ({ id: item.id, name: 'Range picker ' + (i + 1) + ' · ' + item.label }));
  if (kind === 'number' &&
      (['startField', 'endField', 'subStart', 'subEnd'].includes(key) ||
        (key === 'until' && e.item.type === 'text')))
    return sourceOf(e, design.tables)?.fields.filter((f) => f.type === 'number' || f.type === 'time') ?? [];
  const used = key.startsWith('write')
    ? Object.entries(e.item)
        .filter(([k]) => k !== key && k.startsWith('write'))
        .map(([, v]) => v)
    : [];
  return (sourceOf(e, design.tables)?.fields ?? []).filter(
    (f) => !used.includes(f.id) && !(f.derived && (key.startsWith('write') || ['property','pairWrite','relation','parentKey'].includes(key))) && (kind === 'field' || f.type === kind),
  );
}

// A removed field must not silently attach itself to the next one in its position.
// Every edit here is made to a fresh tree so Undo restores the bindings too.
export function reconcile(design: Design, before?: Design) {
  const prior = before && new Map(entries(before.layers).map((e) => [e.item.id, e]));
  const all = entries(design.layers);
  for (const e of all) {
    if (e.item.type === 'step' && (e.index === 0 || e.index === e.parents.at(-1)!.children!.length - 1))
      e.item.showIf = '';
    for (const { key, binding } of components[e.item.type]!.props) {
      if (
        binding &&
        e.item[key] &&
        !bindingOptions(e, binding, design, key, all).some((opt) => opt.id === e.item[key])
      ) {
        const old = prior?.get(e.item.id);
        // A missing link from a checked-in draft must survive unrelated edits.
        if (
          old &&
          old.item[key] === e.item[key] &&
          !bindingOptions(old, binding, before!, key).some((opt) => opt.id === old.item[key])
        )
          continue;
        e.item[key] = '';
      }
    }
  }
  return design;
}
