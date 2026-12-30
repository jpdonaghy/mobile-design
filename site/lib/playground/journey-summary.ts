import { entries, parentLink, type Table } from './model.ts';
import { deserialize, type Document } from './document.ts';
import { validationRules, type Checkpoint, type JourneyView } from './journey-contract.ts';
import { predicates, conditionLabel, testCondition } from './predicates.ts';
import { decisionConflicts, routes } from './checks.ts';
import { calculatedTables, relatedBlocker } from './decision.ts';

const outcome = {
  invalid: 'Try an incomplete or invalid answer. Expect validation and no writes.',
  saved: 'Save the form', changed: 'Complete the action', offline: 'Expect offline and Retry',
  fail: 'Expect a failed update and Retry', undo: 'Use Undo',
};
const retry = (step?: Checkpoint) => step?.outcome === 'offline' || step?.outcome === 'fail';

function rowLabel(table: Table | undefined, row: string) {
  if (row.startsWith('preview:')) return 'Created record ' + (Number(row.slice(8)) + 1);
  const i = table?.rowIds?.indexOf(row) ?? -1;
  return i < 0 ? 'Missing row' : 'Row ' + (i + 1);
}

function record(table: Table | undefined, row: string, step?: Checkpoint) {
  const base = table?.rows[table.rowIds?.indexOf(row) ?? -1];
  const patch = step?.changes.find(r => r.row === row && r.table === table?.id);
  return patch ? (patch.cells && { ...base, ...patch.cells }) : base;
}

// Checkpoints contain cumulative edits relative to the pinned document.
// Compare both overlays, including a row restored to its original value by Undo.
export function explain(doc: Document) {
  // Preview uses the current display names for named states, including defaults.
  const { design } = deserialize(doc);
  const nodes = entries(design.layers);
  const layers = new Map(nodes.map(e => [e.item.id, e]));
  const links = nodes.map(parentLink);
  const title = (id: string) => layers.get(id)?.item.label || 'Removed action';
  function name(source: unknown, row: string, step?: Checkpoint) {
    const table = design.tables.find(t => t.id === source);
    const id = table?.fields.find(f => !links.some(l => l && l.table === source && l.field === f.id))?.id;
    return id && record(table, row, step)?.[id];
  }
  return (step: Checkpoint, previous?: Checkpoint) => {
    const who = doc.roles?.find(r => r.id === step.actor)?.name;
    const entry = layers.get(step.action);
    const screen = entry?.parents[0]?.label;
    const again = retry(previous) && previous?.action === step.action && previous.row === step.row;
    const source = design.tables.find(t => t.id === entry?.item.source);
    const target = step.row && [name(source?.id, step.row, previous), rowLabel(source, step.row)].filter(Boolean).join(' · ');
    const lines = [[who, screen, target, again && 'Retry', title(step.action)].filter(Boolean).join(' · '), outcome[step.outcome]];
    for (const issue of step.issues ?? []) {
      const question = layers.get(issue.field)?.item;
      const label = entry?.item.type === 'record-action' ? entry.item.reasonLabel :
        question?.label || source?.fields.find(f => f.id === issue.field)?.name;
      const trigger = question?.showIf && layers.get(String(question.showIf))?.item.label;
      const when = trigger ? ' when ' + trigger + (question?.equals ? ' is ' + question.equals : ' has a value') : '';
      lines.push((label || 'Field') + ' · ' + validationRules[issue.rule] + when);
    }
    const initial = lines.length;
    const affected = new Map([...(previous?.changes ?? []), ...step.changes].map(c => [JSON.stringify([c.table, c.row]), c]));
    for (const c of affected.values()) {
      const table = design.tables.find(t => t.id === c.table);
      if (!table) continue;
      const before = record(table, c.row, previous), after = record(table, c.row, step);
      const details = table.fields.flatMap(f => {
        if (!after || after[f.id] === before?.[f.id]) return [];
        const link = links.find(l => l?.table === table.id && l.field === f.id);
        const raw = after[f.id];
        const value = link && raw ? [name(link.source, raw, step),
          rowLabel(design.tables.find(t => t.id === link.source), raw)].filter(Boolean).join(' · ') : raw;
        return [f.name + ' → ' + (value || 'Empty')];
      });
      if (!after && before) details.push('Removed record');
      if (details.length) lines.push([table.name, name(c.table, c.row, previous), ...details].filter(Boolean).join(' · '));
    }
    if (lines.length === initial) lines.push('No record changes');
    const actions = [...new Set(step.offered.map(a =>
      retry(step) && a.id === step.action && (!a.row || a.row === step.row) ? 'Retry' : title(a.id)))];
    if (actions.length) lines.push('Available next · ' + actions.join(', '));
    return lines;
  };
}

