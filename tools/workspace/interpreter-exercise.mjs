// Shared by the cross-screen and two-editor exercises. Start with an unlocked,
// empty workspace and assemble the design through ordinary Playground controls.
import assert from 'node:assert/strict';

const button = (el, name) => el.getByRole('button', { name, exact: true });
const field = (el, name) => el.getByRole('textbox', { name, exact: true });
const check = (el, name) => el.getByRole('checkbox', { name, exact: true });

export async function createAssignments(page) {
  const get = selector => page.locator(selector);
  const doc = async () => JSON.parse(await get('[data-playground][data-aura-ready]').getAttribute('data-playground'));
  await get('[data-new-feature]').click();
  const form = get('[data-feature-form]');
  await form.locator('[name=feature]').fill('Visiting interpreters');
  await form.locator('[name=purpose]').fill('Manage assignments');
  await form.locator('[name=brief]').fill('Show two assignments. Open each interpreter and edit the meeting room.');
  await get('[data-create-feature]').click();
  await get('[data-library-dialog]').waitFor({ state: 'hidden' });
  assert.deepEqual((await doc()).layers[0].children, []);

  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  async function task(label) {
    await get('[data-do=journey]').click();
    await flow.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
  }
  await task('Show a list');
  await button(flow, 'Set up in Data').click();
  const grid = get('[data-tables-dialog]');
  await field(grid, 'Table name').fill('Assignment queue');
  await button(grid, 'Add row').click();
  for (const [row, who, room] of [[1, 'Nia Ellis', 'West 4'], [2, 'Leo Hart', 'East 7']]) {
    await field(grid, 'Name · Row ' + row).fill(who);
    await field(grid, 'Detail · Row ' + row).fill(room);
    await field(grid, 'Status · Row ' + row).fill('Assignment confirmed');
  }
  await grid.locator('[data-apply]').click();
  await button(page, 'Expand all').click();
  const heading = field(page, 'Heading above results');
  await heading.fill('Assignment queue');
  await heading.press('Tab');
  await task('Open details');
  await field(flow, 'Screen name').fill('Assignment details');
  await button(flow, 'Apply').click();
  await task('Edit a record');
  await field(flow, 'Button label').fill('Edit assignment');
  await field(flow, 'Success message').fill('Assignment saved');
  await check(flow, 'Detail').check();
  await button(flow, 'Apply').click();
  const before = await doc();
  assert.equal(before.layers.length, 3);
  await page.keyboard.press('Control+s');
  await get('[data-design-name]').fill('Assignments');
  await get('[data-write-design]').click();
  const clean = get('[data-file-title]:not([data-dirty])');
  await clean.waitFor();
  return before;
}
