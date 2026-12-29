import assert from 'node:assert/strict';
import test from 'node:test';
import { layer } from '../site/lib/playground/catalog.ts';
import { editData } from '../site/lib/playground/data-operations.ts';
import { decisionConflicts } from '../site/lib/playground/checks.ts';
import { decision } from '../site/lib/playground/decision.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { designFindings } from '../site/lib/playground/findings.ts';
import { entries } from '../site/lib/playground/model.ts';
import { buildFlow } from '../site/lib/playground/journey.ts';
import { captureRecords } from '../site/lib/playground/record-review.ts';
import { addScreen, changeProperty, insertLayer, prepareEdit, targetEntry } from '../site/lib/playground/operations.ts';
import { preparePoint, visitAt, withPoints } from '../site/lib/playground/points.ts';
import { applyProposal, operationGuide, operationNames, settingGuide } from '../site/lib/playground/proposal-operations.ts';
import { tableDraft } from '../site/lib/playground/table-setup.ts';

const save = design => serialize('Equipment desk', design, [], []);
const empty = () => save(withDuo(blank('document'), 'document'));
const { example } = operationGuide();
const controls = (doc, target) => settingGuide(doc, target).settings;
const inspect = (doc, target) => targetEntry(deserialize(doc).design, target).item;
const checks = doc => {
  const { design, scenarios } = deserialize(doc);
  return designFindings(design, scenarios);
};

// Assemble the same flow using the palette, Data and individual Inspector
// settings, never invoking the proposed-command engine or guided flow.
function manual() {
  let d = deserialize(empty()).design;
  const apply = draft => { d = prepareEdit(d, draft).apply(); };
  const add = (parent, type, id) => apply(insertLayer(d, parent, layer(type, 'candidate'), () => id));
  const set = (target, props) => {
    for (const [key, value] of Object.entries(props)) apply(changeProperty(d, target, key, value));
  };
  add('main', 'collection', 'items');
  const names = ['items-table', 'items-title', 'items-detail', 'items-status',
    'items-part1', 'items-part2', 'items-part3', 'items-part4', 'items-row1', 'items-row2'];
  const id = () => names.shift();
  const data = editData(tableDraft(d, id).design, id, true);
  const table = data.draft.tables[0];
  table.name = 'Items';
  table.rows = [
    { 'items-title': 'Desk', 'items-detail': 'North', 'items-status': 'Open' },
    { 'items-title': 'Chair', 'items-detail': 'South', 'items-status': 'Open' },
  ];
  d = data.commit();
  assert.equal(names.length, 0);

  apply(addScreen(d, 'full-page', 'info'));
  set('info', { label: 'Details', title: 'Details', source: 'items-table', record: '1', titleColumn: 'items-title' });
  add('info', 'definition-row', 'info-part1');
  set('info-part1', { label: 'Detail', value: '', wrapValue: true, column: 'items-detail' });
  set('items', { interaction: 'open', target: 'info' });
  add('info', 'record-action', 'begin');
  set('begin', { label: 'Start', source: 'items-table', property: 'items-status', where: 'items-status',
    matches: 'Open', setValue: 'Active', toast: 'Started', undoable: false });
  const start = visitAt(d, targetEntry(d, 'info').item, 0);
  return save(withPoints(d, [{ id: 'review', name: 'Open item', start, actions: [], steps: [] }]));
}

test('Proposed flow equals the manual document, findings, playable point and guarded decision', () => {
  const before = empty();
  const result = applyProposal(before, example);
  const authored = manual();
  assert.deepEqual(before, empty());
  assert.deepEqual(result, authored);
  assert.deepEqual(checks(result), checks(authored));
  assert.deepEqual(checks(result), []);
  for (const doc of [result, authored]) {
    const { design } = deserialize(doc);
    assert.equal(preparePoint(design, undefined, design.points[0]).index, 0);
    assert.equal(decision(design, { point: 'review', action: 'begin' }).result, 'Active');
  }
  const next = applyProposal(result, [{ op: 'set', target: 'begin', key: 'setValue', value: 'Queued' }]);
  assert.equal(inspect(result, 'begin').setValue, 'Active');
  assert.equal(decision(deserialize(next).design, { point: 'review', action: 'begin' }).result, 'Queued');
});

