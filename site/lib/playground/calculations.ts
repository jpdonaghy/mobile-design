import type { VisitData } from './record-review.ts';
import { components } from './catalog.ts';
import { bindingTable, cellIssue, entries, layouts, recordLinks, type Design, type Field, type Table } from './model.ts';

type Row = Record<string, string>;
export type DataIssue = { table: string; field: string; row: number; message: string };

// Resolve units once for a field. Older designs put the format on the
// bound input, label or total instead of the table column.
export function dollarFields(design: Design) {
  const money = new Set<Field>();
  for (const t of design.tables) for (const f of t.fields) if (f.money) money.add(f);
  for (const layout of layouts(design)) for (const e of entries(layout.layers)) {
    const n = e.item;
    if (n.display !== 'usd' && n.format !== 'usd') continue;
    for (const { key, binding } of components[n.type]!.props) {
      if (!binding || !n[key] || !['amountField', 'unitCost', 'writeField', 'column'].includes(key)) continue;
      const f = bindingTable(e, binding, { ...design, ...layout }, key)?.fields.find(f => f.id === n[key]);
      if (f?.type === 'number') money.add(f);
    }
  }
  // Resolve every source first. Two sums of the same field can appear
  // in either order, with the currency specified on just one of them.
  const sums = new Map<Field, Field>();
  for (const t of design.tables) for (const f of t.fields) {
    const d = f.derived;
    if (d?.kind !== 'sum') continue;
    const amount = design.tables.find(c => c.id === d.table)?.fields.find(c => c.id === d.field);
    if (amount) {
      sums.set(f, amount);
      if (money.has(f)) money.add(amount);
    }
  }
  for (const [field, amount] of sums) if (money.has(amount)) money.add(field);
  return money;
}

export function effectiveTables(design: Design, money = dollarFields(design)) {
  if (!money.size) return design.tables;
  return design.tables.map(t => ({ ...t, fields: t.fields.map(f => money.has(f) ? { ...f, money: true } : f) }));
}

// Review changes are sparse. A detail opened via a point may show a newly
// created row or a changed state absent from the authored table.
export function decisionRecords(table: Table, review?: Pick<VisitData, 'changes'>) {
  const rows = new Map(table.rows.map((cells, i) => {
    const id = table.rowIds?.[i] ?? 'row-' + (i + 1);
    return [id, { id, number: i + 1, cells }];
  }));
  let number = table.rows.length;
  for (const { table: source, row, cells } of review?.changes ?? []) {
    if (source !== table.id) continue;
    if (!cells) rows.delete(row);
    else {
      const old = rows.get(row);
      rows.set(row, { id: row, number: old?.number ?? ++number, cells: { ...old?.cells, ...cells } });
    }
  }
  return [...rows.values()];
}

export function liveTables(design: Design, review?: Pick<VisitData, 'changes'>): Table[] {
  return effectiveTables(design).map(t => {
    const live = decisionRecords(t, review);
    return { ...t, rows: live.map(r => r.cells), rowIds: live.map(r => r.id) };
  });
}

