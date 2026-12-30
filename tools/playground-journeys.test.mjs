import assert from 'node:assert/strict';
import test from 'node:test';
import { designStore } from './design-store.mjs';
import { entries } from '../site/lib/playground/model.ts';
import { journeyLimit, mismatch, readFailure } from '../site/lib/playground/journey-contract.ts';
import { diagnose, explain } from '../site/lib/playground/journey-summary.ts';
import { checkSteps } from './workspace/journeys.ts';

const doc = designStore().read('facilities-repairs', 'repair-desk').document;
const { item, parents } = entries(doc.layouts.phone).find(e => e.item.label === 'Reopen repair');
const table = doc.tables.find(t => t.id === item.source);
const first = table.rows.find(r => Object.values(r.cells).includes('Loose handle'));
const other = table.rows.find(r => r !== first);
const change = { table: table.id, row: first.id, cells: { [item.property]: 'Open' } };
const step = { action: item.id, page: parents[0].id, outcome: 'changed', actor: '', row: first.id,
  changes: [change], offered: [{ id: item.id, row: other.id }] };

test('Checkpoints compare participant, target, result, other records and enabled callbacks by identity', () => {
  const order = { ...step, changes: [change, { ...change, row: other.id }],
    offered: [...step.offered, { id: item.id, row: first.id }] };
  assert.equal(mismatch(order, { ...order, changes: order.changes.toReversed(), offered: order.offered.toReversed() }), '');
  for (const [patch, issue] of [
    [{ actor: 'different' }, 'participant'], [{ action: 'other' }, 'action'],
    [{ row: other.id }, 'selected record'], [{ outcome: 'fail' }, 'outcome'],
    [{ page: 'queue' }, 'destination'], [{ changes: order.changes }, 'records or history'],
    [{ changes: [{ ...change, cells: {} }] }, 'records or history'],
    [{ offered: [{ id: item.id, row: first.id }] }, 'available actions'],
  ]) assert.equal(mismatch(step, { ...step, ...patch }), issue);
});

test('Storage rejects unknown fields, drafts, invalid roles, stale identities and duplicate writes', () => {
  checkSteps([step], doc);
  for (const steps of [[], Array(journeyLimit + 1).fill(step), ...[
    { draft: 'private' }, { outcome: 'saved' }, { actor: 'unknown' }, { row: 'preview:01' },
    { changes: [change, change] }, { changes: [{ ...change, cells: { missing: 'x' } }] },
    { offered: [{ id: 'unknown' }] }, { offered: [{ id: item.id, label: 'fake' }] },
  ].map(p => [{ ...step, ...p }])]) assert.throws(() => checkSteps(steps, doc), { status: 422 });
});

test('Each saved checkpoint validates dates and dollar amounts against the whole selected row', () => {
  const changed = structuredClone(doc);
  const t = changed.tables.find(t => t.id === table.id);
  t.fields.push({ id: 'opens', type: 'date', name: 'Open' },
    { id: 'closes', type: 'date', name: 'Close', notBefore: 'opens' },
    { id: 'cost', type: 'number', name: 'Cost', money: true });
  Object.assign(t.rows.find(r => r.id === first.id).cells, { opens: '2026-12-11', closes: '2026-12-15', cost: '20.00' });
  const edit = cells => ({ ...step, changes: [{ ...change, cells }] });
  const valid = edit({ closes: '2026-12-11', cost: '20.01' });
  checkSteps([valid], changed);
  for (const invalid of [{ opens: '2026-12-16' }, { closes: '2026-12-10' }, { closes: '2026-10-40' },
    { cost: '0.001' }, { cost: '70368744177664' }, { cost: '2e1' }]) {
    assert.throws(() => checkSteps([edit(invalid), valid], changed), { status: 422 });
  }
});

test('Review instructions show Retry and include a return to the original value on Undo', () => {
  const describe = explain(doc);
  const failed = { ...step, changes: [], outcome: 'offline', offered: [{ id: item.id, row: first.id }] };
  assert.match(describe(failed).join(' '), /Available next · Retry/);
  assert.match(describe(step, failed)[0], /Retry · Reopen repair/);
  const undo = describe({ ...step, outcome: 'undo', changes: [] }, step);
  assert.ok(undo.some(line => line.includes('Status → Resolved')));
});

const report = doc.layouts.phone.find(p => p.label === 'Report a problem');
const questions = entries([report]).map(e => e.item).filter(q => q.type === 'question');
const invalid = { action: report.id, actor: '', page: report.id, outcome: 'invalid', changes: [], offered: [] };
const required = questions.map(q => ({ field: q.id, rule: 'required' }));

test('Invalid submissions compare failing field IDs and stable rules, independent of order or error copy', () => {
  const recorded = { ...invalid, issues: required };
  checkSteps([recorded], doc);
  const describe = explain(doc);
  assert.match(describe(recorded).join(' '), /Problem · Required.*Room · Required.*Requested by · Required.*No record changes/);
  assert.equal(mismatch(recorded, { ...invalid, issues: required.toReversed() }), '');
  assert.equal(mismatch(recorded, { ...invalid, issues: required.slice(1) }), 'validation');
  const date = required.find(i => i.field === questions.find(q => q.kind === 'date').id);
  const malformed = { ...invalid, issues: [{ ...date, rule: 'date' }] };
  checkSteps([malformed], doc);
  assert.equal(mismatch({ ...invalid, issues: [date] }, malformed), 'validation');
  assert.equal(mismatch(recorded, invalid), 'validation');
  checkSteps([invalid], doc);
  assert.equal(mismatch(invalid, malformed), '');
});

