import { entries, parentLink } from './model.ts';
import { deserialize, type Document } from './document.ts';
import type { Checkpoint } from './journey-contract.ts';

const outcome = {
  invalid: 'Try an incomplete or invalid answer. Expect validation and no writes.',
  saved: 'Save the form', changed: 'Complete the action', offline: 'Expect offline and Retry',
  fail: 'Expect a failed update and Retry', undo: 'Use Undo',
};
const retry = (step?: Checkpoint) => step?.outcome === 'offline' || step?.outcome === 'fail';

// Checkpoints contain cumulative edits relative to the pinned document.
// Compare both overlays, including a row restored to its original value by Undo.
export function explain(doc: Document) {
  // Preview uses the current display names for named states, including defaults.
  const { design } = deserialize(doc);
  const nodes = entries(design.layers);
  const layers = new Map(nodes.map(e => [e.item.id, e]));
  const links = nodes.map(parentLink);
  const title = (id: string) => layers.get(id)?.item.label || 'Removed action';
  function record(source: unknown, row: string, step?: Checkpoint) {
    const table = design.tables.find(t => t.id === source);
    const base = table?.rows[table.rowIds?.indexOf(row) ?? -1];
    const patch = step?.changes.find(r => r.row === row && r.table === source);
    return patch ? (patch.cells && { ...base, ...patch.cells }) : base;
  }
  function name(source: unknown, row: string, step?: Checkpoint) {
    const id = design.tables.find(t => t.id === source)?.fields[0]?.id;
    return id && record(source, row, step)?.[id];
  }
  return (step: Checkpoint, previous?: Checkpoint) => {
    const who = doc.roles?.find(r => r.id === step.actor)?.name;
    const entry = layers.get(step.action);
    const screen = entry?.parents[0]?.label;
    const again = retry(previous) && previous?.action === step.action && previous.row === step.row;
    const target = step.row && name(entry?.item.source, step.row, previous);
    const lines = [[who, screen, target, again && 'Retry', title(step.action)].filter(Boolean).join(' · '), outcome[step.outcome]];
    const affected = new Map([...(previous?.changes ?? []), ...step.changes].map(c => [JSON.stringify([c.table, c.row]), c]));
    for (const c of affected.values()) {
      const table = design.tables.find(t => t.id === c.table);
      if (!table) continue;
      const before = record(c.table, c.row, previous), after = record(c.table, c.row, step);
      const details = table.fields.flatMap(f => {
        if (!after || after[f.id] === before?.[f.id]) return [];
        const link = links.find(l => l?.table === table.id && l.field === f.id);
        const raw = after[f.id];
        const value = link && raw ? name(link.source, raw, step) || 'Linked record' : raw;
        return [f.name + ' → ' + (value || 'Empty')];
      });
      if (!after && before) details.push('Removed record');
      if (details.length) lines.push([table.name, name(c.table, c.row, previous), ...details].filter(Boolean).join(' · '));
    }
    if (lines.length === 2) lines.push('No record changes');
    const actions = [...new Set(step.offered.map(a =>
      retry(step) && a.id === step.action && (!a.row || a.row === step.row) ? 'Retry' : title(a.id)))];
    if (actions.length) lines.push('Available next · ' + actions.join(', '));
    return lines;
  };
}
