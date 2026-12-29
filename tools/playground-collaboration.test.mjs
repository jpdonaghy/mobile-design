import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { layer } from '../site/lib/playground/catalog.ts';
import { combineEdits } from '../site/lib/playground/collaboration.ts';
import { serialize, validate } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { applyProposal, operationGuide } from '../site/lib/playground/proposal-operations.ts';
import { identifyLocal } from './workspace/access.mjs';
import { localPresence } from './workspace/presence.ts';

const empty = () => serialize('Assignments', withDuo(blank('document'), 'document'), [], []);
const flow = () => applyProposal(empty(), operationGuide().example);
const children = doc => doc.layouts.phone[0].children;
const action = doc => doc.layouts.phone[1].children.find(c => c.id === 'begin');
const copies = d => [structuredClone(d), structuredClone(d)];

test('Layer, table, sample and review edits follow IDs across a reorder, never row offsets', () => {
  const b = flow();
  const [m, l] = copies(b);
  m.tables[0].rows.reverse();
  m.tables[0].rows[1].cells['items-detail'] = 'Door 5';
  m.points[0].name = 'Before assignment';
  l.tables[0].rows[0].cells['items-title'] = 'Noor';
  l.tables[0].rows[1].cells['items-detail'] = 'Door 3';
  action(l).label = 'Assign';
  const { document, unresolved } = combineEdits(b, m, l);
  assert.equal(unresolved, 0);
  assert.equal(document.tables[0].rows[1].cells['items-title'], 'Noor');
  assert.equal(document.tables[0].rows[1].cells['items-detail'], 'Door 5');
  assert.equal(document.tables[0].rows[0].cells['items-detail'], 'Door 3');
  assert.equal(document.points[0].name, 'Before assignment');
  assert.equal(action(document).label, 'Assign');
  assert.equal(action(m).label, 'Start');
  assert.deepEqual(combineEdits(b, l, m).document, document);
});

test('A different rule on the same action needs one whole decision and a conflicting cell needs another', () => {
  const b = flow();
  const [m, l] = copies(b);
  action(m).matches = 'Pending';
  action(l).setValue = 'Held';
  m.tables[0].rows[1].cells['items-detail'] = 'Office';
  l.tables[0].rows[1].cells['items-detail'] = 'Studio';
  const review = combineEdits(b, m, l);
  assert.equal(review.unresolved, 2);
  assert.equal(review.document, undefined);
  assert.equal(combineEdits(b, m, l, ['mine']).document, undefined);
  const result = combineEdits(b, m, l, ['mine', 'latest']).document;
  assert.deepEqual(action(result), action(m));
  assert.equal(result.tables[0].rows[1].cells['items-detail'], 'Studio');
  assert.deepEqual(combineEdits(b, m, m).document, m);
});

test('Simultaneous inserts survive, incompatible orders and delete versus edit require a choice', () => {
  const b = empty();
  children(b).push(...['a', 'b', 'c'].map(id => layer('button', id)));
  const [m, l] = copies(b);
  children(m).splice(1, 0, layer('button', 'd'));
  children(l).push(layer('button', 'e'));
  const merged = combineEdits(b, m, l).document;
  assert.deepEqual(children(merged).map(v => v.id), ['a', 'd', 'b', 'c', 'e']);
  children(m).reverse();
  children(l).push(children(l).shift());
  assert.equal(combineEdits(b, m, l).unresolved, 1);
  const [deleted, edited] = copies(b);
  children(deleted).shift();
  children(edited)[0].label = 'Another button';
  assert.equal(combineEdits(b, deleted, edited).document, undefined);
  assert.equal(children(combineEdits(b, deleted, edited, ['mine']).document).length, 2);
  const reordered = structuredClone(b);
  children(reordered).push(children(reordered).shift());
  assert.equal(combineEdits(b, deleted, reordered).unresolved, 1);
  assert.deepEqual(combineEdits(b, reordered, deleted, ['mine']).document, reordered);
  assert.deepEqual(combineEdits(b, reordered, deleted, ['latest']).document, deleted);
});

test('Moves cannot resurrect deleted layers or duplicate separately moved ones', () => {
  const b = empty();
  children(b).push(layer('button', 'a'), layer('card', 'b'), layer('card', 'c'));
  const [m, l] = copies(b);
  const item = children(m).shift();
  children(m)[0].children.push(item);
  const other = children(l).shift();
  assert.match(combineEdits(b, m, l).blocked, /moved/);
  children(l)[1].children.push(other);
  assert.match(combineEdits(b, m, l).blocked, /moved/);
});

test('Saved components sharing the same IDs preserve both copies and require a choice for competing edits', () => {
  const b = empty();
  b.parts.push(layer('card', 'x', { label: 'First' }), layer('card', 'x', { label: 'Second' }));
  const [m, l] = copies(b);
  m.parts.push(layer('card', 'y'));
  l.parts.push(layer('card', 'z'));
  assert.equal(combineEdits(b, m, l).unresolved, 1);
  assert.deepEqual(combineEdits(b, m, l, ['latest']).document.parts, l.parts);
});

test('Two valid inserts cannot violate placement and screen limits when combined', () => {
  for (const type of ['fab', 'button']) {
    const b = empty();
    if (type === 'button')
      for (let i = 0; i < 118; i++) children(b).push(layer('button', 'b-' + i));
    const [m, l] = copies(b);
    children(m).push(layer(type, 'local'));
    children(l).push(layer(type, 'other'));
    const result = combineEdits(b, validate(m), validate(l));
    assert.equal(result.document, undefined);
    assert.match(result.blocked, type === 'fab' ? /floating button/ : /120/);
  }
});

test('Presence expires and cannot carry edits, switch identities or survive a membership replacement', async t => {
  const key = randomUUID();
  assert.throws(() => identifyLocal({ AURA_WORKSPACE_AUTHOR_KEY: key, AURA_WORKSPACE_REVIEWER_KEY: randomUUID(),
    AURA_WORKSPACE_COLLABORATOR_KEY: key }));
  let time = 1, stamp = '1';
  const presence = localPresence(() => time);
  t.after(() => presence.close());
  const tx = async ([sql]) => sql.includes('membership') ? [{ identity: 'local', stamp: '2' },
    { identity: 'collaborator', stamp }] : [{ revision: 'a', number: 2, author: 'local' }];
  const first = randomUUID(), second = randomUUID();
  const join = (tab, extra = {}, design = 'desk') =>
    presence.update(tx, { identity: tab === first ? 'local' : 'collaborator', workspaceId: 'w' },
      'visits', design, { tab, mode: 'editing', ...extra });
  await join(first);
  assert.deepEqual((await join(second)).others, [{ identity: 'local', editing: true }]);
  await assert.rejects(join(first, { label: 'Private draft' }), { status: 400 });
  stamp = '3';
  assert.deepEqual((await join(first)).others, []);
  await join(second);
  assert.deepEqual((await join(first, {}, 'different')).others, []);
  await join(first);
  await join(second, { mode: 'leave' });
  assert.deepEqual((await join(first)).others, []);
  await join(second);
  time += 12000;
  assert.deepEqual((await join(first)).others, []);
});

test('A new action cannot be combined with removal of its destination', () => {
  const b = empty();
  b.layouts.phone.push(layer('full-page', 'details'));
  const [m, l] = copies(b);
  children(m).push(layer('button', 'open', { navigation: 'open', target: 'details' }));
  l.layouts.phone.pop();
  const result = combineEdits(b, m, l);
  assert.equal(result.document, undefined);
  assert.match(result.blocked, /screen that still exists/);
});
