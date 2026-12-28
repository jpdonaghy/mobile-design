import { components } from './catalog.ts';
import { protectsRule } from './checks.ts';
import {
  bindingOptions, bindingTable, cellIssue, entries, layouts, reconcile, rowIdentity,
  type Design, type Field, type Table,
} from './model.ts';
import { rangeIssue, rangeText } from './time-ranges.ts';

const unique = (names: string[]) => new Set(names.map((n) => n.trim().toLowerCase())).size === names.length;
function issue(tables: Table[], money: Set<Field>) {
  if (tables.some((t) => !t.name.trim()) || !unique(tables.map((t) => t.name)))
    return 'Give each table a unique name.';
  for (const t of tables) {
    if (t.fields.some((f) => !f.name.trim()) || !unique(t.fields.map((f) => f.name)))
      return 'Give each field in ' + t.name + ' a unique name.';
    for (const f of t.fields) {
      const range = rangeIssue(t.fields, f);
      if (range) return t.name + ' · ' + f.name + ' · ' + range;
      const problem = cellIssue(f, f.defaultValue, money.has(f));
      if (problem) return t.name + ' · New row default needs ' + problem + ' in ' + f.name + '.';
      for (const [i, row] of t.rows.entries()) {
        const needed = cellIssue(f, row[f.id], money.has(f));
        if (needed) return t.name + ' · Row ' + (i + 1) + ' needs ' + needed + ' in ' + f.name + '.';
        if (f.timeRange && rangeText(t.fields, f, row) === null)
          return t.name + ' · Row ' + (i + 1) + ' needs a start and later end in whole minutes for ' + f.name + '.';
      }
    }
  }
  return '';
}

// A proposed data edit owns its own tables and rows. The UI can show
// changes in context; Apply always re-checks the same constraints.
export function editData(design: Design, id: () => string, persistent = false) {
  const draft = structuredClone(design);
  const tables = draft.tables;
  const rowIds = new Map(tables.flatMap((t) => t.rows.map((row, i) => [row, t.rowIds?.[i]] as const)));
  // Edit a record link by its readable row label. Keep the ID across moves
  // in this draft and assign it once for newly inserted parent rows.
  const parents = new Map<Field, Table>();
  const links = new Set<Table>();
  for (const { item, parents: path } of layouts(design).flatMap((layout) => entries(layout.layers))) {
    if (item.parentKey !== rowIdentity.id || !item.relation) continue;
    const parent = tables.find((t) => t.id === (item.parentSource || path[0]?.source));
    const field = tables.find((t) => t.id === item.source)?.fields.find((f) => f.id === item.relation);
    if (parent && field) {
      parents.set(field, parent);
      links.add(parent);
    }
  }
  const identity = (row: Record<string, string>) => {
    const key = rowIds.get(row) ?? id();
    rowIds.set(row, key);
    return key;
  };

  // Remember row objects while editing so moving or removing a row cannot
  // redirect a sheet or change the rail's initial selection to its neighbour.
  const selectedRows = new Map<string, Record<string, string>>();
  const money = new Set<Field>();
  const references = layouts(design)
    .flatMap((layout) => entries(layout.layers))
    .flatMap((entry) => {
      const layer = entry.item;
      const name = [
        'layout',
        'button',
        'section-container',
        'sheet',
        'full-page',
        'record-action',
        'rollup',
        'collection',
        'question',
      ].includes(layer.type)
        ? layer.label
        : components[layer.type]!.name;
      return components[layer.type]!.props.flatMap(({ key, binding, name: label }) => {
        if (!binding || !layer[key]) return [];
        const table = bindingTable(entry, binding, design, key)?.id;
        if (!table) return [];
        if (
          (layer.display === 'usd' && ['amountField', 'unitCost'].includes(key)) ||
          (layer.format === 'usd' && ['writeField', 'column'].includes(key))
        ) {
          const field = tables.find((t) => t.id === table)?.fields.find((f) => f.id === layer[key]);
          if (field) money.add(field);
        }
        const row =
          binding === 'record' ? tables.find((t) => t.id === table)?.rows[Number(layer[key]) - 1] : undefined;
        if (row) selectedRows.set(layer.id, row);
        const critical = protectsRule(layer, key);
        const valid = () =>
          bindingOptions(entry, binding, { ...design, tables }, key).some(
            (option) => option.id === layer[key],
          );
        return [
          { table, row, field: layer[key], binding, usage: name + ' · ' + label, name, critical, valid },
        ];
      });
    });

  function connections() {
    const lost = references.filter((ref) =>
      ref.binding === 'record'
        ? !ref.row || !tables.find((t) => t.id === ref.table)?.rows.includes(ref.row)
        : !ref.valid(),
    );
    const count = lost.length;
    const rule = lost.find((ref) => ref.critical);
    let conflict = '';
    if (rule) {
      const source = design.tables.find((t) => t.id === rule.table)!;
      const field = source.fields.find((f) => f.id === rule.field)?.name ?? source.name;
      conflict = field + ' is used by ' + rule.usage + '. Rebind or clear it in the inspector first.';
    }
    const impact = count
      ? 'Applying will disconnect ' +
        count +
        (count === 1 ? ' binding.' : ' bindings.') +
        ' Undo will restore them.'
      : '';
    return { conflict, impact };
  }

  const problem = () => issue(tables, money);
  function commit() {
    const reason = connections().conflict || problem();
    if (reason) throw Error(reason);
    for (const t of tables)
      if (persistent || t.rowIds || links.has(t)) t.rowIds = t.rows.map(identity);
    for (const layout of layouts(draft)) {
      for (const { item } of entries(layout.layers)) {
        const current = selectedRows.get(item.id);
        if (!current) continue;
        const index = tables.find((t) => t.id === item.source)?.rows.indexOf(current) ?? -1;
        item.record = index < 0 ? '' : String(index + 1);
      }
      const original = layouts(design).find((d) => d.layers[0]?.id === layout.layers[0]?.id);
      reconcile({ ...layout, tables, roles: draft.roles }, original && { ...original, tables: design.tables, roles: design.roles });
    }
    return draft;
  }
  return { draft, parents, references, identity, connections, problem, commit };
}
