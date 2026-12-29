// Stop as soon as the first form is playable, before adding sample rows or
// approvals. Exercise both a differing rejection and a missing callback.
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
  await feature.locator('[name=feature]').fill('Claims');
  await feature.locator('[name=purpose]').fill('Submit expenses');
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
  await field(grid, 'Field 1 name').fill('Category');
  await field(grid, 'Field 2 name').fill('Amount');
  await button(grid, 'Add field').click();
  await grid.getByLabel('Field 2 type').selectOption('number');
  await field(grid, 'Field 4 name').fill('Date');
  await grid.getByLabel('Field 4 type').selectOption('date');
  await button(grid, 'Remove row 1').click();
  await button(grid, 'Apply changes').click();
  await get('[data-page="0"]:visible').click();
  await build('Create a record');
  await choose(flow, 'Table', 'Claims');
  await field(flow, 'Button label').fill('New claim');
  for (const name of ['Category', 'Date', 'Amount', 'Require answers']) await check(flow, name);
  await apply();
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Claims intake');
  await get('[data-write-design]').click();
  await get('[data-file-title]:not([data-dirty])').waitFor();
}

async function submit(page, panel, draft = '') {
  const frame = panel.frameLocator('iframe');
  await frame.locator('[data-aura-ready]').waitFor({ timeout: 25000 });
  await button(frame, 'Enable accessibility').press('Enter');
  const stage = frame.getByRole('group', { name: 'Playground', exact: true });
  await button(stage, 'New claim').click();
  await field(stage, 'Category').waitFor();
  if (draft) {
    await field(stage, 'Category').click();
    await page.waitForTimeout(250);
    await page.keyboard.type(draft);
    assert.equal(await field(stage, 'Category').inputValue(), draft);
  }
  await button(stage, 'Save').click();
}

async function save(page) {
  await page.locator('[data-file-title][data-dirty]').waitFor();
  await page.keyboard.press('Control+s');
  await page.locator('[data-file-title]:not([data-dirty])').waitFor();
}

test('Rejected fields and a removed form remain distinguishable after another save', { timeout: 90000 }, async t => {
  const runtime = mkdtempSync(join(tmpdir(), 'aura-failure-'));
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
      const request = route.request();
      if (request.postData()?.includes('Private draft')) errors.push('Rejected answer left Preview');
      const url = new URL(request.url());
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
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  const panel = page.locator('[data-decision-dialog]');
  await button(panel, 'Record journey').click();
  await field(panel, 'Journey name').fill('Check category');
  await button(panel, 'Start recording').click();
  await submit(page, panel, 'Private draft');
  await panel.getByText('1 step recorded').waitFor();
  const recorded = await panel.locator('.dr-trace').innerText();
  assert.doesNotMatch(recorded, /Private draft|Category · Required/);
  assert.match(recorded, /Amount · Required.*Date · Required/s);
  await button(panel, 'Save journey').click();
  await panel.getByText(/Journey saved/).waitFor();
  await submit(page, panel);
  await panel.getByText('Step 1 differs · validation').waitFor();
  assert.match(await panel.locator('[data-different]').innerText(), /Category · Required/);
  assert.doesNotMatch(await panel.innerText(), /Private draft/);
  await button(panel, 'Replay pinned journey').click();
  await button(panel, 'I can’t continue').click();
  await panel.getByText(/reviewer could not finish/).waitFor();
  await panel.locator('[data-close-decisions]').click();

  // With the whole form removed, no Flutter submit event will ever fire.
  await page.locator('[data-page="1"]:visible').click();
  await button(page, 'Multi-step form New claim').click();
  await page.locator('[data-do=remove]').click();
  await save(page);
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  await button(panel, /Check category/).click();
  await button(panel, 'Try latest revision').click();
  await panel.getByText('Step 1 differs · action unavailable').waitFor();
  await panel.getByText(/recorded action was removed/).waitFor();
  await button(panel, 'Copy failed step link').click();
  await panel.getByText(/Link copied/).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const params = new URL(link).searchParams;
  assert.deepEqual([...params.keys()].sort(), ['compared','issue','layout','pinned','review','step','workspace']);
  assert.notEqual(params.get('pinned'), params.get('compared'));
  assert.doesNotMatch(link, /Private|Category|Claims|draft/);
  await panel.locator('[data-close-decisions]').click();

  // A later fix must not change what another reviewer opens.
  await page.locator('[data-do=undo]').click();
  await save(page);
  const fresh = await instance.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const engineer = await fresh.newPage();
  await monitor(engineer);
  await engineer.goto(link);
  await unlock(engineer, reviewer);
  const compare = engineer.locator('[data-decision-dialog]');
  await compare.getByText('Reported step 1 · action unavailable').waitFor();
  await compare.getByText('Recorded on revision 1 · Tested on revision 2').waitFor();
  await compare.getByText(/recorded action was removed/).waitFor();
  await button(compare, 'Try latest revision').click();
  await compare.getByText(/Revision 3 · phone/).waitFor();
  await submit(engineer, compare, 'Another category');
  await compare.getByText('1 step matched').waitFor();
  await fresh.close();
  assert.deepEqual(errors, []);
});
