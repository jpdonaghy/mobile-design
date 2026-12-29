// Written brief, empty workspace, visible controls. The only test data are
// the records the author enters in Data and the employee creates in Preview.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';

const brief = 'Employees enter a visitor, host and date. Reception approves or declines with a required reason. Employees can correct and resubmit a declined pass. Keep each decision and reason with the right pass.';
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
  await feature.locator('[name=feature]').fill('Visitor passes');
  await feature.locator('[name=purpose]').fill('Coordinate front desk visitor registration');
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
  await field(grid, 'Table name').fill('Passes');
  await field(grid, 'Field 1 name').fill('Visitor');
  await field(grid, 'Field 2 name').fill('Host');
  await button(grid, 'Add field').click();
  await field(grid, 'Field 4 name').fill('Visit date');
  await grid.getByLabel('Field 4 type').selectOption('date');
  for (const [name, value] of [['Visitor', 'Lee'], ['Host', 'Jo'], ['Visit date', '2027-01-08'], ['Status', 'Draft']])
    await field(grid, name + ' · Row 1').fill(value);
  await button(grid, 'Preview roles').click();
  const roles = page.getByRole('dialog', { name: 'Preview roles' });
  await field(roles, 'Role · Requester').fill('Employee');
  await field(roles, 'Role · Reviewer').fill('Reception');
  await button(roles, 'Use roles').click();
  await button(grid, 'Apply changes').click();

  await build('Open details');
  await field(flow, 'Screen name').fill('Pass details');
  await check(flow, 'Show details beside the list on wide screens');
  await apply();
  await build('Request approval');
  await choose(flow, 'Who can request', 'Employee');
  await choose(flow, 'Who can review', 'Reception');
  await field(flow, 'Button label').fill('Request pass');
  await field(flow, /Only when/).fill('Draft|Declined');
  await field(flow, 'Review button and screen').fill('Reception desk');
  await choose(flow, 'Simulate', 'Offline once');
  await field(flow, 'Initial value for new records').fill('Draft');
  await check(flow, 'Require a reason for declining');
  await apply();
  await build('Edit a record');
  await choose(flow, 'Available to', 'Employee');
  await field(flow, 'Button label').fill('Correct visit');
  await choose(flow, 'Only allow when', 'Status');
  await field(flow, /Matches/).fill('Declined');
  for (const name of ['Visitor', 'Host', 'Visit date', 'Require answers']) await check(flow, name);
  await apply();
  await get('[data-page="0"]:visible').click();
  await build('Create a record');
  await choose(flow, 'Table', 'Passes');
  await choose(flow, 'Available to', 'Employee');
  await field(flow, 'Button label').fill('Add pass');
  for (const name of ['Visitor', 'Host', 'Visit date', 'Require answers']) await check(flow, name);
  await apply();

  // A good sample row must not hide a broken initial state on a new request.
  await get('[data-do=data]').click();
  const initial = field(grid, 'New row default for Status');
  assert.equal(await initial.inputValue(), 'Draft');
  await initial.clear();
  await button(grid, 'Apply changes').click();
  await button(page, 'Design checks, 1 issue').click();
  await button(get('[data-review]'), /new row default/i).click();
  await initial.waitFor();
  assert.ok(await initial.evaluate(el => el === document.activeElement));
  await initial.fill('Draft');
  await button(grid, 'Apply changes').click();
  await button(page, 'Design checks, 0 issues').waitFor();
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Front desk');
  await get('[data-write-design]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
  await get('[data-page="0"]:visible').click();
  await get('[data-scale="1.5"]').click();

  await button(page, 'Feature flow').click();
  const map = page.getByRole('dialog', { name: 'Feature flow' });
  await button(map, 'Actions').click();
  const action = map.getByRole('region', { name: 'Selected action' });
  await map.getByRole('searchbox').fill('Request pass');
  assert.match(await action.innerText(), /Employee.*Draft or Declined.*Status → Pending.*Offline once/s);
  await button(action, /Decline/).click();
  assert.match(await action.innerText(), /Reception.*Reason required.*Status → Declined.*Decision history/s);
  assert.ok(await button(action, /Correct visit/).isVisible());
  await button(action, 'Preview from start').click();
}

