import assert from 'node:assert/strict';
import test from 'node:test';
import { designStore } from './design-store.mjs';
import { domain } from '../features/schedule/domain.ts';
import { layer } from '../site/lib/playground/catalog.ts';
import { adoptRule, adoptionChoices, decision, decisionOptions } from '../site/lib/playground/decision.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { entries, History, orient } from '../site/lib/playground/model.ts';
import { changeProperty, prepareEdit, targetEntry } from '../site/lib/playground/operations.ts';
import { preparePoint } from '../site/lib/playground/points.ts';
import { domainFor } from '../site/lib/playground/provenance.ts';
import { captureRecords } from '../site/lib/playground/record-review.ts';
import { mapStateLabels } from '../site/lib/playground/states.ts';

const read = (id = 'repair-desk', feature = 'facilities-repairs') =>
  deserialize(designStore().read(feature, id).document).design;
const named = (design, label) => entries(design.layers).find(({ item }) => item.label === label).item;
const choice = (design, action, row, provider) => {
  const option = decisionOptions(design, provider).find(item => item.label === action);
  const start = option.starts.find(item => item.label.includes(row));
  assert.ok(start, action + ' · ' + row);
  const { label, ...ids } = start;
  return { action: option.action, ...ids };
};
const apply = (design, draft) => prepareEdit(design, draft).apply();

test('Independent designs explicitly pair a row by stable ID and expose different follow-up actions', () => {
  const a = read(), b = read('maintenance-log');
  const left = choice(a, 'Reopen repair', 'Loose handle');
  const right = choice(b, 'Reopen repair', 'Loose handle');
  const first = decision(a, left), second = decision(b, right);
  assert.deepEqual(first.details, [
    'Loose handle', 'Status · Resolved', 'Room · Office 3', 'Requested by · 2027-01-20', 'Assigned to · Jo',
  ]);
  assert.ok(second.details.includes('Due by · 2027-01-04') && second.details.includes('Assigned to · Sol'));
  assert.equal(first.result, 'Open');
  assert.equal(second.result, 'Underway');
  assert.ok(first.next.includes('Start work') && !first.next.includes('Resolve repair'));
  assert.ok(second.next.includes('Finish repair') && !second.next.includes('Begin repair'));
  assert.throws(() => decision(a, { ...left, row: right.row }));
  assert.throws(() => decision(b, left));
  assert.equal(preparePoint(a, undefined, first.point).index, 2);
  const doc = serialize('Facilities', a, [], []);
  doc.tables[0].rows.reverse();
  const reordered = deserialize(doc).design;
  assert.equal(preparePoint(reordered, undefined, decision(reordered, left).point).index, 0);
  assert.equal(decision(orient(a, true), left).result, first.result);
});

test('A point covers its own changes and role, never another available record or current data', () => {
  const design = read();
  const side = choice(design, 'Reopen repair', 'Repair resolved');
  const result = decision(design, side);
  assert.ok(result.details.includes('Assigned to · Arun'));
  assert.equal(result.details[0], 'Leaking tap');
  assert.equal(preparePoint(design, undefined, result.point).review.changes.length, 2);
  assert.throws(() => decision(design, { ...side, row: design.tables[0].rowIds[2] }));
  assert.throws(() => decision(design, { ...side, person: 'extra' }));
  assert.throws(() => decision(design, { ...side, point: 'missing' }));
  const changed = changeProperty(design, side.action, 'setValue', 'Working');
  assert.throws(() => decision(changed, side), /workflow changed/);
  assert.equal(decision(design, side).result, 'Open');
  const changedView = decision(changed, choice(changed, 'Reopen repair', 'Loose handle'));
  assert.equal(changedView.result, 'Working');
  assert.ok(changedView.next.includes('Resolve repair'));
  assert.ok(!changedView.next.includes('Start work'));
});

