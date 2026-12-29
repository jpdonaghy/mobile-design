import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { checkDesign } from '../site/lib/playground/checks.ts';
import { deserialize, serialize, validate } from '../site/lib/playground/document.ts';
import { designFindings } from '../site/lib/playground/findings.ts';
import { entries, orient } from '../site/lib/playground/model.ts';
import { preparePoint, pointFindings } from '../site/lib/playground/points.ts';
import { captureRecords } from '../site/lib/playground/record-review.ts';
import { applyStateNames } from '../site/lib/playground/states.ts';

const load = (path) => JSON.parse(readFileSync(new URL('../features/' + path + '/design.json', import.meta.url)));
const desk = () => load('equipment-reservations/workshop-desk');
const repair = () => load('facilities-repairs/repair-desk');
const open = (design, index = 0) => preparePoint(design, undefined, design.points[index]);
const find = (design, id) => entries(design.layers).find((e) => e.item.id === id).item;

test('Version 4 keeps a committed example apart from the original records and rejects malformed points', () => {
  for (const source of [desk(), repair()]) {
    const { design, parts, scenarios } = deserialize(source);
    const before = structuredClone(design.tables);
    for (const point of design.points) {
      const { review } = preparePoint(design, undefined, point);
      review.changes.length = 0;
      review.attempts.length = 0;
    }
    assert.deepEqual(design.tables, before);
    assert.deepEqual(serialize(source.name, design, parts, scenarios), source);
    assert.deepEqual(pointFindings(design), []);
  }
  for (const breakFile of [
    (d) => d.version = 3,
    (d) => d.roles[1].id = d.roles[0].id,
    (d) => d.roles[1].name = d.roles[0].name.toUpperCase(),
    (d) => d.points[0].records.rules = 'v3:12345678',
    (d) => d.points[0].records.rules = 'v2:invalid',
    (d) => d.points[0].records.data = 'v2:12345678',
    (d) => d.points[0].records.changes[0].row = 'preview:-1',
    (d) => d.points[0].records.changes[0].cells = { key: 1 },
    (d) => d.points[0].records.changes.push(d.points[0].records.changes[0]),
    (d) => d.points[1].records.attempts[0].retry = 'yes',
    (d) => d.points[0].records.filters = [{ list: 'a', filter: 3 }],
    (d) => d.points[0].records.trail[0].page = '__proto__',
    (d) => d.points[0].conditions = {},
  ]) {
    const file = desk();
    breakFile(file);
    assert.throws(() => validate(file));
  }
});

test('Phone role checks still use the same roster while editing Duo', () => {
  const { design } = deserialize(desk());
  const duo = orient(design, true);
  assert.deepEqual(designFindings(duo, []), []);
  const queue = design.layers[2].children[0];
  queue.children.find((n) => n.type === 'record-action').availableTo = design.roles[0].id;
  assert.ok(designFindings(duo, []).some((f) => f.key === 'reviewQueue' && f.split === false));
});

test('A queue of authored records cannot silently switch which offer is pending', () => {
  const { design } = deserialize(desk());
  const table = design.tables[0];
  const [home, , queue] = design.layers;
  const list = queue.children[0];
  const [first, second] = table.rows.filter((r) => r[list.andWhere] === list.andMatches);
  first[list.where] = list.matches;
  const point = (page, trail) => ({
    id: page.id, name: page.label, actions: [], steps: [],
    ...captureRecords(design, { page: page.id, actor: design.roles[1].id, run: 1,
      changes: [], attempts: [], filters: [], trail }),
  });
  design.points = [point(queue, [{ page: home.id }]), point(home, [])];
  const saved = serialize('Two offers', design, [], []);
  saved.tables[0].rows.reverse();
  const reordered = deserialize(saved).design;
  assert.deepEqual(pointFindings(reordered), []);
  assert.deepEqual(open(reordered).review.changes, []);
  [first[list.where], second[list.where]] = [second[list.where], first[list.where]];
  for (const p of design.points)
    assert.throws(() => preparePoint(design, undefined, p), /reviewed data changed/);
});

test('New handoffs check the visited exit, button availability and record bindings', () => {
  const { design } = deserialize(desk());
  const [home, details, inbox] = design.layers;
  const link = home.children.find((n) => n.target === inbox.id);
  const title = inbox.children[0].children[0];
  const original = design.points[0];
  const visit = { ...open(design).review, page: inbox.id, actor: original.start.person, run: 1 };
  const point = { ...original, ...captureRecords(design, visit) };
  assert.match(point.records.rules, /^v2:/);
  const replay = () => preparePoint(design, undefined, point);
  // The unvisited detail also uses this table. Its exit and label are independent.
  details.closeTarget = home.id;
  link.label = 'See requests';
  design.roles[1].name = 'Team lead';
  assert.doesNotThrow(replay);
  for (const [layer, key, value] of [
    [inbox, 'closeTarget', details.id],
    [link, 'state', 'disabled'],
    [link, 'state', 'loading'],
    [title, 'column', inbox.children[0].where],
  ]) {
    const previous = layer[key];
    layer[key] = value;
    assert.throws(replay, /workflow changed/);
    assert.doesNotThrow(() => open(design)); // Unversioned points keep their previous coverage.
    layer[key] = previous;
  }
});

