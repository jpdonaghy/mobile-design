import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { serialize, deserialize } from '../site/lib/playground/document.ts';
import { blank, withDuo } from '../site/lib/playground/examples.ts';
import { compareJourneys, handoff } from '../site/lib/playground/journey-comparison.ts';
import { comparisonFocus, comparisonParams } from '../site/lib/playground/journey-comparison-contract.ts';
import { journeyReplay } from '../site/lib/playground/journey-replay.ts';
import { explain } from '../site/lib/playground/journey-summary.ts';
import { expectationChoices, expectationReport } from '../site/lib/playground/journey-expectations.ts';
import { entries } from '../site/lib/playground/model.ts';
import { applyProposal } from '../site/lib/playground/proposal-operations.ts';
import { checkSteps } from './workspace/journeys.ts';

// Two authored alternatives starting from an empty design. No saved table
// contains a sample claim or a decision.
const empty = serialize('Expense claims', withDuo(blank('document'), 'document'), [], []);
const form = { fields: ['date', 'category', 'amount', 'distance'], required: true, availableTo: 'employee',
  conditionalField: 'distance', conditionalOn: 'category', conditionalMatches: 'Mileage', toast: 'Saved' };
function author({ label = 'Add', threshold = '500', gap, create = 'add' } = {}) {
  const doc = applyProposal(empty, [
    { op: 'roles', roles: ['Employee','Manager','Finance'].map(name => ({ id: name.toLowerCase(), name })) },
    { op: 'table', id: 'claims', name: 'Claims', fields: [
      { id: 'date', name: 'Date', type: 'date' }, { id: 'category', name: 'Category', type: 'text' },
      { id: 'amount', name: 'Amount', type: 'number' }, { id: 'distance', name: 'Distance', type: 'number' },
      { id: 'status', name: 'Status', type: 'text' },
    ] },
    { op: 'collection', id: 'list', target: 'main', table: 'claims', title: 'category', label: 'Claims' },
    { op: 'detail', id: 'page', target: 'list', title: 'category', fields: ['amount','status'], label: 'Claim' },
    { ...form, op: 'create', id: create, target: 'main', table: 'claims', label },
    { ...form, op: 'edit', id: 'correct', target: 'page', label: 'Correct', allowField: 'status', allowMatches: 'Returned' },
    { op: 'approval', id: 'submit', target: 'page', label: 'Submit', availableTo: 'employee',
      property: 'status', matches: 'Draft|Returned', initialValue: 'Draft', setValue: 'Pending', toast: 'Submitted',
      title: 'category', reviewer: 'manager', queue: 'Manager queue', approve: 'Approved', decline: 'Returned',
      reasonLabel: 'Reason', declineLabel: 'Return', routeLabel: 'Send to Finance', secondReviewer: 'finance',
      secondQueue: 'Finance queue', secondWaiting: 'Escalated', routeField: 'amount', routeOperator: 'gt', routeValue: threshold },
  ]);
  assert.deepEqual(doc.tables.map(t => t.rows), [[], []]);
  const step = doc.layouts.phone.find(p => p.id === create).children[0].children[0];
  return gap ? applyProposal(doc, [{ op: 'set', target: step.id, key: 'gap', value: gap }]) : doc;
}

