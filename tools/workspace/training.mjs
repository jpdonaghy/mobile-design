// Brief: Publish two training classes. Show capacity and seats left, never
// overbook a class, and make a cancelled seat available for re-enrollment.
// Start with the empty feature and use only the same controls as a designer.
import assert from 'node:assert/strict';
import test from 'node:test';
import { authorWorkspace, button, check, choose, field, formPreview } from './author-workspace.mjs';

async function feature(t, name, purpose, brief) {
  const { page, errors } = await authorWorkspace(t);
  const get = selector => page.locator(selector);
  const dialog = name => page.getByRole('dialog', { name, exact: true });
  const action = name => get('[data-do="' + name + '"]').click();
  await get('[data-new-feature]').waitFor();
  assert.equal(await get('[data-feature-picker]').inputValue(), '');
  await get('[data-new-feature]').click();
  const form = get('[data-feature-form]');
  await form.locator('[name=feature]').fill(name);
  await form.locator('[name=purpose]').fill(purpose);
  await form.locator('[name=brief]').fill(brief);
  await get('[data-create-feature]').click();

  const grid = get('[data-tables-dialog]');
  const flow = dialog('Build a flow');
  async function build(task, configure) {
    await action('journey');
    await choose(flow, 'I want to', task);
    await configure();
    await button(flow, 'Apply').click();
    await flow.waitFor({ state: 'hidden' });
  }
  async function insert(type) {
    await action('inside');
    await get('[data-add="' + type + '"]').click();
    const expand = button(page, 'Expand all');
    if (await expand.isVisible()) await expand.click();
    return get('[data-form="' + type + '"]');
  }
  await action('data');
  await button(grid, 'New table').click();
  return { page, errors, get, dialog, action, grid, flow, build, insert };
}

test('Training enrollment from blank keeps available seats scoped to the selected class', async t => {
  const { page, errors, get, dialog, action, grid, flow, build, insert } = await feature(
    t, 'Training enrollment', 'Enroll in classes with limited places',
    'Show capacity and remaining seats for each class. Allow cancellation and re-enrollment. Prevent overbooking.',
  );
  await field(grid, 'Table name').fill('Classes');
  await button(grid, 'Add field').click();
  await field(grid, 'Field 1 name').fill('Class');
  await button(grid, 'Add field').click();
  await field(grid, 'Field 2 name').fill('Capacity');
  await choose(grid, 'Field 2 type', 'Number');
  for (const [row, title, capacity] of [[1, 'Writing', '1'], [2, 'Speaking', '2']]) {
    await button(grid, 'Add row').click();
    await field(grid, 'Class · Row ' + row).fill(title);
    await field(grid, 'Capacity · Row ' + row).fill(capacity);
  }
  await button(grid, 'Apply changes').click();

  await build('Show a list', () => check(flow, 'Capacity'));
  await build('Open details', () => field(flow, 'Screen name').fill('Class details'));
  await build('Create a record', async () => {
    await choose(flow, 'Table', 'New related table…');
    await field(flow, 'Table name').fill('Enrollments');
    await field(flow, 'Field name').fill('Attendee');
    await field(flow, 'Button label').fill('Enroll');
    await field(flow, 'Empty message').fill('Nobody enrolled yet');
    await field(flow, 'Success message').fill('Enrolled');
    await flow.getByLabel('Allow multiple lines of text').uncheck();
  });

  await button(page.getByRole('group', { name: 'Screens' }), 'Class details').click();
  await action('edit-table');
  await button(grid, 'Add calculation').click();
  const calc = dialog('Related records');
  await field(calc, 'Calculation name').fill('Seats left');
  await choose(calc, 'Related records', 'Enrollments · Parent record');
  await choose(calc, 'Calculate', 'Remaining');
  await choose(calc, 'Capacity field', 'Capacity');
  await button(calc, 'Add calculation').click();
  await button(grid, /Enrollments 0/).click();
  await choose(grid, 'Capacity', 'Seats left');
  await button(grid, 'Apply changes').click();

  const seats = await insert('definition-row');
  await field(seats, 'Term').fill('Seats left');
  await field(seats, 'Term').press('Tab');
  await choose(seats, 'Value field', 'Seats left');
  await button(page, 'Move up').click();
  await button(page, 'Move up').click();
  await button(page, 'Collection Enrollments').click();
  const cancel = await insert('record-action');
  await field(cancel, 'Label').fill('Cancel enrollment');
  await field(cancel, 'Label').press('Tab');
  await choose(cancel, 'Table', 'Enrollments · 0');
  await choose(cancel, 'Change', 'Delete');
  await field(cancel, 'Success message').fill('Enrollment cancelled');
  await button(cancel, 'Destructive').click();
  await button(page, 'Design checks, 0 issues').waitFor();

  await get('[data-page="0"]:visible').click();
  await get('[data-mode-set=preview]').click();
  const { stage, snapshot, press, type } = await formPreview(page, page);
  const writing = 'Writing Capacity 1', speaking = 'Speaking Capacity 2';
  async function seatsLeft(remaining) {
    const readout = await snapshot();
    assert.match(readout, new RegExp('Seats left, ' + remaining));
    assert.equal(await button(stage, 'Enroll').isVisible(), remaining > 0, readout);
  }
  async function enroll(name) {
    await press('Enroll');
    await type('Attendee', name);
    await press('Save');
    await button(stage, 'Cancel enrollment').waitFor();
    assert.ok((await snapshot()).includes(name));
  }

  await press(writing);
  await seatsLeft(1);
  await enroll('Alex');
  await seatsLeft(0);
  await press('Close');
  await press(speaking);
  await seatsLeft(2);
  assert.doesNotMatch(await snapshot(), /Alex/);
  await enroll('Sam');
  await seatsLeft(1);
  await press('Close');
  await press(writing);
  await seatsLeft(0);
  await press('Cancel enrollment');
  await seatsLeft(1);
  assert.doesNotMatch(await snapshot(), /Alex/);
  await press('Undo');
  await seatsLeft(0);
  assert.match(await snapshot(), /Alex/);
  await press('Cancel enrollment');
  await seatsLeft(1);
  await enroll('Jo');
  await seatsLeft(0);
  await press('Close');
  await press(speaking);
  await seatsLeft(1);
  assert.match(await snapshot(), /Sam/);
  assert.deepEqual(errors, []);
});