test('Proposal replay is stable across reordered JSON keys, reordered rows and unrelated editor changes', () => {
  const original = applyProposal(empty(), example);
  const reordered = example.map(op => Object.fromEntries(Object.entries(op).reverse()));
  assert.deepEqual(applyProposal(empty(), reordered), original);
  const change = [{ op: 'cell', target: 'items-table', row: 'items-row2', field: 'items-detail', value: 'East' },
    { op: 'set', target: 'info', key: 'record', value: 'items-row1' }];
  const { design } = deserialize(original);
  const data = editData(design, () => assert.fail());
  data.draft.tables[0].rows.reverse();
  const changed = save(changeProperty(data.commit(), 'begin', 'label', 'Begin now'));
  const result = applyProposal(changed, change);
  assert.equal(inspect(result, 'begin').label, 'Begin now');
  assert.equal(inspect(result, 'info').record, '2');
  assert.deepEqual(result.tables[0].rows.map(r => r.cells['items-detail']), ['East', 'North']);
  assert.equal(preparePoint(deserialize(result).design, undefined, result.points[0]).index, 1);
  assert.throws(() => applyProposal(changed, [{ ...change[1], value: '1' }]));
});

test('Proposal commands support independent tables, sample typing, role-specific requests and a working approval queue', () => {
  const operations = [
    { op: 'roles', roles: [{ id: 'buyer', name: 'Buyer' }, { id: 'lead', name: 'Lead' }] },
    { op: 'table', id: 'orders', name: 'Orders', fields: [
      { id: 'name', name: 'Name', type: 'text' }, { id: 'qty', name: 'Quantity', type: 'number' },
      { id: 'status', name: 'Status', type: 'text', defaultValue: 'Draft' }] },
    { op: 'row', id: 'first', target: 'orders', cells: { name: 'Cart', qty: '4' } },
    { op: 'collection', id: 'list', target: 'main', table: 'orders', title: 'name', label: 'Orders', search: 'all' },
    { op: 'detail', id: 'page', target: 'list', title: 'name', fields: ['qty', 'status'], label: 'Order' },
    { op: 'edit', id: 'adjust', target: 'page', label: 'Adjust', fields: ['qty'], toast: 'Adjusted', required: true },
    { op: 'create', id: 'add', target: 'main', label: 'New order', table: 'orders', fields: ['name', 'qty'], toast: 'Added' },
    { op: 'approval', id: 'ask', target: 'page', label: 'Ask', property: 'status', matches: 'Draft',
      setValue: 'Pending', toast: 'Requested', queue: 'To review', approve: 'Accepted', decline: 'Declined',
      title: 'name', availableTo: 'buyer', reviewer: 'lead' },
    { op: 'point', id: 'start', name: 'Order approval', target: 'page', person: 'buyer', row: 'first' },
  ];
  const result = applyProposal(empty(), operations);
  assert.deepEqual(checks(result), []);
  assert.equal(result.tables[0].rows[0].cells.status, 'Draft');
  assert.equal(inspect(result, 'ask').availableTo, 'buyer');
  const queue = inspect(result, inspect(result, 'ask').reviewQueue);
  const decisions = queue.children.filter(c => c.type === 'record-action');
  assert.deepEqual(decisions.map(c => [c.setValue, c.availableTo]), [['Accepted', 'lead'], ['Declined', 'lead']]);
  assert.equal(inspect(result, 'adjust').writeMode, 'edit');
  assert.equal(inspect(result, 'add').writeMode, 'create');
  assert.equal(result.points[0].start.person, 'buyer');
  assert.throws(() => applyProposal(result, [{ op: 'cell', target: 'orders', row: 'first', field: 'qty', value: 'many' }]));
  assert.throws(() => applyProposal(result, [{ ...operations.at(-1), id: 'next', person: 'unknown' }]));
});