test('An empty conditional layout hides both the reviewed action and suggested next steps', () => {
  const design = read();
  delete design.points;
  const side = choice(design, 'Reopen repair', 'Loose handle');
  const table = design.tables[0];
  const description = table.fields.find(f => f.name === 'Description').id;
  const record = table.rows[table.rowIds.indexOf(side.row)];
  const wrap = label => {
    const action = named(design, label);
    const items = targetEntry(design, action.id).parents.at(-1).children;
    const layout = layer('layout', 'wrap-' + action.id, { showWith: description });
    layout.children = [action];
    items[items.indexOf(action)] = layout;
  };
  wrap('Start work');
  assert.ok(decision(design, side).next.includes('Start work'));
  record[description] = '';
  assert.ok(!decision(design, side).next.includes('Start work'));
  wrap('Reopen repair');
  assert.throws(() => decision(design, side), /available action/);
  assert.ok(!decisionOptions(design).some(o => o.action === side.action));
  record[description] = 'Replace handle';
  assert.ok(decision(design, side).next.includes('Start work'));
  const current = structuredClone(design);
  const entry = targetEntry(current, side.action);
  entry.parents.at(-1).whenListsEmpty = true;
  assert.throws(() => adoptRule(current, design, side.action, design, side.action), /rule changed/);
  const list = layer('collection', 'related-records', { source: table.id, empty: '' });
  entry.parents[0].children = entry.parents[0].children.filter(n => n.type !== 'collection');
  entry.parents[0].children.push(list);
  assert.throws(() => decision(current, side), /available action/);
  list.scenario = 'empty';
  assert.ok(decision(current, side).next.includes('Start work'));
});

test('Repeated layouts offer only rows drawn by the selected scope and keep stable identities', () => {
  const design = read();
  delete design.points;
  const side = choice(design, 'Reopen repair', 'Loose handle');
  const { item, parents } = targetEntry(design, side.action);
  parents[0].children.splice(parents[0].children.indexOf(item), 1);
  const table = design.tables[0];
  const layout = layer('layout', 'repeat-rows', { repeat: table.id, scope: 'last' });
  layout.children = [item];
  design.layers[0].children.push(layout);
  const starts = () => decisionOptions(design).find(o => o.action === side.action).starts;
  table.rows[0] = { ...table.rows.at(-1) };
  assert.deepEqual(starts().map(s => s.row), [side.row]);
  assert.equal(decision(design, side).point.start.record, undefined);
  layout.scope = 'first';
  assert.throws(() => decision(design, side), /available action/);
  assert.deepEqual(starts().map(s => s.row), [table.rowIds[0]]);
  layout.scope = 'all';
  assert.deepEqual(starts().map(s => s.row), [table.rowIds[0], side.row]);
});

test('Queue choices follow the captured record and roles, including when more than one offer is pending', () => {
  const design = read('workshop-desk', 'equipment-reservations');
  const side = choice(design, 'Approve', 'Camera awaiting approval');
  assert.equal(side.row, design.points[0].records.changes[0].row);
  const item = decision(design, side);
  assert.equal(item.result, 'Confirmed');
  assert.ok(item.details.includes('Starts as · Coordinator'));
  assert.throws(() => decision(design, { ...side, row: undefined }));
  assert.throws(() => decision(design, { ...side, person: design.roles[0].id }));
  assert.throws(() => decision(design, { ...side, row: design.tables[0].rowIds[1] }));
  const queue = design.layers[2].children[0];
  const table = design.tables[0];
  for (const row of table.rows.slice(-2)) row[queue.where] = 'Pending';
  const choices = decisionOptions(design).find(a => a.action === side.action).starts;
  assert.equal(choices.length, 2);
  assert.deepEqual(choices.map(c => c.row), table.rowIds.slice(-2));
  assert.ok(choices.every(c => c.person === design.roles[1].id));
  for (const c of choices) {
    assert.equal(decision(design, { action: side.action, ...c }).point.start.page, design.layers[2].id);
    assert.throws(() => decision(design, { action: side.action, ...c, person: design.roles[0].id }));
  }
  queue.scenario = 'empty';
  assert.throws(() => decision(design, { action: side.action, ...choices[0] }));
});