function journey({ doc = author(), returns = false, validation = 'distance', retry = false, reason = 'Private return reason' } = {}) {
  const controls = new Map(entries(deserialize(doc).design.layers).map(e => [e.item.id, e]));
  const create = doc.layouts.phone.find(p => p.writeMode === 'create');
  const submit = controls.get('submit').item;
  const forward = controls.get(submit.routeAction).item;
  const accept = controls.get(forward.approvalAction).item;
  const decline = controls.get(forward.reasonAction).item;
  const changes = [], steps = [];
  const append = (table, cells) => {
    const row = 'preview:' + changes.length;
    const write = { table, row, cells };
    changes.push(write);
    return write;
  };
  function observe(control, outcome, row, issues) {
    const page = control.type === 'modal' ? (outcome === 'invalid' ? control.id : 'main') : controls.get(control.id).parents[0].id;
    const offered = outcome === 'offline' ? [{ id: control.id, row }] : [];
    steps.push(structuredClone({ action: control.id, page, actor: control.availableTo, outcome, row, changes, offered, issues }));
  }
  function claim() {
    const target = append('claims', { category: 'Mileage', amount: '900.57', distance: '31', date: '2026-12-17', status: 'Draft' });
    observe(create, 'saved', target.row);
    return target;
  }
  function act(target, action, answer = '') {
    target.cells.status = action.setValue;
    if (action.historyTable) append(action.historyTable, {
      [action.historyResult]: action.setValue, [action.historyReason]: answer,
      [action.historyParent]: target.row, [action.historyActor]: doc.roles.find(r => r.id === action.availableTo).name,
    });
    observe(action, 'changed', target.row);
  }
  if (validation) {
    const question = entries([create]).find(e => e.item.writeField === validation).item;
    observe(create, 'invalid', undefined, [{ field: question.id, rule: 'required' }]);
  }
  const first = claim();
  if (retry) observe(submit, 'offline', first.row);
  act(first, submit);
  act(first, forward);
  if (returns) {
    observe(decline, 'invalid', first.row, [{ field: decline.historyReason, rule: 'required' }]);
    act(first, decline, reason);
    first.cells.distance = '35';
    observe(controls.get('correct').item, 'saved', first.row);
    act(first, submit);
    act(first, forward);
  }
  act(first, accept);
  const second = claim();
  act(second, submit);
  act(second, forward);
  act(second, accept);
  checkSteps(steps, doc);
  return { id: randomUUID(), title: 'Expense review', document: doc, steps, number: 1, revision: randomUUID(),
    layout: 'phone', scale: 1, design: 'claims', feature: 'expenses', renderer: 'retained' };
}

function compare(a, b, feedback = []) {
  return { id: randomUUID(), title: 'Compare expenses', sides: [a, b], journeys: [a.id, b.id], feedback };
}

test('Independent expectations require a real attempt, the intended write and intact history on the selected row', () => {
  const { document, steps } = journey({ validation: false });
  const choices = expectationChoices(deserialize(document).design);
  const route = choices.find(c => c.label.endsWith('Send to Finance'));
  const approve = choices.find(c => /Manager .* Approve$/.test(c.label));
  const expected = { action: route.action, outcome: 'changed', write: { field: 'status', value: 'Escalated' },
    at: { field: 'amount', value: '900.57' } };
  const wrong = { ...expected, action: approve.action, write: { field: 'status', value: 'Approved' } };
  const untried = { ...wrong, at: { field: 'amount', value: '500' } };
  const checks = [expected, wrong, untried];
  checkSteps(steps, document, checks);
  const run = evidence => expectationReport(document, checks, evidence);
  assert.ok(run([]).findings.every(f => f.state === 'Untested'));
  const { findings, untested } = run(steps);
  assert.deepEqual(findings.map(f => [f.state, f.step]), [['Verified', 3], ['Failed', 7], ['Untested', undefined]]);
  assert.match(findings[1].observed, /Send to Finance.*Status → Escalated/);
  assert.match(untested.join(' '), /Send to Finance.*Amount = 500.01/);
  for (const alter of [
    s => s.changes.pop(),
    s => { s.changes[0].cells.status = 'Approved'; },
    s => { s.changes[1].cells = {}; },
    s => { s.actor = 'finance'; },
  ]) {
    const changed = structuredClone(steps);
    alter(changed[2]);
    assert.equal(run(changed).findings[0].state, 'Failed');
  }
  for (const spoof of [null, [], [{ ...expected, state: 'Verified' }], [{ ...expected, issue: {} }],
    [{ ...expected, at: { field: 'amount', value: 'not an amount' } }],
    [{ ...expected, at: { field: 'status', value: '1' } }], [{ ...expected, write: { field: 'status', value: 'invented' } }]])
    assert.throws(() => checkSteps(steps, document, spoof), { status: 422 });
  assert.throws(() => checkSteps([{ ...steps[0], expectations: checks }], document), { status: 422 });
});

