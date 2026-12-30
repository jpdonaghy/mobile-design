import { fieldProblems } from './calculations.ts';
// Work on a proposed tree. The editor owns focus and undo. These operations
// use stable layer IDs and never infer the target from the active selection.
import { components, layer, newForm, recordForm, type Layer, type Value } from './catalog.ts';
import { comparisons, opposite } from './predicates.ts';
import { reviewConnections } from './checks.ts';
import {
  accepts, bindingOptions, bindingTable, bounds, canInsert, duplicate, entries, isSplit, layouts,
  reconcile, screenLimit, type Design, type Entry,
} from './model.ts';
import { screenIndex } from './screen-guide.ts';

export function targetEntry(design: Design, target: string): Entry {
  const found = entries(design.layers).find(({ item }) => item.id === target);
  if (!found) throw Error('This layer is no longer available on this layout.');
  return found;
}

function requireFreshIds(draft: Design, part: Layer) {
  const used = new Set(layouts(draft).flatMap((layout) => entries(layout.layers).map((e) => e.item.id)));
  for (const { item } of entries([part])) {
    if (!item.id || used.has(item.id)) throw Error('Each layer needs a unique ID.');
    used.add(item.id);
  }
}

// Guided flows can build several layers in one draft. Manual insertion
// duplicates a library part first, then uses exactly the same placement.
export function placeInDraft(draft: Design, parent: string, part: Layer, at?: number | 'guided') {
  const destination = targetEntry(draft, parent);
  const container = destination.item;
  if (!canInsert(draft, destination, part))
    throw Error('This layer cannot fit here. Check the screen and its layer limit.');
  requireFreshIds(draft, part);
  const { first, end } = bounds(container);
  const index = typeof at === 'number' ? at
    : at === 'guided' && container.type === 'board' ? screenIndex(container, part) : end;
  if (!Number.isInteger(index) || index < first || index > end)
    throw Error('Choose a position inside the editable content.');
  container.children!.splice(index, 0, part);
  return part;
}

function layerDraft(current: Design, selected: string) {
  return { ...current, layers: structuredClone(current.layers), selected };
}

export function insertLayer(current: Design, parent: string, part: Layer, id: () => string, at?: number | 'guided') {
  const copy = duplicate(part, id);
  const draft = layerDraft(current, copy.id);
  placeInDraft(draft, parent, copy, at);
  return draft;
}

export function screenInDraft(draft: Design, page: Layer) {
  if (isSplit(draft) ? page.type !== 'split' :
    draft.layers[0]?.type === 'screen' || !['board', 'sheet', 'full-page', 'modal'].includes(page.type))
    throw Error('Choose a screen for this layout.');
  if (entries([page]).length > screenLimit) throw Error('Choose fewer fields for this screen.');
  requireFreshIds(draft, page);
  draft.layers.push(page);
  return page;
}

export function addScreen(current: Design, type: string, id: string) {
  if (type !== 'record-form' && !Object.hasOwn(components, type)) throw Error('Unknown screen type.');
  const page = type === 'record-form' ? recordForm(id)
    : type === 'modal' ? newForm(id)
    : layer(type, id, type === 'split' ? { label: 'Split layout ' + (current.layers.length + 1) } : {});
  const draft = layerDraft(current, id);
  screenInDraft(draft, page);
  return draft;
}

// Keep the generated question in sync. Preserve an author's own wording.
export function renameInDraft(node: Layer, label: string) {
  if (node.type === 'record-action' && node.confirm === node.label + '?') node.confirm = label + '?';
  node.label = label;
}

