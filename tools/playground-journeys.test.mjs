import assert from 'node:assert/strict';
import test from 'node:test';
import { designStore } from './design-store.mjs';
import { entries } from '../site/lib/playground/model.ts';
import { journeyLimit, mismatch } from '../site/lib/playground/journey-contract.ts';
import { explain } from '../site/lib/playground/journey-summary.ts';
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

test('Review instructions show Retry and include a return to the original value on Undo', () => {
  const describe = explain(doc);
  const failed = { ...step, changes: [], outcome: 'offline', offered: [{ id: item.id, row: first.id }] };
  assert.match(describe(failed).join(' '), /Available next · Retry/);
  assert.match(describe(step, failed)[0], /Retry · Reopen repair/);
  const undo = describe({ ...step, outcome: 'undo', changes: [] }, step);
  assert.ok(undo.some(line => line.includes('Status → Resolved')));
});