test('Handoff separates validation evidence, untested boundaries and discussion after approval', () => {
  const run = journey();
  run.briefRevision = randomUUID();
  const [first] = run.steps;
  run.expectations = [{ action: first.action, outcome: 'invalid', issue: first.issues[0] }];
  checkSteps(run.steps, run.document, run.expectations);
  const decision = { side: 0, step: 2, author: 'Owner', kind: 'approve', text: 'Use this one.' };
  const comment = { ...decision, kind: 'comment', text: 'Please check older phones.' };
  const ticket = notes => handoff(compare(run, journey(), notes), 'http://localhost/playground/');
  const text = ticket([decision, comment]);
  assert.match(text, /After approval\n.*Please check older phones/);
  assert.match(ticket([comment, decision]), /Before approval\n.*Please check older phones/);
  assert.ok(text.includes(run.briefRevision));
  assert.match(text, /A · Verified · Step 1 .*Distance · Required/);
  assert.match(text, /Untested boundary · Manager .* Approve · Amount = 500\n.*Send to Finance · Amount = 500.01/);
  assert.doesNotMatch(text, /900\.57|Private return reason|preview:/);
  const changed = structuredClone(run.steps);
  changed[0].issues[0].rule = 'number';
  assert.equal(expectationReport(run.document, run.expectations, changed).findings[0].state, 'Failed');
});

test('Both sides of each dollar cutoff stay untested until the exact amount is exercised', () => {
  for (const [operator, exact, adjacent, branch] of [
    ['gt','Approve','500.01','Send to Finance'], ['gte','Send to Finance','499.99','Approve'],
    ['lt','Approve','499.99','Send to Finance'], ['lte','Send to Finance','500.01','Approve'],
  ]) {
    const doc = author();
    const tree = entries(doc.layouts.phone);
    const submit = tree.find(e => e.item.id === 'submit').item;
    tree.find(e => e.item.id === submit.routeAction).item.andOperator = operator;
    tree.find(e => e.item.id === submit.approvalAction).item.andOperator =
      ({ gt: 'lte', gte: 'lt', lt: 'gte', lte: 'gt' })[operator];
    doc.tables[0].fields.find(f => f.id === 'amount').money = true;
    assert.deepEqual(expectationReport(doc).untested, [
      'Manager · Manager queue · ' + exact + ' · Amount = $500.00',
      'Manager · Manager queue · ' + branch + ' · Amount = $' + adjacent,
    ]);
  }
});

test('An inserted return, correction and resubmission preserve later decisions, row bindings and original step numbers', () => {
  const short = journey(), long = journey({ returns: true });
  const pair = compare(short, long);
  const original = structuredClone(pair);
  const { rows } = compareJourneys(pair);
  assert.deepEqual(rows.map(r => r.steps), [[1,1], [2,2], [3,3], [4,4], [null,5], [null,6], [null,7],
    [null,8], [null,9], [5,10], [6,11], [7,12], [8,13], [9,14]]);
  assert.deepEqual(rows.filter(r => r.differences.length).map(r => r.steps[1]), [5,6,7,8,9]);
  assert.deepEqual(rows[4].lines[0], []);
  assert.match(rows[4].lines[1].join(' '), /Finance.*Reason · Required/);
  assert.deepEqual(rows[9].lines[1], explain(long.document)(long.steps[9], long.steps[8]));
  const reverse = compareJourneys(compare(long, short));
  assert.deepEqual(reverse.rows.map(r => r.steps), rows.map(r => r.steps.toReversed()));
  assert.deepEqual(reverse.rows[5].differences, ['Only in A']);
  assert.deepEqual(pair, original);
});

