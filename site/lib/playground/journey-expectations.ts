// The designer declares these before recording. The player only supplies
// observations. Neither the editor nor the service accepts a claimed verdict.
import { decisionRecords, effectiveTables } from './calculations.ts';
import type { Layer } from './catalog.ts';
import { calculatedTables, relatedBlocker } from './decision.ts';
import { inScope } from './checks.ts';
import { testCondition } from './predicates.ts';
import { deserialize, type Document } from './document.ts';
import { cellIssue, entries, type Design, type Field } from './model.ts';
import { validationRules, type Checkpoint, type Expectation, type ValidationIssue } from './journey-contract.ts';

export const expectationLimit = 24;
type Result = Pick<Expectation, 'outcome' | 'issue' | 'write'>;
type Choice = { action: string; label: string; numbers: Field[]; results: { label: string; spec: Result }[] };
type State = 'Verified' | 'Failed' | 'Untested';
export type Finding = { label: string; state: State; step?: number; observed?: string };
const amount = (field: Field | undefined, value: string) => field?.money ? '$' + Number(value).toFixed(2) : value;

export function expectationChoices(design: Design): Choice[] {
  const tree = entries(design.layers);
  const tables = effectiveTables(design);
  const choices: Choice[] = [];
  for (const { item, parents } of tree) {
    const form = item.type === 'modal';
    if (!form && item.type !== 'record-action') continue;
    const table = tables.find(t => t.id === item.source);
    if (!table || (!form && item.effect === 'notice')) continue;
    const actor = design.roles?.find(r => r.id === item.availableTo);
    const label = [actor?.name, parents[0]?.label, item.label].filter(Boolean).join(' · ');
    const results: Choice['results'] = [];
    const reject = (field: string, name: string, rule: ValidationIssue['rule']) =>
      results.push({ label: 'Reject · ' + name + ' · ' + validationRules[rule],
        spec: { outcome: 'invalid', issue: { field, rule } } });
    if (form) {
      results.push({ label: 'Save form', spec: { outcome: 'saved' } });
      for (const { item: q } of entries([item])) {
        if (q.type !== 'question' && q.type !== 'field-shell') continue;
        if (q.required) reject(q.id, q.label, 'required');
        if (q.kind === 'date') {
          reject(q.id, q.label, 'date');
          if (table.fields.some(f => f.notBefore && (f.id === q.writeField ||
              (f.notBefore === q.writeField && !entries([item]).some(e => e.item.writeField === f.id)))))
            reject(q.id, q.label, 'comparison');
        }
        if (q.kind === 'number') {
          reject(q.id, q.label, 'number');
          if (q.format === 'usd' || table.fields.find(f => f.id === q.writeField)?.money) {
            reject(q.id, q.label, 'precision');
            reject(q.id, q.label, 'amountRange');
          }
          if (String(q.minimum ?? '').trim()) reject(q.id, q.label, 'minimum');
          if (String(q.maximum ?? '').trim()) reject(q.id, q.label, 'maximum');
        }
      }
    } else {
      const field = table.fields.find(f => f.id === item.property);
      if (field && item.scope === 'row' && ['set','exclusive'].includes(String(item.effect))) {
        // Let the author pick a different intended value from the one wired up.
        const states = new Set(field.states?.map(s => s.name));
        for (const { item: n } of tree)
          if (n.type === 'record-action' && n.source === item.source && n.property === item.property && n.setValue)
            states.add(String(n.setValue));
        for (const value of states)
          results.push({ label: field.name + ' → ' + value, spec: { outcome: 'changed', write: { field: field.id, value } } });
      }
      if (item.reasonLabel) reject(String(item.historyReason), String(item.reasonLabel), 'required');
      if (item.response === 'offline' || item.response === 'fail')
        results.push({ label: (item.response === 'offline' ? 'Offline' : 'Failure') + ' · No writes',
          spec: { outcome: item.response } });
    }
    if (results.length) choices.push({ action: item.id, label, results,
      numbers: form ? [] : table.fields.filter(f => f.type === 'number') });
  }
  return choices;
}