// Reuse the same calls against the original preview and an independent
// reviewer. Every date and input is entered on the rendered Flutter surface.
async function exercise(page, scope, role, tablet, latest = false) {
  await button(scope, 'Enable accessibility').press('Enter');
  const stage = scope.getByRole('group', { name: 'Playground', exact: true });
  const snapshot = () => stage.ariaSnapshot();
  const press = async name => {
    await button(stage, name).click();
    await page.waitForTimeout(270);
  };
  const type = async (name, value) => {
    const answer = field(stage, name);
    await answer.click();
    await page.waitForTimeout(220);
    await page.keyboard.type(value);
    assert.equal(await answer.inputValue(), value);
  };
  const setDate = async day => {
    await press(/Visit date/);
    await button(stage, new RegExp('December ' + day + ', 2026')).press('Enter');
    await press('Use Dec ' + day);
    await button(stage, 'Visit date Dec ' + day + ', 2026').waitFor();
  };
  const show = async (status, day) => {
    const text = await snapshot();
    assert.match(text, new RegExp('Status, ' + status + '.*Visit date, Dec ' + day, 's'));
    assert.doesNotMatch(text, /button "(Approve|Decline|Reception desk)"/);
    return text;
  };
  await press('Add pass');
  await press('Save');
  assert.match(await snapshot(), /Visitor.*Required.*Host.*Required.*Visit date.*Required/s);
  await type('Visitor', 'Rin');
  await type('Host', 'Jo');
  await setDate(16);
  await press('Save');
  await press(/Rin/);
  assert.doesNotMatch(await show('Draft', 16), /Correct visit/);
  await press('Request pass');
  if (latest) {
    await button(stage, 'Request pass').waitFor({ state: 'hidden' });
    await show('Pending', 16);
    return;
  }
  await button(stage, 'Retry').waitFor();
  assert.match(await show('Draft', 16), /Offline/);
  await press('Retry');

  const reasons = ['Host away', 'Office closed'];
  for (let turn = 0; turn <= reasons.length; turn++) {
    await button(stage, 'Request pass').waitFor({ state: 'hidden' });
    const pending = await show('Pending', 16 + turn);
    assert.doesNotMatch(pending, /Correct visit/);
    for (const reason of reasons.slice(0, turn)) assert.equal(pending.split(reason).length, 2);
    await role('Reception');
    if (!turn) await press('Reception desk');
    const decide = turn < reasons.length ? 'Decline' : 'Approve';
    await button(stage, decide).waitFor();
    const queue = await snapshot();
    assert.match(queue, /Rin/);
    assert.doesNotMatch(queue, /Lee|Request pass|Correct visit|Add pass/);
    await press(decide);
    if (decide === 'Decline') {
      if (!turn) {
        await type(/Reason/, 'Private note');
        await role('Employee');
        assert.doesNotMatch(await show('Pending', 16), /Private note|Reason/);
        await role('Reception');
        assert.doesNotMatch(await snapshot(), /Private note|Reason/);
        await press('Decline');
        assert.equal(await field(stage, /Reason/).inputValue(), '');
      }
      await press('Decline');
      assert.match(await snapshot(), /Enter an answer/);
      await type(/Reason/, reasons[turn]);
    } else {
      assert.ok(await field(stage, /Reason/).isHidden());
    }
    await press(decide);
    await button(stage, 'Approve').waitFor({ state: 'hidden' });
    assert.match(await snapshot(), /No requests waiting/);
    await role('Employee');
    if (decide === 'Approve') break;
    await button(stage, 'Correct visit').waitFor();
    const result = await show('Declined', 16 + turn);
    for (const reason of reasons.slice(0, turn + 1)) assert.equal(result.split(reason).length, 2);
    await press('Correct visit');
    await setDate(17 + turn);
    await press('Save');
    await button(stage, 'Request pass').waitFor();
    await show('Declined', 17 + turn);
    await press('Request pass');
  }

  const complete = await show('Approved', 18);
  assert.doesNotMatch(complete, /Correct visit|Request pass|Private note/);
  assert.match(complete, /Declined Host away Declined Office closed Approved/);
  for (const reason of reasons) assert.equal(complete.split(reason).length, 2);
  if (!tablet) await press('Close');
  assert.equal(await button(stage, /Rin/).count(), 1);
  await press(/Lee/);
  const original = await snapshot();
  assert.match(original, /Host, Jo Status, Draft Visit date, Jan 8, 2027/);
  assert.doesNotMatch(original, /Host away|Office closed/);
}

// Change only the simulated service response to invalidate the retry expectation.
async function revise(page) {
  await button(page, 'Feature flow').click();
  const map = page.getByRole('dialog', { name: 'Feature flow' });
  await button(map, 'Actions').click();
  await map.getByRole('searchbox').fill('Request pass');
  await button(map, 'Edit action').click();
  await button(page, 'Expand all').click();
  await choose(page, 'Simulate', 'Immediate');
  await page.locator('[data-file-title][data-dirty]').waitFor();
  await page.keyboard.press('Control+s');
  await page.locator('[data-file-title]:not([data-dirty])').waitFor();
}

