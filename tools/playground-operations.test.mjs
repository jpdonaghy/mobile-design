import assert from 'node:assert/strict';
import test from 'node:test';
import { layer } from '../site/lib/playground/catalog.ts';
import { editData } from '../site/lib/playground/data-operations.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { designFindings } from '../site/lib/playground/findings.ts';
import { buildFlow, proposal } from '../site/lib/playground/journey.ts';
import { entries, History } from '../site/lib/playground/model.ts';
import { addScreen, changeProperty, insertLayer, prepareEdit, targetEntry } from '../site/lib/playground/operations.ts';
import { preparePoint, visitAt, withPoints } from '../site/lib/playground/points.ts';
import { listDraft, tableDraft } from '../site/lib/playground/table-setup.ts';

const empty = () => withDuo(blank('document'), 'document');
const save = (d) => serialize('Service desk', d, [], []);
const apply = (before, draft) => prepareEdit(before, draft).apply();
function ids() {
  let serial = 0;
  return () => 'new-' + ++serial;
}

function list(id, guided = true) {
  const start = empty();
  const home = start.selected;
  const inserted = guided ? start : apply(start, insertLayer(start, home, layer('collection', 'candidate'), id));
  const task = guided ? listDraft(start, id, home) : tableDraft(inserted, id, inserted.selected);
  const edit = editData(task.design, id, true);
  const table = edit.draft.tables[0];
  const [title, detail, status] = table.fields.map((f) => f.id);
  table.rows[0][title] = 'Handle';
  table.rows[0][detail] = 'Room 1';
  table.rows[0][status] = 'Open';
  table.rows.push({ [title]: 'Light', [detail]: 'Room 1', [status]: 'Open' });
  const design = edit.commit();
  assert.deepEqual(start, empty());
  return { design, home, collection: design.selected, table: table.id, title, detail, status };
}

function settings(design, target, values) {
  for (const [key, value] of Object.entries(values))
    design = apply(design, changeProperty(design, target, key, value));
  return design;
}

test('Guided and manual layers produce the same searchable list, detail, state change and playable point', () => {
  function author(guided) {
    const id = ids();
    const { design, home, collection, table, title, detail, status } = list(id, guided);
    const action = { property: status, label: 'Start', matches: 'Open', setValue: 'Active', toast: 'Started' };
    let d = { ...design, selected: home };
    let page;
    if (guided) {
      d = apply(d, buildFlow(d, collection, 'detail', { label: 'Details', title, fields: [detail] }, id));
      page = d.selected;
      d.selected = home;
      d = apply(d, buildFlow(d, page, 'change', action, id));
    } else {
      page = id();
      d = apply(d, addScreen(d, 'full-page', page));
      d = settings(d, page, { label: 'Details', title: 'Details', source: table, record: '1', titleColumn: title });
      d = apply(d, insertLayer(d, page, layer('definition-row', 'candidate'), id));
      d = settings(d, d.selected, { label: 'Detail', column: detail, value: '', wrapValue: true });
      d = settings(d, collection, { interaction: 'open', target: page });
      d = apply(d, insertLayer(d, page, layer('record-action', 'candidate'), id));
      d = settings(d, d.selected, { source: table, where: status, ...action, undoable: false });
    }
    const point = { id: 'review', name: 'Open repair', start: visitAt(d, targetEntry(d, page).item, 0),
      actions: [], steps: [] };
    return withPoints(d, [point]);
  }
  const guided = author(true);
  const manual = author(false);
  assert.deepEqual(save(guided), save(manual));
  const { design, scenarios } = deserialize(save(guided));
  assert.deepEqual(designFindings(design, scenarios), []);
  assert.equal(preparePoint(design, undefined, design.points[0]).index, 0);
  const edit = editData(design, ids(), true);
  edit.draft.tables[0].rows.reverse();
  const moved = deserialize(save(edit.commit())).design;
  assert.equal(moved.layers[1].record, '2');
  assert.equal(preparePoint(moved, undefined, moved.points[0]).index, 1);
  assert.equal(preparePoint(design, undefined, design.points[0]).index, 0);
});

