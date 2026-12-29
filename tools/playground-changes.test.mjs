import assert from 'node:assert/strict';
import test from 'node:test';
import { designStore } from './design-store.mjs';
import { designChanges } from '../site/lib/playground/changes.ts';
import { layer } from '../site/lib/playground/catalog.ts';
import { validate } from '../site/lib/playground/document.ts';
import { entries } from '../site/lib/playground/model.ts';

const store = designStore();
const desk = () => store.read('equipment-reservations', 'workshop-desk').document;
const repairs = () => store.read('facilities-repairs', 'repair-desk').document;
const byLabel = (doc, name) => entries(doc.layouts.phone).find(e => e.item.label === name).item;
function edit(doc, apply) {
  const next = structuredClone(doc);
  apply(next);
  const before = JSON.stringify(doc), after = JSON.stringify(next);
  const changes = designChanges(validate(doc), validate(next));
  assert.equal(JSON.stringify(doc), before);
  assert.equal(JSON.stringify(next), after);
  return changes;
}

test('comparison accepts every saved format and ignores object key order', () => {
  const versions = new Set();
  for (const feature of store.index()) for (const { id } of feature.designs) {
    const { document } = store.read(feature.id, id);
    versions.add(document.version);
    assert.deepEqual(edit(document, d => {
      d.layouts.phone = d.layouts.phone.map(page => Object.fromEntries(Object.entries(page).reverse()));
    }), []);
  }
  assert.equal(versions.size, 4);
});

test('approval, visibility and named state rules use the Inspector vocabulary in both directions', () => {
  const before = desk();
  const after = structuredClone(before);
  const request = byLabel(after, 'Request camera');
  request.approvalAction = byLabel(after, 'Decline').id;
  request.reviewQueue = '';
  request.availableTo = after.roles[1].id;
  request.setValue = request.matches;
  const changes = designChanges(before, validate(after));
  assert.equal(changes.length, 4);
  assert.ok(changes.every(c => c.area === 'Phone' && c.path.startsWith('Reservation / Request camera / ')));
  assert.deepEqual(changes.find(c => c.path.endsWith('Approval action')), {
    area: 'Phone', path: 'Reservation / Request camera / Approval action', before: 'Approve', after: 'Decline',
  });
  assert.ok(changes.some(c => c.before === 'Employee' && c.after === 'Coordinator'));
  assert.ok(changes.some(c => c.before === 'Pending' && c.after === 'Available | Declined'));
  assert.doesNotMatch(JSON.stringify(changes), /added-|@state:/);
  assert.deepEqual(designChanges(after, before), changes.map(c => ({ ...c, before: c.after, after: c.before })));
});

test('renames of referenced states, columns and roles do not change the records or controls using them', () => {
  const changes = edit(desk(), d => {
    const field = d.tables[0].fields.find(f => f.name === 'Status');
    field.name = 'Decision';
    field.states.find(s => s.name === 'Pending').name = 'Awaiting review';
    d.roles[1].name = 'Dispatcher';
  });
  assert.deepEqual(changes.map(c => [c.area, c.before, c.after]), [
    ['Data', 'Status', 'Decision'],
    ['Data', 'Pending', 'Awaiting review'],
    ['Roles', 'Coordinator', 'Dispatcher'],
  ]);
});