test('An inserted failure aligns the subsequent retry, including identical later form submissions', () => {
  const { rows } = compareJourneys(compare(journey(), journey({ retry: true })));
  assert.deepEqual(rows.filter(r => r.differences.length).map(r => r.steps), [[null,3]]);
  assert.match(rows[2].lines[1].join(' '), /offline/);
  assert.match(rows[3].lines[1].join(' '), /Retry/);
});

test('Different wording, form spacing and approval thresholds remain visible even with identical observed writes', () => {
  const a = journey(), b = journey({ doc: author({ label: 'Add a new expense claim', gap: 'close', threshold: '700' }) });
  b.layout = 'tablet';
  b.scale = 1.5;
  const { rows, changes } = compareJourneys(compare(a, b));
  assert.ok(rows[0].differences.includes('Wording'));
  assert.ok(rows[0].differences.includes('Content or layout'));
  assert.deepEqual(rows[2].differences, []);
  assert.match(rows[3].differences.join(' '), /Rules.*Amount.*500.*Amount.*700/);
  assert.doesNotMatch(rows[3].differences.join(' '), /Records/);
  assert.match(changes.join(' '), /phone → tablet.*100% → 150%/);
  assert.match(changes.join(' '), /Add a new expense claim/);
  assert.match(changes.join(' '), /Spacing/);
});

test('the handoff shows authored form rules even when the recorded answers passed', () => {
  const a = journey({ validation: false });
  const doc = author();
  const form = doc.layouts.phone.find(screen => screen.id === 'add');
  const amount = entries([form]).find(({ item }) => item.writeField === 'amount').item;
  amount.minimum = '75';
  amount.maximum = '1500';
  const b = journey({ doc, validation: false });
  const pair = compare(a, b);
  assert.match(compareJourneys(pair).rows[0].differences.join(' '), /Rules.*Amount.*75/);
  const text = handoff(pair, 'http://localhost/playground/');
  assert.match(text, /B · Step 1.*Amount.*75.*1500/);
  assert.match(text, /B · Step 1.*Distance required when Category is Mileage/);
  const dollars = structuredClone(doc);
  const copied = dollars.layouts.phone.find(screen => screen.id === 'add');
  entries([copied]).find(({ item }) => item.writeField === 'amount').item.format = 'usd';
  const formatted = compare(b, journey({ doc: dollars, validation: false }));
  assert.match(compareJourneys(formatted).rows[0].differences.join(' '), /Rules.*two decimal places/);
  assert.match(handoff(formatted, 'http://localhost/playground/'), /B · Step 1.*two decimal places/);
});

test('Two different rejections and a changed history entry are local to their own original steps', () => {
  const a = journey({ returns: true }), b = journey({ returns: true, validation: 'date', reason: 'A different explanation' });
  const { rows } = compareJourneys(compare(a, b));
  assert.deepEqual(rows.flatMap(r => r.differences.length ? [r.steps] : []), [[1,1], [6,6]]);
  assert.deepEqual(rows[0].differences, ['Validation']);
  assert.deepEqual(rows[5].differences, ['Records or history']);
  assert.match(rows[0].lines[0].join(' '), /Distance · Required when Category is Mileage/);
  assert.match(rows[0].lines[1].join(' '), /Date · Required/);
  assert.doesNotMatch(rows[0].lines[1].join(' '), /Distance · Required/);
  assert.match(rows[5].lines[1].join(' '), /A different explanation/);
});

test('New authored IDs stay visible even when a unique form has the same purpose and wording', () => {
  const a = journey(), b = journey({ doc: author({ create: 'different' }) });
  b.design = 'other-design';
  const { rows } = compareJourneys(compare(a, b));
  assert.deepEqual(rows[1].steps, [2,2]);
  assert.ok(rows[1].differences.includes('Action'));
  assert.ok(!rows[1].differences.includes('Wording'));
  assert.ok(!rows[1].differences.includes('Content or layout'));
  assert.deepEqual(rows[2].differences, []);
});

