// Each phase gets its own Astro process and clean browser profile. Only
// the private PostgreSQL data survives the service and database restarts.
import { dev } from 'astro';
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../shot.mjs';

const phase = process.env.AURA_TEST_PHASE;
const feature = 'volunteer-visits', id = 'visits';
const brief = 'Organise orientation sessions.\nLet the coordinator mark a visit complete.';
const link = '?workspace=local&feature=' + feature + '&design=' + id;

test('workspace browser · ' + phase, { timeout: 90000 }, async t => {
  assert.ok(process.env.AURA_TEST_PG_PORT && ['save', 'reopen'].includes(phase));
  const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  t.after(() => server.stop());
  const origin = 'http://127.0.0.1:' + server.address.port;
  const base = origin + '/sub/path/playground/';
  const key = process.env.AURA_WORKSPACE_AUTHOR_KEY;
  const headers = { 'x-aura-design': '1', origin, authorization: 'Bearer ' + key };
  const url = base + 'workspace/index.json';
  assert.equal((await fetch(url)).status, 403);
  assert.equal((await fetch(url, { headers: { 'x-aura-design': '1', origin } })).status, 401);
  assert.equal((await fetch(url, { headers: { ...headers, origin: 'http://localhost:1' } })).status, 403);
  const result = await fetch(url, { headers });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  const workspace = await result.json();
  assert.deepEqual(workspace.features.map(f => f.id), phase === 'save' ? [] : [feature]);
  const gallery = await (await fetch(base + 'library/index.json')).json();
  assert.equal(gallery.writable, false);
  assert.equal(gallery.workspace, true);
  assert.ok(!gallery.features.some(f => f.id === feature));
  assert.equal((await fetch(base + 'library/features/' + feature + '/new.json', {
    method: 'PUT', body: '{}', headers: { ...headers, 'content-type': 'application/json' },
  })).status, 403);

  const { page, instance } = await open({ media: 'reduced-motion' });
  t.after(() => instance.close());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue();
    errors.push('Unexpected external request to ' + url.origin);
    return route.abort();
  });
  page.setDefaultTimeout(10000);
  const find = selector => page.locator(selector);
  const phone = find('[data-playground][data-aura-ready]');
  const doc = async () => JSON.parse(await phone.getAttribute('data-playground'));
  const files = find('[data-open-library]');
  const closed = () => find('[data-library-dialog]').waitFor({ state: 'hidden' });
  page.on('response', response => {
    if (response.url().includes('/workspace/') && response.status() >= 400)
      console.error(response.status(), response.url());
  });
  await page.goto(base + 'index.html' + (phase === 'save' ? '?workspace=local' : link));
  await phone.waitFor({ timeout: 30000 });
  await find('[data-workspace-key]').fill(key);
  await find('[data-workspace-key]').press('Enter');
  if (phase === 'save') {
    await find('[data-new-feature]').waitFor();
    assert.ok(await find('[data-open-sharing]').isHidden());
    assert.equal(await find('[data-feature-picker]').inputValue(), '');
    await find('[data-new-feature]').click();
    const form = find('[data-feature-form]');
    await form.locator('[name=feature]').fill('Volunteer visits');
    await form.locator('[name=purpose]').fill('Track visits');
    await form.locator('[name=brief]').fill(brief);
    assert.ok(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))));
    for (const dismiss of [
      () => form.locator('[data-cancel-feature]').click(),
      () => page.keyboard.press('Escape'),
      () => find('[data-close-library]').click(),
    ]) {
      const prompt = page.waitForEvent('dialog').then(async dialog => {
        const message = dialog.message();
        await dialog.dismiss();
        return message;
      });
      await dismiss();
      assert.match(await prompt, /unfinished feature brief/);
      assert.ok(await form.isVisible());
      assert.equal(await form.locator('[name=brief]').inputValue(), brief);
    }
    await form.locator('[data-create-feature]').click();
    await closed();
    assert.deepEqual((await doc()).layers[0].children, []);
    const dialog = page.getByRole('dialog', { name: 'Build a flow' });
    async function choose(label) {
      await find('[data-do=journey]').click();
      await dialog.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
    }
    const apply = () => dialog.getByRole('button', { name: 'Apply', exact: true }).click();
    await choose('Show a list');
    await dialog.getByRole('button', { name: 'Set up in Data' }).click();
    const data = find('[data-tables-dialog]');
    for (const [name, text] of [['Table name', 'Visits'], ['Name · Row 1', 'Orientation'],
      ['Detail · Row 1', 'Room B'], ['Status · Row 1', 'Open']])
      await data.getByRole('textbox', { name, exact: true }).fill(text);
    await data.locator('[data-apply]').click();
    await choose('Open details');
    await apply();
    await choose('Change a value');
    await dialog.locator('[name=property]').selectOption({ label: 'Status' });
    await dialog.locator('[name=label]').fill('Finish visit');
    await dialog.getByRole('textbox', { name: /Only when it matches/ }).fill('Open');
    await dialog.locator('[name=setValue]').fill('Done');
    await apply();
    await page.keyboard.press('Control+s');
    await find('[data-design-name]').fill('Visits');
    await find('[data-write-design]').click();
    await closed();
    assert.equal(new URL(page.url()).search, link);
    await find('[data-mode-set=preview]').click();
    await find('[data-open-points]').click();
    await find('#pg-point-name').fill('Visit for review');
    await find('[data-add-point] button[type=submit]').click();
    await find('[data-play-point]').first().waitFor();
    await find('[data-close-points]').click();
    await page.keyboard.press('Control+s');
  }
  await find('[data-file-title]:not([data-dirty])').waitFor();
  assert.equal(await find('[data-file-title]').textContent(), 'Visits');
  const design = await doc();
  assert.equal(design.layers.length, 2);
  assert.equal(design.layers[0].children[0].target, design.layers[1].id);
  assert.equal(design.layers[1].children.at(-1).setValue, 'Done');
  assert.ok(Object.values(design.tables[0].rows[0]).includes('Orientation'));
  const saved = await (await fetch(base + 'workspace/' + feature + '/' + id + '.json', { headers })).json();
  assert.equal(saved.document.points[0].name, 'Visit for review');
  assert.deepEqual(saved.findings.filter(f => !f.standalone), []);
  await find('[data-mode-set=design]').click();
  await files.click();
  await find('[data-feature-info] details').waitFor();
  assert.equal(await find('[data-feature-info] details p').textContent(), brief);
  if (phase === 'reopen') {
    await find('[data-design-name]').fill('Alternative');
    await find('[data-copy-design]').click();
    await closed();
    const copy = await (await fetch(base + 'workspace/' + feature + '/alternative.json', { headers })).json();
    assert.equal(copy.source.revision, saved.revision);
    assert.deepEqual(copy.document.layouts, saved.document.layouts);
    const point = saved.document.points[0];
    await page.goto(base + 'index.html' + link + '&point=' + point.id);
    await find('[data-replay-point]').waitFor();
    await phone.waitFor({ timeout: 30000 });
    const replay = await doc();
    assert.equal(replay.preview, true);
    assert.equal(replay.layers[replay.page].id, point.start.page);
    assert.equal(new URL(page.url()).searchParams.get('workspace'), 'local');
    assert.equal(await find('[data-file-title]').textContent(), 'Visits');
  }
  assert.deepEqual(errors, []);
});
