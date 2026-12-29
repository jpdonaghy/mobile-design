import test from 'node:test';
import assert from 'node:assert/strict';
import { designStore } from './design-store.mjs';
import { domain } from '../features/schedule/domain.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { flowActions, followUps } from '../site/lib/playground/flow-actions.ts';
import { changeProperty } from '../site/lib/playground/operations.ts';
import { applyProposal } from '../site/lib/playground/proposal-operations.ts';

const saved = (feature, id) => deserialize(designStore().read(feature, id).document).design;
const named = (actions, label) => actions.find(a => a.label === label);
const next = (actions, label) => followUps(named(actions, label), actions).map(a => a.label);

test('In-place actions lead to guarded forms and related writes lead back to the parent record', () => {
  const design = saved('facilities-repairs', 'repair-desk');
  const actions = flowActions(design);
  const reopen = named(actions, 'Reopen repair');
  assert.deepEqual(reopen.effects, ['Status → Open']);
  assert.deepEqual(reopen.conditions, ['Status is Resolved']);
  assert.deepEqual(next(actions, 'Reopen repair'), ['Assign repair', 'Add note', 'Start work']);
  const finish = named(actions, 'Resolve repair');
  assert.ok(finish.form);
  assert.ok(finish.conditions.includes('Resolution note required'));
  assert.ok(finish.effects.includes('Status → Resolved'));
  assert.deepEqual(next(actions, 'Resolve repair'), ['Reopen repair']);
  const edited = changeProperty(design, reopen.item.id, 'setValue', 'Resolved');
  const invalid = named(flowActions(edited), 'Reopen repair');
  assert.ok(invalid.issues.some(i => i.id === reopen.item.id && i.key === 'setValue'));
  assert.deepEqual(reopen.effects, ['Status → Open']);
});

test('Follow-ups match fields by ID and reject contradictory secondary conditions', () => {
  const design = saved('equipment-reservations', 'workshop-desk');
  const actions = flowActions(design);
  assert.deepEqual(next(actions, 'Request camera'), ['Withdraw request', 'Approve', 'Decline']);
  assert.deepEqual(next(actions, 'Withdraw request'), ['Request camera', 'Reserve projector']);
  const withdraw = named(actions, 'Withdraw request').item.id;
  const guard = changeProperty(design, withdraw, 'andWhere', named(actions, 'Request camera').item.andWhere);
  const limited = changeProperty(guard, withdraw, 'andMatches', 'Approval');
  assert.deepEqual(next(flowActions(limited), 'Withdraw request'), ['Request camera']);
  assert.equal(named(actions, 'Request camera').role, 'Employee');
  assert.equal(named(actions, 'Approve').role, 'Coordinator');
  assert.ok(named(actions, 'Request camera').conditions.includes('Policy is Approval'));
});

test('Operations distinguish refusal paths and multiple destinations on a single layer', () => {
  const actions = flowActions(saved('schedule', 'cover'), domain);
  assert.ok(actions.some(a => a.label === 'Try again' && a.conditions.includes('After a refusal')));
  assert.ok(actions.some(a => a.label === 'Send request' && a.conditions.includes('Before a refusal')));
  const inbox = actions.filter(a => a.item.id === 'inbox');
  assert.equal(inbox.length, 2);
  assert.ok(inbox.every(a => a.conditions.includes('Schedule link is Incoming requests')));
  assert.ok(inbox.every(a => a.effects.length === 1 && a.effects[0] === 'Open ' + a.target.label));
  assert.notEqual(inbox[0].target.id, inbox[1].target.id);
});

test('Flow links a missing initial state to Data and explains the first step after correction', () => {
  const blankDoc = serialize('Orders', withDuo(blank('document'), 'document'), [], []);
  const ops = [
    { op: 'list', target: 'main', id: 'orders', name: 'Orders', rows: [['Cart', 'East', 'Draft']] },
    { op: 'detail', target: 'orders', id: 'detail', label: 'Order', title: 'orders-title' },
    { op: 'create', target: 'main', id: 'create', label: 'New order', table: 'orders-table',
      fields: ['orders-title'], toast: 'Order created' },
    { op: 'edit', target: 'detail', id: 'edit', label: 'Correct', fields: ['orders-title'],
      allowField: 'orders-status', allowMatches: 'Declined', toast: 'Updated' },
    { op: 'approval', target: 'detail', id: 'ask', label: 'Ask', property: 'orders-status',
      matches: 'Draft|Declined', setValue: 'Pending', toast: 'Requested', queue: 'To review',
      approve: 'Approved', decline: 'Declined', title: 'orders-title' },
  ];
  const build = () => flowActions(deserialize(applyProposal(blankDoc, ops)).design);
  const issue = named(build(), 'New order').issues.find(i => i.key === 'initialState');
  assert.equal(issue.id, 'create');
  assert.deepEqual(issue.cell, {table: 'orders-table', field: 'orders-status', row: -1});
  ops.at(-1).initialValue = 'Draft';
  const actions = build();
  assert.deepEqual(named(actions, 'New order').issues, []);
  assert.ok(named(actions, 'New order').effects.includes('Status → Draft'));
  assert.deepEqual(next(actions, 'New order'), ['Ask']);
  assert.deepEqual(next(actions, 'Correct'), ['Ask']);
});
