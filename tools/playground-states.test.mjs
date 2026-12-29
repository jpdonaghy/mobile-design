import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { checkDesign } from '../site/lib/playground/checks.ts';
import { deserialize, serialize, validate } from '../site/lib/playground/document.ts';
import { entries, History } from '../site/lib/playground/model.ts';
import { applyStateNames, mapStateLabels, stateUses, updateSavedStates } from '../site/lib/playground/states.ts';

const load = (path) => JSON.parse(readFileSync(new URL('../features/' + path + '/design.json', import.meta.url)));
const desk = () => load('equipment-reservations/workshop-desk');
const layers = (d) => entries(d.layers).map((e) => e.item);

test('A state rename changes only the field dictionary in the file, including on a label swap', () => {
  const file = desk();
  const { design, parts, scenarios } = deserialize(file);
  const history = new History(design);
  const draft = structuredClone(design);
  const status = draft.tables[0].fields.find((f) => f.states);
  const pending = status.states.find((s) => s.name === 'Pending');
  const available = status.states.find((s) => s.name === 'Available');
  const swap = new Map([['Pending', 'Available'], ['Available', 'Pending']]);
  mapStateLabels(draft, status, swap);
  [pending.name, available.name] = [available.name, pending.name];
  history.change(draft);
  assert.equal(draft.tables[0].rows[0][status.id], 'Pending');
  const request = layers(draft).find((n) => n.reviewQueue);
  assert.equal(request.setValue, 'Available');
  assert.equal(request.matches, 'Pending|Declined');
  assert.equal(request.reserved, 'Available|Confirmed');
  assert.equal(request.toast, 'Pending coordinator approval');
  assert.deepEqual(checkDesign(draft), []);
  const expected = structuredClone(file);
  expected.tables[0].fields.find((f) => f.states).states = status.states;
  const saved = serialize(file.name, draft, parts, scenarios);
  assert.deepEqual(saved, expected);
  assert.deepEqual(deserialize(saved).design, draft);
  history.step(false);
  assert.deepEqual(serialize(file.name, history.current, parts, scenarios), file);
});

test('A saved queue survives naming a plain text status and renaming it in the same Data edit', () => {
  const { design } = deserialize(desk());
  const status = design.tables[0].fields.find((f) => f.states);
  const inferred = status.states;
  delete status.states;
  const queue = layers(design).find((n) => n.id === layers(design).find((item) => item.reviewQueue).reviewQueue);
  const parts = structuredClone([queue]);
  const draft = structuredClone(design);
  const field = draft.tables[0].fields.find((f) => f.id === status.id);
  const copies = structuredClone(parts);
  const next = inferred.map((s) => s.name === 'Pending' ? { ...s, name: 'Waiting' } : s);
  const uses = stateUses(draft, field, copies);
  assert.ok(uses.some((u) => u.layer === copies[0] && u.label.startsWith('Saved copy')));
  applyStateNames(draft, field, inferred, next, copies);
  assert.equal(copies[0].matches, 'Waiting');
  assert.equal(parts[0].matches, 'Pending'); // Cancel still leaves the library untouched.
  updateSavedStates(parts, design, draft);
  assert.equal(parts[0].matches, 'Waiting');
  updateSavedStates(parts, draft, design);
  assert.equal(parts[0].matches, 'Pending');
  updateSavedStates(parts, design, draft);
  assert.equal(parts[0].matches, 'Waiting');
});

test('Saved components follow a state rename in both directions across Undo and Redo', () => {
  const { design } = deserialize(desk());
  const parts = structuredClone(design.layers);
  const saved = layers({ layers: parts }).find((n) => n.reviewQueue);
  const renamed = structuredClone(design);
  const field = renamed.tables[0].fields.find((f) => f.states);
  field.states.find((s) => s.name === 'Pending').name = 'Waiting';
  for (const [before, after, expected] of [
    [design, renamed, 'Waiting'],
    [renamed, design, 'Pending'],
    [design, renamed, 'Waiting'],
  ]) {
    updateSavedStates(parts, before, after);
    assert.equal(saved.setValue, expected);
    assert.equal(saved.reserved, expected + '|Confirmed');
    assert.equal(saved.toast, 'Pending coordinator approval');
  }
});

