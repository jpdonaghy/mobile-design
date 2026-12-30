// Both runs remain immutable. Alignment is a reading aid. Every anchor is
// the original step number in its own recording, including unmatched steps.
import { designChanges } from './changes.ts';
import { deserialize } from './document.ts';
import { flowActions } from './flow-actions.ts';
import { mismatch, validationRules, type Checkpoint, type FixedJourney } from './journey-contract.ts';
import { explain } from './journey-summary.ts';
import { expectationReport } from './journey-expectations.ts';
import { comparisonFocus, comparisonParams, type JourneyComparison, type JourneyFeedback } from './journey-comparison-contract.ts';
import { entries, parentLink, type Entry, type Table } from './model.ts';
import { disposition } from './review-handoff.ts';
import { wordingIndex } from './wording.ts';

type Change = Checkpoint['changes'][number];
type StepPair = [number | null, number | null];
type Row = { steps: StepPair; differences: string[]; lines: [string[], string[]] };
const letter = (index: number) => index === 0 ? 'A' : 'B';
const key = (c: Change) => JSON.stringify([c.table, c.row]);
const sorted = (values: string[]) => [...new Set(values)].sort();
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const display = (s: string) => s.replace(/\s+/g, ' ').trim();

// A checkpoint contains cumulative edits. Recover only this step's writes,
// including removals and Undo restoring a previously changed cell to baseline.
function writes(tables: Map<string, Table>, step: Checkpoint, previous?: Checkpoint) {
  const before = new Map(previous?.changes.map(c => [key(c), c]));
  const after = new Map(step.changes.map(c => [key(c), c]));
  const created = new Map<string, string[]>();
  const changes: Change[] = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const { table, row } = (after.get(id) ?? before.get(id))!;
    const source = tables.get(table);
    const base = source?.rows[source.rowIds?.indexOf(row) ?? -1];
    const cells = (c?: Change) => c ? (c.cells && { ...base, ...c.cells }) : base;
    const from = cells(before.get(id)), to = cells(after.get(id));
    if (!to) {
      if (from) changes.push({ table, row });
      continue;
    }
    if (!from) {
      changes.push({ table, row, cells: to });
      if (row.startsWith('preview:')) {
        const ids = created.get(table) ?? [];
        ids.push(row);
        created.set(table, ids);
      }
      continue;
    }
    const fields = new Set([...Object.keys(from), ...Object.keys(to)]);
    const delta = Object.fromEntries([...fields].filter(f => from[f] !== to[f]).map(f => [f, to[f] ?? '']));
    if (Object.keys(delta).length) changes.push({ table, row, cells: delta });
  }
  return { changes, created };
}

// A form owns its questions and footer. A record action owns its conditions
// and its position in the containing screen, not every other button on it.
const appearance = ['gap','direction','inset','layout','beside','variant','style','multiline','wrapValue','hug'];
function scope({ item, parents }: Entry) {
  return [...parents, ...entries([item]).map(e => e.item)];
}