const sameResult = (a: Result, b: Result) => a.outcome === b.outcome &&
  a.issue?.field === b.issue?.field && a.issue?.rule === b.issue?.rule &&
  a.write?.field === b.write?.field && a.write?.value === b.write?.value;
const exact = (o: object, keys: string[]) => !!o && typeof o === 'object' && !Array.isArray(o) &&
  Object.keys(o).every(k => keys.includes(k));
export function validBoundary(field: Field, value: string) {
  return typeof value === 'string' && value.length <= 32 && /^-?(?:\d+\.?\d*|\.\d+)$/.test(value) &&
    !cellIssue(field, value) && Math.abs(Number(value)) < 2 ** 46;
}

export function validExpectations(checks: Expectation[], design: Design) {
  if (!Array.isArray(checks) || !checks.length || checks.length > expectationLimit) return false;
  const choices = expectationChoices(design);
  return checks.every(check => {
    if (!exact(check, ['action','outcome','issue','write','at']) ||
        (check.issue !== undefined && (!exact(check.issue, ['field','rule']) || !check.issue.field)) ||
        (check.write !== undefined && (!exact(check.write, ['field','value']) || !check.write.field))) return false;
    const choice = choices.find(c => c.action === check.action);
    if (!choice?.results.some(r => sameResult(r.spec, check))) return false;
    const at = check.at;
    return at === undefined || (exact(at, ['field','value']) &&
      choice.numbers.some(f => f.id === at.field && validBoundary(f, at.value)));
  });
}

// A reviewer decision is one transaction. Matching the visible status is
// insufficient if a previous decision disappeared or the new entry points
// at another record with the same title.
function decisionLogged(design: Design, item: Layer, step: Checkpoint, previous?: Checkpoint) {
  if (!item.historyTable) return true;
  const table = design.tables.find(t => t.id === item.historyTable);
  if (!table || !step.row) return false;
  const before = decisionRecords(table, previous);
  const after = new Map(decisionRecords(table, step).map(row => [row.id, row.cells]));
  for (const { id, cells } of before) {
    const saved = after.get(id);
    if (!saved || table.fields.some(f => cells[f.id] !== saved[f.id])) return false;
    after.delete(id);
  }
  const [entry] = after.values();
  const actor = design.roles?.find(r => r.id === step.actor);
  return after.size === 1 && entry?.[String(item.historyParent)] === step.row &&
    entry[String(item.historyResult)] === item.setValue &&
    (!item.reasonLabel || !!entry[String(item.historyReason)]?.trim()) &&
    (!item.historyActor || entry[String(item.historyActor)] === actor?.name);
}