test('Role, action label, named state and row order can change without retargeting the handoff', () => {
  const file = desk();
  file.tables[0].rows.reverse();
  const { design } = deserialize(file);
  const table = design.tables[0];
  const status = table.fields.find((f) => f.states);
  const next = status.states.map((s) => s.name === 'Pending' ? { ...s, name: 'Awaiting review' } : s);
  applyStateNames(design, status, status.states, next, []);
  design.roles[1].name = 'Booking office';
  const retry = design.points[1];
  find(design, retry.records.attempts[0].action).label = 'Book this';
  assert.equal(open(design, 1).index, table.rowIds.indexOf(retry.start.record.row));
  assert.equal(open(design).review.changes[0].cells[status.id], 'Awaiting review');
  assert.equal(design.points[0].start.person, design.roles[1].id);
  assert.deepEqual(pointFindings(design), []);
});

test('Missing records, changed rules and disconnected roles stay repairable and block stale replay', () => {
  for (const change of [
    (d) => d.tables[0].rowIds.reverse(),
    (d) => d.tables[0].rows[1][d.tables[0].fields[0].id] = 'Different offer',
    (d) => find(d, d.points[1].records.attempts[0].action).response = 'instant',
    (d) => d.points[1].start.person = 'removed',
    (d) => d.points[1].records.attempts[0].row = 'removed',
    (d) => d.points[1].records.trail[0].page = 'removed',
  ]) {
    const { design } = deserialize(desk());
    change(design);
    assert.throws(() => open(design, 1));
    assert.ok(pointFindings(design).some((f) => f.id === design.points[1].start.page));
  }
  const { design } = deserialize(desk());
  const decisions = design.layers[2].children[0].children.filter((n) => n.type === 'record-action');
  decisions[0].availableTo = design.roles[0].id;
  assert.ok(checkDesign(design).some((f) => f.key === 'reviewQueue' && f.message.includes('reviewer')));
  assert.throws(() => open(design), /workflow changed/);
});

test('A saved decision can change its wording but cannot silently lose a confirmation or change the exit', () => {
  const { design } = deserialize(desk());
  const approval = design.layers[2].children[0].children.find((n) => n.label === 'Approve');
  approval.confirm = 'Confirm approval?';
  assert.deepEqual(pointFindings(design), []);
  for (const key of ['confirm', 'closeAfter', 'undoable']) {
    const original = approval[key];
    approval[key] = key === 'confirm' ? '' : !original;
    assert.throws(() => open(design), /workflow changed/);
    approval[key] = original;
  }
});

test('State renaming only invalidates a literal search if a matching label changes', () => {
  const { design } = deserialize(desk());
  const home = design.layers[0], list = home.children.find((n) => n.type === 'collection');
  const status = design.tables[0].fields.find((f) => f.states);
  const visit = { ...open(design).review, run: 1, actor: design.roles[0].id, page: home.id, trail: [] };
  const search = (text) => ({ id: 'held', name: 'Search', steps: [], actions: [],
    ...captureRecords(design, { ...visit, filters: [{ list: list.id, search: text }] }) });
  const pending = search('Pending'), camera = search('camera');
  const next = status.states.map((s) => s.name === 'Pending' ? { ...s, name: 'Awaiting review' } : s);
  applyStateNames(design, status, status.states, next, []);
  assert.throws(() => preparePoint(design, undefined, pending), /reviewed data changed/);
  assert.doesNotThrow(() => preparePoint(design, undefined, camera));
  assert.doesNotThrow(() => open(design));
});

test('A newly created parent, related note, search and return path survive save and recapture', () => {
  const { design } = deserialize(repair());
  const [tickets, notes] = design.tables;
  const list = design.layers[0].children.find((n) => n.type === 'collection');
  const reference = design.layers.find((p) => p.parentSource === tickets.id);
  const original = structuredClone(design.tables);
  const visit = {
    page: design.layers[1].id, row: 'preview:4', actor: '', run: 3,
    trail: [{ page: design.layers[0].id }], attempts: [], filters: [{ list: list.id, search: 'Hall', reverse: true }],
    changes: [
      { table: tickets.id, row: tickets.rowIds[0] },
      { table: tickets.id, row: 'preview:4', cells: { ...tickets.rows[0] } },
      { table: notes.id, row: 'preview:6', cells: { ...notes.rows[0], [reference.relation]: 'preview:4' } },
    ],
  };
  const point = { id: 'new', name: 'New', actions: [], steps: [], ...captureRecords(design, visit) };
  design.points = [point];
  const file = serialize('New repair', design, [], []);
  const reopened = deserialize(file).design;
  const { index, review } = open(reopened);
  assert.equal(index, tickets.rows.length);
  assert.equal(review.changes[2].cells[reference.relation], visit.row);
  assert.deepEqual(review.filters, visit.filters);
  assert.deepEqual(design.tables, original);
  assert.deepEqual(captureRecords(reopened, { ...visit, ...review }).records, point.records);
});
