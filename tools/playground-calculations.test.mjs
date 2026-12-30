// Cross the same boundaries as the editor. The separate workspace exercises
// build the designs through Data and Guided, then run them in Flutter.
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkDesign } from '../site/lib/playground/checks.ts';
import { editData } from '../site/lib/playground/data-operations.ts';
import { calculatedTables, decision, decisionColumns, decisionOptions } from '../site/lib/playground/decision.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { cellIssue, entries } from '../site/lib/playground/model.ts';
import { changeProperty } from '../site/lib/playground/operations.ts';
import { testCondition } from '../site/lib/playground/predicates.ts';
import { applyProposal } from '../site/lib/playground/proposal-operations.ts';
import { ruleGuide } from '../site/lib/playground/review-handoff.ts';
import { captureRecords } from '../site/lib/playground/record-review.ts';
import { compareJourneys, handoff } from '../site/lib/playground/journey-comparison.ts';
import { expectationReport } from '../site/lib/playground/journey-expectations.ts';
import { explain } from '../site/lib/playground/journey-summary.ts';
import { checkSteps } from './workspace/journeys.ts';
import { mapStateLabels } from '../site/lib/playground/states.ts';

const save = design => serialize('Trip planning', design, [], []);
const empty = () => save(withDuo(blank('document'), 'document'));
const trips = { op: 'table', id: 'trips', name: 'Trips', fields: [
  { id: 'title', name: 'City', type: 'text' },
  { id: 'start', name: 'Departure', type: 'date' },
  { id: 'end', name: 'Return', type: 'date', notBefore: 'start' },
  { id: 'status', name: 'Status', type: 'text', defaultValue: 'Draft',
    states: ['Draft','Pending','Returned'].map(name => ({ id: name.toLowerCase(), name })) },
] };
const trip = id => ({ op: 'row', target: 'trips', id,
  cells: { title: 'London', start: '2028-02-17', end: '2028-02-17' } });
const cost = { id: 'cost', name: 'Cost', type: 'number' };
const legs = { op: 'table', id: 'legs', name: 'Legs', fields: [
  { id: 'route', name: 'Route', type: 'text' }, { ...cost, money: true },
  { id: 'trip', name: 'Trip', type: 'text' },
] };
const total = { op: 'calculation', target: 'trips', table: 'legs', relation: 'trip', id: 'total',
  name: 'Total', kind: 'sum', field: 'cost' };
const flow = [
  trips, trip('a'), trip('b'), legs,
  { op: 'collection', target: 'main', id: 'inbox', label: 'Trips', table: 'trips', title: 'title' },
  { op: 'detail', target: 'inbox', id: 'detail', label: 'Details', title: 'title', fields: ['status'] },
  { op: 'create', target: 'detail', id: 'add', label: 'Add leg', fields: ['route','cost'], table: 'legs',
    required: true, relation: 'trip', toast: 'Added' },
  total, { op: 'calculation', target: 'trips', table: 'legs', relation: 'trip', id: 'count', name: 'Leg count', kind: 'count' },
  { op: 'fieldRule', target: 'legs', field: 'trip', where: 'status', matches: 'Draft|Returned' },
  { op: 'change', target: 'detail', id: 'submit', label: 'Submit', property: 'status',
    matches: 'Draft|Returned', setValue: 'Pending', toast: 'Sent', requireRelated: 'legs/trip' },
];
const setup = () => deserialize(applyProposal(empty(), flow)).design;
const line = (trip, cost) => ({ trip, route: 'Train', cost });
const starts = d => decisionOptions(d).find(o => o.action === 'submit')?.starts.map(s => s.row) ?? [];

