import assert from 'node:assert/strict';
import test from 'node:test';
import { checkDesign, reviewConnections } from '../site/lib/playground/checks.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { proposal } from '../site/lib/playground/journey.ts';
import { bindingOptions, entries, reconcile, rowIdentity } from '../site/lib/playground/model.ts';
import { mapStateLabels } from '../site/lib/playground/states.ts';
import { listDraft } from '../site/lib/playground/table-setup.ts';

function exercise() {
  let serial = 0;
  const id = () => 'next-' + ++serial;
  function build(start, task, values) {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) for (const v of [value].flat()) data.append(key, v);
    const draft = proposal(start, task, data, id);
    assert.deepEqual(reviewConnections(start, draft), []);
    return reconcile(draft, start);
  }
  const { design, table } = listDraft(withDuo(blank('document'), 'document'), id);
  const [title, area, status] = table.fields.map((f) => f.id);
  table.fields[2].states = [{ id: 'working', name: 'Active' }, { id: 'done', name: 'Done' }];
  table.rows = ['Air flow', 'Temperature'].map((name) => ({ [title]: name, [area]: 'West', [status]: 'Active' }));
  const detail = build(design, 'detail', { label: 'Details', title, fields: [area, status] });
  const first = build(detail, 'create', {
    table: '@related', tableName: 'Updates', fieldName: 'Message', label: 'Add update',
    required: 'yes', toast: 'Added', allowField: status, allowMatches: 'Active',
  });
  assert.equal(detail.tables.length, 1);
  assert.equal(first.tables.length, 2);
  const [parent, child] = first.tables;
  const [message, relation] = child.fields.map((f) => f.id);
  const target = { ...first, selected: detail.selected };
  const submit = (extra = {}) => build(target, 'create', {
    table: child.id, fields: [message], label: 'Complete', toast: 'Completed',
    related: 'yes', required: 'yes', parentKey: rowIdentity.id, relation,
    parentProperty: status, parentValue: 'Done', allowField: status, allowMatches: 'Active', ...extra,
  });
  return { submit, parent, child, message, relation, area, build };
}

test('automatic parent keys are unavailable on child details, inputs and direct writes', () => {
  const { submit, message, relation, child, build } = exercise();
  const design = submit();
  const list = entries(design.layers).find(({ item }) => item.type === 'collection' && item.source === child.id).item;
  design.selected = list.id;
  const detail = build(design, 'detail', { label: 'Update', title: message });
  const choices = (entry, kind, key, doc) => bindingOptions(entry, kind, doc, key).map((f) => f.id);
  const page = entries(detail.layers).find((e) => e.item.id === detail.selected);
  assert.deepEqual(choices(page, 'field', 'titleColumn', detail), [message]);
  const edit = { label: 'Edit', fields: [message], toast: 'Saved' };
  assert.throws(() => build(detail, 'edit', { ...edit, fields: [message, relation] }), /automatically/);
  assert.throws(() => build(detail, 'change', { label: 'Write', property: relation }), /Choose a field/);
  const form = build(detail, 'edit', edit);
  const question = entries([form.layers.at(-1)]).find(({ item }) => item.type === 'question');
  assert.deepEqual(choices(question, 'form-field', 'writeField', form), [message]);
  question.item.writeField = relation;
  assert.ok(checkDesign(form).some((f) => f.id === question.item.id && f.key === 'writeField'));
});

test('related forms bind to stable IDs, share states and keep answers separate from links', () => {
  const { submit, parent, child, message, relation } = exercise();
  child.rows.push({ [message]: 'Tested', [relation]: parent.rowIds[1] });
  const draft = submit();
  const stage = draft.tables[0].fields[2];
  const form = draft.layers.at(-1);
  assert.equal(form.parentSource, parent.id);
  assert.equal(form.parentKey, rowIdentity.id);
  const question = entries([form]).find(({ item }) => item.type === 'question');
  assert.equal(question.item.writeField, message);
  assert.deepEqual(bindingOptions(question, 'form-field', draft, 'writeField').map((v) => v.id), [message]);
  mapStateLabels(draft, stage, new Map([['Done', 'Finished']]));
  stage.states[1].name = 'Finished';
  assert.equal(form.parentValue, 'Finished');
  const stored = serialize('Work', draft, [], []);
  stored.tables[0].rows.reverse();
  const restored = deserialize(stored).design;
  assert.equal(restored.tables[1].rows[0][relation], restored.tables[0].rowIds[0]);
  assert.equal(restored.layers.at(-1).parentValue, 'Finished');
  assert.deepEqual(checkDesign(restored), []);
  restored.tables[0].rowIds.shift();
  restored.tables[0].rows.shift();
  assert.ok(checkDesign(restored).some((f) => f.cell?.field === relation));
});

test('related forms refuse invalid parent writes and flag missing or ambiguous links', () => {
  const { submit, area, relation } = exercise();
  assert.throws(() => submit({ parentValue: 'Unknown' }), /Choose a state/);
  assert.throws(() => submit({ fields: relation }), /filled in automatically/);
  const draft = submit({ parentKey: area });
  const findings = checkDesign(draft);
  assert.ok(findings.some((f) => f.cell?.field === area && f.cell.row === 1));
  assert.ok(findings.some((f) => f.key === 'parentSource'));
  const broken = submit();
  broken.layers.at(-1).parentSource = '';
  assert.ok(checkDesign(broken).some((f) => f.key === 'parentSource'));
});