// A derived cell is always computed from the current related rows. It
// never becomes a default, a user-editable cell or a second saved value.
function cents(raw: string) {
  const [whole, fraction = ''] = raw.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

export function calculatedRows(tables: Table[], table: Table): Row[] {
  const derived = table.fields.filter(f => f.derived);
  if (!derived.length) return table.rows;
  const rows = table.rows.map(row => ({ ...row }));
  for (const field of derived) {
    const d = field.derived!;
    const child = tables.find(t => t.id === d.table);
    const amount = child?.fields.find(f => f.id === d.field);
    const dollars = field.money || amount?.money;
    const totals = new Map<string, number>();
    const amounts = new Map<string, bigint>();
    for (const item of child?.rows ?? []) {
      const key = item[d.relation];
      if (!key) continue;
      let value = 1;
      if (d.kind === 'sum') {
        const raw = item[d.field!]?.trim();
        value = !raw || !amount || cellIssue(amount, raw, dollars) ? NaN : Number(raw);
        if (raw && dollars && Number.isFinite(value)) {
          amounts.set(key, (amounts.get(key) ?? 0n) + cents(raw));
          continue;
        }
      }
      totals.set(key, (totals.get(key) ?? 0) + value);
    }
    rows.forEach((row, index) => {
      const key = table.rowIds?.[index];
      let value = totals.get(key ?? '') ?? 0;
      if (d.kind === 'remaining') {
        const raw = row[d.capacity!]?.trim();
        value = raw && Number.isSafeInteger(+raw) && +raw >= 0 ? Number(raw) - value : NaN;
      }
      if (dollars && d.kind === 'sum' && Number.isFinite(value)) value = Number(amounts.get(key ?? '') ?? 0n);
      row[field.id] = !child || !key || !Number.isFinite(value) ? '' :
        d.kind === 'sum' && dollars ? Math.abs(value) >= 2 ** 46 * 100 ? '' : (value / 100).toFixed(2) : String(value);
    });
  }
  return rows;
}

export function relatedFields(design: Design, parent: Table) {
  const nodes = layouts(design).flatMap(layout => entries(layout.layers));
  return design.tables.flatMap(table => {
    const links = recordLinks(nodes, table);
    return table.fields.filter(f => links.get(f.id) === parent.id).map(field => ({
      table, field, id: table.id + '/' + field.id, name: table.name + ' · ' + field.name,
    }));
  });
}

export function fieldProblems(design: Design, identity?: (row: Row) => string) {
  const money = dollarFields(design);
  const resolved = effectiveTables(design, money);
  const issues: DataIssue[] = [];
  const { tables } = design;
  const nodes = layouts(design).flatMap(layout => entries(layout.layers));
  const links = new Map(tables.map(t => [t, recordLinks(nodes, t)]));
  for (const t of tables) {
    const key = (row: Row, i: number) => identity ? identity(row) : t.rowIds?.[i];
    const fields = new Map(t.fields.map(f => [f.id, f]));
    for (const f of t.fields) {
      const report = (message: string, row = -1) => issues.push({ table: t.id, field: f.id, row,
        message: t.name + ' · ' + (row < 0 ? '' : 'Row ' + (row + 1) + ' · ') + f.name + ' ' + message });
      if (f.money && f.type !== 'number') report('must be a number to show dollars.');
      const start = fields.get(f.notBefore ?? '');
      if (f.notBefore && (!start || start === f || start.type !== 'date' || f.type !== 'date'))
        report('needs another date field for Not before.');
      const d = f.derived;
      if (d) {
        const child = tables.find(other => other.id === d.table);
        if (!child || child === t || links.get(child)?.get(d.relation) !== t.id)
          report('needs a related table linked by record ID.');
        const amount = child?.fields.find(col => col.id === d.field);
        if (d.kind === 'sum' && (!amount || amount.type !== 'number' || amount.derived))
          report('needs a direct numeric field to sum.');
        const capacity = fields.get(d.capacity ?? '');
        if (d.kind === 'remaining' && (!capacity || capacity.type !== 'number' || capacity.derived || money.has(capacity)))
          report('needs a numeric capacity field.');
        if (f.defaultValue || f.type !== 'number' || f.fact || t.rows.some(r => Object.hasOwn(r, f.id)))
          report('is calculated. Remove stored values and defaults.');
        continue;
      }
      const rule = f.parentRule;
      if (rule) {
        const parent = tables.find(other => other.id === rule.table);
        const state = parent?.fields.find(v => v.id === rule.where);
        if (!parent || links.get(t)?.get(f.id) !== parent.id)
          report('needs its original parent record link.');
        if (rule.where && (!state || state.type !== 'text' || !rule.matches?.trim() ||
            rule.matches.split('|').some(value => !value.trim() || cellIssue(state, value.trim()))))
          report('needs allowed values from the parent field.');
        const remaining = parent?.fields.find(v => v.id === rule.capacity)?.derived;
        if (rule.capacity && (remaining?.kind !== 'remaining' || remaining.table !== t.id || remaining.relation !== f.id))
          report('needs a remaining capacity calculation for these records.');
      }
      const defaultIssue = cellIssue(f, f.defaultValue ?? '', money.has(f));
      if (defaultIssue) report('needs ' + defaultIssue + ' as the new row default.');
      if (start && f.defaultValue && start.defaultValue && f.defaultValue < start.defaultValue)
        report('must not default to a date before ' + start.name + '.');
      const isAmount = tables.some(p => p.fields.some(a => a.derived?.kind === 'sum' &&
        a.derived.table === t.id && a.derived.field === f.id));
      const isCapacity = t.fields.some(a => a.derived?.kind === 'remaining' && a.derived.capacity === f.id);
      const parent = tables.find(other => other.id === links.get(t)?.get(f.id));
      const keys = parent && new Set(parent.rows.map((row,i) => identity ? identity(row) : parent.rowIds?.[i]));
      for (const [i, row] of t.rows.entries()) {
        const raw = row[f.id] ?? '';
        const issue = cellIssue(f, raw, money.has(f));
        if (issue) report('needs ' + issue + '.', i);
        else if (start && raw && row[start.id] && raw.trim() < row[start.id]!.trim())
          report('must be on or after ' + start.name + '.', i);
        else if (isAmount && !raw.trim()) report('needs an amount for the related total.', i);
        else if (isCapacity && (!raw.trim() || !Number.isSafeInteger(+raw) || +raw < 0))
          report('needs a nonnegative whole number.', i);
        else if (parent && keys && (rule || parent.fields.some(c => c.derived?.table === t.id && c.derived.relation === f.id)) && !keys.has(raw)) report('needs a linked parent record.', i);
      }
    }
    if (t.fields.some(f => f.derived)) {
      const projected = { ...resolved.find(source => source.id === t.id)!, rowIds: t.rows.map((r,i) => key(r,i) ?? '') };
      for (const [i,row] of calculatedRows(resolved, projected).entries())
        for (const f of t.fields) if (f.derived && row[f.id] === '')
          issues.push({ table:t.id, field:f.id, row:i, message:t.name + ' · Check the linked values for ' + f.name + '.' });
    }
  }
  return issues;
}