test('Guided and proposed approvals use the same required answer, history links, roles and initial state', () => {
  const base = applyProposal(empty(), [
    { op: 'roles', roles: [{ id: 'clerk', name: 'Clerk' }, { id: 'lead', name: 'Lead' }] },
    ...example.slice(0, 2),
    { op: 'create', id: 'add', target: 'main', label: 'New item', table: 'items-table',
      fields: ['items-title', 'items-detail'], toast: 'Added', availableTo: 'clerk' },
  ]);
  const request = { op: 'approval', id: 'ask', target: 'info', label: 'Request review',
    property: 'items-status', matches: 'Open|Revise', setValue: 'Waiting', toast: 'Requested',
    title: 'items-title', queue: 'To review', approve: 'Accepted', decline: 'Revise',
    availableTo: 'clerk', reviewer: 'lead', initialValue: 'Open',
    reasonLabel: 'Changes needed', historyName: 'Reviews' };
  const result = applyProposal(base, [request]);
  const before = deserialize(base).design;
  let i = 0;
  const manual = buildFlow(before, 'info', 'approval', request, () => 'ask-part' + ++i, 'ask');
  assert.deepEqual(save(prepareEdit(before, manual).apply()), result);
  assert.deepEqual(checks(result), []);
  assert.equal(base.tables[0].fields.at(-1).defaultValue, undefined);
  assert.equal(result.tables[0].fields.at(-1).defaultValue, 'Open');
  const ask = inspect(result, 'ask'), yes = inspect(result, ask.approvalAction), no = inspect(result, ask.reasonAction);
  assert.equal(ask.availableTo, 'clerk');
  assert.equal(no.reasonLabel, 'Changes needed');
  assert.equal(yes.reasonLabel, '');
  const history = result.tables[1];
  assert.equal(history.name, 'Reviews');
  for (const action of [yes, no]) {
    assert.equal(action.availableTo, 'lead');
    assert.equal(action.historyTable, history.id);
    assert.deepEqual([action.historyResult, action.historyReason, action.historyParent], history.fields.map(f => f.id));
    assert.equal(action.undoable, false);
    assert.ok(!controls(result, action.id).some(p => p.key === 'undoable'));
  }
  const log = inspect(result, 'info').children.find(n => n.source === history.id);
  assert.equal(log.parentKey, '@row');
  assert.equal(log.relation, no.historyParent);
  const d = deserialize(result).design;
  assert.deepEqual(decisionConflicts(d), []);
  const alternate = buildFlow(d, 'info', 'change', {
    label: 'Approve my own request', property: 'items-status', matches: 'Waiting', setValue: 'Accepted',
    availableTo: 'clerk', toast: 'Accepted',
  }, () => 'bypass');
  const blocked = (design, id) => decisionConflicts(design).some(issue => issue.id === id);
  assert.ok(blocked(alternate, 'bypass'));
  const detached = changeProperty(alternate, ask.id, 'reasonAction', '');
  assert.ok(blocked(detached, 'bypass'));
  assert.ok(blocked(detached, ask.id));
  const preset = structuredClone(d);
  preset.tables[0].fields.at(-1).defaultValue = 'Accepted';
  assert.ok(blocked(preset, 'add'));
  assert.ok(designFindings(preset, []).some(f => f.key === 'initialState'));
  assert.ok(blocked(changeProperty(alternate, 'bypass', 'setValue', ' Revise '), 'bypass'));
  const exclusive = changeProperty(alternate, 'bypass', 'effect', 'exclusive');
  Object.assign(targetEntry(exclusive, 'bypass').item, { setValue: 'Open', otherValue: 'Revise' });
  assert.ok(blocked(exclusive, 'bypass'));
  assert.ok(!blocked(changeProperty(alternate, 'bypass', 'effect', 'notice'), 'bypass'));
  const paired = structuredClone(alternate);
  Object.assign(targetEntry(paired, 'bypass').item, {
    property: 'items-detail', pair: 'choose', pairField: 'items-status', pairSet: 'Accepted',
  });
  assert.ok(blocked(paired, 'bypass'));
  assert.ok(blocked(changeProperty(d, yes.id, 'availableTo', 'clerk'), yes.id));
  const forged = buildFlow(d, 'info', 'create', {
    label: 'Extra decision', table: history.id, related: true, relation: no.historyParent, parentKey: '@row',
    fields: [no.historyResult, no.historyReason], availableTo: 'clerk', toast: 'Added',
  }, () => 'extra-' + ++i, 'forge');
  assert.ok(blocked(forged, 'forge'));
  const deleted = structuredClone(d);
  targetEntry(deleted, log.id).item.children.push(layer('record-action', 'delete', {
    source: history.id, effect: 'remove', label: 'Delete',
  }));
  assert.ok(blocked(deleted, 'delete'));
  const hidden = changeProperty(d, log.id, 'scenario', 'empty');
  assert.ok(designFindings(hidden, []).some(f => /Show the linked decision history/.test(f.message)));
  const edit = editData(d, () => assert.fail());
  assert.equal(edit.parents.get(edit.draft.tables[1].fields[2]), edit.draft.tables[0]);
  edit.draft.tables[1].fields[1].type = 'number';
  assert.throws(() => edit.commit(), /Rebind/);
  const rename = applyProposal(result, [{ op: 'set', target: no.id, key: 'label', value: 'Request changes' }]);
  assert.equal(inspect(rename, no.id).confirm, 'Request changes?');
  assert.equal(inspect(rename, 'ask').reasonAction, no.id);
  const removal = structuredClone(d);
  const queueList = targetEntry(removal, ask.reviewQueue).item;
  queueList.children = queueList.children.filter(n => n.id !== no.id);
  const pending = prepareEdit(d, removal);
  assert.deepEqual(pending.changes.map(c => c.key), ['reasonAction']);
  assert.throws(() => pending.apply());
  pending.choose(0, '');
  const disconnected = pending.apply();
  assert.equal(targetEntry(disconnected, ask.id).item.reasonAction, '');
  assert.ok(designFindings(disconnected, []).some(f => f.key === 'reviewQueue'));
  assert.ok(controls(save(disconnected), ask.id).some(c => c.key === 'approvalAction'));
  // Point stamps track whether the answer is required, not its wording.
  const queue = d.layers.at(-1);
  const point = { id: 'queue', name: 'Review', steps: [], actions: [],
    ...captureRecords(d, { page: queue.id, actor: 'lead', run: 1, attempts: [], filters: [], trail: [],
      changes: [{ table: 'items-table', row: 'items-row1', cells: { 'items-status': 'Waiting' } }] }) };
  preparePoint(changeProperty(d, no.id, 'reasonLabel', 'Reason'), undefined, point);
  assert.throws(() => preparePoint(changeProperty(d, no.id, 'reasonLabel', ''), undefined, point), /workflow changed/);
  for (const change of [{ reviewer: 'clerk' }, { initialValue: 'Waiting' }, { historyName: 'Items' }, { reasonLabel: ' ' }])
    assert.throws(() => applyProposal(base, [{ ...request, ...change }]));
  assert.throws(() => applyProposal(result, [{ op: 'default', target: history.id, field: no.historyParent, value: 'items-row1' }]));
});