// Detect only provable blockers automatically. A missing callback alone may
// mean the reviewer has yet to switch role or open the right record.
export function diagnose(doc: Document) {
  const { design } = deserialize(doc);
  const nodes = entries(design.layers);
  const layers = new Map(nodes.map(e => [e.item.id, e]));
  const targets = new Set(routes(design, nodes).map(r => r.target));
  const conflicts = decisionConflicts(design, nodes);
  const table = (id: unknown) => design.tables.find(t => t.id === id);
  const role = (id: unknown) => design.roles?.find(r => r.id === id)?.name;
  function blocked(step: Checkpoint, prior?: Checkpoint) {
    const entry = layers.get(step.action);
    if (!entry) return 'The recorded action was removed.';
    const { item, parents } = entry;
    if (step.actor && !role(step.actor)) return 'The recorded participant was removed.';
    if (item.availableTo && item.availableTo !== step.actor)
      return 'Only ' + (role(item.availableTo) ?? 'a missing participant') + ' can use this action.';
    if (item.type === 'modal' && item !== design.layers[0] && !targets.has(item.id))
      return 'No action opens this form.';
    const conflict = conflicts.find(f => f.id === item.id);
    if (conflict) return conflict.message;
    if (item.type !== 'modal' && item.type !== 'record-action') return;
    if (!step.row || step.outcome === 'undo' || (item.type === 'modal' && item.writeMode === 'create')) return;
    const tables = calculatedTables(design, prior);
    const source = tables.find(t => t.id === item.source);
    const row = source?.rows[source.rowIds?.indexOf(step.row) ?? -1];
    if (!row || !source) {
      if (item.type === 'modal' && item.writeMode !== 'edit' && step.row.startsWith('preview:')) return;
      return 'The selected record is missing from ' + (source?.name || 'the table') + '.';
    }
    const unavailable = relatedBlocker(item, tables, source, { id: step.row, cells: row });
    if (unavailable) return unavailable;
    for (const node of [item, ...parents.filter(p => p.type === 'collection' && p.source === item.source)]) {
      for (const [key, operator, matches] of predicates) {
        if (!node[key]) continue;
        const field = source?.fields.find(f => f.id === node[key]);
        if (!field) return 'A field used by the action’s condition was removed.';
        const actual = row[field.id];
        if (!testCondition(actual, node[operator], node[matches])) {
          return 'Condition for ' + node.label + ' · ' + field.name + ' ' + conditionLabel(node[operator], node[matches]) +
            '. This record has ' + (actual || 'an empty value') + '.';
        }
      }
    }
  }
  function current(view: JourneyView) {
    const page = layers.get(view.page)?.item;
    const names = new Set(view.offered.map(a => layers.get(a.id)?.item.label).filter(Boolean));
    return [[role(view.actor), page?.label, view.row && rowLabel(table(page?.source), view.row)].filter(Boolean).join(' · '),
      names.size ? 'Available now · ' + [...names].join(', ') : 'No actions are currently offered.'];
  }
  return { blocked, current };
}
