import assert from 'node:assert/strict';
import test from 'node:test';
import { checkDesign } from '../site/lib/playground/checks.ts';
import { deserialize, serialize, validate } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { proposal } from '../site/lib/playground/journey.ts';
import { bindingOptions, cellIssue, entries, reconcile } from '../site/lib/playground/model.ts';
import { listDraft } from '../site/lib/playground/table-setup.ts';
import { localHour, rangeIssue, rangeText } from '../site/lib/playground/time-ranges.ts';

const date = { id: 'due', name: 'Due', type: 'date' };
const start = { id: 'start', name: 'Start', type: 'time' };
const end = { id: 'end', name: 'End', type: 'time' };
const range = { start: start.id, end: end.id };

test('time fields accept a local minute and dates reject impossible calendar days', () => {
  for (const time of ['00:00', '09:30', '23:59']) assert.equal(cellIssue(start, time), '');
  for (const time of ['24:00', '9:30', '-1:12', '02:60', '09:30Z', '09:30:00', '9.5'])
    assert.match(cellIssue(start, time), /HH:mm/);
  assert.equal(localHour(start, '09:30'), 9.5);
  assert.equal(cellIssue(date, '2028-02-29'), '');
  assert.match(cellIssue(date, '2027-02-29'), /YYYY-MM-DD/);
});

test('a time range appends to a label and follows changes to decimal hours or time fields', () => {
  const label = { id: 'site', name: 'Site', type: 'text', timeRange: range };
  const numbers = [start, end].map((f) => ({ ...f, type: 'number' }));
  const row = { site: 'North', start: '9', end: '11' };
  assert.equal(rangeText(numbers, label, row), 'North · 09:00–11:00');
  row.end = '10.5';
  assert.equal(rangeText(numbers, label, row), 'North · 09:00–10:30');
  assert.equal(rangeText(numbers, label, { start: '22', end: '24' }), '22:00–24:00');
  assert.equal(rangeText([start, end], label, { start: '09:00', end: '10:30' }), '09:00–10:30');
  assert.equal(rangeText(numbers, label, { site: 'North' }), 'North');
  for (const v of ['', '8', '9', '25', '10.0001']) assert.equal(rangeText(numbers, label, { ...row, end: v }), null);
  assert.match(rangeIssue([start], label), /different/);
  assert.match(rangeIssue([start, end], { ...label, fact: 'source' }), /plain text/);
});

test('date and time create, edit and overlap bindings survive save and enforce their column types', () => {
  let serial = 0;
  const id = () => 'layer-' + ++serial;
  const { table, design } = listDraft(withDuo(blank('document'), 'document'), id);
  const [room, , status] = table.fields;
  room.timeRange = range;
  table.fields.push(date, start, end);
  table.rows = [{ [room.id]: 'Office', [status.id]: 'Open', due: '2027-01-02', start: '09:30', end: '10:00' }];
  function build(previous, task, params) {
    const data = new FormData();
    for (const [key, value] of Object.entries(params)) for (const item of [value].flat()) data.append(key, item);
    return reconcile(proposal(previous, task, data, id), previous);
  }
  const fields = [date.id, start.id, end.id];
  const detail = build(design, 'detail', { label: 'Visit', title: room.id, fields });
  const action = build(detail, 'change', {
    label: 'Book', property: status.id, matches: 'Open', setValue: 'Held', toast: 'Done',
    overlap: 'yes', dayField: date.id, startField: start.id, endField: end.id, blocked: 'Busy', reserved: 'Held',
  });
  const edit = build(action, 'edit', { label: 'Edit', fields, toast: 'Changed' });
  const create = build({ ...edit, selected: edit.layers[0].id }, 'create', {
    table: table.id, label: 'Create', fields, toast: 'Created',
  });
  const file = serialize('Visits', create, [], []);
  const saved = deserialize(validate(file)).design;
  assert.deepEqual(checkDesign(saved), []);
  assert.deepEqual(saved.tables[0].fields[0].timeRange, range);
  const inputs = entries(saved.layers).filter(({ item }) => item.type === 'question');
  assert.deepEqual(inputs.map((e) => e.item.kind), ['date', 'time', 'time', 'date', 'time', 'time']);
  for (const e of inputs)
    assert.deepEqual(bindingOptions(e, 'form-field', saved, 'writeField').map((f) => f.id), [e.item.writeField]);
  inputs[1].item.initial = '09:72';
  assert.ok(checkDesign(saved).some((f) => f.key === 'initial' && /HH:mm/.test(f.message)));
  saved.tables[0].rows[0].end = '08:30';
  assert.ok(checkDesign(saved).some((f) => f.cell?.field === 'end' && f.key === 'checkOverlap'));
  file.tables[0].fields[0].timeRange.start = 'missing';
  assert.throws(() => validate(file), /Invalid time range/);
});