const reviews = page => page.locator('[data-decision-dialog]');

async function runPinned(page, layout, latest = false) {
  const panel = reviews(page);
  const frame = panel.frameLocator('iframe');
  const host = frame.locator('[data-aura-ready]');
  await host.waitFor({ timeout: 25000 });
  assert.equal(await host.getAttribute('data-screen'), layout === 'tablet' ? '1152x864' : '360x720');
  assert.equal(await host.getAttribute('data-text-scale'), '1.5');
  const role = async label => {
    await frame.getByRole('combobox', { name: 'Participant journey' }).selectOption({ label });
    await page.waitForTimeout(360);
  };
  await exercise(page, frame, role, layout === 'tablet', latest);
}

async function record(page, layout) {
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  const panel = reviews(page);
  await button(panel, 'Record journey').click();
  await field(panel, 'Journey name').fill('Visitor approval after two corrections · ' + layout);
  await panel.getByLabel('Layout').selectOption(layout);
  await panel.getByLabel('Text size').selectOption('1.5');
  await button(panel, 'Start recording').click();
  await runPinned(page, layout);
  await panel.getByText('13 steps recorded').waitFor();
  const log = panel.getByRole('list', { name: 'Journey steps' });
  assert.equal(await log.getByRole('listitem').count(), 13);
  const description = await log.innerText();
  assert.match(description, /Employee.*Visitor → Rin.*Draft.*offline.*Pending.*Reception.*Host away.*Correct visit.*Office closed.*Approved/is);
  assert.doesNotMatch(description, /Private note|Lee|preview:/);
  assert.match(description, /Parent record → Rin/);
  await button(panel, 'Save journey').click();
  await button(panel, 'Copy journey link').click();
  await panel.getByText(/Link copied/i).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await panel.locator('[data-close-decisions]').click();
  assert.match(new URL(link).searchParams.get('review'), /^journey-/);
  return link;
}

async function review(page, layout, link, key) {
  await page.goto(link);
  await unlock(page, key);
  const panel = reviews(page);
  await runPinned(page, layout);
  await panel.getByText('All 13 steps matched').waitFor();
  assert.doesNotMatch(await panel.innerText(), /Private note/);
  assert.equal(await panel.locator('[data-matched]').count(), 13);
  await button(panel, 'Try latest revision').click();
  await panel.getByText('Revision 2 · ' + layout + ' · 150% text').waitFor();
  await runPinned(page, layout, true);
  await panel.getByText(/Step 3 differs · outcome/).waitFor();
  assert.match(await panel.locator('[data-different]').innerText(), /Pending/);
  assert.equal(await panel.locator('.dr-trace li').count(), 13);
  assert.match(await panel.locator('.dr-trace details').first().textContent(), /Offline once → Immediate/);
}

test('Visitor passes · decline, correct and resubmit from an empty workspace', { timeout: 200000 }, async t => {
  const runtime = mkdtempSync(join(tmpdir(), 'aura-visit-'));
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
  await exercise(page, page, async name => {
    await button(page, name).click();
    await page.waitForTimeout(400);
  }, false);

  await page.locator('[data-mode-set=design]').click();
  const links = { phone: await record(page, 'phone'), tablet: await record(page, 'tablet') };
  await revise(page);
  for (const [layout, link] of Object.entries(links)) {
    const fresh = await instance.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    const engineer = await fresh.newPage();
    await monitor(engineer);
    await review(engineer, layout, link, reviewer);
    await fresh.close();
  }
  // Back in the designer's own draft, try a shortcut around the reviewer.
  await page.locator('[data-do=journey]').click();
  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  await choose(flow, 'I want to', 'Change a value');
  await choose(flow, 'Available to', 'Employee');
  await field(flow, 'Button label').fill('Approve my own pass');
  await field(flow, /Only when/).fill('Pending');
  await field(flow, 'New value').fill('Approved');
  await button(flow, 'Apply').click();
  await button(page, 'Design checks, 1 issue').waitFor();
  await page.locator('[data-page="0"]:visible').click();
  await page.locator('[data-mode-set=preview]').click();
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  await button(stage, /Lee/).click();
  await button(stage, 'Request pass').click();
  await button(stage, 'Request pass').waitFor({ state: 'hidden' });
  const pending = await stage.ariaSnapshot();
  assert.match(pending, /Status, Pending/);
  assert.doesNotMatch(pending, /Approve my own pass/);
  assert.deepEqual(errors, []);
});