test('Default changes apply to future samples only and reject invalid typed values atomically', () => {
  const schema = { op: 'table', id: 'work', name: 'Work', fields: [
    { id: 'due', name: 'Due', type: 'date', defaultValue: '2028-02-29' }] };
  const first = applyProposal(empty(), [schema, { op: 'row', id: 'before', target: 'work', cells: {} }]);
  const edit = { op: 'default', target: 'work', field: 'due', value: '2028-03-01' };
  const result = applyProposal(first, [edit, { op: 'row', id: 'after', target: 'work', cells: {} },
    { ...edit, value: '' }, { op: 'row', id: 'last', target: 'work', cells: {} }]);
  assert.deepEqual(result.tables[0].rows.map(row => row.cells.due), ['2028-02-29', '2028-03-01', undefined]);
  assert.throws(() => applyProposal(first, [edit, { ...edit, value: '2027-02-29' }]));
  assert.equal(first.tables[0].fields[0].defaultValue, '2028-02-29');
});

test('Proposal discovery follows the picker and Inspector, including conditional controls', () => {
  const guide = operationGuide();
  assert.ok(Buffer.byteLength(JSON.stringify(guide)) < 16 * 1024);
  assert.deepEqual(guide.operations.map(c => c.op), operationNames);
  assert.ok(guide.components.includes('button') && !guide.components.includes('tabs'));
  const draft = applyProposal(empty(), [{ op: 'screen', id: 'details', type: 'full-page' },
    { op: 'insert', target: 'main', id: 'go', type: 'button' },
    { op: 'set', target: 'go', key: 'navigation', value: 'back' }]);
  const initial = controls(draft, 'go');
  assert.ok(!initial.some(s => s.key === 'action'));
  assert.ok(!initial.some(s => s.key === 'target'));
  assert.throws(() => applyProposal(draft, [{ op: 'set', target: 'go', key: 'target', value: 'details' }]));
  const enabled = applyProposal(draft, [{ op: 'set', target: 'go', key: 'navigation', value: 'open' }]);
  assert.ok(controls(enabled, 'go').find(s => s.key === 'target').choices.includes('details'));
  const settings = settingGuide(manual(), 'info');
  assert.deepEqual(settings.settings.find(s => s.key === 'record').choices, ['items-row1', 'items-row2']);
  assert.doesNotMatch(JSON.stringify(settings), /Desk|Chair|North|South/);
  assert.throws(() => settingGuide(draft, 'missing'));
});

