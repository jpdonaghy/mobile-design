import assert from 'node:assert/strict';
import test from 'node:test';
import { setWideLayout, wideJourneys } from '../site/lib/playground/adaptive-layout.ts';
import { deserialize, serialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { applyProposal, settingGuide } from '../site/lib/playground/proposal-operations.ts';

const empty = serialize('Interpreter desk', withDuo(blank('document'), 'document'), [], []);
const flow = [
  { op: 'list', id: 'people', target: 'main', name: 'Interpreters', rows: [
    ['Nadia Moreno', 'Auditorium', 'Available'], ['Ari Pena', 'Library', 'Available'],
  ] },
  { op: 'detail', target: 'people', id: 'visit', label: 'Assignment', title: 'people-title', fields: ['people-detail'] },
  { op: 'edit', target: 'visit', id: 'assign', label: 'Assign', fields: ['people-detail'], toast: 'Saved' },
];
const set = (key, value) => ({ op: 'set', target: 'people', key, value });
const ids = (d, screen) => wideJourneys(d, screen).map(({ list }) => list.id);
const save = d => serialize(empty.name, d, [], []);

test('One list setting is shared by Guided, Inspector, proposals and every connected screen', () => {
  const start = applyProposal(empty, flow);
  const { design } = deserialize(start);
  const proposed = applyProposal(start, [set('beside', true)]);
  const guided = applyProposal(empty, flow.map(op => op.op === 'detail' ? { ...op, beside: true } : op));
  assert.deepEqual(guided, proposed);
  for (const selected of ['main', 'visit', 'assign']) {
    assert.deepEqual(ids(design, selected), ['people']);
    const next = setWideLayout({ ...design, selected }, 'people', true);
    assert.equal(next.selected, selected);
    assert.deepEqual(save(next), proposed);
    assert.deepEqual(save(setWideLayout(next, 'people', false)), start);
  }
  assert.deepEqual(save(design), start);
  assert.deepEqual(start.layouts.split, proposed.layouts.split);
  assert.deepEqual(start.tables, proposed.tables);
});

test('Similar lists have independent layout choices and stale or unsupported routes cannot be edited', () => {
  const start = applyProposal(empty, [...flow,
    { op: 'screen', id: 'other', type: 'board' },
    { op: 'collection', target: 'other', id: 'pending', table: 'people-table', title: 'people-title', label: 'Interpreters' },
    { op: 'set', target: 'pending', key: 'interaction', value: 'open' },
    { op: 'set', target: 'pending', key: 'target', value: 'visit' },
  ]);
  const { design } = deserialize(start);
  assert.deepEqual(ids(design, 'assign'), ['people', 'pending']);
  assert.deepEqual(ids(design, 'other'), ['pending']);
  assert.throws(() => setWideLayout({ ...design, selected: 'other' }, 'people', true));
  const next = setWideLayout({ ...design, selected: 'visit' }, 'pending', true);
  assert.deepEqual(wideJourneys(next, 'visit').map(({ list }) => list.beside), [false, true]);
  for (const op of [set('target', ''), set('presentation', 'names')]) {
    const changed = applyProposal(start, [op]);
    assert.deepEqual(ids(deserialize(changed).design, 'visit'), ['pending']);
    assert.ok(!settingGuide(changed, 'people').settings.some(s => s.key === 'beside'));
    assert.throws(() => applyProposal(changed, [set('beside', true)]));
  }
});
