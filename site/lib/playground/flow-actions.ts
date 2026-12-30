// Follow the same screens, IDs, roles, conditions and connections as the
// map. Candidates explain which rules a change can feed. Only Preview can
// resolve a particular person's records, selections and service response.
import { conditionLabel, predicates as rules, disjoint, testCondition } from './predicates.ts';
import { components, type Layer } from './catalog.ts';
import { effectiveTables } from './calculations.ts';
import { dataRules } from './data-rules.ts';
import { checkDesign, conditionValues, routes } from './checks.ts';
import { bindingTable, entries, type Design, type Table } from './model.ts';
import type { Domain } from './provenance.ts';

type Predicate = { table?: string; field: string; operator: unknown; operand: unknown };
type Write = { table: string; field: string; value: string };
const choice = (layer: Layer, key: string) =>
  components[layer.type]!.props.find(prop => prop.key === key)?.choices?.[String(layer[key])];
const field = (table: Table | undefined, id: unknown) => table?.fields.find(f => f.id === id)?.name || 'Missing field';

export function flowActions(design: Design, domain?: Domain) {
  const tree = entries(design.layers);
  const links = routes(design, tree);
  const findings = checkDesign(design).filter(f => !f.standalone);
  const tables = effectiveTables(design);
  const tableById = (id: unknown) => tables.find(t => t.id === id);
  const pageById = (id: unknown) => design.layers.find(p => p.id === id);
  const actions = tree.flatMap(entry => {
    const { item, parents } = entry;
    const page = parents[0] ?? item;
    const local = item.type === 'record-action';
    const service = item.operation ? domain?.operations[String(item.operation)] : undefined;
    const connections = links.filter(link => link.entry === entry && link.target);
    // Show a form in context, once for each way into it. Standalone forms
    // remain inspectable even before there is a route.
    const orphan = item.type === 'modal' && item.source && !links.some(link => link.target === item.id);
    if (!local && !item.operation && !connections.length && !orphan) return [];
    const destinations = local || item.operation || orphan ? [undefined] : connections;
    return destinations.map(link => {
      const target = pageById(link?.target ?? (orphan ? item.id : item.target));
      const form = target?.type === 'modal' && target.source ? target : undefined;
      const roleId = item.availableTo || form?.availableTo;
      const role = roleId ? design.roles?.find(r => r.id === roleId)?.name ?? 'Missing role' :
        item.operation ? 'Service rules' : design.roles?.length ? 'All roles' : '';
      const conditions = new Set<string>();
      const predicates: Predicate[] = [];
      const writes: Write[] = [];
      const effects: string[] = [];
      const behavior: string[] = [];
      const table = tableById(local ? item.source : form?.source);
      if (local || form) for (const rule of dataRules(tables, form ?? item)) conditions.add(rule);
      function guard(n: Layer, source?: Table) {
        for (const [key, op, matches] of rules) {
          if (!n[key]) continue;
          conditions.add(field(source, n[key]) + ' ' + conditionLabel(n[op], n[matches]));
          predicates.push({ table: source?.id, field: String(n[key]), operator: n[op], operand: n[matches] });
        }
      }
      for (const ancestor of parents) {
        if (ancestor.type === 'collection') guard(ancestor, tableById(ancestor.source));
        if (ancestor.showWith) {
          const owner = tree.find(e => e.item === ancestor)!;
          conditions.add(field(bindingTable(owner, 'field', design, 'showWith'), ancestor.showWith) + ' has a value');
        }
        if (ancestor.showIf) {
          const name = tree.find(e => e.item.id === ancestor.showIf)?.item.label ?? 'Answer';
          conditions.add(name + (ancestor.equals ? ' is ' + ancestor.equals : ' has a value'));
        }
        if (ancestor.whenListsEmpty) conditions.add('Other lists are empty');
      }
      if (item !== form && (item.where || item.andWhere)) {
        const binding = components[item.type]!.props.find(prop => prop.key === 'where')?.binding;
        guard(item, bindingTable(entry, binding ?? 'field', design, 'where'));
      }
      if (item.whenChosen && item.whenChosen !== 'always')
        conditions.add(choice(item, 'whenChosen') ?? String(item.whenChosen));
      if (item.state === 'disabled' || item.state === 'loading') conditions.add('Unavailable · ' + item.state);
      if (item.operation) {
        for (const rule of service ? service.rules : []) conditions.add(rule);
        effects.push(service ? service.name : String(item.operation));
        if (service?.confirmation) behavior.push('Confirm “' + service.confirmation.title + '”');
      }
      function write(to: Table | undefined, key: unknown, value: unknown) {
        effects.push(field(to, key) + ' → ' + (value || 'empty'));
        if (to && key) writes.push({ table: to.id, field: String(key), value: String(value ?? '') });
      }
      if (local) {
        if (item.limitField) conditions.add(field(table, item.limitField) + ' at most ' + item.ceiling);
        if (item.checkOverlap) conditions.add('No overlap with ' + conditionValues(item.reserved).join(' or ') +
          (item.overlapGroup ? ' for the same ' + field(table, item.overlapGroup) : ''));
        if (item.reasonLabel) conditions.add(item.reasonLabel + ' required');
        if (item.effect === 'remove') effects.push('Delete');
        else if (item.effect === 'notice') effects.push('Show message');
        else {
          write(table, item.property, item.setValue);
          if (item.effect === 'exclusive') effects.push('Other rows → ' + (item.otherValue || 'empty'));
          if (item.pair && item.pair !== 'none') effects.push('Related row → ' + item.pairSet);
          if (item.historyTable) effects.push('Add to ' + (tableById(item.historyTable)?.name || 'missing table') +
            (item.reasonLabel ? ' with ' + item.reasonLabel : ''));
        }
        if (item.confirm) behavior.push('Confirm “' + item.confirm + '”');
        if (item.response !== 'instant') behavior.push(choice(item, 'response') ?? '');
        if (item.undoable) behavior.push('Offer Undo');
        if (item.closeAfter) behavior.push('Close after success');
      }
      if (form) {
        const parent = tableById(form.parentSource);
        guard(form, parent ?? table);
        const fields = entries([form]).filter(e => e.item.type === 'question' && e.item.writeField);
        const questions = fields.map(e => e.item);
        for (const { item: q, parents } of fields) {
          const when = [...parents, q].filter(p => p.showIf).map(p => {
            const dependency = tree.find(e => e.item.id === p.showIf)?.item.label ?? 'Answer';
            return dependency + (p.equals ? ' is ' + p.equals : ' has a value');
          });
          const applies = when.length ? ' when ' + when.join(' and ') : '';
          if (q.required || applies)
            conditions.add(q.label + (q.required ? ' required' : ' shown') + applies);
          if (q.kind === 'number') {
            const minimum = String(q.minimum ?? '').trim();
            const maximum = String(q.maximum ?? '').trim();
            const bounds = [minimum && 'at least ' + minimum, maximum && 'at most ' + maximum,
              (q.format === 'usd' || table?.fields.find(f => f.id === q.writeField)?.money) &&
                'USD, up to two decimal places'].filter(Boolean);
            if (bounds.length) conditions.add(q.label + ' · ' + bounds.join(', ') + applies);
          }
        }
        const verb = form.writeMode === 'create' ? 'Create' : form.writeMode === 'edit' ? 'Edit' : 'Edit or create';
        effects.push(verb + ' · ' + questions.map(q => field(table, q.writeField)).join(', '));
        if (form.writeMode === 'create') {
          for (const f of table?.fields ?? []) {
            if (f.defaultValue && !questions.some(q => q.writeField === f.id) && f.id !== form.relation)
              write(table, f.id, f.defaultValue);
          }
        }
        if (parent && form.parentProperty) write(parent, form.parentProperty, form.parentValue);
      } else {
        for (const route of link ? [link] : connections)
          effects.push('Open ' + (pageById(route.target)?.label || 'missing screen'));
      }
      const label = link?.name || item.label || components[item.type]!.name;
      const ids = [item.id, ...(form ? entries([form]).map(e => e.item.id) : [])];
      return {
        page, item, label, form, role, target, predicates, writes, effects, conditions: [...conditions], behavior,
        context: local ? [table?.name, choice(item, 'scope')].filter(Boolean).join(' · ') : table?.name,
        issues: findings.filter(f => ids.includes(f.id)),
      };
    });
  });
  return actions;
}

export type FlowAction = ReturnType<typeof flowActions>[number];

export function followUps(action: FlowAction, actions: FlowAction[]) {
  return actions.filter(next => {
    if (next === action) return false;
    if (action.target && !action.form && next.page === action.target) return true;
    // Match the actual table and column. Other conditions, including those
    // from the destination queue, still have to hold when the visitor arrives.
    let follows = false;
    for (const guard of next.predicates) {
      const same = (other: Write | Predicate) => other.table === guard.table && other.field === guard.field;
      const write = action.writes.find(same);
      if (write) {
        if (!testCondition(write.value, guard.operator, guard.operand)) return false;
        follows = true;
      } else {
        const prior = action.predicates.filter(same);
        if (prior.some(p => disjoint(p.operator, p.operand, guard.operator, guard.operand))) return false;
        // An edit returns to its caller. A condition that still holds after
        // the edit can make a second action possible, such as resubmission.
        if (action.form?.writeMode === 'edit' && next.page === action.page && prior.length &&
            action.form.source === guard.table && !entries([action.form]).some(e => e.item.writeField === guard.field))
          follows = true;
      }
    }
    return follows;
  });
}