test('An extra first record does not retarget both matching claims or their child history', () => {
  const a = journey({ validation: false }), b = journey({ validation: false });
  const copy = structuredClone(b.steps[0]);
  copy.changes[0].cells.amount = '17.14';
  const next = id => 'preview:' + (Number(id.slice(8)) + 1);
  const link = b.document.tables[1].fields[2].id;
  for (const step of b.steps) {
    step.row = next(step.row);
    for (const change of step.changes) {
      change.row = next(change.row);
      if (change.cells[link]) change.cells[link] = next(change.cells[link]);
    }
    step.changes.unshift(copy.changes[0]);
  }
  b.steps.unshift(copy);
  checkSteps(b.steps, b.document);
  const { rows } = compareJourneys(compare(a, b));
  assert.deepEqual(rows.filter(r => r.differences.length).map(r => r.steps), [[null,1]]);
});

test('Changed actor, target, result, destination, write and enabled controls remain separate observations', () => {
  const a = journey(), b = journey();
  const change = b.steps[2];
  Object.assign(change, { actor: 'manager', row: 'another-row', outcome: 'fail', page: 'main', changes: [],
    offered: [{ id: 'another-action' }] });
  const { rows } = compareJourneys(compare(a, b));
  assert.deepEqual(rows[2].differences, ['Participant','Selected record','Outcome','Destination',
    'Records or history','Available actions']);
});

test('A selected side has one pinned handoff with rationale, authored checks and no raw claim data', () => {
  const a = journey(), b = journey({ returns: true });
  a.title = 'Quick claims';
  Object.assign(b, { title: 'Guided claims', layout: 'tablet', scale: 1.5, number: 2 });
  const pair = compare(a, b, [
    { kind: 'comment', side: 0, step: 2, layout: 'phone', scale: 1, author: 'Reviewer', text: 'Keep the amount visible.' },
    { kind: 'approve', side: 1, step: 6, layout: 'tablet', scale: 1, author: 'Owner', text: 'Show the correction instructions.' },
  ]);
  const link = new URL('http://name:secret@localhost:4321/sub/path/playground/index.html#credential');
  link.search = new URLSearchParams({ workspace: 'local', key: 'private-access', draft: 'unfinished',
    review: 'pair-' + pair.id, left: a.revision, right: b.revision, side: 'A', step: '2', layout: 'phone', scale: '150' });
  const text = handoff(pair, link.href);
  assert.match(text, /Approved · B · Step 6 · Owner · tablet · 100% text\nRationale · Show the correction instructions/);
  assert.match(text, /A · Step 2 · Comment · Reviewer · phone · 100% text · Keep the amount visible/);
  assert.match(text, /A · Quick claims.*Revision 1.*phone.*100%/);
  assert.match(text, /B · Guided claims.*Revision 2.*tablet.*150%/);
  assert.match(text, /B · Step 1.*Distance · Required/);
  assert.match(text, /B · Step 4.*Manager.*Amount.*500/);
  assert.match(text, /B · Step 6.*Finance.*Return.*Reason required.*Decision history/);
  assert.match(text, /B · Step 7.*Correct.*Preserve earlier decisions/);
  assert.doesNotMatch(text, /Private return reason|900\.57|2026-12-17|preview:|unfinished|private-access|credential|secret/);
  const target = new URL(text.split('\n').at(-1));
  assert.deepEqual(Object.fromEntries(target.searchParams), { workspace: 'local', review: 'pair-' + pair.id,
    left: a.revision, right: b.revision, side: 'B', step: '6', layout: 'tablet', scale: '100' });
  assert.throws(() => handoff(pair, link.href.replace('localhost', 'external.invalid')), /local workspace/);
  link.searchParams.set('left', randomUUID());
  assert.throws(() => handoff(pair, link.href), /revision/);
});

test('A rejection alone never selects the other journey', () => {
  const pair = compare(journey(), journey(), [{ kind: 'reject', side: 0, step: 4, layout: 'tablet', scale: 1.5, author: 'Owner', text: 'Needs work.' }]);
  const text = handoff(pair, 'http://127.0.0.1/playground/index.html');
  assert.match(text, /No journey approved/);
  assert.match(text, /A · Step 4 · Rejected · Owner · tablet · 150% text · Needs work/);
  assert.doesNotMatch(text, /Approved · B/);
});

