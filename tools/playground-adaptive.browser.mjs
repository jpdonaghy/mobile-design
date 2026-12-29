// Rebuild through the same controls available to a designer in the Gallery.
// The Astro dev server can also exercise an unpublished working tree locally.
import assert from 'node:assert/strict';
import test from 'node:test';
import { dev } from 'astro';
import { open } from './shot.mjs';

const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const field = (scope, name) => scope.getByRole('textbox', { name, exact: true });

async function playground(t) {
  process.env.AURA_WORKSPACE = '';
  const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  t.after(() => server.stop());
  const { page, instance } = await open({ w: 1440, h: 900, dpr: 1, media: 'reduced-motion' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || m.text().includes('EXCEPTION CAUGHT')) errors.push(m.text());
  });
  t.after(async () => {
    await instance.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(7000);
  const get = selector => page.locator(selector);
  await page.goto('http://127.0.0.1:' + server.address.port + '/sub/path/playground/index.html?motion=reduced');
  const view = get('[data-playground][data-aura-ready]');
  await view.waitFor({ timeout: 15000 });
  return { page, get, view };
}

test('Directory keeps its wide queue when a related list opens another profile', async t => {
  const { page, get } = await playground(t);
  await get('[data-study]').selectOption('directory');
  await get('[data-device=ipad]').click();
  await get('[data-mode-set=preview]').click();
  await button(page, 'Enable accessibility').press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  await button(stage, /Leo Park/).click();
  const profile = stage.getByRole('dialog');
  const search = field(stage, 'Search by name');
  await button(profile, /Maya Chen/).waitFor();
  assert.ok(await search.isVisible());
  await button(profile, /Maya Chen/).click();
  await button(profile, /Leo Park/).waitFor();
  assert.match(await profile.ariaSnapshot(), /Team, Operations/);
  assert.ok(await search.isVisible());
  await button(profile, /Sam Patel/).click();
  await button(profile, /Maya Chen/).waitFor();
  assert.match(await profile.ariaSnapshot(), /Sam Patel Planner/);
  assert.ok(await search.isVisible());
});

test('A guided assignment journey keeps its records, actions and unsaved input across device sizes', async t => {
  const { page, get, view } = await playground(t);
  const doc = async () => JSON.parse(await view.getAttribute('data-playground'));
  await get('[data-open-library]').click();
  await get('[data-guided-design]').click();
  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  const build = async label => {
    await get('[data-do=journey]').click();
    await flow.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
  };
  const apply = () => button(flow, 'Apply').click();
  assert.deepEqual((await doc()).tables, []);
  assert.deepEqual((await doc()).layers[0].children, []);
  await build('Show a list');
  await flow.getByRole('combobox', { name: 'Search in' }).selectOption({ label: 'All fields' });
  await button(flow, 'Set up in Data').click();
  const grid = get('[data-tables-dialog]');
  await field(grid, 'Table name').fill('Visiting interpreters');
  await button(grid, 'Add row').click();
  const first = 'Alexandra Nicolaidis-Santiago';
  const hall = 'Library conference centre, east wing, language services reception';
  for (const [i, name, room] of [[1, first, hall], [2, 'Nadia Moreno', 'Auditorium']]) {
    await field(grid, 'Name · Row ' + i).fill(name);
    await field(grid, 'Detail · Row ' + i).fill(room);
    await field(grid, 'Status · Row ' + i).fill('Available');
  }
  await grid.locator('[data-apply]').click();
  await build('Open details');
  await field(flow, 'Screen name').fill('Assignment details');
  await apply();
  await build('Edit a record');
  await field(flow, 'Button label').fill('Assign interpreter');
  await flow.getByRole('checkbox', { name: 'Detail', exact: true }).check();
  await apply();
  const one = await doc();
  const layout = page.getByRole('combobox', { name: 'Wide screens' });
  await layout.selectOption({ label: 'Side by side' });
  const side = await doc();
  assert.equal(side.selected, one.selected);
  const expected = structuredClone(one.layers);
  expected[0].children[0].beside = true;
  assert.deepEqual(side.layers, expected);
  await get('[data-do=undo]').click();
  assert.deepEqual((await doc()).layers, one.layers);
  await get('[data-do=redo]').click();
  await button(page, 'Preview list on iPad').click();
  assert.equal(await view.getAttribute('data-screen'), '1152x864');
  await button(page, 'Enable accessibility').press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const wait = () => page.waitForTimeout(380);
  const name = stage.getByRole('heading', { name: first });
  const assign = button(stage, 'Assign interpreter');
  const firstRow = button(stage, /Alexandra/);
  const secondRow = button(stage, /Nadia/);
  const beside = async control => {
    await control.waitFor();
    const bounds = await view.boundingBox();
    const rect = await control.boundingBox();
    assert.ok(rect.x > bounds.x + bounds.width * 0.4 && rect.x + rect.width <= bounds.x + bounds.width + 1);
  };
  await get('[data-scale="1.5"]').click();
  await firstRow.click();
  await wait();
  await name.waitFor();
  await beside(assign);
  const row = await secondRow.boundingBox();
  assert.ok(row.x + row.width <= (await assign.boundingBox()).x);
  await assign.click();
  await wait();
  // The queue is context while the form has focus. It cannot receive
  // pointer or keyboard events and steal the unsaved answers.
  await secondRow.waitFor({ state: 'hidden' });
  await beside(button(stage, 'Save'));
  await page.mouse.click(row.x + row.width / 2, row.y + row.height / 2);
  const room = field(stage, 'Detail');
  const type = async (box, value) => {
    await box.click();
    await page.waitForTimeout(350);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(value, { delay: 15 });
    await page.waitForTimeout(250);
    assert.equal(await box.inputValue(), value);
  };
  await type(room, 'Gallery');
  await get('[data-device=iphone]').click();
  await wait();
  assert.equal(await view.getAttribute('data-screen'), '360x720');
  assert.equal(await room.inputValue(), 'Gallery');
  await name.waitFor();
  await button(stage, 'Save').click();
  await assign.waitFor();
  await secondRow.waitFor({ state: 'hidden' });
  assert.match(await stage.ariaSnapshot(), /Detail, Gallery/);
  await button(stage, 'Close').click();
  await button(stage, first + ' Gallery').waitFor();
  await secondRow.click();
  await assign.waitFor();
  assert.match(await stage.ariaSnapshot(), /Detail, Auditorium/);
  await firstRow.waitFor({ state: 'hidden' });
  await get('[data-device=ipad]').click();
  await wait();
  await firstRow.waitFor();
  await beside(assign);
  await type(field(stage, 'Search'), 'missing');
  await assign.waitFor({ state: 'hidden' });
  assert.match(await stage.ariaSnapshot(), /No matches/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Select a record|Nadia|Alexandra/);
  await button(stage, 'Clear search').click();
  await secondRow.waitFor();
  await get('[data-mode-set=design]').click();
  assert.equal((await doc()).selected, side.selected);
  assert.deepEqual((await doc()).tables, side.tables);
  // A launch directly from the detail or form editor starts at the
  // list, but closing Preview leaves the edited screen selected.
  await get('[data-page="1"]:visible').click();
  assert.equal(await layout.inputValue(), 'beside');
  await layout.selectOption('single');
  await get('[data-page="0"]:visible').click();
  assert.equal(await layout.inputValue(), 'single');
  await button(page, 'Preview list on iPad').click();
  await secondRow.click();
  await assign.waitFor();
  await firstRow.waitFor({ state: 'hidden' });
  await get('[data-mode-set=design]').click();
  await layout.selectOption('beside');
  // Grouping a previously configured list into an Aura layout must keep
  // its adaptive link and allow the same edit journey.
  const layer = id => get('[data-select="' + id + '"]');
  const list = side.layers[0].children[0].id;
  await layer(list).click();
  await get('[data-do=library]').click();
  await get('[data-add="layout"]').click();
  const group = (await doc()).selected;
  await layer(list).dragTo(layer(group));
  assert.equal((await doc()).layers[0].children.find(x => x.id === group).children[0].id, list);
  await get('[data-page="0"]:visible').click();
  assert.equal(await layout.inputValue(), 'beside');
  await button(page, 'Preview list on iPad').click();
  await secondRow.click();
  await wait();
  await firstRow.waitFor();
  await beside(assign);
  await get('[data-mode-set=design]').click();
  await layer(list).click();
  const state = get('[data-prop=scenario] select');
  if (!await state.isVisible()) await get('details:not([open])').filter({ has: state }).locator('summary').click();
  await state.selectOption('empty');
  await get('[data-mode-set=preview]').click();
  await wait();
  assert.doesNotMatch(await stage.ariaSnapshot(), /Select a record|Assign interpreter|Nadia|Alexandra/);
  assert.match(await stage.ariaSnapshot(), /No /);
});