test('Related work is scoped by record ID across sort, sparse replay, correction and deletion', () => {
  const design = setup();
  assert.deepEqual(checkDesign(design), []);
  assert.deepEqual(starts(design), []);
  assert.equal(entries(design.layers).filter(e => e.item.type === 'collection' && e.item.source === 'legs').length, 1);
  const data = editData(design, () => 'legB', true);
  data.draft.tables[1].rows.push(line('b', '900'));
  const current = data.commit();
  assert.deepEqual(starts(current), ['b']);
  assert.deepEqual(decisionColumns(current, 'submit').map(c => c.id), ['title','start','end','status']);
  const fixed = decision(current, { action: 'submit', row: 'b' });
  assert.ok(ruleGuide(fixed, current).when.some(s => s.includes('linked to this record')));
  assert.throws(() => decision(current, { action: 'submit', row: 'a' }));
  const whole = changeProperty(current, 'submit', 'countRelation', '');
  assert.deepEqual(starts(whole), ['a', 'b']);
  const changes = [];
  const results = () => calculatedTables(current, { changes })[0].rows.map(r => [r.count, r.total]);
  assert.deepEqual(results(), [['0', '0.00'], ['1', '900.00']]);
  changes.push({ table: 'legs', row: 'preview:1', cells: line('a','200') },
    { table: 'legs', row: 'preview:2', cells: line('a','300') });
  assert.deepEqual(results(), [['2', '500.00'], ['1', '900.00']]);
  assert.deepEqual(results().map(([,value]) => testCondition(value, 'gt', '500')), [false, true]);
  changes[1].cells.cost = '300.01';
  assert.deepEqual(results().map(([,value]) => testCondition(value, 'gt', '500')), [true, true]);
  changes.push({ table: 'legs', row: 'legB' });
  assert.deepEqual(results(), [['2', '500.01'], ['0', '0.00']]);
  const move = editData(current, () => assert.fail(), true);
  move.draft.tables[0].rows.reverse();
  const reopened = deserialize(save(move.commit())).design;
  assert.deepEqual(starts(reopened), ['b']);
  assert.deepEqual(calculatedTables(reopened)[0].rows.map(r => r.total), ['900.00','0.00']);
  assert.equal(reopened.tables[0].rows[0].total, undefined);
  assert.equal(reopened.tables[1].fields[2].parentRule.matches, 'Draft|Returned');
  mapStateLabels(reopened, reopened.tables[0].fields[3], new Map([['Returned','Correct']]));
  assert.equal(reopened.tables[1].fields[2].parentRule.matches, 'Draft|Correct');
});

test('Read-only calculations never become defaults, answers, stored results or an editable link', () => {
  const doc = applyProposal(empty(), flow);
  for (const command of [
    { op: 'default', target: 'trips', field: 'total', value: '900' },
    { op: 'cell', target: 'trips', row: 'a', field: 'total', value: '900' },
    { op: 'edit', target: 'detail', id: 'edit', label: 'Edit', fields: ['count'], toast: 'Saved' },
    { ...total, id: 'bad', name: 'Bad', field: 'route' },
    { ...total, id: 'bad', name: 'Bad', relation: 'route' },
    { op: 'fieldRule', target: 'legs', field: 'trip', where: 'status', matches: 'Unlisted' },
  ]) assert.throws(() => applyProposal(doc, [command]));
  const design = deserialize(doc).design;
  for (const cells of [{ total: '700' }, { end: '2028-02-12' }]) {
    assert.throws(() => captureRecords(design, {
      page: 'detail', row: 'a', changes: [{ table: 'trips', row: 'a', cells }],
      filters: [], trail: [], attempts: [],
    }));
  }
});

test('Field contracts reject invalid dates and dollar precision whichever setting came first', () => {
  for (const raw of ['+501', '0xff', '1e3000', '--5']) {
    assert.ok(cellIssue(cost, raw));
    assert.equal(testCondition(raw, 'gt', '0'), false);
  }
  const base = applyProposal(empty(), [trips, trip('a')]);
  const date = { op: 'cell', target: 'trips', field: 'end', row: 'a', value: '2028-02-12' };
  assert.throws(() => applyProposal(base, [date]));
  const data = editData(deserialize(base).design, () => assert.fail());
  data.draft.tables[0].rows[0].end = date.value;
  const issue = checkDesign(data.draft).find(f => f.key === 'data');
  assert.deepEqual(issue.cell, { table: 'trips', field: 'end', row: 0 });
  assert.equal(issue.message, data.problem());
  assert.throws(() => data.commit());
  const list = applyProposal(empty(), [
    { ...legs, fields: [legs.fields[0], cost] },
    { op: 'collection', target: 'main', id: 'items', label: 'Legs', table: 'legs', title: 'route', fields: ['cost'] },
  ]);
  const layer = entries(list.layouts.phone).find(e => e.item.column === 'cost').item.id;
  const row = { op: 'row', target: 'legs', id: 'fare', cells: { cost: '500.001' } };
  const dollars = { op: 'set', target: layer, key: 'format', value: 'usd' };
  const field = { op: 'fieldRule', target: 'legs', field: 'cost', money: true };
  for (const rule of [dollars, field]) {
    assert.throws(() => applyProposal(list, [row, rule]), /Operation 2/);
    assert.throws(() => applyProposal(list, [rule, row]), /Operation 2/);
  }
  const raw = deserialize(applyProposal(list, [row])).design;
  assert.throws(() => changeProperty(raw, layer, 'format', 'usd'), /cents/);
  entries(raw.layers).find(e => e.item.id === layer).item.format = 'usd';
  assert.match(checkDesign(raw).find(f => f.cell).message, /cents/);
});