test('A rejected batch leaves its input intact and reports only the operation index and safe guidance', () => {
  const base = manual();
  const marker = 'untrusted-private-marker';
  const valid = { op: 'set', target: 'begin', key: 'label', value: marker };
  for (const bad of [
    null, {}, [], { op: 'replace', document: base }, { op: 'file', path: marker },
    { ...valid, children: [] }, { ...valid, target: 'unknown' }, { ...valid, value: { script: marker } },
    { ...valid, key: 'reference' }, { ...valid, key: 'operation' }, { ...valid, key: 'variant', value: 'unsafe' },
    { ...valid, key: 'overlapLabel' }, { op: 'screen', id: 'main', type: 'board' },
    { op: 'insert', id: 'dup', target: 'main', type: 'tabs' },
    { op: 'insert', id: '__proto__', target: 'main', type: 'text' },
    { op: 'insert', id: 'inside', target: 'items', type: 'collection' },
    { op: 'cell', target: 'items-table', field: marker, row: 'items-row1', value: '1' },
    { op: 'row', target: 'items-table', id: 'items-row1', cells: {} },
    { ...example[2], id: 'next', property: marker },
    { ...example[2], id: 'next', setValue: 'Open' },
    { ...example[3], id: 'extra', row: marker },
    { ...example[0], id: 'extra', name: marker, rows: [['truncated']] },
    JSON.parse('{"op":"set","__proto__":{"unauthorized":true}}'),
  ]) {
    assert.throws(() => applyProposal(base, [valid, bad]), err =>
      err.operationError && err.message.startsWith('Operation 2.') && !err.message.includes(marker));
    assert.deepEqual(base, manual());
  }
  assert.throws(() => applyProposal(base, []));
  assert.throws(() => applyProposal(base, Array(65).fill(valid)));
  assert.throws(() => applyProposal(base, [{ ...valid, value: 'x'.repeat(131073) }]));
  assert.throws(() => applyProposal(base, [{ ...valid, value: 'a\0b' }]));
  assert.equal(entries(deserialize(applyProposal(base, [valid])).design.layers).find(e => e.item.id === 'begin').item.label, marker);
});

test('The proposal settings guide and command checks use the native Inspector steps and lengths', () => {
  const insert = (type) => applyProposal(empty(), [{ op: 'insert', type, target: 'main', id: 'control' }]);
  const set = (doc, key, value) => applyProposal(doc, [{ op: 'set', target: 'control', key, value }]);
  const segments = insert('segments');
  assert.equal(controls(segments, 'control').find(p => p.key === 'first').maxLength, 24);
  assert.throws(() => set(segments, 'first', 'a'.repeat(25)));
  assert.throws(() => set(segments, 'first', 'a\nb'));
  assert.equal(inspect(set(segments, 'first', 'a'.repeat(24)), 'control').first.length, 24);
  const range = insert('range-picker');
  assert.equal(controls(range, 'control').find(p => p.key === 'from').step, 3);
  assert.throws(() => set(range, 'from', 2));
  assert.equal(inspect(set(range, 'from', 0), 'control').from, 0);
});
