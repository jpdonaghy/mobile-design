// Compare stored identities before resolving their labels. A rename is one edit,
// even when the same field, state or role is used throughout the design.
import { components, layerName, type Layer, type Value } from './catalog.ts';
import type { Document } from './document.ts';
import { bindingTable, entries, recordLinks, rowIdentity, type Field, type Table } from './model.ts';
import { stateBindings } from './states.ts';

export type Change = { area: string; path: string; before: string; after: string };
type Detail = { label: string; value: Value; text: string; summary: boolean };
type Item = { area: string; path: string; parent: string; location: string; details: Map<string, Detail> };
const words = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_.]/g, ' ').replace(/^./, c => c.toUpperCase());
const show = (v: Value) => typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v === '' ? 'Empty' : String(v);
const path = (...labels: string[]) => labels.filter(Boolean).join(' / ');
function stateName(field: Field | undefined, value: string) {
  if (!field?.states) return value;
  return value.split('|').map(part => field?.states?.find(s => '@state:' + s.id === part.trim())?.name ??
    (part.startsWith('@state:') ? 'Missing state' : part)).join(' | ');
}

function describe(doc: Document) {
  const items = new Map<string, Item>();
  function item(id: string, area: string, location: string, name: string, parent = area) {
    const details = new Map<string, Detail>();
    items.set(id, { area, location, path: path(location, name), parent, details });
    return (key: string, value: Value | undefined, label = words(key), text?: string, summary = true) => {
      if (value !== undefined) details.set(key, { label, value, text: text || show(value), summary });
    };
  }
  item('design', 'Design', '', '')('name', doc.name, 'Design name');
  const tables: Table[] = doc.tables.map(t => ({ ...t, rows: t.rows.map(r => r.cells), rowIds: t.rows.map(r => r.id) }));
  const byTable = new Map(tables.map(t => [t.id, t]));
  const all = entries([...doc.layouts.phone, ...doc.layouts.split]);
  const labels = new Map(all.map(e => [e.item.id, layerName(e.item)]));
  const linked = new Map(all.map(e => [e.item.id, e.item]));
  const roles = new Map(doc.roles?.map(r => [r.id, r.name]));
  const points = new Map(doc.points?.map(p => [p.id, p.name]));
  const links = new Map(tables.map(t => [t.id, recordLinks(all, t)]));
  const rows = new Map<string, string>();
  for (const table of tables) {
    const field = table.fields.find(f => !links.get(table.id)?.has(f.id));
    table.rows.forEach((row, i) => {
      const title = field && row[field.id];
      rows.set(table.id + '/' + table.rowIds![i], 'Row ' + (i + 1) + (title ? ' · ' + stateName(field, title) : ''));
    });
  }
  const rowName = (table: string, id: string) => rows.get(table + '/' + id) ??
    (id.startsWith('preview:') ? 'New row ' + (Number(id.slice(8)) + 1) : 'Missing row');
  function cell(table: string, key: string, value: string) {
    const parent = links.get(table)?.get(key);
    if (parent && value) return rowName(String(parent), value);
    return stateName(byTable.get(table)?.fields.find(f => f.id === key), value);
  }
  for (const t of doc.tables) {
    const table = 'table/' + t.id;
    item(table, 'Data', '', t.name)('name', t.name, 'Table name');
    for (const f of t.fields) {
      const field = table + '/field/' + f.id;
      const add = item(field, 'Data', t.name, f.name, table + '/fields');
      add('name', f.name, 'Field name');
      add('type', f.type, 'Field type', words(f.type));
      add('fact', f.fact, 'Domain source');
      add('reviewed', f.reviewed, 'Reviewed source revision');
      add('defaultValue', f.defaultValue, 'New row default', stateName(f, f.defaultValue ?? ''));
      if (f.money) add('money', true, 'Currency', 'US dollars');
      if (f.notBefore) add('notBefore', f.notBefore, 'Not before', t.fields.find(c => c.id === f.notBefore)?.name);
      const calc = f.derived;
      if (calc) {
        const related = byTable.get(calc.table);
        add('calculation', calc.kind, 'Calculation', words(calc.kind));
        add('relatedTable', calc.table, 'Related table', related?.name);
        add('relation', calc.relation, 'Linked by', related?.fields.find(c => c.id === calc.relation)?.name);
        if (calc.field) add('sum', calc.field, 'Sum field', related?.fields.find(c => c.id === calc.field)?.name);
        if (calc.capacity) add('capacity', calc.capacity, 'Capacity', t.fields.find(c => c.id === calc.capacity)?.name);
      }
      const rule = f.parentRule;
      if (rule) {
        const parent = byTable.get(rule.table);
        const where = parent?.fields.find(c => c.id === rule.where);
        add('parentTable', rule.table, 'Parent', parent?.name);
        add('allowed', rule.where, 'Allow changes when', where?.name);
        add('matches', rule.matches, 'Allowed values', rule.matches?.split('|').map(v => stateName(where, v)).join(' or '));
        add('remaining', rule.capacity, 'Capacity', parent?.fields.find(c => c.id === rule.capacity)?.name);
      }
      const range = f.timeRange;
      if (range) for (const key of ['start', 'end'] as const)
        add(key, range[key], 'Range ' + key, t.fields.find(other => other.id === range[key])?.name);
      for (const state of f.states ?? [])
        item(field + '/' + state.id, 'Data', path(t.name, f.name), state.name, field)('name', state.name, 'State name');
    }
    for (const row of t.rows) {
      const add = item(table + '/row/' + row.id, 'Data', t.name, rowName(t.id, row.id), table + '/rows');
      for (const [field, value] of Object.entries(row.cells))
        add(field, value, t.fields.find(f => f.id === field)?.name, cell(t.id, field, value), value !== '');
    }
  }

  function layers(tree: Layer[], area: string, scope: string) {
    const design = { layers: tree, selected: '', tables };
    const names = new Map<string, { title: string; path: string }>();
    const nodes = entries(tree);
    const occurrence = new Map<string, number>();
    const count = new Map<string, number>();
    for (const { item: node, parents } of nodes) {
      const parent = parents.at(-1)?.id;
      const location = parent ? names.get(parent)!.path : '';
      const title = layerName(node) || components[node.type]!.name;
      const sibling = (parent ?? '') + '/' + title;
      const n = (occurrence.get(sibling) ?? 0) + 1;
      occurrence.set(sibling, n);
      const name = n === 1 ? title : title + ' (' + n + ')';
      count.set(name, (count.get(name) ?? 0) + 1);
      names.set(node.id, { title: name, path: path(location, name) });
    }
    for (const entry of nodes) {
      const { item: node, parents } = entry;
      const parent = parents.at(-1)?.id;
      const location = parent ? names.get(parent)!.path : '';
      const add = item(scope + node.id, area, location, names.get(node.id)!.title, parent ? scope + parent : area);
      const states = stateBindings(entry, design);
      const component = components[node.type]!;
      add('type', node.type, 'Component', component.name);
      for (const [key, value] of Object.entries(node)) {
        if (key === 'id' || key === 'type' || value === undefined || Array.isArray(value)) continue;
        const prop = component.props.find(p => p.key === key);
        let text = prop?.choices?.[String(value)];
        if (typeof value === 'string' && value) {
          const kind = prop?.binding;
          if (key === 'samplePoint') text = points.get(value) ?? 'Missing review point';
          else if (kind === 'role' || key === 'samplePerson') text = roles.get(value) ?? words(value);
          else if (key === 'duo') text = labels.get(value) ?? 'Missing layout';
          else if (kind) {
            const table = bindingTable(entry, kind, design, key);
            if (kind === 'table') text = table?.name ?? 'Missing table';
            else if (kind === 'record') text = rowName(table?.id ?? '', value);
            else if (value === rowIdentity.id) text = rowIdentity.name;
            else if (table) text = table.fields.find(f => f.id === value)?.name ?? 'Missing field';
            else {
              const target = names.get(value);
              text = target ? (count.get(target.title) === 1 ? target.title : target.path) :
                labels.get(value) ?? 'Missing connection';
            }
          } else if (states.has(key)) text = stateName(states.get(key), value);
          else if (key === 'operation') text = words(value);
        }
        add(key, value, prop?.name, text, key !== 'label' && value !== prop?.initial && value !== '');
      }
    }
  }
  layers(doc.layouts.phone, 'Phone', 'layer/');
  layers(doc.layouts.split, 'Duo', 'layer/');
  // Each saved copy owns a separate tree. Two copies of the same original can share IDs.
  const copies = new Map<string, number>();
  for (const part of doc.parts) {
    const n = (copies.get(part.id) ?? 0) + 1;
    copies.set(part.id, n);
    layers([part], 'Saved copies', 'copy/' + part.id + '/' + n + '/');
  }
  for (const role of doc.roles ?? []) item('role/' + role.id, 'Roles', '', role.name)('name', role.name, 'Role name');
  for (const scene of doc.scenarios) {
    const id = JSON.stringify([scene.layout, scene.page, scene.part, scene.name]);
    const location = path(scene.layout === 'phone' ? 'Phone' : 'Duo', labels.get(scene.page) ?? 'Missing screen',
      scene.part === scene.page ? '' : labels.get(scene.part) ?? 'Missing step');
    const add = item('scenario/' + id, 'Scenarios', location, scene.name);
    add('long', scene.long, 'Long labels');
    for (const [key, value] of Object.entries(scene.states)) add('state/' + key, value, labels.get(key) ?? 'Missing layer');
    for (const [key, value] of Object.entries(scene.conditions ?? {})) add('condition/' + key, value, words(key));
  }
  for (const point of doc.points ?? []) {
    const add = item('point/' + point.id, 'Review points', '', point.name);
    // Steps, attempted actions and visits are ordered events. A given button may
    // be invoked more than once with different answers.
    function visit(object: object, prefix = '', title = '', table = '') {
      const ref = 'list' in object ? object.list : 'action' in object ? object.action : 'page' in object ? object.page : undefined;
      const layer = typeof ref === 'string' ? linked.get(ref) : undefined;
      if ('table' in object && typeof object.table === 'string') table = object.table;
      else if (layer?.source) table = String(layer.source);
      for (const [key, value] of Object.entries(object)) {
        if (value === undefined || (!prefix && key === 'id')) continue;
        const id = prefix + '/' + key;
        const label = prefix === '/start' && key === 'page' ? 'Screen'
          : prefix === '/start' && key === 'person' ? 'Viewing as'
          : prefix === '/records' && key === 'trail' ? 'Return path'
          : path(title, words(key));
        if (key === 'answers' || key === 'conditions') {
          const questions = key === 'answers' ? all.filter(e => e.parents[0] === layer && e.item.type === 'question') : [];
          for (const [field, answer] of Object.entries(value as Record<string, string>)) {
            const question = questions.find(e => e.item.writeField === field);
            add(id + '/' + field, answer, path(label, question ? layerName(question.item) : words(field)));
          }
        } else if (prefix === '/records' && (key === 'data' || key === 'rules')) {
          // A recapture can change which records and rules were reviewed.
          // Compare the stamps but keep machine values out of the history.
          add(id, value, key === 'data' ? 'Reviewed data' : 'Reviewed workflow', 'Captured', false);
        } else if (key === 'changes' && prefix === '/records') {
          // A submitted answer belongs to a specific row. A change to a
          // different row earlier in the list must not move that answer.
          for (const change of point.records!.changes) {
            const { table, row, cells } = change;
            const name = path(byTable.get(table)?.name ?? 'Missing table', rowName(table, row));
            const key = id + '/' + table + '/' + row;
            add(key, !!cells, path(name, 'Row retained'), undefined, !cells);
            for (const [field, answer] of Object.entries(cells ?? {}))
              add(key + '/' + field, answer, path(name, byTable.get(table)?.fields.find(f => f.id === field)?.name ?? 'Field'),
                cell(table, field, answer));
          }
        } else if (Array.isArray(value)) value.forEach((step, i) => visit(step, id + '/' + i, label + ' ' + (i + 1), table));
        else if (value && typeof value === 'object') visit(value, id, id === '/records' ? '' : label, table);
        else {
          let text;
          if (['page', 'under', 'button', 'action', 'list', 'target'].includes(key)) text = labels.get(value) ?? 'Missing layer';
          if (key === 'person') text = roles.get(value) ?? words(value);
          if (key === 'operation') text = words(value);
          if (key === 'row') text = 'collection' in object
            ? byTable.get(table)?.fields.find(f => f.id === value)?.name ?? 'Missing identity field'
            : rowName(table, value);
          if (key === 'filter' || key === 'refinement') {
            const filters = layer?.children?.find(n => n.type === 'filters');
            const field = key === 'filter' ? filters?.facet : filters?.refineBy;
            text = stateName(byTable.get(table)?.fields.find(f => f.id === field), value);
          }
          if (key === 'table') text = byTable.get(value)?.name ?? 'Missing table';
          add(id, value, label, text, id !== '/name');
        }
      }
    }
    visit(point);
  }
  return items;
}