test('Workspace validation rejects free text, stale fields and writes in rejected forms', () => {
  const issue = required[0];
  for (const patch of [
    { issues: [null] }, { issues: [] }, { issues: [issue, issue] }, { issues: 'raw' },
    { issues: [{ ...issue, value: 'unsaved' }] }, { issues: [{ ...issue, rule: 'custom copy' }] },
    { issues: [{ ...issue, rule: 'number' }] }, { issues: [{ ...issue, rule: '__proto__' }] }, { issues: [{ ...issue, field: item.id }] },
    { issues: [issue], changes: [change] }, { issues: [issue], outcome: 'saved' },
    { issues: [issue], row: doc.tables[1].rows[0].id },
  ]) assert.throws(() => checkSteps([{ ...invalid, ...patch }], doc), { status: 422 });
  checkSteps([step, { ...invalid, issues: [issue], changes: [change] }], doc);
});

test('Two identical edit outcomes remain tied to the selected record, including a no-op save', () => {
  const edit = doc.layouts.phone.find(p => p.label === 'Assign repair');
  const saved = { ...invalid, action: edit.id, outcome: 'saved', page: parents[0].id, row: first.id };
  checkSteps([saved], doc);
  assert.equal(mismatch(saved, { ...saved, row: other.id }), 'selected record');
  assert.match(explain(doc)(saved)[0], /Loose handle · Row \d · Assign repair/);
});

test('A removed action or guard that excludes the selected record explains a missing trace', () => {
  assert.equal(diagnose(doc).blocked(step), undefined);
  const changed = structuredClone(doc);
  const action = entries(changed.layouts.phone).find(e => e.item.id === item.id);
  action.item.matches = 'Open';
  assert.match(diagnose(changed).blocked(step), /Reopen repair.*Status is Open.*Resolved/);
  assert.equal(diagnose(changed).blocked(step, step), undefined);
  action.item.availableTo = 'manager';
  changed.roles = [{ id: 'manager', name: 'Manager' }, { id: 'employee', name: 'Employee' }];
  changed.version = 4;
  assert.match(diagnose(changed).blocked(step), /Only Manager/);
  action.parents.at(-1).children.splice(action.index, 1);
  assert.match(diagnose(changed).blocked(step), /removed/);
  assert.match(diagnose(doc).current(step).join(' '), /Repair details.*Reopen repair/);
});

test('A failed step link identifies the recording and exact comparison, with no free-form evidence', () => {
  const pinned = crypto.randomUUID(), compared = crypto.randomUUID();
  const fixed = { steps: [step], revision: pinned };
  const link = { step: '1', pinned, compared, layout: 'tablet', issue: 'validation' };
  assert.equal(readFailure(new URLSearchParams(), fixed), undefined);
  assert.deepEqual(readFailure(new URLSearchParams({ ...link, draft: 'never copy' }), fixed), link);
  for (const patch of [{ pinned: compared }, { compared: '../other' }, { layout: 'wide' }, { step: '0' },
    { step: '2' }, { step: '1.5' }, { issue: 'Private note' }])
    assert.throws(() => readFailure(new URLSearchParams({ ...link, ...patch }), fixed), /Invalid failed step/);
});

test('A rejected reason carries only the configured history field and required rule', () => {
  const changed = structuredClone(doc);
  const action = entries(changed.layouts.phone).find(e => e.item.id === item.id).item;
  const history = changed.tables[1];
  Object.assign(action, { reasonLabel: 'Why reopen?', historyTable: history.id, historyReason: history.fields[0].id });
  const rejected = { ...step, outcome: 'invalid', changes: [], offered: [],
    issues: [{ field: action.historyReason, rule: 'required' }] };
  checkSteps([rejected], changed);
  assert.match(explain(changed)(rejected).join(' '), /Why reopen\? · Required/);
  for (const issue of [{ field: action.historyReason, rule: 'option' }, { field: history.fields[1].id, rule: 'required' }])
    assert.throws(() => checkSteps([{ ...rejected, issues: [issue] }], changed), { status: 422 });
});

test('A changed numeric guard explains the exact boundary using the last committed value', () => {
  const changed = structuredClone(doc);
  const action = entries(changed.layouts.phone).find(e => e.item.id === item.id).item;
  changed.tables[0].fields.push({ id: 'cost', type: 'number', name: 'Cost' });
  Object.assign(action, { andWhere: 'cost', andMatches: '500', andOperator: 'gt' });
  const prior = value => ({ ...step, changes: [{ ...change, cells: { cost: value } }] });
  const { blocked } = diagnose(changed);
  assert.match(blocked(step, prior('500.00')), /Cost .*500.*500\.00/);
  assert.equal(blocked(step, prior('500.01')), undefined);
});