function index(run: FixedJourney) {
  const { design } = deserialize(run.document);
  const tree = entries(design.layers);
  const layers = new Map(tree.map(e => [e.item.id, e]));
  const tables = new Map(design.tables.map(t => [t.id, t]));
  const links = tree.map(parentLink);
  const flows = flowActions(design);
  const wording = wordingIndex(design, 'document').filter(f => !f.split);
  const describe = explain(run.document);
  const role = (id: string) => run.document.roles?.find(r => r.id === id)?.name ?? id;
  function action(entry: Entry) {
    const { item } = entry;
    const source = tables.get(String(item.source));
    const field = (id: unknown) => source?.fields.find(f => f.id === id)?.name;
    const controls = scope(entry);
    const related = flows.filter(f => (f.form ?? f.item).id === item.id);
    const conditions = sorted(related.flatMap(f => f.conditions));
    const fields = controls.filter(n => n.type === 'question');
    const identity = JSON.stringify([item.type, source?.name, role(String(item.availableTo || '')), item.writeMode, item.effect,
      field(item.property), item.setValue, fields.map(n => field(n.writeField)).sort()]);
    const ids = new Set([...controls.map(n => n.id), ...related.map(f => f.item.id)]);
    const copy = wording.filter(f => ids.has(f.layer)).map(f => [f.key, f.before]);
    const pages = new Set(related.map(f => f.page.id));
    // A detail's wide-screen placement is authored on the referring list.
    // This also applies to the correction flow launched from that detail.
    const wide = tree.filter(({ item: n }) => n.type === 'collection' &&
      n.interaction === 'open' && pages.has(String(n.target))).map(({ item: n }) => !!n.beside);
    const layout = controls.map(n => [n.type, field(n.writeField), ...appearance.map(k => n[k])]);
    const relevant = new Set(controls.flatMap(n => [n.where, n.andWhere, n.writeField, n.relation, n.minRows, n.limitField]));
    const constraints = (source?.fields ?? []).filter(f => relevant.has(f.id) || f.parentRule)
      .map(f => [f.id, f.notBefore, f.parentRule, f.derived, f.money]).filter(rule => rule.slice(1).some(Boolean));
    const rules = [...constraints, ...controls.map(n => [n.availableTo, n.where, n.operator, n.matches, n.andWhere,
      n.andOperator, n.andMatches, n.showIf, n.equals, n.required, n.kind, n.minimum, n.maximum,
      n.countTable, n.countRelation, n.minRows,
      n.type === 'question' && n.kind === 'number' && n.format === 'usd',
      n.options, n.writeField, n.property, n.setValue, n.writeMode, n.response, n.undoable, n.closeAfter,
      !!n.reasonLabel, n.historyTable, n.historyParent, n.historyResult, n.historyReason, n.historyActor])
      .filter(rule => rule.some(Boolean))].map(rule => JSON.stringify(rule)).sort();
    return { item, identity, copy, layout, wide, rules, conditions, effects: sorted(related.flatMap(f => f.effects)) };
  }
  const actions = new Map(tree.filter(e => ['record-action', 'modal'].includes(e.item.type))
    .map(e => [e.item.id, action(e)]));
  const steps = run.steps.map((step, i) => {
    const previous = run.steps[i - 1];
    const effect = writes(tables, step, previous);
    // The same person can submit several identical-looking forms. Prefer
    // the same committed operation over a coincidental preview serial.
    const evidence = JSON.stringify(effect.changes.map(c => [c.table, c.cells && Object.entries(c.cells)
      .filter(([field]) => !links.some(l => l?.table === c.table && l.field === field)).sort()]));
    const validation = step.issues?.map(i => JSON.stringify([i.field, i.rule])).sort();
    return { step, action: actions.get(step.action)!, actor: role(step.actor), lines: describe(step, previous), evidence, validation,
      effect, issues: step.issues?.map(issue => {
        const label = layers.get(issue.field)?.item.label || actions.get(step.action)?.item.reasonLabel ||
          tables.get(String(layers.get(step.action)?.item.source))?.fields.find(f => f.id === issue.field)?.name;
        return (label || 'Field') + ' · ' + validationRules[issue.rule];
      }) };
  });
  // Serial IDs are local to a run. An extra history entry changes all later
  // serials. Pair new rows only when their creating steps and tables align.
  const aliases = new Map<string, string>();
  function observation(i: number): Checkpoint {
    const { step, effect } = steps[i]!;
    const row = (id: string) => aliases.get(id) ?? id;
    return { ...step, row: step.row && row(step.row),
      offered: step.offered.map(a => ({ id: a.id, row: a.row && row(a.row) })),
      changes: effect.changes.map(c => {
        const cells = c.cells && { ...c.cells };
        for (const link of links) {
          if (!cells || link?.table !== c.table) continue;
          const field = String(link.field);
          if (cells[field]) cells[field] = row(cells[field]);
        }
        return { ...c, row: row(c.row), cells };
      }) };
  }
  return { steps, actions, aliases, observation };
}

type Run = ReturnType<typeof index>;
type Event = Run['steps'][number];

// Weighted common subsequence, bounded by the recorder's 64-step limit.
// Prefer exact events over earlier rejections on the same form. Captions
// alone never align actions. A unique counterpart with new IDs is explicitly
// reported as a different action, even when it serves the same purpose.
function align(a: Run, b: Run) {
  function unique(run: Run, event: Event) {
    return [...run.actions.values()].filter(x => x.identity === event.action.identity).length === 1;
  }
  function score(left: Event, right: Event) {
    const x = left.step, y = right.step;
    if (left.action.item.type !== right.action.item.type) return -1;
    const shared = x.action === y.action;
    if (!shared && (b.actions.has(x.action) || a.actions.has(y.action) || left.actor !== right.actor ||
        left.action.identity !== right.action.identity || !unique(a, left) || !unique(b, right))) return -1;
    return (shared ? 20 : 4) + (x.actor === y.actor ? 5 : 0) + (x.outcome === y.outcome ? 9 : 0) +
      (x.row === y.row && !x.row?.startsWith('preview:') ? 4 : 0) + (x.page === y.page ? 2 : 0) +
      (left.evidence === right.evidence ? 7 : 0) + (same(left.validation, right.validation) ? 3 : 0);
  }
  const n = a.steps.length, m = b.steps.length;
  const best = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  const pair = (i: number, j: number) => score(a.steps[i]!, b.steps[j]!) + best[i + 1]![j + 1]!;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--)
      best[i]![j] = Math.max(pair(i, j), best[i + 1]![j]!, best[i]![j + 1]!);
  }
  const rows: StepPair[] = [];
  for (let i = 0, j = 0; i < n || j < m;) {
    if (i < n && j < m && best[i]![j] === pair(i, j)) rows.push([++i, ++j]);
    else if (i < n && best[i]![j] === best[i + 1]![j]) rows.push([++i, null]);
    else rows.push([null, ++j]);
  }
  return rows;
}