test('An extra rejection stays before the equivalent field errors, with new help and a full-width detail', () => {
  const doc = author();
  const distance = entries(doc.layouts.phone).find(e => e.item.writeField === 'distance').item;
  const short = applyProposal(doc, [{ op: 'set', target: 'list', key: 'beside', value: true }]);
  const long = applyProposal(short, [
    { op: 'set', target: 'list', key: 'beside', value: false },
    { op: 'set', target: distance.id, key: 'help', value: 'Leave out any personal mileage.' },
    { op: 'set', target: distance.id, key: 'error', value: 'Enter the distance you drove.' },
  ]);
  const a = journey({ doc: short }), b = journey({ doc: long });
  const invalid = structuredClone(b.steps[0]);
  invalid.issues = entries(long.layouts.phone.find(p => p.id === 'add').children)
    .filter(e => ['amount','category','date'].includes(e.item.writeField))
    .map(e => ({ field: e.item.id, rule: 'required' }));
  b.steps.unshift(invalid);
  checkSteps(b.steps, long);
  const { rows, changes } = compareJourneys(compare(a, b));
  assert.deepEqual(rows[0].steps, [null,1]);
  assert.deepEqual(rows[1].steps, [1,2]);
  assert.deepEqual(rows[1].differences, ['Wording']);
  assert.deepEqual(rows[3].differences, ['Wide-screen detail layout']);
  assert.deepEqual(rows[5].differences, []);
  assert.match(changes.join(' '), /Leave out any personal mileage/);
});

test('Step links validate both revisions, the original side, layout, scale and step even after a choice', () => {
  const pair = compare(journey(), journey({ returns: true }));
  const focus = { side: 1, step: pair.sides[1].steps.length, layout: 'tablet', scale: 1.5 };
  const original = comparisonParams(pair, focus);
  assert.deepEqual(comparisonFocus(pair, new URLSearchParams(original)), focus);
  for (const invalid of [
    { left: randomUUID() }, { right: pair.sides[0].revision }, { review: 'pair-' + randomUUID() },
    { step: '0' }, { step: '02' }, { step: '1.5' }, { step: '99' }, { side: 'A' }, { side: 'X' },
    { layout: 'narrow' }, { scale: '200' },
  ]) assert.throws(() => comparisonFocus(pair, new URLSearchParams({ ...original, ...invalid })));
  const duplicate = new URLSearchParams(original);
  duplicate.append('step', '1');
  assert.throws(() => comparisonFocus(pair, duplicate));
  pair.feedback.push({ ...focus, kind: 'approve' });
  assert.deepEqual(comparisonFocus(pair), focus);
  const other = { step: 1, side: 0, layout: 'phone', scale: 1 };
  assert.deepEqual(comparisonFocus(pair, new URLSearchParams(comparisonParams(pair, other))), other);
});

test('A split view can offer extra actions without hiding differences or dropping the remaining steps', () => {
  const { steps } = journey();
  const replay = journeyReplay(steps);
  const extra = { ...steps[2], offered: [...steps[2].offered, { id: 'add' }] };
  const results = steps.map((step, i) => replay.observe(i === 2 ? extra : step));
  assert.equal(results[2].issue, 'available actions');
  assert.equal(results[2].number, 3);
  assert.equal(results.at(-1).status, steps.length + ' steps checked · 1 difference');
  assert.equal(replay.observe(null).status, 'Step 1 of ' + steps.length);
  const stopped = replay.observe({ ...steps[0], actor: 'finance', offered: extra.offered });
  assert.equal(stopped.issue, 'participant');
  assert.equal(stopped.stopped, true);
  assert.equal(replay.observe(steps[1]), undefined);
  replay.observe(null);
  assert.equal(steps.map(s => replay.observe(s)).at(-1).status, 'All ' + steps.length + ' steps matched');
});