test('field and table choices are rechecked when applying a data change', () => {
  const id = ids();
  const { design, collection, title, status } = list(id);
  const info = apply(design, buildFlow(design, collection, 'detail', { title, label: 'Details' }, id));
  const before = apply(info, buildFlow(info, info.selected, 'change',
    { label: 'Close', matches: 'Open', property: status, setValue: 'Done', toast: 'Done' }, id));
  const snapshot = save(before);
  const data = editData(before, id, true);
  const table = data.draft.tables[0];
  table.fields[1].name = table.fields[0].name;
  assert.throws(() => data.commit(), /unique name/);
  table.fields[1].name = 'Requested date';
  table.fields[1].type = 'date';
  assert.throws(() => data.commit(), /YYYY-MM-DD/);
  table.fields.pop();
  assert.throws(() => data.commit(), /Rebind or clear/);
  assert.deepEqual(save(before), snapshot);
});

test('a field with the same ID in another table still requires explicit connection decisions', () => {
  const id = ids();
  const { design, collection, table } = list(id);
  const other = structuredClone(design.tables[0]);
  other.id = id();
  other.name = 'Other records';
  design.tables.push(other);
  const history = new History(design);
  const next = changeProperty(design, collection, 'source', other.id);
  const review = prepareEdit(design, next);
  assert.ok(review.changes.length > 1);
  assert.throws(() => review.apply(), /Review every/);
  review.changes.forEach((change, i) => review.choose(i, change.choices()[0].id));
  review.choose(0, 'deleted');
  assert.throws(() => review.apply(), /Review every/);
  review.choose(0, '');
  history.change(review.apply());
  assert.equal(targetEntry(history.current, collection).item.source, other.id);
  history.step(false);
  assert.strictEqual(history.current, design);
  assert.equal(targetEntry(design, collection).item.source, table);
  assert.equal(history.past.length, 0);
});

test('stale targets, stale bindings, invalid values and forbidden placements leave no partial edit', () => {
  const id = ids();
  const { design, home, collection, table, title } = list(id);
  const snapshot = save(design);
  const part = (type) => layer(type, 'candidate');
  assert.throws(() => insertLayer(design, collection, part('collection'), id), /cannot fit/);
  assert.throws(() => insertLayer(design, home, part('text'), id, -1), /editable content/);
  assert.throws(() => insertLayer(design, 'missing', part('text'), id), /no longer/);
  assert.throws(() => insertLayer(design, home, part('text'), () => collection), /unique ID/);
  assert.throws(() => addScreen(design, 'board', design.alternate.selected), /unique ID/);
  assert.throws(() => buildFlow(design, collection, 'detail', { title, label: 'Detail' },
    () => home), /unique ID/);
  assert.throws(() => addScreen(design, 'text', id()), /screen/);
  assert.throws(() => changeProperty(design, home, 'id', 'new'), /setting/);
  assert.throws(() => changeProperty(design, collection, 'source', 'missing'), /available connection/);
  assert.throws(() => changeProperty(design, collection, 'interaction', 'custom'), /setting/);
  assert.throws(() => buildFlow(design, 'missing', 'detail', { title, label: 'Detail' }, id), /no longer/);
  assert.throws(() => buildFlow(design, home, 'list',
    { label: 'Another', title, table, fields: ['deleted'] }, id), /Choose fields/);
  assert.deepEqual(save(design), snapshot);
});

test('FormData and plain flow operations leave an unreachable approval editable with the same finding', () => {
  const id = ids();
  const { design, title, status, collection } = list(id);
  const info = apply(design, buildFlow(design, collection, 'detail', { label: 'Repair', title }, id));
  const values = { label: 'Request', property: status, matches: 'Open', setValue: 'Pending',
    toast: 'Requested', queue: 'To review', approve: 'Approved', decline: 'Declined', title };
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.append(key, value);
  const fromForm = apply(info, proposal(info, 'approval', form, idsForQueue()));
  const fromData = apply(info, buildFlow({ ...info, selected: 'main' }, info.selected, 'approval', values, idsForQueue()));
  function idsForQueue() {
    const next = ids();
    return () => 'queue-' + next();
  }
  assert.deepEqual(save(fromForm), save(fromData));
  assert.throws(() => buildFlow(info, info.selected, 'approval', { ...values, response: 'bogus' }, id), /response/);
  assert.deepEqual(designFindings(fromData, []), []);
  for (const path of [fromForm, fromData]) {
    const route = entries(path.layers).find((e) => e.item.type === 'button' && e.item.label === values.queue).item;
    const broken = settings(path, route.id, { target: '' });
    const saved = deserialize(save(broken));
    const issues = designFindings(broken, []);
    assert.ok(issues.some((f) => f.key === 'reviewQueue' && f.message.includes('route')));
    assert.deepEqual(issues, designFindings(saved.design, saved.scenarios));
  }
});