// Compare the relative order of surviving siblings. Inserting a first row
// or removing a screen should not mark every following item as moved.
function positions(items: Map<string, Item>, other: Map<string, Item>) {
  const counts = new Map<string, { rank: number; position: number }>();
  const result = new Map<string, { rank: number; position: number }>();
  for (const [id, item] of items) {
    const count = counts.get(item.parent) ?? { rank: 0, position: 0 };
    counts.set(item.parent, count);
    count.position++;
    if (other.get(id)?.parent !== item.parent) continue;
    count.rank++;
    result.set(id, { ...count });
  }
  return result;
}
function summary(item: Item | undefined) {
  if (!item) return '—';
  const separator = item.area === 'Review points' ? '\n' : ' · ';
  return [...item.details.values()].filter(d => d.summary).map(d => d.label + ' · ' + d.text).join(separator) || item.path;
}

export function designChanges(before: Document, after: Document): Change[] {
  const a = describe(before), b = describe(after);
  const oldOrder = positions(a, b), newOrder = positions(b, a);
  const changes: Change[] = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const old = a.get(id), next = b.get(id);
    const subject = (next ?? old)!;
    const report = (key: string, from: string, to: string) => changes.push({
      area: subject.area, path: path(subject.path, key), before: from, after: from === to ? to + ' (different reference)' : to,
    });
    if (!old || !next) {
      report('', summary(old), summary(next));
      continue;
    }
    const from = oldOrder.get(id), to = newOrder.get(id);
    if (old.parent !== next.parent) report('Location', path(old.area, old.location), path(next.area, next.location));
    else if (from && to && from.rank !== to.rank && from.position !== to.position)
      report('Order', String(from.position), String(to.position));
    for (const key of new Set([...old.details.keys(), ...next.details.keys()])) {
      const previous = old.details.get(key), current = next.details.get(key);
      if (previous?.value === current?.value) continue;
      if (id.startsWith('point/') && ['/records/data', '/records/rules'].includes(key) && previous && current)
        report(current.label, 'Previous capture', 'Updated capture');
      else report((current ?? previous)!.label, previous?.text ?? '—', current?.text ?? '—');
    }
  }
  return changes;
}