test('row and layer identity survive inserts, moves, duplicate names and data edits', () => {
  const doc = repairs();
  const changes = edit(doc, d => {
    const table = d.tables[0];
    const field = table.fields.find(f => f.name === 'Assigned to');
    table.rows[0].cells[field.id] = 'Kim';
    table.rows.unshift({ id: 'duplicate', cells: { ...table.rows[0].cells } });
    d.layouts.phone[0].children.unshift(layer('text', 'first', { label: 'Intro' }));
  });
  assert.equal(changes.length, 3);
  assert.ok(changes.some(c => c.path.includes('Row 2 · Leaking tap / Assigned to') && c.after === 'Kim'));
  assert.equal(changes.filter(c => c.before === '—').length, 2);
  const reordered = edit(doc, d => {
    d.tables[0].rows.reverse();
    d.layouts.phone.reverse();
  });
  assert.ok(reordered.some(c => c.area === 'Phone'));
  assert.ok(reordered.some(c => c.area === 'Data'));
  assert.ok(reordered.every(c => c.path.endsWith('Order')));
  const mixed = edit(doc, d => {
    const rows = d.tables[0].rows;
    rows.splice(0, 2, { ...rows[0], id: 'duplicate' }, rows[1], rows[0]);
  });
  assert.deepEqual(mixed.filter(c => c.path.endsWith('Order')).map(c => [c.before, c.after]), [['1', '3']]);
  const move = edit(doc, d => {
    const source = d.layouts.phone[0].children;
    d.layouts.phone[1].children.push(source.splice(1, 1)[0]);
  });
  assert.deepEqual(move, [{
    area: 'Phone', path: 'Repair details / Report a problem / Location', before: 'Phone / Repairs', after: 'Phone / Repair details',
  }]);
});

test('the design name, Duo, scenarios and saved copies are distinct from phone edits', () => {
  const doc = store.read('schedule', 'requests').document;
  const copy = layer('text', 'shared', { label: 'Explanation' });
  doc.parts = [copy, structuredClone(copy)];
  const changes = edit(doc, d => {
    d.name = 'Version two';
    d.scenarios[0].states[byLabel(d, 'Accept').id] = 'pressed';
    d.layouts.split[0].label = 'Planner';
    d.parts[1].label = 'Clarification';
  });
  assert.deepEqual(changes.map(c => [c.area, c.after]), [
    ['Design', 'Version two'], ['Duo', 'Planner'], ['Saved copies', 'Clarification'], ['Scenarios', 'pressed'],
  ]);
  assert.match(changes[3].path, /Cover as designed \/ Accept/);
});

test('review changes show actual answers and action attempts even when an answer resembles a structural key', () => {
  const cover = store.read('schedule', 'cover').document;
  const answers = edit(cover, d => {
    d.points[0].steps[1].answers = { note: 'Returning on Monday', page: 'Arrival' };
  });
  assert.equal(answers.length, 2);
  assert.equal(answers[0].after, 'Returning on Monday');
  assert.equal(answers[1].after, 'Arrival');
  const handoff = edit(repairs(), d => {
    const note = d.points[0].records.changes[1].cells;
    note[d.tables[1].fields[0].id] = 'Follow up';
    note[d.tables[1].fields[1].id] = d.tables[0].rows[1].id;
  });
  assert.ok(handoff.some(c => c.path.endsWith('Note') && c.after === 'Follow up'));
  assert.ok(handoff.some(c => c.path.endsWith('Parent record') && c.before.includes('Leaking tap')));
  const added = edit(desk(), d => { d.points.pop(); });
  assert.match(added[0].before, /Reserve projector/);
  assert.doesNotMatch(added[0].before, /Records \/ (Data|Rules)|\b[a-f0-9]{8}\b/);
  const recapture = edit(desk(), d => { d.points[0].records.rules = 'v2:12345678'; });
  assert.equal(recapture.length, 1);
  assert.match(recapture[0].path, /Reviewed workflow/);
  assert.equal(recapture[0].after, 'Updated capture');
  assert.doesNotMatch(JSON.stringify([handoff, added]), /added-|@state:|[a-f0-9]{8}-[a-f0-9]{4}-/);
});

test('review filters use state names and deleting one record change leaves other answers untouched', () => {
  const doc = repairs();
  const field = doc.tables[0].fields.find(f => f.name === 'Status');
  const { item } = entries(doc.layouts.phone).find(e => e.item.children?.some(c => c.facet === field.id));
  doc.points[0].records.filters = [{ list: item.id, filter: '@state:' + field.states[0].id }];
  const changes = edit(doc, d => {
    const records = d.points[0].records;
    records.filters[0].filter = '@state:' + field.states[1].id;
    records.changes.shift();
  });
  assert.ok(changes.some(c => c.before === 'Open' && c.after === 'Working'));
  assert.ok(changes.some(c => c.path.includes('Leaking tap')));
  assert.ok(changes.every(c => !c.path.includes('New row')));
});