test('Sum cents directly from decimal text, including values near the supported upper bound', () => {
  const design = setup();
  design.tables[1].rows.push(line('a','35184372088832.02'), line('b','.2'), line('b','-.11'));
  assert.deepEqual(calculatedTables(design)[0].rows.map(r => r.total), ['35184372088832.02','0.09']);
});

test('Journey checks use the selected parent’s committed total and share only the intended boundary', () => {
  const design = setup();
  const submit = entries(design.layers).find(e => e.item.id === 'submit').item;
  Object.assign(submit, { andWhere: 'total', andOperator: 'gt', andMatches: '500' });
  const changes = [], steps = [];
  for (const [trip, value] of [['b', '972.17'], ['a', '410.09'], ['a', '89.92']]) {
    const row = 'preview:' + changes.length;
    changes.push({ table: 'legs', row, cells: line(trip, value) });
    steps.push({ action: 'add', row, actor: '', page: 'detail', outcome: 'saved', changes: [...changes], offered: [] });
  }
  changes.push({ table: 'trips', row: 'a', cells: { status: 'Pending' } });
  steps.push({ action: 'submit', row: 'a', actor: '', page: 'detail', outcome: 'changed', changes, offered: [] });
  const expectations = ['500.01','500.00'].map(value => ({ action: 'submit', outcome: 'changed',
    write: { field: 'status', value: 'Pending' }, at: { field: 'total', value } }));
  const document = save(design);
  checkSteps(steps, document, expectations);
  const { findings } = expectationReport(document, expectations, steps);
  assert.deepEqual(findings.map(f => f.state), ['Verified', 'Untested']);
  assert.match(explain(document)(steps[0]).join(' '), /London · Row 2/);
  assert.match(explain(document)(steps[1], steps[0]).join(' '), /London · Row 1/);
  const forged = structuredClone(steps);
  forged.at(-1).changes.at(-1).cells.total = '500.00';
  assert.throws(() => checkSteps(forged, document, expectations), { status: 422 });
  const run = { title: 'Scope', id: 'saved', layout: 'phone', scale: 1, revision: 'pinned', steps, document, expectations };
  const pair = { title: 'Handoff', id: 'comparison', sides: [run,run], feedback: [] };
  const text = handoff(pair, 'http://localhost/playground/');
  assert.match(text, /Verified · Step 4.*Total = \$500\.01/);
  assert.match(text, /Untested.*Total = \$500\.00/);
  assert.match(text, /Step 4.*At least 1 in Legs linked to this record by Trip.*Total = sum of Cost in Legs linked to this record by Trip/);
  assert.match(text, /Step 1.*Cost · USD, up to two decimal places.*Linked Trips via Trip · Status is Draft or Returned/);
  assert.doesNotMatch(text, /London|Train|preview:|972\.17|410\.09|89\.92/);
  for (const [patch, pattern] of [
    [{ countRelation: '' }, /across the whole table/], [{ minRows: 'count' }, /At least Leg count/],
    [{ countTable: '', countRelation: '' }, /At least 1/],
  ]) {
    const changed = structuredClone(design);
    Object.assign(entries(changed.layers).find(e => e.item.id === 'submit').item, patch);
    const { rows } = compareJourneys({ sides: [run, { ...run, document: save(changed) }] });
    assert.match(rows.at(-1).differences.join(' '), pattern);
  }
  const changed = structuredClone(design);
  changed.tables[1].fields[2].parentRule.matches = 'Returned';
  changed.tables[0].fields.find(f => f.id === 'total').derived = { kind: 'count', table: 'legs', relation: 'trip' };
  const { rows } = compareJourneys({ sides: [run, { ...run, document: save(changed) }] });
  assert.match(rows[0].differences.join(' '), /Status is Draft or Returned.*Status is Returned/);
  assert.match(rows.at(-1).differences.join(' '), /Total = sum of Cost.*Total = count/);
});
