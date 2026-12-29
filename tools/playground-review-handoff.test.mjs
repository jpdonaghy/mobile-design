import assert from 'node:assert/strict';
import test from 'node:test';
import { domain } from '../features/schedule/domain.ts';
import { decision, decisionOptions } from '../site/lib/playground/decision.ts';
import { deserialize } from '../site/lib/playground/document.ts';
import { domainFor } from '../site/lib/playground/provenance.ts';
import { differences, disposition, observeRecord, ruleGuide } from '../site/lib/playground/review-handoff.ts';
import { designStore } from './design-store.mjs';

const designFor = (feature, id) => deserialize(designStore().read(feature, id).document).design;
function example(design, label, start, provider) {
  const action = decisionOptions(design, provider).find(a => a.label === label);
  const choice = action.starts.find(s => s.label.includes(start));
  assert.ok(choice);
  return decision(design, { ...choice, action: action.action }, provider);
}

test('Handoff identifies only an explicit approval and never infers a winner from order or rejection', () => {
  const approval = { kind: 'approve', side: 0 };
  const feedback = [{ kind: 'reject', side: 1 }, { kind: 'comment', side: 0 }];
  assert.equal(disposition({ feedback }).decision, undefined);
  assert.equal(disposition({ feedback: [approval, ...feedback] }).decision, approval);
  assert.equal(disposition({ feedback: [approval, { ...approval, side: 1 }] }).decision, undefined);
});

test('Repeat guidance follows the written field and actual guard, including multi-state and second conditions', () => {
  const design = designFor('facilities-repairs', 'repair-desk');
  const choice = example(design, 'Reopen repair', 'Loose handle');
  const guide = ruleGuide(choice, design);
  assert.deepEqual(guide.when, ['Status is Resolved']);
  assert.equal(guide.effect, 'Status → Open');
  assert.match(guide.exercise, /cannot run/);
  assert.match(guide.questions.join(' '), /service/);
  const { action } = choice;
  action.matches = 'Resolved | Open';
  const relaxed = ruleGuide(choice, design);
  assert.doesNotMatch(relaxed.exercise, /cannot run/);
  assert.deepEqual(differences(guide, relaxed), [
    ['Different requirements', 'Status is Resolved', 'Status is Resolved or Open'],
  ]);
  action.andWhere = action.property;
  action.andMatches = 'Resolved';
  assert.match(ruleGuide(choice, design).exercise, /cannot run/);
  action.andWhere = 'unrelated';
  assert.doesNotMatch(ruleGuide(choice, design).exercise, /cannot run/);
});

test('A walkthrough reports the observed row and callback without mistaking errors or other records for refusals', () => {
  const choice = example(designFor('facilities-repairs', 'repair-desk'), 'Reopen repair', 'Loose handle');
  const { row, table } = choice.point.start.record;
  const change = { table, row, cells: { [choice.action.property]: choice.result } };
  const visit = {
    page: choice.point.start.page, row, actor: '', changes: [change], attempts: [],
  };
  assert.match(observeRecord(visit, choice, row, false), /unavailable/);
  assert.match(observeRecord(visit, choice, row, true), /still available/);
  for (const patch of [{ changes: [] }, { page: 'other' }, { actor: 'other' }, { row: 'other' },
    { error: 'busy' }, { changes: [{ ...change, table: 'other' }] }, { changes: [{ ...change, row: 'other' }] }])
    assert.equal(observeRecord({ ...visit, ...patch }, choice, row, false), '');
});

test('A service walkthrough names the simulated conditions and flags the operation binding if it changed', () => {
  const design = designFor('schedule', 'cover');
  const provider = domainFor(domain, design);
  const a = example(design, 'Accept', 'cover invitation', domain);
  const b = example(design, 'Accept', 'no longer eligible', domain);
  const first = ruleGuide(a, design, provider);
  const second = ruleGuide(b, design, provider);
  assert.equal(first.effect, second.effect);
  assert.equal(first.conditions['Next acceptance'], 'As expected');
  assert.equal(second.conditions['Next acceptance'], 'No longer eligible');
  assert.deepEqual(differences(first, second), [['Next acceptance', 'As expected', 'No longer eligible']]);
  assert.deepEqual(first.when, provider.operations[a.action.operation].rules);
  b.action.reviewed = 'changed';
  assert.match(ruleGuide(b, design, provider).questions.join(' '), /binding/);
});

test('Handoff includes changed failure, retry, Undo and navigation behaviour for the same write', () => {
  const design = designFor('facilities-repairs', 'repair-desk');
  const choice = example(design, 'Reopen repair', 'Loose handle');
  const guide = patch => ruleGuide({ ...choice, action: { ...choice.action, ...patch } }, design);
  const first = guide({ response: 'instant', undoable: true, closeAfter: false });
  const next = guide({ response: 'offline', undoable: false, closeAfter: true });
  assert.deepEqual(differences(first, next), [
    ['Response', 'Immediate', 'Offline once'], ['Undo', 'Available', 'Unavailable'],
    ['After success', 'Stay here', 'Return to caller'],
  ]);
  assert.match(next.exercise, /retry/);
});
