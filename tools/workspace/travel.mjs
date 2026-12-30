// Exercise the visible authoring and replay paths. Only Preview creates trip
// and leg records. A duplicate title must never determine which trip changed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { authorWorkspace, button, check, choose, field, formPreview, previewFrame, reviews, startRecording } from './author-workspace.mjs';

const brief = 'Employees create trips with departure and return dates. Same-day travel is allowed. Include multiple editable legs with US dollar costs. Two trips may share a name. Require at least one leg to submit. Managers can approve or return with a reason. Only totals above $500 go to Finance. Lock a trip and its legs during review. Allow correction and resubmission without losing decisions.';

async function design(page) {
  const get = selector => page.locator(selector);
  const screen = name => button(page.getByRole('group', { name: 'Screens' }), name).click();
  await get('[data-new-feature]').waitFor();
  assert.equal(await get('[data-feature-picker]').inputValue(), '');
  await get('[data-new-feature]').click();
  const form = get('[data-feature-form]');
  await form.locator('[name=feature]').fill('Travel requests');
  await form.locator('[name=purpose]').fill('Plan employee trips and review their costs');
  await form.locator('[name=brief]').fill(brief);
  const viewport = page.viewportSize();
  for (const [width, height] of [[1280, 720], [1024, 640], [390, 844]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await form.locator('.pg-files-body').evaluate(el =>
      el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight), 'New feature fits at ' + width);
  }
  await page.setViewportSize(viewport);
  await get('[data-create-feature]').click();

  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  const build = async task => {
    await get('[data-do=journey]').click();
    await choose(flow, 'I want to', task);
  };
  const apply = async () => {
    await button(flow, 'Apply').click();
    await flow.waitFor({ state: 'hidden' });
  };
  const grid = get('[data-tables-dialog]');
  const column = async (index, name, type, add = true) => {
    if (add) await button(grid, 'Add field').first().click();
    await field(grid, 'Field ' + index + ' name').fill(name);
    await grid.getByLabel('Field ' + index + ' type').selectOption(type);
  };
  await build('Show a list');
  await button(flow, 'Set up in Data').click();
  await field(grid, 'Table name').fill('Trips');
  await button(grid, 'Remove row 1').click();
  await column(1, 'Trip', 'text', false);
  await column(2, 'Departure', 'date', false);
  await column(4, 'Return', 'date');
  await choose(grid.getByRole('columnheader').filter({ has: field(page, 'Field 4 name') }), 'Not before', 'Departure');
  await button(grid, 'Preview roles').click();
  const roles = page.getByRole('dialog', { name: 'Preview roles' });
  await field(roles, 'Role · Requester').fill('Employee');
  await field(roles, 'Role · Reviewer').fill('Manager');
  await button(roles, /Add role/).click();
  await field(roles, 'New role').fill('Finance');
  await button(roles, 'Use roles').click();
  await button(grid, 'New table').click();
  await field(grid, 'Table name').fill('Legs');
  await column(1, 'Route', 'text');
  await column(2, 'Cost', 'usd');
  await column(3, 'Trip link', 'text');
  await button(grid, 'Apply changes').click();

  await build('Open details');
  await field(flow, 'Screen name').fill('Trip details');
  await check(flow, 'Show details beside the list on wide screens');
  await apply();

  const employeeForm = async (label, fields) => {
    await field(flow, 'Button label').fill(label);
    await choose(flow, 'Available to', 'Employee');
    for (const name of [...fields, 'Require answers']) await check(flow, name);
    await apply();
  };
  await build('Create a record');
  await choose(flow, 'Table', 'Legs');
  await check(flow, 'Link to current record in Trips');
  await choose(flow, 'Save parent key in', 'Trip link');
  await choose(flow, 'Parent key', 'Record ID (automatic)');
  await employeeForm('Add leg', ['Route', 'Cost']);

  await screen('Trip details');
  await get('[data-do=edit-table]').click();
  await button(grid, 'Add calculation').click();
  const calc = page.getByRole('dialog', { name: 'Related records' });
  await field(calc, 'Calculation name').fill('Total');
  await choose(calc, 'Related records', 'Legs · Trip link');
  await choose(calc, 'Calculate', 'Sum');
  await choose(calc, 'Sum field', 'Cost');
  await button(calc, 'Add calculation').click();
  await button(grid, /Legs 0/).click();
  await choose(grid, 'Allow changes when', 'Status');
  await field(grid, 'Allowed values').fill('Draft|Returned');
  await button(grid, 'Apply changes').click();

  await get('[data-do=inside]').click();
  await get('[data-add=definition-row]').click();
  await button(page, 'Expand all').click();
  await field(page, 'Term').fill('Total');
  await field(page, 'Term').press('Tab');
  await choose(page, 'Value field', 'Total');
  // Keep the total with the other trip fields, ahead of the list and button.
  await button(page, 'Move up').click();
  await button(page, 'Move up').click();

  await button(page, 'Collection Legs').click();
  await build('Open details');
  await field(flow, 'Screen name').fill('Leg details');
  await apply();
  await build('Edit a record');
  await employeeForm('Edit leg', ['Route', 'Cost']);

  await screen('Trip details');
  await build('Request approval');
  await choose(flow, 'Who can request', 'Employee');
  await choose(flow, 'Who can review', 'Manager');
  await choose(flow, 'Field to update', 'Status');
  await field(flow, 'Button label').fill('Submit trip');
  await field(flow, 'Only when it matches').fill('Draft|Returned');
  await field(flow, 'Initial value for new records').fill('Draft');
  await field(flow, 'Waiting value').fill('Pending');
  await choose(flow, 'Require related records', 'Legs · Trip link');
  await field(flow, 'Review button and screen').fill('Manager queue');
  await field(flow, 'Value after refusal').fill('Returned');
  await flow.getByText('Review buttons and empty message').click();
  await field(flow, 'Refusal button').fill('Return');
  for (const name of ['Departure', 'Return', 'Total']) await check(flow, name);
  await check(flow, 'Add a second approval');
  await choose(flow, 'Second reviewer', 'Finance');
  await field(flow, 'Second review screen').fill('Finance queue');
  await field(flow, 'Second waiting value').fill('With Finance');
  await choose(flow, 'Second approval when', 'Total');
  await choose(flow, 'Comparison', 'Greater than');
  await field(flow, 'Compare with').fill('500');
  await field(flow, 'Forward button').fill('Send to Finance');
  await apply();

  await screen('Trip details');
  await build('Edit a record');
  await choose(flow, 'Only allow when', 'Status');
  await field(flow, /Matches/).fill('Draft|Returned');
  await employeeForm('Edit trip', ['Trip', 'Departure', 'Return']);
  await get('[data-page="0"]:visible').click();
  await build('Create a record');
  await choose(flow, 'Table', 'Trips');
  await employeeForm('Add trip', ['Trip', 'Departure', 'Return']);
  await button(page, 'Design checks, 0 issues').waitFor();
  await get('[data-page="0"]:visible').click();
  const set = async (name, value) => {
    await field(page, name).fill(value);
    await field(page, name).press('Tab');
  };
  await set('Name', 'Travel requests');
  await button(page, '1 Top bar · Add Top nav').click();
  await set('Title', 'Travel requests');
  await button(page, 'Collection Records').click();
  await set('Name', 'Trips');
  await set('Empty message', 'No trips yet.');
  await set('No search results', 'No trips match your search.');
  await screen('Trip details');
  await button(page, 'Collection Legs').click();
  await set('Empty message', 'Add a leg to submit your trip.');
  await button(page, 'Definition row Status').click();
  await button(page, 'Move up').click();
  await screen('Travel requests');
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Employee travel');
  await get('[data-write-design]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
}

async function expectations(panel) {
  const pick = async (name, match) => {
    const select = panel.getByRole('combobox', { name, exact: true });
    const options = (await select.locator('option').allTextContents()).filter(value => match.test(value));
    assert.equal(options.length, 1, name + ': ' + options.join(', '));
    await select.selectOption({ label: options[0] });
  };
  for (const [action, result, amount] of [
    [/Employee · Add trip$/, /Return · Earlier than the start date/],
    [/Employee · Edit trip$/, /Return · Earlier than the start date/],
    [/Manager · .* · Approve$/, /Status → Approved/, '500.00'],
    [/Manager · .* · Send to Finance$/, /Status → With Finance/, '500.01'],
  ]) {
    await button(panel, 'Add expectation').click();
    await pick('Action to check', action);
    await pick('Expected result', result);
    if (amount) {
      await pick('Check at', /Total/);
      await field(panel, 'Boundary value').fill(amount);
    }
    await button(panel, 'Keep expectation').click();
  }
  assert.match(await panel.locator('.dr-expectations').innerText(), /Untested/);
}

async function exercise(page, layout) {
  const panel = reviews(page);
  const frame = panel.frameLocator('iframe');
  const role = await previewFrame(page, frame, layout, '1');
  const { stage, snapshot, press, type, setDate } = await formPreview(page, frame);
  const openTrip = day => press('London Dec ' + day + ', 2026');
  const list = async () => {
    if (layout === 'phone') await press('Close');
    await button(stage, 'Add trip').waitFor();
  };
  const detail = async (status, amount) => {
    const text = await snapshot();
    assert.ok(text.includes('Status, ' + status), text);
    assert.ok(text.includes('Total, $' + amount), text);
    assert.doesNotMatch(text, /button "(Approve|Return|Manager queue|Finance queue|Send to Finance)"/);
    return text;
  };
  const leg = async (route, cost) => {
    await press('Add leg');
    await type('Route', route);
    await type('Cost', cost);
    await press('Save');
    await button(stage, 'Add leg').waitFor();
    assert.match(await snapshot(), new RegExp(route));
  };
  const openLeg = route => press(new RegExp('^' + route + '( |$)'));
  const lock = async (status, amount, route) => {
    const text = await detail(status, amount);
    assert.doesNotMatch(text, /button "(Edit trip|Add leg|Submit trip)"/);
    await openLeg(route);
    assert.doesNotMatch(await snapshot(), /button "Edit leg"/);
    await press('Close');
    await detail(status, amount);
  };
  const request = async (amount, route, forward) => {
    await press('Submit trip');
    await lock('Pending', amount, route);
    await role('Manager');
    if (await button(stage, 'Manager queue').isVisible()) await press('Manager queue');
    const queue = await snapshot();
    assert.match(queue, /Departure Dec .*Return Dec /s);
    assert.ok(queue.includes('Total $' + amount), queue);
    assert.match(queue, /button "Return"/);
    assert.equal(await button(stage, 'Send to Finance').isVisible(), forward, queue);
    assert.equal(await button(stage, 'Approve').isVisible(), !forward, queue);
  };
  const decide = async (action, reason) => {
    await press(action);
    if (reason) {
      await press(action);
      assert.match(await snapshot(), /Enter an answer/);
      await type(/Reason/, reason);
    }
    await press(action);
    await button(stage, action).waitFor({ state: 'hidden' });
    assert.match(await snapshot(), /No requests waiting/);
    await role('Employee');
  };
  const finance = async (amount, route) => {
    await decide('Send to Finance');
    await lock('With Finance', amount, route);
    await role('Finance');
    if (await button(stage, 'Finance queue').isVisible()) await press('Finance queue');
    const queue = await snapshot();
    assert.match(queue, /Departure Dec .*Return Dec /s);
    assert.ok(queue.includes('Total $' + amount), queue);
    assert.match(queue, /button "Approve".*button "Return"/s);
  };
  const correct = async (route, from, cost, to, reason) => {
    assert.ok((await detail('Returned', from)).includes(reason));
    await openLeg(route);
    await press('Edit leg');
    await type('Cost', cost, true);
    await press('Save');
    await button(stage, 'Edit leg').waitFor();
    await press('Close');
    assert.ok((await detail('Returned', to)).includes(reason));
  };

  // Rejection leaves the draft intact. A same-day trip is valid.
  await press('Add trip');
  await type('Trip', 'London');
  await setDate(16, 'Departure');
  await setDate(15, 'Return');
  await press('Save');
  assert.match(await snapshot(), /Return must be on or after Departure/);
  await setDate(16, 'Return');
  await press('Save');
  await button(stage, 'London Dec 16, 2026').waitFor();
  await press('Add trip');
  await type('Trip', 'London');
  await setDate(17, 'Departure');
  await setDate(19, 'Return');
  await press('Save');

  // The only leg in the table belongs to the second London.
  await openTrip(17);
  await leg('Flight', '900');
  await detail('Draft', '900.00');
  await press('Edit trip');
  await setDate(16, 'Return');
  await press('Save');
  assert.match(await snapshot(), /Return must be on or after Departure/);
  await setDate(18, 'Return');
  await press('Save');
  assert.match(await detail('Draft', '900.00'), /Return, Dec 18, 2026/);
  await list();
  await openTrip(16);
  assert.doesNotMatch(await detail('Draft', '0.00'), /Flight/);
  assert.ok(await button(stage, 'Submit trip').isDisabled());
  await leg('Rail', '200');
  await leg('Hotel', '300');
  await request('500.00', 'Hotel', false);
  const managerReason = 'Correct the hotel amount';
  await decide('Return', managerReason);
  await correct('Hotel', '500.00', '300.01', '500.01', managerReason);
  await request('500.01', 'Hotel', true);
  await finance('500.01', 'Rail');
  await decide('Approve');
  assert.match(await detail('Approved', '500.01'),
    /Returned Manager Correct the hotel amount With Finance Manager Approved Finance/);

  // Finance can return the second trip. Reducing it to exactly $500
  // routes it back to the manager alone and leaves the first trip intact.
  await list();
  await openTrip(17);
  assert.doesNotMatch(await detail('Draft', '900.00'), /Hotel|Rail|Correct the hotel/);
  await request('900.00', 'Flight', true);
  await finance('900.00', 'Flight');
  const financeReason = 'Exclude the personal upgrade';
  await decide('Return', financeReason);
  await correct('Flight', '900.00', '500.00', '500.00', financeReason);
  await request('500.00', 'Flight', false);
  await decide('Approve');
  assert.match(await detail('Approved', '500.00'),
    /With Finance Manager Returned Finance Exclude the personal upgrade Approved Manager/);
  await list();
  await openTrip(16);
  const original = await detail('Approved', '500.01');
  assert.ok(original.includes(managerReason), original);
  assert.doesNotMatch(original, /Flight|upgrade/);
}

async function record(page, layout) {
  const panel = await startRecording(page, layout, 'Review employee travel · ' + layout, '1');
  await expectations(panel);
  await exercise(page, layout);
  const results = await panel.locator('.dr-expectations').innerText();
  assert.equal(results.match(/Verified/g)?.length, 4, results);
  assert.doesNotMatch(results, /Failed|Untested/);
  const log = panel.getByRole('list', { name: 'Journey steps' });
  const count = await log.getByRole('listitem').count();
  assert.equal(count, 22);
  await button(panel, 'Save journey').click();
  const copyLink = button(panel, 'Copy journey link');
  await copyLink.waitFor().catch(async error => {
    throw new Error((await panel.getByRole('status').allTextContents()).join(' '), { cause: error });
  });
  await copyLink.click();
  await panel.getByText(/Link copied/i).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await panel.locator('[data-close-decisions]').click();
  return { link, count };
}

test('Travel requests · two London trips, independent legs, linked totals and staged decisions', { timeout: 360000 }, async t => {
  const { page, reviewer, newParticipant, errors } = await authorWorkspace(t);
  await design(page);
  const phone = await record(page, 'phone');
  await record(page, 'tablet');
  const independent = await newParticipant(phone.link, reviewer);
  await exercise(independent, 'phone');
  await reviews(independent).getByText('All ' + phone.count + ' steps matched').waitFor();
  await independent.context().close();
  assert.deepEqual(errors, []);
});