export function expectationReport(doc: Document, checks: Expectation[] = [], steps: Checkpoint[] = [], intent = doc) {
  const { design } = deserialize(doc);
  const tree = entries(design.layers);
  const choices = expectationChoices(design);
  const planned = intent === doc ? choices : expectationChoices(deserialize(intent).design);
  const findings: Finding[] = checks.map(check => {
    const action = planned.find(c => c.action === check.action);
    const outcome = action?.results.find(r => sameResult(r.spec, check));
    const field = action?.numbers.find(f => f.id === check.at?.field);
    const label = [action?.label ?? 'Action no longer available',
      check.at && (field?.name ?? 'Removed field') + ' = ' + amount(field, check.at.value),
      outcome?.label ?? 'Result no longer available'].filter(Boolean).join(' · ');
    return { label, state: 'Untested' };
  });
  // The two affirmative choices of a routed approval are alternatives.
  // A forward where Approve was expected is contrary evidence, not a skip.
  const alternative = new Map<string, string>();
  const gaps = new Map<string, string>();
  const boundary = (action: string, field: string, value: number) => JSON.stringify([action, field, value]);
  for (const { item } of tree) {
    if (!item.routeAction || !item.approvalAction) continue;
    const yes = String(item.approvalAction), forward = String(item.routeAction);
    alternative.set(yes, forward);
    alternative.set(forward, yes);
    const route = tree.find(e => e.item.id === forward)?.item;
    const field = choices.find(c => c.action === forward)?.numbers.find(f => f.id === route?.andWhere);
    if (!route || field?.type !== 'number' || !['gt','gte','lt','lte'].includes(String(route.andOperator))) continue;
    const edge = Number(route.andMatches);
    const delta = field.derived && field.derived.kind !== 'sum' ? 1 : 0.01;
    const sign = ['gt','lte'].includes(String(route.andOperator)) ? 1 : -1;
    for (const n of [edge, Number((edge + delta * sign).toFixed(2))]) {
      if (checks.some(c => (c.action === forward || c.action === yes) && c.at?.field === field.id &&
          Number(c.at.value) === n)) continue;
      const action = testCondition(n, route.andOperator, route.andMatches) ? forward : yes;
      const expected = choices.find(c => c.action === action)?.label ?? route.label;
      gaps.set(boundary(forward, field.id, n), expected + ' · ' + field.name + ' = ' + amount(field, String(n)));
    }
  }

  steps.forEach((step, index) => {
    if (!checks.length && !gaps.size) return;
    const actual = choices.find(c => c.action === step.action);
    const item = tree.find(e => e.item.id === step.action)?.item;
    if (!actual || !item) return;
    const previous = steps[index - 1];
    const source = String(item.source);
    // Rebuild the selected row from the last committed changes. Do not
    // trust the display name, list position or an after-the-fact amount.
    const tables = calculatedTables(design, previous);
    const table = tables.find(t => t.id === source);
    const base = design.tables.find(t => t.id === source);
    if (!table || !base) return;
    const row = step.row ? table.rows[table.rowIds?.indexOf(step.row) ?? -1] : undefined;
    const after = step.row ? decisionRecords(base, step).find(r => r.id === step.row)?.cells : undefined;
    const cells = row ?? after;
    const blocker = cells && step.row && relatedBlocker(item, tables, table, { id: step.row, cells });
    const changed = step.outcome === 'changed' && !!row && !!after &&
      !blocker && inScope(item, row) && row[String(item.property)] !== after[String(item.property)] &&
      after[String(item.property)] === item.setValue;
    const logged = changed && decisionLogged(design, item, step, previous);
    const other = alternative.get(step.action);
    if (other && row && logged) {
      for (const field of actual.numbers) {
        if (!row[field.id]?.trim()) continue;
        const n = Number(row[field.id]);
        gaps.delete(boundary(step.action, field.id, n));
        gaps.delete(boundary(other, field.id, n));
      }
    }
    // Each attempt can check one declared result. A retry cannot erase a
    // failure. Prefer an exact boundary to a check for any value.
    const candidates = checks.map((c, i) => ({ c, i })).filter(({ c, i }) =>
      findings[i]!.state === 'Untested' && (c.action === step.action || c.action === other) &&
      (!c.at || (row?.[c.at.field]?.trim() && Number(row[c.at.field]) === Number(c.at.value))));
    const match = candidates.find(({ c }) => c.at) ?? candidates[0];
    if (!match) return;
    const { c, i } = match;
    const result = findings[i]!;
    const noWrites = JSON.stringify(previous?.changes ?? []) === JSON.stringify(step.changes);
    const observed = c.write && after ? after[c.write.field] : undefined;
    const matches = c.action === step.action && step.outcome === c.outcome &&
      (!item.availableTo || item.availableTo === step.actor) &&
      (!c.write || (logged && c.write.field === item.property && observed === c.write.value)) &&
      (!c.issue || step.issues?.some(issue => issue.field === c.issue!.field && issue.rule === c.issue!.rule)) &&
      (c.outcome === 'saved' ? !blocker && !!after && (item.writeMode === 'create' ? !row : !!row) : c.outcome === 'changed' || noWrites);
    result.state = matches ? 'Verified' : 'Failed';
    result.step = index + 1;
    const write = actual.results.find(r => r.spec.write?.field === c.write?.field && observed && r.spec.write?.value === observed);
    result.observed = actual.label + ' · ' + (step.issues?.length
      ? step.issues.map(issue => validationRules[issue.rule]).join(', ')
      : blocker || (changed && !logged ? 'Incomplete decision history' : write?.label ?? step.outcome));
  });
  return { findings, untested: [...gaps.values()] };
}
