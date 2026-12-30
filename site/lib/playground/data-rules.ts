// Shared by the feature flow, single-action reviews and whole journeys.
// Use the names from the pinned revision, including both ends of a link.
import type { Layer } from './catalog.ts';
import { entries, type Field, type Table } from './model.ts';
import { conditionLabel } from './predicates.ts';

const column = (t: Table | undefined, id: unknown) => t?.fields.find(f => f.id === id);
const name = (t: Table | undefined, id: unknown) => column(t, id)?.name ?? 'Missing field';

export function dataRules(tables: Table[], item: Layer) {
  const table = (id: unknown) => tables.find(t => t.id === id);
  const source = table(item.source);
  const conditions = new Set<string>();
  const scope = (id: unknown, link: unknown) => {
    const child = table(id);
    return (child?.name ?? 'Missing table') + (link
      ? ' linked to this record by ' + name(child, link) : ' across the whole table');
  };
  if (item.countTable)
    conditions.add('At least ' + (item.minRows ? name(source, item.minRows) : '1') + ' in ' +
      scope(item.countTable, item.countRelation));
  function formula(parent: Table | undefined, field?: Field) {
    const rule = field?.derived;
    if (!field || !rule) return;
    const operation = rule.kind === 'sum' ? 'sum of ' + name(table(rule.table), rule.field) :
      rule.kind === 'remaining' ? name(parent, rule.capacity) + ' minus count' : 'count';
    conditions.add(field.name + ' = ' + operation + ' in ' + scope(rule.table, rule.relation) +
      (field.money ? ' (USD, summed in cents)' : ''));
  }
  const used = new Set([item.where, item.andWhere, item.minRows, item.limitField, item.property]);
  if (item.type === 'modal') for (const { item: q } of entries([item])) if (q.writeField) used.add(q.writeField);
  for (const f of source?.fields ?? []) {
    if (used.has(f.id)) formula(source, f);
    if (f.notBefore && (used.has(f.id) || used.has(f.notBefore)))
      conditions.add(f.name + ' must be on or after ' + name(source, f.notBefore));
    const rule = f.parentRule;
    if (!rule) continue;
    const parent = table(rule.table);
    const related = 'Linked ' + (parent?.name ?? 'record') + ' via ' + f.name;
    if (rule.where) conditions.add(related + ' · ' + name(parent, rule.where) + ' ' + conditionLabel('is', rule.matches));
    if (rule.capacity && item.type === 'modal' && item.writeMode !== 'edit') {
      conditions.add(related + ' · ' + name(parent, rule.capacity) + ' must be positive before adding');
      formula(parent, column(parent, rule.capacity));
    }
  }
  return [...conditions];
}