function differences(left: Event, right: Event, x: Checkpoint, y: Checkpoint) {
  const result: string[] = [];
  // Reuse replay's ID and order semantics but report every affected axis.
  for (const field of ['actor','action','row','outcome','page','issues','changes','offered'] as const) {
    const changed = mismatch(x, { ...x, [field]: y[field] }) || mismatch(y, { ...y, [field]: x[field] });
    if (changed) result.push(changed[0]!.toUpperCase() + changed.slice(1));
  }
  const a = left.action, b = right.action;
  if (left.actor !== right.actor && x.actor === y.actor) result.push('Participant name');
  if (!same(a.copy, b.copy)) result.push('Wording');
  if (!same(a.layout, b.layout)) result.push('Content or layout');
  if (!same(a.wide, b.wide)) result.push('Wide-screen detail layout');
  if (!same(a.rules, b.rules) || !same(a.conditions, b.conditions)) {
    const only = (first: string[], second: string[]) => first.filter(s => !second.includes(s)).join(', ') || 'None';
    result.push(same(a.conditions, b.conditions) ? 'Rules' :
      'Rules · ' + only(a.conditions, b.conditions) + ' → ' + only(b.conditions, a.conditions));
  }
  if (!same(a.effects, b.effects)) result.push('Configured result');
  return result;
}

export function compareJourneys(pair: JourneyComparison): { rows: Row[]; changes: string[] } {
  const [left, right] = pair.sides;
  const a = index(left), b = index(right);
  const rows = align(a, b).map((steps, i): Row => {
    const [x, y] = steps;
    const first = x && a.steps[x - 1], second = y && b.steps[y - 1];
    const lines: Row['lines'] = [first ? first.lines : [], second ? second.lines : []];
    for (const [run, event] of [[a, first], [b, second]] as const) {
      if (!event) continue;
      for (const ids of event.effect.created.values())
        ids.forEach(id => run.aliases.set(id, (run === a ? 'A/' : 'B/') + id));
    }
    if (!first || !second) return { steps, lines, differences: [first ? 'Only in A' : 'Only in B'] };
    for (const [table, ids] of first.effect.created) {
      const other = second.effect.created.get(table);
      if (ids.length !== 1 || other?.length !== 1) continue;
      const alias = 'created/' + i + '/' + table;
      a.aliases.set(ids[0]!, alias);
      b.aliases.set(other[0]!, alias);
    }
    return { steps, lines, differences: differences(first, second, a.observation(x! - 1), b.observation(y! - 1)) };
  });
  const changes: string[] = [];
  if (left.layout !== right.layout) changes.push('Layout · ' + left.layout + ' → ' + right.layout);
  if (left.scale !== right.scale) changes.push('Text size · ' + left.scale * 100 + '% → ' + right.scale * 100 + '%');
  if (left.renderer !== right.renderer) changes.push('Different retained players');
  for (const change of designChanges(left.document, right.document))
    changes.push([change.area, change.path, display(change.before) + ' → ' + display(change.after)].join(' · '));
  return { rows, changes };
}

const outcomes: Record<Checkpoint['outcome'], string> = {
  invalid: 'Show validation without saving', saved: 'Save the form', changed: 'Complete the action',
  fail: 'Leave the record unchanged and offer Retry', offline: 'Show offline and offer Retry without saving',
  undo: 'Restore the previous record',
};

// Build the link from trusted identities. Never copy browser credentials,
// access keys, arbitrary query parameters or fragments into a handoff.
function localLink(pair: JourneyComparison, link: string, approved?: JourneyFeedback) {
  const source = new URL(link);
  if (!['http:', 'https:'].includes(source.protocol) || !['localhost','127.0.0.1','[::1]'].includes(source.hostname))
    throw Error('Use the comparison link from this local workspace.');
  const focus = comparisonFocus(pair, source.searchParams);
  const result = new URL(source.origin);
  result.pathname = source.pathname;
  const anchor = approved ? { side: approved.side, step: approved.step,
    layout: approved.layout ?? focus.layout, scale: approved.scale ?? focus.scale } : focus;
  result.search = new URLSearchParams({ workspace: 'local', ...comparisonParams(pair, anchor) }).toString();
  return result.href;
}