test('Choosing Dollars later validates and formats the existing numeric question and calculated total', async t => {
  const { page, errors, get, action, grid, flow, build, insert } = await feature(
    t, 'Training costs', 'Track the cost of class materials',
    'Record the cost of each item and display the running total in dollars.',
  );
  await field(grid, 'Table name').fill('Materials');
  await button(grid, 'Add field').click();
  await field(grid, 'Field 1 name').fill('Cost');
  await choose(grid, 'Field 1 type', 'Number');
  await button(grid, 'Apply changes').click();
  await build('Create a record', async () => {
    await field(flow, 'Button label').fill('Add material');
    await check(flow, 'Cost');
    await check(flow, 'Require answers');
  });
  await get('[data-page="0"]:visible').click();
  const total = await insert('rollup');
  await choose(total, 'Table', 'Materials · 0');
  await choose(total, 'Sum', 'Cost');
  await action('data');
  await choose(grid, 'Field 1 type', 'Dollars');
  await button(grid, 'Add row').click();
  const cost = field(grid, 'Cost · Row 1');
  const apply = button(grid, 'Apply changes');
  for (const malformed of ['+501', '0x201', '500.001']) {
    await cost.fill(malformed);
    assert.ok(await apply.isDisabled(), malformed);
  }
  await cost.fill('499.90');
  await apply.click();
  await get('[data-mode-set=preview]').click();
  const { stage, snapshot, press, type } = await formPreview(page, page);
  await button(stage, 'Add material').waitFor();
  assert.match(await snapshot(), /\$499\.90/);
  await press('Add material');
  await type('Cost', '500.001');
  await press('Save');
  assert.match(await snapshot(), /Use up to two decimal places/);
  assert.equal(await field(stage, 'Cost').inputValue(), '500.001');
  await type('Cost', '0.10', true);
  await press('Save');
  await button(stage, 'Add material').waitFor();
  assert.match(await snapshot(), /\$500\.00/);
  assert.deepEqual(errors, []);
});
