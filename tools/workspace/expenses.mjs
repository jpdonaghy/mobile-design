// Written brief, empty workspace, visible controls. The only test data are
// the claims entered in Preview.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';

const brief = 'Employees submit expense claims with a date, category and amount. Mileage requires distance. Managers review every claim. Claims above $500 require additional Finance approval. Either reviewer can return a claim with a mandatory reason. Employees can correct and resubmit their claims while preserving decision history.';
const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const field = (scope, name) => scope.getByRole('textbox', { name, exact: typeof name === 'string' });
const check = (scope, name) => scope.getByRole('checkbox', { name, exact: true }).check();
const choose = (scope, name, label) => scope.getByRole('combobox', { name, exact: true }).selectOption({ label });
const unlock = async (page, key) => {
  const input = page.locator('[data-workspace-key]');
  await input.fill(key);
  await input.press('Enter');
};

async function design(page) {
  const get = selector => page.locator(selector);
  await get('[data-new-feature]').waitFor();
  assert.equal(await get('[data-feature-picker]').inputValue(), '');
  await get('[data-new-feature]').click();
  const feature = get('[data-feature-form]');
  await feature.locator('[name=feature]').fill('Expense claims');
  await feature.locator('[name=purpose]').fill('Review employee expenses and corrections');
  await feature.locator('[name=brief]').fill(brief);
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
  await build('Show a list');
  await button(flow, 'Set up in Data').click();
  const grid = get('[data-tables-dialog]');
  await field(grid, 'Table name').fill('Claims');
  await button(grid, 'Remove row 1').click();
  for (const [index, name, kind] of [[1, 'Category', 'text'], [2, 'Amount', 'number'], [4, 'Date', 'date'], [5, 'Distance', 'number']]) {
    if (index > 3) await button(grid, 'Add field').click();
    await field(grid, 'Field ' + index + ' name').fill(name);
    await grid.getByLabel('Field ' + index + ' type').selectOption(kind);
  }
  await button(grid, 'States').click();
  const states = page.getByRole('dialog', { name: 'States' });
  await states.getByRole('combobox').selectOption({ label: 'Category' });
  for (const [i, category] of ['Mileage', 'Meal', 'Lodging'].entries()) {
    if (i) await button(states, /Add state/).click();
    await field(states, 'New state').nth(i).fill(category);
  }
  await button(states, 'Use states').click();
  await button(grid, 'Preview roles').click();
  const roles = page.getByRole('dialog', { name: 'Preview roles' });
  await field(roles, 'Role · Requester').fill('Employee');
  await field(roles, 'Role · Reviewer').fill('Manager');
  await button(roles, /Add role/).click();
  await field(roles, 'New role').fill('Finance');
  await button(roles, 'Use roles').click();
  await button(grid, 'Apply changes').click();

  await build('Open details');
  await field(flow, 'Screen name').fill('Claim details');
  await check(flow, 'Show details beside the list on wide screens');
  await apply();
  await build('Request approval');
  await choose(flow, 'Who can request', 'Employee');
  await choose(flow, 'Who can review', 'Manager');
  await choose(flow, 'Field to update', 'Status');
  await field(flow, 'Button label').fill('Submit claim');
  await field(flow, /Only when/).fill('Draft|Returned');
  await field(flow, 'Review button and screen').fill('Manager queue');
  await field(flow, 'Initial value for new records').fill('Draft');
  await field(flow, 'Waiting value').fill('Pending');
  await field(flow, 'Value after approval').fill('Approved');
  await field(flow, 'Value after refusal').fill('Returned');
  await check(flow, 'Require a reason for declining');
  await flow.getByText('Review buttons and empty message').click();
  await field(flow, 'Refusal button').fill('Return');
  for (const name of ['Amount', 'Date', 'Distance']) await check(flow, name);
  await check(flow, 'Add a second approval');
  await choose(flow, 'Second reviewer', 'Finance');
  await field(flow, 'Second review screen').fill('Finance queue');
  await field(flow, 'Second waiting value').fill('With Finance');
  await choose(flow, 'Second approval when', 'Amount');
  await choose(flow, 'Comparison', 'Greater than');
  await field(flow, 'Compare with').fill('500');
  await field(flow, 'Forward button').fill('Send to Finance');
  const path = flow.getByRole('list', { name: 'Flow preview' });
  assert.deepEqual(await path.getByRole('listitem').allInnerTexts().then(rows => rows.map(r => r.replace(/\s+/g, ' '))), [
    'Employee Submit claim', 'Manager Manager queue', 'Finance Amount greater than 500', 'Outcomes Approved / Returned',
  ]);
  await apply();
  for (const edit of [true, false]) {
    if (!edit) await get('[data-page="0"]:visible').click();
    await build(edit ? 'Edit a record' : 'Create a record');
    if (edit) {
      await choose(flow, 'Only allow when', 'Status');
      await field(flow, /Matches/).fill('Returned');
    } else await choose(flow, 'Table', 'Claims');
    await choose(flow, 'Available to', 'Employee');
    await field(flow, 'Button label').fill(edit ? 'Correct claim' : 'Add claim');
    for (const name of ['Category', 'Amount', 'Date', 'Distance', 'Require answers']) await check(flow, name);
    await check(flow, 'Require a field conditionally');
    await choose(flow, 'Field to require', 'Distance');
    await choose(flow, 'When answer to', 'Category');
    await flow.getByRole('combobox', { name: 'Answer matches', exact: true }).fill('Mileage');
    await apply();
    await button(page, 'Form field Amount').click();
    if (edit) await button(page, 'Expand all').click();
    await button(page, 'Dollars').click();
    await field(page, 'Minimum').fill('0.01');
    await field(page, 'Minimum').press('Tab');
  }
  await button(page, 'Design checks, 0 issues').waitFor();
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Staff claims');
  await get('[data-write-design]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
  await get('[data-page="0"]:visible').click();
  await get('[data-scale="1.5"]').click();
  await button(page, 'Feature flow').click();
  const map = page.getByRole('dialog', { name: 'Feature flow' });
  await button(map, 'Actions').click();
  const action = map.getByRole('region', { name: 'Selected action' });
  await map.getByRole('searchbox').fill('Add claim');
  assert.match(await action.innerText(), /Distance required when Category is Mileage.*Status → Draft/s);
  await map.getByRole('searchbox').fill('Send to Finance');
  assert.match(await action.innerText(), /Manager.*Amount greater than 500.*Status → With Finance.*Decision history/s);
  await button(action, /Return/).click();
  assert.match(await action.innerText(), /Finance.*Reason required.*Status → Returned.*Decision history/s);
  await page.keyboard.press('Escape');
  await button(map, 'Cancel').click();
}

async function claimPreview(page, scope, role) {
  await button(scope, 'Enable accessibility').press('Enter');
  const stage = scope.getByRole('group', { name: 'Playground', exact: true });
  const snapshot = () => stage.ariaSnapshot();
  const press = async name => {
    await button(stage, name).click();
    await page.waitForTimeout(200);
  };
  const type = async (name, value, replace = false) => {
    const answer = field(stage, name);
    // At 150% text this field can sit below the fixed footer. Scroll the
    // Flutter surface before typing so the real editor receives focus.
    if (name === 'Distance') {
      await field(stage, 'Amount').hover();
      await page.mouse.wheel(0, 480);
      await page.waitForTimeout(300);
    }
    await answer.click();
    await page.waitForTimeout(210);
    if (replace) await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(value);
    assert.equal(await answer.inputValue(), value);
  };
  // The Gallery calendar is anchored at Persona.today, December 11, 2026.
  const setDate = async day => {
    await press(/Date /);
    await button(stage, new RegExp('December ' + day + ', 2026')).press('Enter');
    await press('Use Dec ' + day);
    await button(stage, 'Date Dec ' + day + ', 2026').waitFor();
  };
  const select = async name => {
    await stage.getByRole('radio', { name }).click();
    await page.waitForTimeout(180);
  };
  const show = async (status, amount, history) => {
    const text = await snapshot();
    assert.ok(text.includes('Amount, ' + amount), text);
    assert.ok(text.includes('Status, ' + status), text);
    assert.doesNotMatch(text, /button "(Approve|Return|Manager queue|Finance queue|Send to Finance)"/);
    if (history) assert.ok(text.includes(history), text);
    return text;
  };
  const manager = async (amount, forward) => {
    await press('Submit claim');
    const pending = await show('Pending', amount);
    assert.doesNotMatch(pending, /Correct claim|Submit claim/);
    await role('Manager');
    if (await button(stage, 'Manager queue').isVisible()) await press('Manager queue');
    const queue = await snapshot();
    assert.ok(queue.includes(amount), queue);
    assert.match(queue, /button "Return"/);
    assert.doesNotMatch(queue, /Submit claim|Correct claim|Add claim|Finance queue/);
    assert.equal(await button(stage, 'Send to Finance').isVisible(), forward, queue);
    assert.equal(await button(stage, 'Approve').isVisible(), !forward, queue);
  };
  const decide = async (action, reason) => {
    await press(action);
    if (reason) {
      await press(action);
      assert.match(await snapshot(), /Enter an answer/);
      await type(/Reason/, reason);
    } else assert.ok(await field(stage, /Reason/).isHidden());
    await press(action);
    await button(stage, action).waitFor({ state: 'hidden' });
    assert.match(await snapshot(), /No requests waiting/);
  };
  return { stage, snapshot, press, type, setDate, select, show, manager, decide };
}

async function exercise(page, scope, role, tablet, stopAt) {
  const { stage, snapshot, press, type, setDate, select, show, manager, decide } = await claimPreview(page, scope, role);
  const finance = async amount => {
    await decide('Send to Finance');
    await role('Employee');
    const waiting = await show('With Finance', amount);
    assert.doesNotMatch(waiting, /Correct claim|Submit claim/);
    await role('Finance');
    const queue = await snapshot();
    assert.ok(queue.includes(amount), queue);
    assert.match(queue, /button "Approve".*button "Return"/s);
    assert.doesNotMatch(queue, /Send to Finance|Manager queue|Add claim/);
  };
  const correct = async (from, to, reason, changeCategory = false) => {
    await role('Employee');
    const before = await show('Returned', from, reason);
    assert.match(before, /Distance, 65/);
    await press('Correct claim');
    if (changeCategory) {
      assert.ok(await field(stage, 'Distance').isVisible());
      await select('Lodging');
      assert.ok(await field(stage, 'Distance').isHidden());
    }
    await type('Amount', to, true);
    await press('Save');
    const result = await show('Returned', to, reason);
    if (changeCategory) assert.doesNotMatch(result, /Distance, 65/);
  };
  const add = async (category, amount, day) => {
    if (!tablet) await press('Close');
    await press('Add claim');
    await select(category);
    await setDate(day);
    await type('Amount', amount);
    if (category === 'Mileage') await type('Distance', '65');
    else assert.ok(await field(stage, 'Distance').isHidden());
    await press('Save');
    await press(category + ' ' + amount);
    await show('Draft', amount);
  };
  await press('Add claim');
  await select('Meal');
  assert.ok(await field(stage, 'Distance').isHidden());
  await select('Mileage');
  await press('Save');
  const invalid = await snapshot();
  assert.match(invalid, /Amount.*Required.*Date.*Required/s);
  if (stopAt === 'validation') {
    assert.doesNotMatch(invalid, /Distance"\s*- text: Required/);
    return;
  }
  assert.match(invalid, /Distance.*Required/s);
  await setDate(16);
  await type('Amount', '499.99');
  await type('Distance', '25');
  await press('Save');
  await press('Mileage 499.99');
  await show('Draft', '499.99', 'No decisions yet');
  if (stopAt === 'guard') {
    assert.ok(await button(stage, 'Submit claim').isHidden());
    return;
  }
  if (stopAt === 'shortcut') {
    await press('Submit claim');
    const pending = await show('Pending', '499.99');
    assert.doesNotMatch(pending, /Approve my own claim/);
    return;
  }
  await manager('499.99', false);
  await decide('Approve');
  await role('Finance');
  await press('Finance queue');
  assert.match(await snapshot(), /No requests waiting/);
  await role('Employee');
  const original = await show('Approved', '499.99');
  assert.match(original, /Approved Manager/);

  // Same title, separate records. Only the second Mileage claim changes.
  const managerReason = 'Add tolls';
  const financeReason = 'Remove the toll already paid with the company card';
  await add('Mileage', '500.01', 17);
  await manager('500.01', true);
  await decide('Return', managerReason);
  await correct('500.01', '502.01', managerReason);
  await manager('502.01', true);
  await finance('502.01');
  await decide('Return', financeReason);
  await correct('502.01', '500.00', financeReason, true);
  await manager('500.00', false);
  await decide('Approve');
  await role('Finance');
  assert.match(await snapshot(), /No requests waiting/);
  await role('Employee');
  const corrected = await show('Approved', '500.00');
  assert.match(corrected, /Returned Manager Add tolls With Finance Manager Returned Finance Remove .* Approved Manager/);
  assert.doesNotMatch(corrected, /Correct claim|Submit claim/);

  // A successful second approval, still one cent over the boundary.
  await add('Meal', '500.01', 18);
  await manager('500.01', true);
  await finance('500.01');
  await decide('Approve');
  await role('Employee');
  const approved = await show('Approved', '500.01');
  assert.match(approved, /With Finance Manager Approved Finance/);
  assert.doesNotMatch(approved, /toll/);
  if (!tablet) await press('Close');
  await press('Mileage 499.99');
  const retained = await show('Approved', '499.99');
  assert.match(retained, /Date, Dec 16, 2026 Distance, 25.*Approved Manager/s);
  assert.doesNotMatch(retained, /toll|With Finance|Returned/);
}

// An employee can author their own shortcut in the draft. Checks and
// Preview must both reject the attempt. Undo before recording the good flow.
async function shortcut(page) {
  await button(page.getByRole('group', { name: 'Screens' }), 'Claim details').click();
  await page.locator('[data-do=journey]').click();
  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  await choose(flow, 'I want to', 'Change a value');
  await choose(flow, 'Available to', 'Employee');
  await choose(flow, 'Field to update', 'Status');
  await field(flow, 'Button label').fill('Approve my own claim');
  await field(flow, /Only when/).fill('Pending');
  await field(flow, 'New value').fill('Approved');
  await button(flow, 'Apply').click();
  await button(page, 'Design checks, 1 issue').waitFor();
  await page.locator('[data-page="0"]:visible').click();
  await page.locator('[data-mode-set=preview]').click();
  await exercise(page, page, null, false, 'shortcut');
  await page.locator('[data-mode-set=design]').click();
  await button(page, 'Undo').click();
  await button(page, 'Design checks, 0 issues').waitFor();
}

const reviews = page => page.locator('[data-decision-dialog]');

async function previewFrame(page, frame, layout) {
  const host = frame.locator('[data-aura-ready]');
  await host.waitFor({ timeout: 25000 });
  assert.equal(await host.getAttribute('data-screen'), layout === 'tablet' ? '1152x864' : '360x720');
  assert.equal(await host.getAttribute('data-text-scale'), '1.5');
  const role = async label => {
    await frame.getByRole('combobox', { name: 'Participant journey' }).selectOption({ label });
    await page.waitForTimeout(300);
  };
  return role;
}

async function runPinned(page, layout, stopAt) {
  const frame = reviews(page).frameLocator('iframe');
  const role = await previewFrame(page, frame, layout);
  await exercise(page, frame, role, layout === 'tablet', stopAt);
}

async function startRecording(page, layout, name) {
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  const panel = reviews(page);
  await button(panel, 'Record journey').click();
  await field(panel, 'Journey name').fill(name);
  await panel.getByLabel('Layout').selectOption(layout);
  await panel.getByLabel('Text size').selectOption('1.5');
  await button(panel, 'Start recording').click();
  return panel;
}

async function record(page, layout) {
  const panel = await startRecording(page, layout, 'Claim approvals and returns · ' + layout);
  await runPinned(page, layout);
  await panel.getByText('20 steps recorded').waitFor();
  const log = panel.getByRole('list', { name: 'Journey steps' });
  assert.equal(await log.getByRole('listitem').count(), 20);
  const description = await log.innerText();
  assert.equal(description.match(/Reason · Required/g)?.length, 2);
  assert.match(description, /Amount · Required.*Date · Required.*Distance · Required when Category is Mileage/s);
  assert.match(description, /Manager.*Add tolls.*Finance.*Remove the toll.*Approved/s);
  assert.match(description, /Category → Lodging · Amount → 500\.00 · Distance → Empty/);
  assert.doesNotMatch(description, /preview:/);
  await button(panel, 'Save journey').click();
  await button(panel, 'Copy journey link').click();
  await panel.getByText(/Link copied/i).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await panel.locator('[data-close-decisions]').click();
  assert.match(new URL(link).searchParams.get('review'), /^journey-/);
  return link;
}

async function review(page, layout) {
  const panel = reviews(page);
  await runPinned(page, layout);
  await panel.getByText('All 20 steps matched').waitFor();
  assert.equal(await panel.locator('[data-matched]').count(), 20);
  await button(panel, 'Try latest revision').click();
  await panel.getByText('Revision 2 · ' + layout + ' · 150% text').waitFor();
  await runPinned(page, layout, 'validation');
  await panel.getByText('Step 1 differs · validation').waitFor();
  const actual = await panel.locator('[data-different]').innerText();
  assert.match(actual, /Amount · Required.*Date · Required/s);
  assert.doesNotMatch(actual, /Distance · Required/);
  await button(panel, 'Copy failed step link').click();
  await panel.getByText(/Link copied/i).waitFor();
  const report = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(report.searchParams.get('step'), '1');
  assert.equal(report.searchParams.get('issue'), 'validation');
  assert.equal(report.searchParams.get('layout'), layout);
  assert.notEqual(report.searchParams.get('pinned'), report.searchParams.get('compared'));
  assert.doesNotMatch(report.href, /toll|Mileage|Lodging|Distance/i);
  return report.href;
}

async function revise(page) {
  await button(page.getByRole('group', { name: 'Screens' }), 'Add claim').click();
  await button(page, /Form field .*Distance/).click();
  const required = page.getByRole('switch', { name: 'Required' });
  assert.ok(await required.isChecked());
  await required.click();
  await saveRevision(page);
}

async function saveRevision(page) {
  await page.locator('[data-file-title][data-dirty]').waitFor();
  await page.keyboard.press('Control+s');
  await page.locator('[data-file-title]:not([data-dirty])').waitFor();
}

async function guardRevision(page) {
  await page.getByRole('switch', { name: 'Required' }).click();
  await button(page, 'Feature flow').click();
  const map = page.getByRole('dialog', { name: 'Feature flow' });
  await button(map, 'Actions').click();
  await map.getByRole('searchbox').fill('Submit claim');
  await button(map, 'Edit action').click();
  const guard = field(page, /^Matches/);
  assert.equal(await guard.inputValue(), 'Draft|Returned');
  await guard.fill('Returned');
  await guard.press('Tab');
  await saveRevision(page);
}

async function expenseWorkspace(t) {
  const runtime = mkdtempSync(join(tmpdir(), 'aura-expense-'));
  const database = localDatabase(randomUUID());
  let server, browser;
  t.after(async () => {
    try {
      await browser?.close();
      await server?.stop();
    } finally {
      database.stop();
      rmSync(runtime, { recursive: true, force: true });
    }
  });
  const author = randomUUID(), reviewer = randomUUID();
  Object.assign(process.env, await database.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
    AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_CLIENTS: '', AURA_MCP_PROFILE: '', AURA_WORKSPACE_RUNTIME: runtime,
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  server = await dev({ vite: { server: { hmr: false } }, server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const { page, instance, context } = await open({ media: 'reduced-motion', dpr: 1 });
  browser = instance;
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
  const errors = [];
  const monitor = async target => {
    target.on('pageerror', error => errors.push(error.message));
    target.setDefaultTimeout(9000);
    await target.route('**/*', route => {
      const url = new URL(route.request().url());
      if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue();
      errors.push('External request ' + url.origin);
      return route.abort();
    });
  };
  await monitor(page);
  await page.goto(origin + '/sub/path/playground/index.html');
  await page.locator('[data-open-library]').click();
  await unlock(page, author);
  await design(page);
  const newParticipant = async (link, key) => {
    const fresh = await instance.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    await fresh.grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
    const participant = await fresh.newPage();
    await monitor(participant);
    assert.equal(new URL(link).origin, origin);
    await participant.goto(link);
    await unlock(participant, key);
    return participant;
  };
  return { page, newParticipant, author, reviewer, errors };
}

export { expenseWorkspace, button, field, choose, claimPreview, previewFrame, reviews, startRecording, saveRevision };

if (import.meta.main) test('Expense claims · review, return and resubmit from an empty workspace', { timeout: 350000 }, async t => {
  const { page, newParticipant, reviewer, errors } = await expenseWorkspace(t);
  await shortcut(page);
  const links = { phone: await record(page, 'phone'), tablet: await record(page, 'tablet') };
  await revise(page);
  let report;
  for (const [layout, link] of Object.entries(links)) {
    const engineer = await newParticipant(link, reviewer);
    report = await review(engineer, layout);
    await engineer.context().close();
  }

  // A shared report must still point at revision 2 after another save.
  await guardRevision(page);
  const engineer = await newParticipant(report, reviewer);
  const panel = reviews(engineer);
  await panel.getByText('Reported step 1 · validation').waitFor();
  await panel.getByText('Recorded on revision 1 · Tested on revision 2').waitFor();
  await button(panel, 'Try latest revision').click();
  await panel.getByText('Revision 3 · tablet · 150% text').waitFor();
  await runPinned(engineer, 'tablet', 'guard');
  await panel.getByText('Step 3 differs · action unavailable').waitFor();
  assert.match(await panel.locator('[data-different]').innerText(), /Submit claim.*Status is Returned.*Draft/s);
  await button(panel, 'Replay pinned journey').click();
  await panel.getByText('Revision 1 · tablet · 150% text').waitFor();
  await panel.getByText('Step 1 of 20').waitFor();
  await engineer.context().close();
  assert.deepEqual(errors, []);
});