// This checklist depends on the immutable recording. Switching the focus or
// adding feedback only changes the link and the decision above it.
type Verification = { number: number; actor: string; action: string; expected: string; checks: string[] };
const checklists = new WeakMap<FixedJourney, Verification[]>();
export function verification(run: FixedJourney) {
  const saved = checklists.get(run);
  if (saved) return saved;
  const steps = index(run).steps.map(({ step, action, actor, issues }, i) => {
    const parts: string[] = [];
    if (step.outcome === 'saved') parts.push(...action.conditions);
    if (step.outcome === 'invalid') parts.push(...(issues ?? []));
    if (step.outcome === 'changed') {
      parts.push(...action.conditions, ...action.effects);
      if (action.item.historyTable) parts.push('Append one decision to the selected record only');
    }
    if (step.outcome === 'saved' && action.item.writeMode === 'edit') parts.push('Preserve earlier decisions on the selected record');
    if (action.wide.length === 1)
      parts.push(action.wide[0] ? 'Check details beside the list on tablet' : 'Check full-width details on tablet');
    return { number: i + 1, actor, action: action.item.label, expected: outcomes[step.outcome], checks: parts.filter(Boolean) };
  });
  checklists.set(run, steps);
  return steps;
}

export function chosenJourney(pair: JourneyComparison) {
  const { decision } = disposition(pair);
  return pair.feedback.find(f => f === decision);
}

// The workspace orders feedback by its committed timestamp and request ID.
// Later discussion does not change the evidence available to the approver.
export function journeyDiscussion(pair: JourneyComparison) {
  const choice = chosenJourney(pair);
  if (!choice) return [{ title: 'Feedback', notes: pair.feedback }];
  const i = pair.feedback.indexOf(choice);
  return [
    { title: 'Before approval', notes: pair.feedback.slice(0, i) },
    { title: 'After approval', notes: pair.feedback.slice(i + 1) },
  ];
}

export function handoff(pair: JourneyComparison, link: string): string {
  const choice = chosenJourney(pair);
  const view = (entry: JourneyFeedback) => [entry.layout ?? pair.sides[entry.side].layout,
    (entry.scale ?? pair.sides[entry.side].scale) * 100 + '% text'].join(' · ');
  const result = ['Journey comparison · ' + pair.title, ''];
  if (choice) {
    result.push('Approved · ' + letter(choice.side) + ' · Step ' + choice.step + ' · ' + choice.author + ' · ' + view(choice),
      'Rationale · ' + choice.text);
    if (choice.createdAt) result.push('Approved at · ' + choice.createdAt);
  } else result.push('No journey approved. Resolve the choice before implementation.');
  result.push('', 'Recordings');
  pair.sides.forEach((run, i) => {
    result.push([letter(i), run.title, run.feature + '/' + run.design, 'Revision ' + run.number + ' · ' + run.revision,
      run.layout, run.scale * 100 + '% text', run.steps.length + (run.steps.length === 1 ? ' step' : ' steps')].join(' · '));
    result.push('Journey · ' + run.id, 'Brief · ' + (run.briefRevision ?? 'No pinned brief'), 'Player · ' + run.renderer);
  });
  for (const group of journeyDiscussion(pair)) {
    if (!group.notes.length) continue;
    result.push('', group.title);
    for (const f of group.notes)
      result.push([letter(f.side), 'Step ' + f.step, f.kind === 'reject' ? 'Rejected' : 'Comment', f.author, view(f),
        f.text, f.createdAt].filter(Boolean).join(' · '));
  }

  // Only authored controls and expected behavior belong in the brief.
  // The comparison itself holds the committed values and decision history.
  result.push('', 'Recorded expectations');
  pair.sides.forEach((run, side) => {
    if (choice && side !== choice.side) return;
    const report = expectationReport(run.document, run.expectations, run.steps);
    if (!report.findings.length) result.push(letter(side) + ' · No expectations set.');
    for (const f of report.findings) result.push([letter(side), f.state, f.step && 'Step ' + f.step, f.label,
      f.state === 'Failed' && 'Observed · ' + f.observed].filter(Boolean).join(' · '));
    for (const gap of report.untested) result.push(letter(side) + ' · Untested boundary · ' + gap);
  });
  result.push('', 'Verification', 'Replay from step 1 with fictional records. Check each destination and the actions available to each participant.');
  pair.sides.forEach((run, side) => {
    if (choice && side !== choice.side) return;
    for (const step of verification(run)) {
      result.push([letter(side), 'Step ' + step.number, step.actor, step.action, step.expected, ...step.checks]
        .filter(Boolean).join(' · '));
    }
  });
  result.push('', 'Open the comparison with local workspace access', localLink(pair, link, choice));
  return result.join('\n');
}
