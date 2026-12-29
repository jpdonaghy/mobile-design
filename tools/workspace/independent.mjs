// A fresh designer and reviewer drive the ordinary workspace UI. Only the
// link from the author and the confirmed workspace survive the restart.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';

const brief = 'A driver offers to collect a pickup. They can withdraw before a dispatcher confirms or declines. Keep the other pickup unchanged.';
const checkpoint = 'First dispatch flow';
const point = 'Decide on Cedar Market';
const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const field = (scope, name) => scope.getByRole('textbox', { name, exact: typeof name === 'string' });
const choose = (scope, name, label) => scope.getByRole('combobox', { name, exact: true }).selectOption({ label });

async function preview(page) {
  await button(page, 'Enable accessibility').press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  async function press(name) {
    await button(stage, name).click();
    await page.waitForTimeout(380);
  }
  const role = async name => {
    await button(page, name).click();
    await page.waitForTimeout(380);
  };
  return { stage, press, role };
}

async function design(page, url, key) {
  const get = selector => page.locator(selector);
  await page.goto(url);
  await get('[data-playground][data-aura-ready]').waitFor();
  await get('[data-open-library]').click();
  await get('[data-workspace-key]').fill(key);
  await get('[data-workspace-key]').press('Enter');
  await get('[data-new-feature]').waitFor();
  assert.equal(await get('[data-feature-picker]').inputValue(), '');
  await get('[data-new-feature]').click();
  const form = get('[data-feature-form]');
  await form.locator('[name=feature]').fill('Food rescue pickups');
  await form.locator('[name=purpose]').fill('Coordinate volunteer collections');
  await form.locator('[name=brief]').fill(brief);
  await get('[data-create-feature]').click();
  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  async function build(task) {
    await get('[data-do=journey]').click();
    await choose(flow, 'I want to', task);
  }
  const apply = () => button(flow, 'Apply').click();
  await build('Show a list');
  await choose(flow, 'Search in', 'All fields');
  await button(flow, 'Set up in Data').click();
  const grid = get('[data-tables-dialog]');
  await field(grid, 'Table name').fill('Pickups');
  await button(grid, 'Add row').click();
  for (const [i, donor, hours] of [[1, 'Maple Bakery', '09:00–10:00'], [2, 'Cedar Market', '11:00–12:00']]) {
    await field(grid, 'Name · Row ' + i).fill(donor);
    await field(grid, 'Detail · Row ' + i).fill(hours);
    await field(grid, 'Status · Row ' + i).fill('Available');
  }
  await button(grid, 'Preview roles').click();
  const roles = page.getByRole('dialog', { name: 'Preview roles' });
  await field(roles, 'Role · Requester').fill('Driver');
  await field(roles, 'Role · Reviewer').fill('Dispatcher');
  await button(roles, 'Use roles').click();
  await button(grid, 'States').click();
  const states = page.getByRole('dialog', { name: 'States', exact: true });
  for (const name of ['Pending', 'Confirmed', 'Declined']) {
    await button(states, /Add state/).click();
    await field(states, 'New state').last().fill(name);
  }
  await button(states, 'Use states').click();
  await grid.locator('[data-apply]').click();
  await build('Open details');
  await field(flow, 'Screen name').fill('Pickup details');
  await apply();
  await build('Request approval');
  const request = flow.getByRole('combobox', { name: 'Who can request' });
  assert.equal(await request.evaluate(el => el.validity.valueMissing), true);
  await choose(flow, 'Who can request', 'All preview roles');
  assert.equal(await request.evaluate(el => el.validity.valueMissing), false);
  await choose(flow, 'Who can request', 'Driver');
  await choose(flow, 'Who can review', 'Dispatcher');
  await field(flow, 'Button label').fill('Offer pickup');
  await flow.getByRole('combobox', { name: /Only when/ }).fill('Available');
  await field(flow, 'Review button and screen').fill('Review offers');
  assert.equal(await flow.getByRole('combobox', { name: 'Value after approval' }).inputValue(), '');
  await choose(flow, 'Value after approval', 'Confirmed');
  await flow.getByText('Review buttons and empty message').click();
  await field(flow, 'Approval button').fill('Confirm');
  await field(flow, 'Empty message').fill('No offers waiting.');
  await apply();
  await build('Change a value');
  await choose(flow, 'Available to', 'Driver');
  await field(flow, 'Button label').fill('Withdraw offer');
  await flow.getByRole('combobox', { name: /Only when/ }).fill('Pending');
  await choose(flow, 'New value', 'Available');
  await apply();
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Volunteer collections');
  await get('[data-checkpoint-name]').fill(checkpoint);
  await get('[data-write-design]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
  await button(page, 'Record action Offer pickup').click();
  await button(page, 'Expand all').click();
  await field(page, 'Label').fill('Offer to collect');
  await field(page, 'Label').press('Tab');
  await get('[data-file-title][data-dirty]').waitFor();
  await page.keyboard.press('Control+s');
  await get('[data-file-title]:not([data-dirty])').waitFor();
  await get('[data-page="0"]:visible').click();
  await get('[data-mode-set=preview]').click();
  const { stage, press, role } = await preview(page);
  const search = field(stage, 'Search');
  for (const [query, found, absent] of [['Maple', /Maple Bakery/, /Cedar Market/], ['11:00', /Cedar Market/, /Maple Bakery/]]) {
    await search.click();
    await page.waitForTimeout(350);
    await page.keyboard.type(query);
    await button(stage, absent).waitFor({ state: 'hidden' });
    assert.ok(await button(stage, found).isVisible());
    await press('Clear search');
  }
  await press(/Cedar Market/);
  await press('Offer to collect');
  await press('Withdraw offer');
  await press('Offer to collect');
  await role('Dispatcher');
  await press('Review offers');
  const queue = await stage.ariaSnapshot();
  assert.match(queue, /Cedar Market.*11:00/s);
  assert.doesNotMatch(queue, /Maple Bakery|Withdraw offer/);
  await get('[data-open-points]').click();
  await get('#pg-point-name').fill(point);
  await get('[data-point-guide] summary').click();
  await field(page, 'Reviewer tip').fill('Try both decisions, then switch back to Driver.');
  await page.keyboard.press('Control+s');
  await get('[data-point-message]').filter({ hasText: 'Choose Add point' }).waitFor();
  await button(page, 'Add point').click();
  await get('[data-play-point]').waitFor();
  await button(page, 'Save design').click();
  await get('[data-point-message]').filter({ hasText: 'Design saved' }).waitFor();
  const copy = button(page, 'Copy link to ' + point);
  assert.ok(await copy.evaluate(el => el === document.activeElement));
  await button(page, 'Edit ' + point).click();
  await field(page, 'Reviewer tip').fill('Choose a decision. As Driver, check that Maple Bakery remains available.');
  await button(page, 'Update').click();
  await page.keyboard.press('Control+s');
  await get('[data-point-message]').filter({ hasText: 'Design saved' }).waitFor();
  await copy.click();
  await get('[data-point-message]').filter({ hasText: 'Local link copied' }).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(link.startsWith(url + '?workspace=local&') && new URL(link).searchParams.has('point'));
  return link;
}

async function review(page, link, key) {
  const get = selector => page.locator(selector);
  await page.goto(link);
  await get('[data-workspace-key]').fill(key);
  await get('[data-workspace-key]').press('Enter');
  const replay = get('[data-replay-point]');
  await replay.filter({ hasText: point }).waitFor();
  const { stage, press, role } = await preview(page);
  await get('[data-review-hint]').filter({ hasText: 'Maple Bakery' }).waitFor();
  await get('[data-open-points]').click();
  assert.ok(await get('[data-save-points]').isHidden());
  assert.ok(await get('[data-add-point]').isHidden());
  await get('[data-close-points]').click();
  await get('[data-mode-set=design]').click();
  await get('[data-mode-set=preview]').click();
  assert.ok(await get('[data-review-hint]').isHidden());
  for (const [decision, result] of [['Confirm', 'Confirmed'], ['Decline', 'Declined']]) {
    await replay.click();
    await press(decision);
    const prompt = stage.getByRole('alertdialog', { name: decision + '?' });
    assert.match(await prompt.ariaSnapshot(), /Cedar Market/);
    await press(decision);
    assert.match(await stage.ariaSnapshot(), /No offers waiting/);
    await role('Driver');
    const content = await stage.ariaSnapshot();
    assert.match(content, /Maple Bakery.*Available/s);
    assert.match(content, new RegExp('Cedar Market.*' + result, 's'));
    assert.doesNotMatch(content, /Review offers/);
    await press(/Cedar Market/);
    assert.doesNotMatch(await stage.ariaSnapshot(), /Withdraw offer|Offer to collect/);
  }
  await get('[data-mode-set=design]').click();
  await get('[data-open-library]').click();
  await get('[data-open-history]').click();
  const from = get('[data-history-from]');
  const initial = from.locator('option').filter({ hasText: checkpoint });
  await from.selectOption({ label: await initial.innerText() });
  const changes = get('[data-history-changes]');
  await changes.filter({ hasText: point }).filter({ hasText: 'Offer to collect' }).waitFor();
  assert.match(await changes.innerText(), /Offer pickup/);
  const summary = await changes.innerText();
  assert.match(summary, /Viewing as · Dispatcher/);
  assert.doesNotMatch(summary, /Records \/ (Rules|Data)|Row retained|Start \/ Person/);
  assert.match(await get('[data-render-note]').innerText(), /Design view shows all roles/);
  assert.equal(await get('[data-write-design]').isVisible(), false);
  assert.equal(await get('[data-restore-revision]').isVisible(), false);
}

test('independent feature · author from blank, restart, replay both decisions and protect the second pickup', { timeout: 120000 }, async t => {
  const database = localDatabase(randomUUID());
  t.after(() => database.stop());
  const author = randomUUID(), reviewer = randomUUID();
  const errors = [];
  let port = 0;
  async function session(action) {
    Object.assign(process.env, await database.ready(), {
      AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
      ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1', AURA_WORKSPACE_COPY: '',
    });
    const server = await dev({ server: { host: '127.0.0.1', port }, logLevel: 'error' });
    port = server.address.port;
    const origin = 'http://127.0.0.1:' + port;
    try {
      const { page, instance, context } = await open({ media: 'reduced-motion', dpr: 1 });
      try {
        await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
        page.setDefaultTimeout(9000);
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route => {
          const url = new URL(route.request().url());
          if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue();
          errors.push('External request: ' + url.origin);
          return route.abort();
        });
        return await action(page, origin + '/sub/path/playground/index.html');
      } finally {
        await instance.close();
      }
    } finally {
      await server.stop();
    }
  }
  const link = await session((page, url) => design(page, url, author));
  database.restart();
  await session(page => review(page, link, reviewer));
  assert.deepEqual(errors, []);
});