test('A changed request, wrong review filter or missing decision points to the broken approval', () => {
  const { design } = deserialize(desk());
  const request = layers(design).find((n) => n.reviewQueue);
  const queue = layers(design).find((n) => n.id === request.reviewQueue);
  const issues = () => checkDesign(design).filter((f) => f.id === request.id).map((f) => f.key);
  request.setValue = 'Submitted';
  for (const key of ['reviewQueue', 'setValue', 'reserved']) assert.ok(issues().includes(key), key);
  request.setValue = 'Pending';
  assert.deepEqual(issues(), []);
  queue.andMatches = 'Instant';
  assert.ok(issues().includes('reviewQueue'));
  queue.andMatches = request.andMatches;
  queue.children.pop();
  assert.ok(issues().includes('reviewQueue'));
});

test('An approval needs a reachable queue, a post-write match and the specific approved outcome', () => {
  const { design } = deserialize(desk());
  const request = layers(design).find((n) => n.reviewQueue);
  const queue = layers(design).find((n) => n.id === request.reviewQueue);
  const home = design.layers[0];
  const link = layers(design).find((n) => n.target === design.layers[2].id);
  const issues = () => checkDesign(design).filter((f) => f.id === request.id).map((f) => f.key);
  request.reserved = 'Pending|Declined';
  assert.ok(issues().includes('reserved'));
  request.reserved = 'Pending|Confirmed';
  const property = queue.andWhere, value = queue.andMatches;
  queue.andWhere = request.andWhere = request.property;
  queue.andMatches = request.andMatches = 'Available';
  assert.ok(issues().includes('reviewQueue'));
  queue.andWhere = request.andWhere = property;
  queue.andMatches = request.andMatches = value;
  assert.deepEqual(issues(), []);
  for (const state of ['loading', 'disabled']) {
    link.state = state;
    assert.ok(issues().includes('reviewQueue'));
  }
  home.children.push({ ...link, id: 'alternate-route', state: 'enabled' });
  assert.deepEqual(issues(), []);
  home.children.pop();
  link.state = 'enabled';
  queue.scenario = 'empty';
  assert.ok(issues().includes('reviewQueue'));
  for (const scenario of ['offline', 'failed', 'loading', 'ready']) {
    queue.scenario = scenario;
    assert.deepEqual(issues(), []);
  }
  link.availableTo = design.roles[0].id;
  assert.ok(issues().includes('reviewQueue'));
  link.availableTo = design.roles[1].id;
  const parent = entries([home]).find((e) => e.item === link).parents.at(-1);
  parent.children = parent.children.filter((n) => n !== link);
  assert.ok(issues().includes('reviewQueue'));
  design.layers[1].children.push(link);
  assert.deepEqual(issues(), []);
});

test('Names are local to a field, unique and backed by distinct IDs', () => {
  const source = desk();
  const status = source.tables[0].fields.find((f) => f.states);
  const [first, second] = status.states;
  const old = { ...second };
  second.name = first.name.toUpperCase();
  assert.throws(() => validate(source), /state name/);
  second.name = old.name;
  second.id = first.id;
  assert.throws(() => validate(source), /repeated ID/);
  second.id = old.id;
  source.tables[0].rows[0].cells[status.id] = '@state:missing';
  assert.throws(() => validate(source), /Missing state/);
});

for (const example of ['maintenance-log', 'repair-desk']) {
  test(example + ' preserves the default and guards on saved edits and related forms', () => {
    const file = load('facilities-repairs/' + example);
    const { design, parts, scenarios } = deserialize(file);
    assert.equal(file.version, example === 'repair-desk' ? 4 : 3);
    assert.deepEqual(serialize(file.name, design, parts, scenarios), file);
    const status = design.tables[0].fields.find((f) => f.states);
    assert.equal(status.defaultValue, 'Open');
    const guarded = design.layers.filter((p) => p.type === 'modal' && (p.parentSource || p.writeMode === 'edit'));
    assert.equal(guarded.length, 3);
    assert.ok(guarded.every((p) => p.where === status.id && !p.matches.includes('Resolved')));
    const resolve = guarded.find((p) => p.parentValue === 'Resolved');
    assert.equal(resolve.parentProperty, status.id);
    assert.ok(layers({ layers: [resolve] }).some((n) => n.type === 'question' && n.required));
    assert.deepEqual(checkDesign(design), []);
    resolve.matches = 'Not a state';
    assert.ok(checkDesign(design).some((f) => f.id === resolve.id && f.key === 'matches'));
  });
}