test('A captured search hiding a matching queue row cannot be used to review that action', () => {
  const design = read('workshop-desk', 'equipment-reservations');
  const list = design.layers[2].children[0];
  const table = design.tables[0];
  table.rows.at(-1)[list.where] = 'Pending';
  const filters = structuredClone(design.layers[0].children.find(n => n.type === 'collection').children.find(n => n.type === 'filters'));
  Object.assign(filters, { id: 'new-filter', searchField: table.fields[0].id });
  list.children.unshift(filters);
  const visit = { page: design.layers[2].id, actor: design.roles[1].id, run: 1, changes: [], attempts: [],
    filters: [{ list: list.id, search: 'Missing camera' }], trail: [] };
  design.points = [{ id: 'hidden', name: 'Empty search', actions: [], steps: [], ...captureRecords(design, visit) }];
  const action = named(design, 'Approve').id;
  assert.throws(() => decision(design, { action, point: 'hidden', row: table.rowIds.at(-1) }));
  assert.equal(decision(design, { action, person: design.roles[1].id, row: table.rowIds.at(-1) }).result, 'Confirmed');
});

test('Only an offered operation under its recorded provider can start a domain review', () => {
  const d = read('cover', 'schedule');
  const option = choice(d, 'Accept', 'cover invitation', domain);
  assert.throws(() => decision(d, option));
  const result = decision(d, option, domain);
  assert.ok(result.point.actions.some(a => a.button === option.action));
  assert.throws(() => decision(d, { ...option, person: 'maya' }, domain));
  const replay = preparePoint(d, domainFor(domain, d), result.point);
  replay.run.close();
  for (const state of ['disabled', 'loading']) {
    const changed = changeProperty(d, option.action, 'state', state);
    assert.throws(() => decision(changed, option, domain), /available action/);
    assert.ok(!decisionOptions(changed, domain).some(o => o.action === option.action));
  }
});

test('Adopting just the outcome keeps intervening copy, data, notes, and the complete Undo step', () => {
  const base = read();
  const id = named(base, 'Reopen repair').id;
  const other = changeProperty(base, id, 'setValue', 'Working');
  const current = changeProperty(base, id, 'label', 'Needs another visit');
  targetEntry(current, id).item.toast = 'Back to work';
  const before = structuredClone(current);
  const history = new History(current);
  history.change(apply(current, adoptRule(current, base, id, other, id)));
  const expected = structuredClone(current);
  targetEntry(expected, id).item.setValue = 'Working';
  assert.deepEqual(history.current, expected);
  history.step(false);
  assert.deepEqual(history.current, before);
  history.step(true);
  assert.deepEqual(history.current, expected);
  assert.throws(() => adoptRule(history.current, base, id, other, id), /rule changed/);
  const changed = changeProperty(base, id, 'matches', 'Open');
  assert.throws(() => adoptRule(changed, base, id, other, id), /rule changed/);
  assert.throws(() => adoptRule(base, base, 'missing', other, id));
  assert.throws(() => adoptRule(base, base, id, other, 'missing'));
});

test('A copied outcome follows a state rename, an independent vocabulary requires explicit mapping', () => {
  const base = read();
  const id = named(base, 'Reopen repair').id;
  const other = changeProperty(base, id, 'setValue', 'Working');
  const current = structuredClone(base);
  const field = current.tables[0].fields.find(f => f.name === 'Status');
  const rename = new Map([['Working', 'In progress'], ['Open', 'New']]);
  mapStateLabels(current, field, rename);
  for (const state of field.states) state.name = rename.get(state.name) ?? state.name;
  const draft = adoptRule(current, base, id, other, id);
  assert.equal(targetEntry(draft, id).item.setValue, 'In progress');
  const log = read('maintenance-log');
  const otherId = named(log, 'Reopen repair').id;
  assert.deepEqual(adoptionChoices(current, id), ['New', 'In progress', 'Resolved']);
  assert.throws(() => adoptRule(current, base, id, log, otherId), /matching state/);
  assert.throws(() => adoptRule(current, base, id, log, otherId, 'Unknown'));
  assert.throws(() => adoptRule(current, base, id, log, otherId, 'Resolved'));
  const mapped = adoptRule(current, base, id, log, otherId, 'Working');
  assert.equal(targetEntry(mapped, id).item.setValue, 'In progress');
});