export function changeProperty(current: Design, target: string, key: string, value: Value) {
  const draft = layerDraft(current, target);
  const entry = targetEntry(draft, target);
  const node = entry.item;
  const prop = components[node.type]!.props.find((p) => p.key === key);
  const metadata = !entry.parents.length && (key === 'duo' || key === 'reference');
  const expected = prop ? typeof prop.initial : metadata ? 'string' : undefined;
  if (typeof value !== expected ||
      (prop?.choices && !Object.hasOwn(prop.choices, String(value))) ||
      (typeof value === 'number' && (!Number.isFinite(value) ||
        (prop?.min !== undefined && value < prop.min) || (prop?.max !== undefined && value > prop.max))))
    throw Error('Choose an available component setting.');
  if (prop?.binding && value && !bindingOptions(entry, prop.binding, draft, key).some((o) => o.id === value))
    throw Error('Choose an available connection for ' + prop.name + '.');
  if (key === 'label') renameInDraft(node, String(value));
  else if (key === 'duo' && value === '@auto') delete node.duo;
  else node[key] = value;
  if (key === 'where' || key === 'andWhere') {
    const op = key === 'where' ? 'operator' : 'andOperator';
    const kind = ['modal', 'button'].includes(node.type) ? 'current-field' : 'field';
    const field = bindingTable(entry, kind, draft, key)?.fields.find(f => f.id === value);
    if (node[op] && !Object.hasOwn(comparisons(field), String(node[op]))) node[op] = 'is';
  }
  // The linked pair partitions one review queue. Edit the cutoff on
  // either action in the same undo step, leaving unrelated filters alone.
  if (node.type === 'record-action' && ['andWhere', 'andOperator', 'andMatches'].includes(key)) {
    const all = entries(draft.layers);
    const parent = all.find(({ item: n }) => n.routeAction &&
      (n.routeAction === target || n.approvalAction === target))?.item;
    if (parent) {
      const id = parent.routeAction === target ? parent.approvalAction : parent.routeAction;
      const pair = all.find(e => e.item.id === id)?.item;
      if (pair && pair !== node && pair.type === 'record-action') {
        if (key !== 'andOperator') pair[key] = value;
        if (key !== 'andMatches') pair.andOperator = opposite(node.andOperator);
      }
    }
  }
  if (key === 'direction' && value === 'row' && node.children?.some((child) => !accepts(entry, child)))
    throw Error('Some children need a column layout.');
  if (key === 'repeat' && value && (entry.parents.some((n) => n.repeat || n.type === 'collection') ||
      entries(node.children ?? []).some(({ item }) => item.repeat || ['collection', 'timeline'].includes(item.type))))
    throw Error('Choose a layout without another collection, timeline or repeat.');
  if (key === 'pin' && value && entry.parents.at(-1)?.type !== 'board')
    throw Error('A pinned rail belongs directly on a screen.');
  if (key === 'port' && !String(value).trim() && entries(draft.layers).some((e) => e.item.input === target))
    throw Error('Disconnect this input before clearing its name.');
  if (node.type === 'argument' && key === 'column' && value) node.answer = '';
  if (node.type === 'argument' && key === 'answer' && value) node.column = '';
  if (node.type === 'modal' && key === 'parentSource' && !value)
    Object.assign(node, { parentKey: '', relation: '', parentProperty: '', parentValue: '' });
  if (node.type === 'modal' && key === 'parentProperty' && !value) node.parentValue = '';
  if (node.type === 'record-action' && key === 'historyTable') {
    if (value) node.undoable = false;
    else node.reasonLabel = '';
  }
  if (key === 'timing') {
    if (value !== 'after') node.delay = '';
    if (value !== 'planned') node.moment = '';
  }
  if (['display', 'format', 'column', 'amountField', 'unitCost', 'writeField', 'source'].includes(key)) {
    const errors = fieldProblems(draft);
    if (errors.length) {
      const original = new Set(fieldProblems(current).map(e => e.message));
      const added = errors.find(e => !original.has(e.message));
      if (added) throw Error(added.message + ' Check Data first.');
    }
  }
  if (key === 'third' && !value && node.value === 'third') node.value = 'first';
  return draft;
}

// A connection has to be explicitly resolved, even when the author
// chooses to disconnect it. The pending edit can be discarded intact.
export function prepareEdit(before: Design, draft: Design) {
  const changes = reviewConnections(before, draft);
  const decided = new Set<number>();
  function choose(index: number, value: string) {
    const change = changes[index];
    if (!change) throw Error('Unknown connection.');
    const { entry, key } = change;
    entry.item[key] = value;
    decided.add(index);
    // Changing original invalidates earlier choices for its named inputs.
    const reset: number[] = [];
    if (key === 'template') changes.forEach((next, i) => {
      if (next.key === 'input' && next.entry.parents.at(-1) === entry.item) {
        next.entry.item.input = '';
        decided.delete(i);
        reset.push(i);
      }
    });
    return reset;
  }
  const invalid = (index: number) => {
    const change = changes[index]!;
    const value = change.entry.item[change.key];
    return !!value && !change.choices().some((o) => o.id === value);
  };
  function apply() {
    if (decided.size !== changes.length || changes.some((_, i) => invalid(i)))
      throw Error('Review every affected connection before applying changes.');
    return reconcile(draft, before);
  }
  return { changes, choose, invalid, apply };
}
