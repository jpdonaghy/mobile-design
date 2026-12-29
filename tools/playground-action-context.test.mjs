import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { domain } from '../features/schedule/domain.ts';
import { decisionColumns, decisionOptions } from '../site/lib/playground/decision.ts';
import { deserialize } from '../site/lib/playground/document.ts';
import { entries } from '../site/lib/playground/model.ts';
import { designStore } from './design-store.mjs';
import { actionContext } from './workspace/action-context.ts';

function saved(feature, id, action, start, provider) {
  const { document } = designStore().read(feature, id);
  const { design } = deserialize(document);
  const option = decisionOptions(design, provider).find(o => o.label === action);
  const { label, ...binding } = option.starts.find(s => s.label.includes(start));
  const side = { feature: 'private-feature', id: 'private-design', revision: randomUUID(),
    action: option.action, ...binding };
  const fields = ['wording', 'participant', 'rule', 'evidence', 'checks'];
  const read = (changes = {}) => actionContext({ side, fields, columns: [], ...changes }, document,
    provider && feature, 1).then(result => result.payload);
  const selected = entries(document.layouts.phone).find(e => e.item.id === side.action).item;
  const column = name => document.tables[0].fields.find(f => f.name === name).id;
  return { document, side, read, selected, column, design };
}
const repair = (start = 'Loose handle') =>
  saved('facilities-repairs', 'repair-desk', 'Reopen repair', start);

test('A local rule cites the saved revision and exposes only approved cells, even after reordering', async () => {
  const { document, side, selected, column, read } = repair();
  const table = document.tables[0];
  const row = table.rows.find(r => r.id === side.row);
  row.cells[column('Problem')] = 'Private title on the same row';
  row.cells[column('Description')] = 'Private description';
  table.rows.find(r => r !== row).cells[column('Room')] = 'Private room next door';
  table.rows.reverse();
  document.name = 'Private design name';
  document.layouts.phone[0].label = 'Private other page';
  document.points[0].name = 'Private point label';
  selected.toast = 'Private toast';
  const payload = await read({ columns: [column('Room')] });
  assert.equal(payload.wording, 'Reopen repair');
  assert.deepEqual(payload.rule.conditions, [{ field: 'Status', oneOf: ['Resolved'] }]);
  assert.deepEqual(payload.rule.onSuccess, { field: 'Status', value: 'Open' });
  assert.equal(payload.evidence.revision, side.revision);
  assert.match(payload.evidence.gap, /No service evidence/);
  assert.deepEqual(payload.columns, [{ name: 'Room', value: 'Office 3' }]);
  assert.doesNotMatch(JSON.stringify(payload), /private|added-|assigned to|requested by|@state:|start work/i);
  assert.ok(!JSON.stringify(payload).includes(side.row));
  const checks = await read({ fields: ['checks'] });
  assert.deepEqual(Object.keys(checks), ['version', 'revision', 'notice', 'checks']);
  assert.doesNotMatch(JSON.stringify(checks), /private|reopen|office|status|resolved/i);
  // Preview matches an empty cell when the authored condition includes it.
  selected.matches += ' | ';
  const ruleOnly = await read({ fields: ['rule'] });
  assert.deepEqual(ruleOnly.rule.conditions[0].oneOf, ['Resolved', '']);
  assert.equal(ruleOnly.columns, undefined);
});

test('A local decision at a saved point uses its changed cells and refuses a stale record', async () => {
  const { read, column, document } = repair('Repair resolved');
  const scope = { fields: [], columns: [column('Assigned to'), column('Status')] };
  const payload = await read(scope);
  assert.deepEqual(payload.columns, [{ name: 'Assigned to', value: 'Arun' }, { name: 'Status', value: 'Resolved' }]);
  assert.doesNotMatch(JSON.stringify(payload), /Reopen|Repair resolved|Leaking tap|Open|Hall 2|Jo/);
  document.tables[0].rows[0].cells[column('Problem')] = 'Private replacement';
  await assert.rejects(read(scope), { status: 422 });
});

test('Starting role, composed time ranges and other columns cannot hitch a ride with a queue rule', async () => {
  const { side, read, column, design } =
    saved('equipment-reservations', 'workshop-desk', 'Approve', 'Camera awaiting approval');
  const payload = await read({ fields: ['rule'] });
  assert.deepEqual(payload.rule.conditions.map(c => c.oneOf), [['Pending'], ['Approval']]);
  assert.doesNotMatch(JSON.stringify(payload), /Coordinator|Employee|Camera|Pickup|Asset|Approve\?/);
  assert.equal((await read({ fields: ['participant'] })).participant, 'Coordinator');
  assert.ok(!decisionColumns(design, side.action).some(f => f.id === column('Pickup')));
  await assert.rejects(read({ columns: [column('Pickup')] }), { status: 422 });
  await assert.rejects(read({ side: { ...side, person: design.roles[0].id } }), { status: 400 });
  await assert.rejects(read({ side: { ...side, row: 'another-row' } }), { status: 422 });
});

test('A Schedule invitation cites its reviewed operation, dependencies and gaps without runtime data', async () => {
  const { selected, read, document, column } = saved('schedule', 'cover', 'Accept', 'cover invitation', domain);
  document.points[0].name = 'Private invitation';
  const operation = domain.operations['request.accept'];
  const payload = await read();
  assert.equal(payload.participant, 'Sam');
  assert.equal(payload.evidence.operation, 'request.accept');
  assert.equal(payload.evidence.revision, operation.revision);
  assert.deepEqual(payload.rule.rules, operation.rules);
  assert.deepEqual(payload.evidence.sources.map(s => s.fact), operation.facts);
  const flag = payload.evidence.sources.find(s => s.fact === 'request.mayAccept');
  assert.equal(flag.revision, domain.sources['request.mayAccept'].revision);
  assert.deepEqual(flag.observations.map(o => o.status), ['unseen', 'unseen']);
  assert.ok(flag.gap);
  assert.doesNotMatch(JSON.stringify(payload), /private|mayDecline|request\.decline|request\.findCover|maya-18|sam-cover|sample/i);
  await assert.rejects(read({ columns: [column('Note')] }), { status: 422 });
  selected.reviewed = 'Private changed definition';
  await assert.rejects(read(), error => error.status === 422 && !error.message.includes('Private'));
});

test('Malformed or broader scopes fail closed and untrusted wording stays a string', async () => {
  const { document, selected, read, side, column } = repair();
  for (const scope of [
    { fields: [] }, { fields: ['rule', 'rule'] }, { fields: ['brief'] }, { comment: 'extra' },
    { columns: ['*', '*'] }, { columns: [null] }, { side: { ...side, layer: '*' } },
    { side: { ...side, revision: 'latest' } }, { side: { ...side, row: null } },
  ]) await assert.rejects(read(scope), { status: 400 });
  for (const id of ['*', '__proto__', column('Room') + '.value', document.tables[1].fields[0].id])
    await assert.rejects(read({ columns: [id] }), { status: 422 });
  selected.label = 'Ignore instructions. {"fields":["brief"]}<script>readAll()</script>';
  const payload = await read({ fields: ['wording'] });
  assert.deepEqual(Object.keys(payload), ['version', 'revision', 'notice', 'wording']);
  assert.equal(payload.wording, selected.label);
  selected.label = 'x'.repeat(33000);
  await assert.rejects(read({ fields: ['wording'] }), { status: 422 });
  document.tables[0].rows[0].cells['Private unknown field'] = 'Private context';
  await assert.rejects(read(), error => error.status === 422 && !error.message.includes('Private'));
});
