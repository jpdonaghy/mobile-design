// Run after npm run gallery && npm run build. Chrome uses the gallery's
// fixed December persona, so the calendar and request data are reproducible.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'astro';
import { open } from './shot.mjs';
import { exercises } from '../site/lib/playground/exercises.ts';
import { inputs, inputOptions, linkedSources, outsideSource } from '../site/lib/playground/compositions.ts';
import { checkDesign, reviewConnections, routes } from '../site/lib/playground/checks.ts';
import { serialize, validate } from '../site/lib/playground/document.ts';
import { flowColumns } from '../site/lib/playground/flow.ts';
import { recommend } from '../site/lib/playground/workspace.ts';
import { placement } from '../site/lib/playground/canvas.ts';
import { example, withDuo } from '../site/lib/playground/examples.ts';
import { payExample } from '../site/lib/playground/pay.ts';
import { components, fixedRailFields, layer } from '../site/lib/playground/catalog.ts';
import {
  accepts,
  bindingOptions,
  bindingTable,
  canInsert,
  duplicate,
  entries,
  initial,
  move,
  orient,
  reconcile,
} from '../site/lib/playground/model.ts';

const find = (doc, id) => entries(doc.layers).find(({ item }) => item.id === id);

test('the document can be rearranged without recursive cards, repeats or invalid chrome', () => {
  const doc = initial();
  assert.equal(
    accepts(find(doc, 'summary'), layer('layout', 'container', {}, [layer('card', 'nested')])),
    false,
  );
  assert.equal(accepts(find(doc, 'key-row'), layer('layout', 'repeat', { repeat: 'policies' })), false);
  assert.equal(canInsert(doc, find(doc, 'note'), find(doc, 'start-field').item), false);
  for (const args of [
    ['legend', 'key-row', 0],
    ['heading', 'balances', 0],
    ['top', 'balances', 2],
    ['dates-next', 'confirm-footer', 0],
    ['start', 'confirm', 2],
    ['summary', 'summary', 0],
  ])
    assert.equal(move(doc, ...args), undefined);
  const moved = move(doc, 'summary', 'balances', 1);
  assert.equal(find(moved, 'kind-fact').parents[0].id, 'balances');
  assert.equal(find(doc, 'kind-fact').parents[0].id, 'request');
});

test('copies keep shared data but follow their own range picker, and each write has a distinct target', () => {
  const doc = initial();
  const picker = find(doc, 'history').item;
  const timeline = find(doc, 'requests').item;
  let serial = 0;
  const copy = duplicate(layer('layout', 'group', {}, [picker, timeline]), () => String(++serial));
  assert.notEqual(copy.children[0].id, picker.id);
  assert.equal(copy.children[1].range, copy.children[0].id);
  assert.equal(copy.children[1].source, timeline.source);
  assert.equal(duplicate(timeline, () => String(++serial)).range, picker.id);
  const submit = find(doc, 'submit');
  assert.deepEqual(
    bindingOptions(submit, 'text', doc, 'writeStatus').map((f) => f.id),
    ['status'],
  );
  const moved = move(doc, picker.id, 'dates', 0);
  assert.equal(find(reconcile(moved), 'requests').item.range, '');
  const totals = doc.tables[0].fields[1];
  totals.type = 'text';
  reconcile(doc);
  assert.equal(find(doc, 'distribution').item.weight, '');
  assert.equal(find(doc, 'hours').item.column, totals.id);
});

// Follow the same disclosures as an author. This cannot reveal a field
// excluded by a component rule, an unavailable binding or a hidden layer.
async function revealSetting(page, key) {
  const closed = page.locator('[data-form]:visible details:not([open])').filter({
    has: page.locator('[data-prop="' + key + '"]:not([hidden])'),
  });
  if (await closed.count()) await closed.locator('summary').click();
}

async function playground(t) {
  const server = await preview({
    outDir: process.env.PLAYGROUND_BUILD ?? './dist',
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'silent',
  });
  t.after(() => server.stop());
  const { page, instance } = await open({ w: 1440, h: 900, dpr: 1, media: 'reduced-motion' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('EXCEPTION CAUGHT')) errors.push(m.text());
  });
  t.after(async () => {
    await instance.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5500);
  await page.goto(
    'http://127.0.0.1:' + server.port + '/sub/path/playground/index.html?motion=reduced&backdrop=moon-jelly',
  );
  // The rounded phone leaves a few corner pixels of the moving gallery
  // canvas in its bounding box. Keep the entire device comparison exact.
  await page.addStyleTag({ content: '.demo-dust { visibility: hidden !important; }' });
  const phone = page.locator('[data-playground][data-aura-ready]');
  await phone.waitFor({ timeout: 15000 });
  const doc = async () => JSON.parse(await phone.getAttribute('data-playground'));
  const click = async (x, y) => {
    const box = await phone.boundingBox();
    await page.mouse.click(box.x + (x * box.width) / 360, box.y + (y * box.height) / 720);
    await page.waitForTimeout(340);
  };
  const frame = async () => {
    await page.waitForTimeout(460);
    // Leave the surrounding glass and the moving artwork outside the crop.
    const { x, y, width, height } = await phone.boundingBox();
    return page.screenshot({
      clip: { x: Math.round(x) + 2, y: Math.round(y) + 48, width: width - 4, height: height - 96 },
    });
  };
  const mode = async (name) => {
    await page.locator('[data-mode-set="' + name + '"]').click();
    await page.waitForTimeout(300);
  };
  const row = (id) => page.locator('[data-select="' + id + '"]');
  const action = (name) => page.locator('[data-do="' + name + '"]');
  const screen = (index) => page.locator('[data-page="' + index + '"]:visible').click();
  return { page, phone, doc, click, frame, mode, row, action, screen };
}

test('only the selected inspector mounts, while studio, keyboard edits and guide disclosures survive', async (t) => {
  const { page, row, action, doc } = await playground(t);
  const inspector = page.locator('[data-inspector]');
  const active = async (type) => {
    assert.deepEqual(
      await inspector.locator('[data-form],[data-guide]').evaluateAll((els) =>
        els.map((el) => el.dataset.form ?? el.dataset.guide),
      ),
      [type, type],
    );
  };
  await active('layout');
  // The timeline hasn't had a form or a guide mounted yet.
  await action('studio').click();
  const states = page.locator('[data-inspect=requests]');
  assert.ok((await states.locator('option').allTextContents()).includes('Empty'));
  await action('studio-close').click();
  await row('history').press('Enter');
  await active('range-picker');
  const guide = inspector.locator('[data-guide] details');
  await guide.locator('summary').press('Enter');
  const slider = inspector.getByRole('slider', { name: 'Months before', exact: true });
  const before = Number(await slider.inputValue());
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(), String(before + 3));
  assert.ok(await slider.evaluate((el) => el.matches(':focus')));
  const text = inspector.locator('[data-prop=label] input');
  await text.fill('This week');
  await text.press('ArrowLeft');
  await text.press('X');
  assert.equal(await text.inputValue(), 'This weeXk');
  assert.ok(await text.evaluate((el) => el.matches(':focus')));
  await row('requests').press('Enter');
  await active('timeline');
  assert.equal(await guide.evaluate((el) => el.open), false);
  await row('history').press('Enter');
  await active('range-picker');
  assert.ok(await guide.evaluate((el) => el.open));
  assert.equal(await text.inputValue(), 'This weeXk');
  assert.equal(find(await doc(), 'history').item.from, before + 3);
  await action('undo').click();
  assert.equal(await text.inputValue(), 'Today');
  await action('redo').click();
  assert.equal(await text.inputValue(), 'This weeXk');
});

test('layer settings are one keyboard action away and mobile Preview keeps its toolbar in frame', async (t) => {
  const { page, action, row, doc } = await playground(t);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('[data-study]').selectOption('expenses');
  const current = row('send');
  const field = page.locator('[data-form] [data-prop=label] input');
  const edit = page.getByRole('button', { name: 'Edit layer settings' });
  const focused = async (locator) => assert.ok(await locator.evaluate(el => el === document.activeElement));
  await current.press('Enter');
  assert.ok(await field.isVisible());
  assert.equal(await page.locator('[data-subject-name]').innerText(), await field.inputValue());
  const conditions = page.locator('[data-section=Data] .pg-condition');
  assert.deepEqual(await conditions.evaluateAll(groups => groups.map(group =>
    [...group.querySelectorAll('[data-prop]')].map(p => p.dataset.prop))), [
    ['where', 'operator', 'matches'], ['andWhere', 'andOperator', 'andMatches'],
  ]);
  await current.press('Tab');
  await focused(edit);
  await page.keyboard.press('Shift+Tab');
  await focused(current);
  await current.press('F2');
  await focused(field);
  await field.fill('Send for approval');
  await field.press('F2');
  await focused(current);
  assert.equal(find(await doc(), 'send').item.label, 'Send for approval');
  assert.equal(await page.locator('[data-subject-name]').innerText(), 'Send for approval');
  await page.getByRole('button', { name: 'Expand all' }).click();
  await page.getByRole('button', { name: 'Collapse all' }).click();
  assert.ok(await field.isHidden());
  await page.setViewportSize({ width: 390, height: 844 });
  const clearOfMasthead = async (previous, panel) => assert.ok(await page.evaluate(([before, after]) => {
    const bounds = selector => document.querySelector(selector).getBoundingClientRect();
    return bounds(before).bottom <= 1 && bounds(after).top >= bounds('.gc-masthead').bottom - 1;
  }, [previous, panel]), panel + ' starts below the masthead without another panel underneath');
  await edit.click();
  await focused(field);
  await clearOfMasthead('.pg-stage', '.pg-right');
  await action('jump-layer').click();
  await focused(current);
  await clearOfMasthead('.pg-right', '.pg-left');
  await edit.click();
  await action('jump-preview').click();
  await focused(page.locator('[data-mode-set=design]'));
  assert.equal(await page.locator('[data-mode-set=preview]').getAttribute('aria-pressed'), 'true');
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() =>
      ['.pg-tools', '.pg-device', '.pg-options', '[data-playground]'].every(selector => {
        const { left, right } = document.querySelector(selector).getBoundingClientRect();
        return left >= 0 && right <= innerWidth;
      })), 'Phone and controls fit at ' + width);
  }
});

test('Start opens the request from Design and Original while the row face stays editable', async (t) => {
  const { page, phone, doc, click, frame, mode, action, screen } = await playground(t);
  await page.waitForTimeout(400);
  await click(112, 575);
  assert.equal((await doc()).selected, 'start');
  assert.equal((await doc()).preview, false);
  assert.ok(await action('launch').isVisible());
  // The face must not scroll the adjacent action out from under the pointer.
  await click(302, 575);
  assert.equal((await doc()).preview, true);
  assert.equal((await doc()).page, 1);
  const request = await frame();
  await click(145, 264);
  assert.ok(!(await frame()).equals(request), 'the live calendar should open');
  await mode('design');
  assert.equal((await doc()).selected, 'start');
  assert.equal((await doc()).page, 0);
  assert.ok(await action('undo').isDisabled());
  await action('launch').click();
  assert.ok((await frame()).equals(request));
  await click(316, 90);
  assert.ok(!(await frame()).equals(request), 'Close should reveal balances');
  await mode('design');
  await screen(1);
  await click(316, 90);
  assert.equal((await doc()).page, 0, 'Close in Design returns to the first screen');
  await mode('original');
  await click(302, 575);
  assert.equal(await phone.getAttribute('data-scene'), 'time-off-request');
  assert.ok((await frame()).equals(request), 'Original opens the registered request screen');
  await page.keyboard.press('Escape');
  assert.equal((await doc()).page, 0);
  assert.equal((await doc()).preview, false);
  await page.goto(page.url() + '&preview=request');
  await phone.waitFor();
  assert.ok((await frame()).equals(request), 'the request link opens directly in Preview');
});

test('rebuild the confirmation card, reuse it independently and assemble fields in an empty request', async (t) => {
  const { page, phone, doc, click, frame, mode, row, action, screen } = await playground(t);
  const inspector = page.locator('[data-form]:visible');
  const prop = (key) => inspector.locator('[data-prop="' + key + '"]');
  const add = async (type) => {
    await action('inside').click();
    await page.locator('[data-add="' + type + '"]').click();
  };
  const select = async () => {
    const d = await doc();
    return find(d, d.selected).item;
  };
  await page.waitForTimeout(400);
  // The rail must remeasure on the live text-size switch, just as on a fresh mount.
  await screen(0);
  await page.locator('[data-scale="1.5"]').click();
  const large = await frame();
  await screen(1);
  await page.waitForTimeout(220);
  await screen(0);
  assert.ok((await frame()).equals(large), 'the rail must adapt as soon as text scale changes');
  await page.locator('[data-scale="1"]').click();
  await page.waitForTimeout(300);
  await click(75, 330);
  assert.equal((await select()).id, 'name');
  await row('legend').click();
  const before = await frame();
  await action('edit-table').click();
  await page.locator('[data-cell="0-1"]').fill('35');
  await page.locator('[data-apply]').click();
  assert.equal((await doc()).tables[0].rows[0].balance, '35');
  assert.ok(!(await frame()).equals(before));
  await action('undo').click();
  assert.equal((await doc()).tables[0].rows[0].balance, '96');
  await row('hours').dragTo(row('name'), { targetPosition: { x: 65, y: 5 } });
  assert.equal(find(await doc(), 'hours').index, 1);
  await action('undo').click();
  await action('redo').click();
  assert.equal(find(await doc(), 'hours').index, 1);
  await action('undo').click();
  await screen(1);
  await row('confirm').click();
  await row('summary').click();
  const original = await select();
  await action('focus').click();
  assert.equal((await doc()).focus, 'summary');
  await mode('preview');
  const proof = await frame();
  await mode('design');
  await action('back').click();
  await action('remove').click();
  assert.equal((await select()).id, 'confirm');
  await add('card');
  const card = (await select()).id;
  await revealSetting(page, 'label');
  await prop('label').locator('input').fill(original.label);
  await revealSetting(page, 'gap');
  await prop('gap').locator('[data-choice]').selectOption('none');
  for (const part of original.children) {
    await row(card).click();
    await action('inside').click();
    assert.ok(await page.locator('[data-add=card]').isHidden());
    await page.locator('[data-add=definition-row]').click();
    await revealSetting(page, 'label');
    await prop('label').locator('input').fill(part.label);
    await revealSetting(page, 'bind');
    await prop('bind').locator('[data-choice]').selectOption(part.bind);
  }
  await row(card).click();
  await action('focus').click();
  await mode('preview');
  assert.ok((await frame()).equals(proof), 'a rebuilt card should match all four original rows');
  await mode('design');
  await action('save').click();
  await action('back').click();
  await screen(0);
  await action('library').click();
  await page.locator('[data-saved-index="0"]').click();
  const copy = await select();
  assert.equal(copy.children.length, 4);
  assert.notEqual(copy.children[0].id, find(await doc(), card).item.children[0].id);
  await revealSetting(page, 'label');
  await prop('label').locator('input').fill('Copy');
  assert.equal(find(await doc(), card).item.label, original.label);
  await action('blank').click();
  assert.deepEqual(
    (await doc()).layers[0].children.map((n) => n.type),
    ['top-nav', 'nav-pill'],
  );
  await add('layout');
  await revealSetting(page, 'direction');
  await prop('direction').locator('[data-value=row]').click();
  assert.deepEqual((await doc()).tables, []);
  assert.ok(await prop('repeat').locator('select').isDisabled());
  await add('shape');
  await revealSetting(page, 'shape');
  await prop('shape').locator('[data-value=bar]').click();
  const bar = (await doc()).layers[0].children[1];
  assert.equal(bar.weight, '');
  assert.equal(bar.children[0].shape, 'bar');
  await screen(1);
  assert.ok(await action('remove').isDisabled());
  await action('inside').click();
  await page.locator('[data-field=from]').click();
  assert.equal((await select()).children[0].key, 'from');
  await row('steps').click();
  await action('inside').click();
  assert.equal(find(await doc(), 'steps').item.children.length, 4);
  await action('inside').click();
  assert.ok(await page.locator('[data-field=from]').isDisabled());
  await page.locator('[data-field=kind]').click();
  assert.equal((await select()).children[0].type, 'select-field');
  await action('reset').click();
  assert.deepEqual((await doc()).layers, initial().layers);
  assert.equal(await page.locator('[data-aura-surface]').count(), 1);
  assert.equal(await phone.getAttribute('data-scene'), 'playground');
});

async function paste(cell, tsv) {
  await cell.evaluate((target, text) => {
    const cells = new DataTransfer();
    cells.setData('text/plain', text);
    target.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: cells, bubbles: true, cancelable: true }),
    );
  }, tsv);
}

// Use the starter as the recipe, never as input to the renderer. Every write
// goes through an exposed control. An unavailable part or property fails here,
// even if the hard-coded starter could still produce the right picture.
async function assemble({ doc, row, action, page, screen }) {
  // Larger documents keep inactive screens out of the canvas. Read every
  // page through navigation so neither side can silently compare empty shells.
  async function allScreens() {
    // Read the source layers, including the controls that the saved
    // participant cannot use. Switch each screen back through the Inspector.
    const sources = (await doc()).layers;
    if (sources.some((p) => p.samplePoint)) {
      for (const [index, p] of sources.entries()) {
        if (!p.samplePoint) continue;
        await screen(index);
        await page.locator('[data-screen-sample] summary').click();
        await page.locator('[data-sample-point]').selectOption('');
      }
      await screen(0);
    }
    const { layers } = await doc();
    if (layers[0].type === 'board') {
      for (const [index, root] of layers.entries()) {
        if (root.children.length) continue;
        await screen(index);
        layers[index] = (await doc()).layers[index];
      }
      await screen(0);
    }
    return layers;
  }
  const recipe = await allScreens();
  const { tables } = await doc();
  const split = recipe[0].type === 'split';
  const multi = split || recipe[0].type === 'board';
  if (!multi)
    assert.deepEqual(
      tables.map((t) => t.rows.length),
      [5, 7],
    );
  await action('blank').click();
  assert.deepEqual((await doc()).tables, []);
  // Field IDs are local to a table. Rebuilding a multi-source design must
  // preserve bindings even when tables both have a "name" or "hours".
  const fieldSources = new Map();
  for (const entry of entries(recipe))
    for (const { key, binding } of components[entry.item.type].props) {
      if (!binding || ['table', 'record'].includes(binding)) continue;
      const table = bindingTable(entry, binding, { layers: recipe, tables }, key);
      if (table) fieldSources.set(entry.item.id + '/' + key, table.id);
    }
  const dataIds = new Map(),
    layerIds = new Map();
  if (multi) {
    const start = await doc();
    assert.deepEqual(start.layers, [split ? layer('split', 'duo') : layer('board', 'main')]);
    layerIds.set(recipe[0].id, start.layers[0].id);
    for (const pageRoot of recipe.slice(1)) {
      await page
        .locator('[data-new-page]')
        .selectOption(
          pageRoot.type === 'modal' && pageRoot.children[0].children.length === 1
            ? 'record-form'
            : pageRoot.type,
        );
      layerIds.set(pageRoot.id, (await doc()).selected);
    }
  }
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  const press = (name) => dialog.getByRole('button', { name, exact: true }).click();
  for (const t of tables) {
    await press('New table');
    dataIds.set(t.id, await dialog.locator('[data-table][aria-pressed=true]').getAttribute('data-table'));
    await dialog.locator('[data-table-name]').fill(t.name);
    for (const f of t.fields) {
      await press('Add field');
      const name = dialog.locator('[data-field-name]').last();
      dataIds.set(t.id + '/' + f.id, await name.getAttribute('data-field-name'));
      await name.fill(f.name);
      await dialog.getByRole('combobox', { name: /^Field \d+ type$/ }).last().selectOption(f.type);
      if (f.defaultValue) {
        const initial = dialog.getByRole('textbox', { name: 'New row default for ' + f.name, exact: true });
        await initial.fill(f.defaultValue);
      }
      if (f.fact) await dialog.locator('[data-column-source]').last().selectOption(f.fact);
    }
    if (multi) {
      await press('Add row');
      await paste(
        dialog.locator('[data-cell="0-0"]'),
        t.rows.map((r) => t.fields.map((f) => r[f.id]).join('\t')).join('\n'),
      );
    } else
      for (const [i, record] of t.rows.entries()) {
        await press('Add row');
        for (const [j, f] of t.fields.entries())
          await dialog.locator('[data-cell="' + i + '-' + j + '"]').fill(record[f.id]);
      }
  }
  await dialog.locator('[data-apply]').click();
  const tableContent = (tables) =>
    tables.map(({ name, fields, rows }) => ({
      name,
      columns: fields.map(({ name, type, defaultValue }) => [name, type, defaultValue]),
      values: rows.map((row) => fields.map((f) => row[f.id])),
    }));
  assert.deepEqual(tableContent((await doc()).tables), tableContent(tables));
  function resolve(binding, value, id, key) {
    if (binding === 'record') return value;
    const table = fieldSources.get(id + '/' + key);
    if (table) return dataIds.get(table + '/' + value) ?? value;
    return (
      ([
        'rail',
        'segments',
        'range',
        'destination',
        'under',
        'next-state',
        'template',
        'input',
        'answer',
        'condition',
      ].includes(binding)
        ? layerIds
        : dataIds
      ).get(value) ?? value
    );
  }
  const connect = [];
  async function build(target, id) {
    layerIds.set(target.id, id);
    await row(id).click();
    const current = find(await doc(), id).item;
    // Older documents can contain both fixed captions and a table binding.
    // Enter the fixed choices while they are still visible, then bind the rail.
    const settings = Object.entries(target);
    if (target.type === 'sequence-rail' && target.source)
      settings.sort(([a], [b]) => Number(fixedRailFields.includes(b)) - Number(fixedRailFields.includes(a)));
    for (const [key, value] of settings) {
      if (key === 'id' || key === 'children' || current[key] === value) continue;
      if (key === 'reviewed') continue; // Connected sources supply their reviewed revision.
      if (key === 'operation') {
        await page.locator('[data-domain]').click();
        await page.locator('[data-domain-sources]').selectOption(value);
        await page.locator('[data-domain-connect]').click();
        continue;
      }
      await revealSetting(page, key);
      const prop = page.locator('[data-form]:visible [data-prop="' + key + '"]');
      assert.ok(await prop.isVisible(), 'Missing inspector control for ' + target.id + '.' + key);
      const binding = prop.locator('select[data-bind]');
      // Cross-screen cards and their inputs may be authored before the source.
      if (
        key === 'nextState' ||
        (['answer', 'showIf', 'template', 'input'].includes(key) && !layerIds.has(value))
      ) {
        connect.push({ id, key, value });
        continue;
      }
      if (await binding.count())
        await binding.selectOption(resolve(await binding.getAttribute('data-bind'), value, target.id, key));
      else if (await prop.locator('[data-choice]').count())
        await prop.locator('[data-choice]').selectOption(value);
      else if (typeof value === 'number') {
        const range = prop.locator('input');
        await range.press('Home');
        for (let i = 0; i < value; i++) await range.press('ArrowRight');
      } else if (typeof value === 'boolean') await prop.locator('input').setChecked(value);
      else if (await prop.locator('input').count()) await prop.locator('input').fill(String(value));
      else await prop.locator('[data-value="' + value + '"]').click();
    }
    // Create the route before wiring conditional middle steps.
    if (target.type === 'steps') {
      for (let i = current.children.length; i < target.children.length; i++) {
        await row(id).click();
        await action('inside').click();
      }
    }
    const existing = [...((target.type === 'steps' ? find(await doc(), id).item : current).children ?? [])];
    for (const child of target.children ?? []) {
      const slot = existing.findIndex((n) => n.type === child.type);
      if (slot >= 0) {
        await build(child, existing.splice(slot, 1)[0].id);
        continue;
      }
      await row(id).click();
      await action('inside').click();
      if (child.type === 'field-shell')
        await page.locator('[data-field="' + child.children[0].key + '"]').click();
      else if (child.type !== 'step') await page.locator('[data-add="' + child.type + '"]').click();
      await build(child, (await doc()).selected);
    }
  }
  // Form answers and named inputs are available to later screens as
  // soon as their definitions exist. Keep the visible page order intact.
  const order = [...recipe.entries()];
  if (multi) order.sort(([, a], [, b]) => Number(b.type === 'modal') - Number(a.type === 'modal'));
  for (const [index, root] of order) {
    if (!split) await screen(index);
    await build(root, layerIds.get(root.id) ?? root.id);
  }
  for (const { id, key, value } of connect) {
    const layers = await allScreens();
    const root = find({ layers }, id).parents[0];
    await screen(layers.indexOf(root));
    await row(id).click();
    await revealSetting(page, key);
    await page
      .locator('[data-form]:visible [data-prop="' + key + '"] [data-bind]')
      .selectOption(layerIds.get(value));
  }
  if (!split) await screen(0);
  const rebuilt = await allScreens();
  const content = (layers) => JSON.parse(JSON.stringify(layers, (k, v) => (k === 'id' ? undefined : v)));
  for (const { item } of entries(recipe)) {
    for (const { key, binding, initial, legacyDefault } of components[item.type].props) {
      // A new layer explicitly stores defaults that older files may omit.
      // Require those exact defaults on the rebuilt layer as well.
      if (legacyDefault && !Object.hasOwn(item, key)) item[key] = initial;
      if (binding && item[key]) item[key] = resolve(binding, item[key], item.id, key);
    }
  }
  assert.deepEqual(content(rebuilt), content(recipe));
  return rebuilt;
}

test('assemble Time Off from empty, then match the gallery through submission', async (t) => {
  const editor = await playground(t);
  const { phone, doc, click, frame, mode, screen, page } = editor;
  const rebuilt = await assemble(editor);
  await mode('original');
  assert.equal(await phone.getAttribute('data-scene'), 'time-off-balances');
  const balances = await frame();
  await mode('preview');
  assert.equal(await phone.getAttribute('data-scene'), 'playground');
  assert.ok((await frame()).equals(balances), 'Balances');
  await click(302, 570); // Start
  async function request() {
    const shots = { dates: await frame() };
    await click(146, 264); // Start date
    await click(88, 404); // Dec 21
    await click(181, 670); // Use date
    await click(168, 669); // Continue
    shots.type = await frame();
    await click(171, 327);
    await click(137, 174); // Vacation
    await click(173, 667);
    shots.duration = await frame();
    await click(173, 665); // Full day
    shots.comment = await frame();
    await click(45, 666); // Skip
    shots.confirm = await frame();
    await click(165, 666); // Submit
    await page.waitForTimeout(800);
    shots.history = await frame();
    return shots;
  }
  const composed = await request();
  assert.equal(new Set(Object.values(composed).map((s) => s.toString('base64'))).size, 6);
  assert.deepEqual((await doc()).layers, rebuilt);
  await mode('design');
  await screen(1);
  await mode('original');
  assert.equal(await phone.getAttribute('data-scene'), 'time-off-request');
  const gallery = await request();
  const differences = Object.keys(composed).filter((name) => !composed[name].equals(gallery[name]));
  assert.deepEqual(differences, [], 'the composed flow should match the gallery at every step');
});

test('a new timeline binds a custom table, previews empty and recovers from schema edits', async (t) => {
  const { page, action, row, doc, frame, mode } = await playground(t);
  await action('blank').click();
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  const press = (name) => dialog.getByRole('button', { name, exact: true }).click();
  await press('Create table');
  await dialog.locator('[data-table-name]').fill('Tour dates');
  for (const [name, type] of [
    ['Show', 'text'],
    ['Opens', 'date'],
    ['Tickets', 'number'],
  ]) {
    await press('Add field');
    await dialog.locator('[data-field-name]').last().fill(name);
    await dialog.getByRole('combobox', { name: /^Field \d+ type$/ }).last().selectOption(type);
  }
  await press('Add row');
  await dialog.locator('[data-cell="0-0"]').evaluate((cell) => {
    const cells = new DataTransfer();
    cells.setData('text/plain', 'Oslo\t2027-02-29\t27\nMadrid\t2027-02-28\t45');
    cell.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: cells, bubbles: true, cancelable: true }),
    );
  });
  const apply = dialog.locator('[data-apply]');
  assert.ok(await apply.isDisabled(), 'reject a nonexistent day');
  await dialog.locator('[data-cell="0-1"]').fill('2027-02-28');
  await apply.click();
  const [table] = (await doc()).tables;
  const [title, date, count] = table.fields.map((f) => f.id);
  assert.equal(table.rows[1][title], 'Madrid');
  const add = async (type) => {
    await action('inside').click();
    await page.locator('[data-add="' + type + '"]').click();
    return (await doc()).selected;
  };
  const link = (key) => page.locator('[data-form]:visible [data-prop="' + key + '"] select');
  const timeline = await add('timeline');
  await mode('preview');
  const emptyFrame = await frame();
  await mode('design');
  await revealSetting(page, 'source');
  await link('source').selectOption(table.id);
  assert.deepEqual(await link('date').locator('option').allTextContents(), ['Choose a date field', 'Opens']);
  await link('date').selectOption(date);
  const entry = await add('timeline-entry');
  await mode('preview');
  assert.ok((await frame()).equals(emptyFrame), 'a table and date alone cannot create an entry title');
  await mode('design');
  const titleId = await add('entry-title');
  await link('column').selectOption(title);
  await row(entry).click();
  await action('inside').click();
  assert.ok(await page.locator('[data-add=entry-title]').isHidden());
  await page.locator('[data-add=entry-value]').click();
  await link('column').selectOption(count);
  await row(timeline).click();
  const filled = await frame();
  assert.ok(!(await frame()).equals(emptyFrame));
  const state = page.locator('[data-guide=timeline] [data-state-preview]');
  await state.selectOption('empty');
  assert.ok(!(await frame()).equals(filled));
  await mode('preview');
  assert.equal((await doc()).state, '');
  assert.ok(!(await frame()).equals(emptyFrame), 'the empty inspection state never replaces the records');
  await mode('design');
  await action('edit-table').click();
  await dialog.locator('[data-cell="0-0"]').focus();
  assert.match(await dialog.locator('[data-impact]').textContent(), /Title/);
  await dialog.locator('[data-field-name]').first().fill('City');
  await apply.click();
  await row(titleId).click();
  assert.equal(await link('column').inputValue(), title);
  assert.equal(await link('column').locator('option:checked').textContent(), 'City');
  await action('edit-table').click();
  await press('Remove field 1');
  assert.match(await dialog.locator('[data-message]').textContent(), /disconnect 1 binding/);
  await apply.click();
  assert.equal(await link('column').inputValue(), '');
  await mode('preview');
  assert.ok(
    (await frame()).equals(emptyFrame),
    'deleting a field cannot substitute the next column or gallery history',
  );
  await mode('design');
  await action('undo').click();
  assert.equal(await link('column').inputValue(), title);
  await action('edit-table').click();
  await press('Delete table');
  await apply.click();
  assert.equal(find(await doc(), timeline).item.source, '');
  assert.equal(find(await doc(), titleId).item.column, '');
  await action('undo').click();
  assert.equal(find(await doc(), timeline).item.source, table.id);
  assert.equal(find(await doc(), titleId).item.column, title);
});

// Exercise the real hit targets in each scene. Move the mouse off the phone
// before comparing so a hover highlight cannot mask the state being tested.
async function exercise(editor, study, index) {
  const { page, phone, click } = editor;
  const frames = {};
  async function capture(name) {
    await page.mouse.move(480, 420);
    await page.waitForTimeout(435);
    frames[name] = await phone.screenshot();
  }
  async function scroll() {
    await page.mouse.move(726, 480);
    await page.mouse.wheel(0, 1200);
    // Leave time for the platform scroll thumb to fade before comparing the entire phone.
    await page.waitForTimeout(1650);
  }
  await capture('opening');
  if (index === 0) {
    if (study === 'schedule') {
      await click(270, 258);
      await capture('unscheduled');
      await click(304, 174);
      await capture('next week off');
      await click(84, 258);
      await capture('next week');
      const box = await phone.boundingBox();
      await page.mouse.move(box.x + 245, box.y + 165);
      await page.mouse.wheel(600, 0);
      await page.waitForTimeout(600);
      await capture('two weeks ahead');
    } else {
      await click(262, 387);
      await capture('exceptions');
      await click(49, 174);
      await capture('no exceptions');
      await click(93, 387);
      await capture('previous period');
      await scroll();
      await capture('folded rail');
    }
  } else if (study === 'timecard' && index === 2) {
    await click(180, 669);
    await capture('out punch');
    await page.waitForTimeout(5600);
    await capture('after toast');
    assert.ok(!frames['out punch'].equals(frames['after toast']), 'the confirmation toast clears');
    assert.ok(!frames.opening.equals(frames['after toast']), 'the out time remains after the toast');
  } else if (study === 'timecard' && index === 3) {
    await click(180, 672);
    await capture('unanswered');
    await click(86, 395);
    await click(85, 552);
    await capture('two answers');
    await scroll();
    await click(95, 265);
    await click(250, 410);
    await click(95, 545);
    await capture('all answers');
    await click(180, 672);
    await capture('approved');
    await click(282, 663);
    await capture('reversed');
    await click(282, 663);
    await capture('reopened');
    await click(316, 96);
    await capture('closed');
    assert.ok(frames.reopened.equals(frames.opening), 'reopening after reversal starts unanswered');
    assert.ok(frames.closed.equals(frames.reversed), 'Close without approval returns to the pending state');
  } else {
    await scroll();
    await capture('below fold');
  }
  if (index === 0)
    assert.equal(
      new Set(Object.values(frames).map((s) => s.toString('base64'))).size,
      Object.keys(frames).length,
    );
  return frames;
}

for (const [study, counts] of [
  ['schedule', [4, 20]],
  ['timecard', [4, 27]],
]) {
  test('rebuild ' + study + ' from an empty document and compare every screen', async (t) => {
    const editor = await playground(t);
    const { page, phone, doc, screen, mode } = editor;
    await page.locator('[data-study]').selectOption(study);
    assert.deepEqual(
      (await doc()).tables.map((t) => t.rows.length),
      counts,
    );
    const rebuilt = await assemble(editor);
    const frames = [];
    for (const [i, root] of rebuilt.entries()) {
      await screen(i);
      await mode('preview');
      await page.waitForTimeout(430);
      assert.equal(await phone.getAttribute('data-scene'), 'playground');
      const previewBounds = await phone.boundingBox();
      const rendered = await exercise(editor, study, i);
      await mode('original');
      await page.waitForTimeout(430);
      assert.deepEqual(await phone.boundingBox(), previewBounds, 'switching to Original keeps the device in place');
      const original = await exercise(editor, study, i);
      assert.deepEqual(
        Object.keys(original).filter((k) => !original[k].equals(rendered[k])),
        [],
        study + ' / ' + root.label,
      );
      frames.push(rendered.opening);
      await mode('design');
    }
    assert.equal(new Set(frames.map((f) => f.toString('base64'))).size, rebuilt.length);
  });
}

test('linked rows survive moves and Undo, and switching examples keeps independent edits', async (t) => {
  const { page, doc, action, screen, row } = await playground(t);
  const choose = (name) => page.locator('[data-study]').selectOption(name);
  const dialog = page.locator('[data-tables-dialog]');
  const apply = () => dialog.locator('[data-apply]').click();
  const press = (name) => dialog.getByRole('button', { name, exact: true }).click();
  await choose('schedule');
  await screen(1);
  const sheet = async () => (await doc()).layers[1];
  const n = Number((await sheet()).record);
  await action('edit-table').click();
  await press('Move row ' + n + ' up');
  await apply();
  assert.equal((await sheet()).record, String(n - 1));
  await action('edit-table').click();
  await press('Remove row ' + (n - 1));
  assert.match(await dialog.locator('[data-message]').textContent(), /disconnect 2 bindings/);
  await apply();
  assert.equal((await sheet()).record, '');
  await choose('timecard');
  await row('total').click();
  await action('edit-table').click();
  assert.equal(await dialog.locator('[data-table-name]').inputValue(), 'Punches');
  await dialog.locator('[data-cell="0-2"]').focus();
  assert.match(await dialog.locator('[data-impact]').textContent(), /Big number/);
  await dialog.locator('[data-cancel]').click();
  await choose('schedule');
  assert.equal((await sheet()).record, '');
  await action('undo').click();
  assert.equal((await sheet()).record, String(n - 1));
  await action('undo').click();
  assert.equal((await sheet()).record, String(n));
  await action('remove').click();
  assert.equal(find(await doc(), 'row').item.target, '');
  await action('undo').click();
  assert.equal(find(await doc(), 'row').item.target, 'detail');
});

test('saving a correction has the same effect as editing the bound row, only in Preview', async (t) => {
  const { page, doc, click, action, frame, mode } = await playground(t);
  await page.locator('[data-study]').selectOption('timecard');
  const before = (await doc()).tables;
  async function read() {
    await page.mouse.move(480, 420);
    return frame();
  }
  async function review() {
    const exceptions = await read();
    await click(302, 300);
    const summary = await read();
    await click(280, 667);
    const approval = await read();
    return { exceptions, summary, approval };
  }
  await mode('preview');
  await click(262, 387);
  const original = await read();
  await click(210, 506);
  await click(180, 670);
  await click(180, 620);
  await page.waitForTimeout(5600);
  const saved = await review();
  assert.ok(!saved.exceptions.equals(original));
  assert.ok(!saved.summary.equals(saved.approval));
  await mode('design');
  assert.deepEqual((await doc()).tables, before);
  await mode('preview');
  await click(262, 387);
  assert.ok((await read()).equals(original), 'returning to Design discarded the preview write');
  await mode('design');
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  await dialog.locator('[data-table=events]').click();
  const index = before[1].rows.findIndex((r) => r.status === 'Missing out punch');
  const scheduled = before[1].rows[index].planned;
  await dialog.locator('[data-cell="' + index + '-3"]').fill(scheduled);
  await dialog.locator('[data-cell="' + index + '-4"]').fill('');
  await dialog.locator('[data-apply]').click();
  await mode('preview');
  await click(262, 387);
  const edited = await review();
  for (const name of Object.keys(edited)) assert.ok(edited[name].equals(saved[name]), name);
});

test('rebuild Schedule on Duo from empty, then compare the week and cover with the feature', async (t) => {
  const editor = await playground(t);
  const { page, mode } = editor;
  await page.locator('[data-study]').selectOption('schedule');
  await page.locator('[data-device=duo]').click();
  const duo = page.locator('[data-duo]');
  const doc = async () => JSON.parse(await duo.getAttribute('data-document'));
  await assemble({ ...editor, doc });
  await mode('preview');
  const feature = await page.context().newPage();
  await feature.goto(
    new URL('../features/schedule/index.html?device=duo&inspect=off&motion=reduced', page.url()).href,
  );
  await feature.locator('.sc-detail').waitFor();
  // Give both displays a logical pixel per CSS pixel, with no surrounding
  // shell, artwork or corner clipping in the comparison.
  for (const view of [page, feature]) {
    await view.addStyleTag({
      content: `
    .devices .device-canvas {position:fixed!important;inset:75px auto auto 244px!important;width:914px!important;height:650px!important;z-index:10}
    .devices[data-profile=cover] .device-canvas{width:488px!important;height:700px!important}
    .devices .device-screen{border-radius:0!important}
    .pg-tools,.device-tools {position:fixed!important;inset:800px 100px auto 100px!important;z-index:11}
    `,
    });
    await view.evaluate(() => document.fonts.ready);
  }
  async function capture(view) {
    await view.mouse.move(4, 50);
    await view.waitForTimeout(140);
    return view.locator('.device-screen').screenshot();
  }
  async function compare(name) {
    const [expected, actual] = await Promise.all([feature, page].map(capture));
    if (!expected.equals(actual)) {
      assert.fail('Duo mismatch at ' + name);
    }
  }
  async function press(selector) {
    const f = selector === 'fold';
    await Promise.all([
      feature.locator(f ? '.device-pose' : selector).click(),
      page.locator(f ? '[data-fold]' : selector).click(),
    ]);
  }
  await compare('initial');
  for (const action of ['prev', 'next', 'next']) {
    await press('[data-action=' + action + ']');
    for (let i = 0; i < 7; i++) {
      await press('.sc-list button:nth-child(' + (i + 1) + ')');
      await compare(action + ' day ' + i);
    }
  }
  await press('[data-action=today]');
  await compare('today');
  await press('fold');
  await compare('folded detail');
  await press('[data-action=back]');
  await compare('cover week');
  await press('[data-day="8"]');
  await compare('cover changed day');
  await press('fold');
  await compare('unfolded selection');
  await mode('original');
  assert.ok(await duo.locator('.device-example[data-selected-day="11"]').count());
  await mode('design');
  assert.equal(await duo.locator('.device-example[data-selected-day]').count(), 0);
});

test('responsive Duo paints each moving face at its own size before revealing the live view', async (t) => {
  const { page } = await playground(t);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('index.html?example=time-off&device=duo', page.url()).href);
  await page.locator('[data-playground][data-aura-ready]').waitFor();
  const stage = page.locator('[data-frame] .device-canvas');
  for (const profile of ['cover', 'duo']) {
    // Pause the hinge just short of landing. Flutter can still paint.
    await page.locator('[data-pose]').evaluate((button) => {
      button.click();
      for (const a of document
        .querySelector('[data-frame] .device-motion')
        .getAnimations({ subtree: true })) {
        a.pause();
        a.currentTime = a.effect.getTiming().duration - 2;
      }
    });
    await page.waitForFunction((profile) => {
      const live = document
        .querySelector('[data-playground] flt-glass-pane')
        .shadowRoot.querySelector('canvas');
      const copies = document.querySelectorAll('.device-motion [data-geometry=' + profile + '] .fold-print');
      return (
        live.width > live.height === (profile === 'duo') &&
        copies.length === (profile === 'duo' ? 2 : 1) &&
        [...copies].every((c) => c.width === live.width && c.height === live.height)
      );
    }, profile);
    const matched = await stage.evaluate(async (stage, profile) => {
      // A backing store can resize a frame ahead of its pixels.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 80;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      function sample(source) {
        ctx.clearRect(0, 0, 80, 80);
        ctx.drawImage(source, 0, 0, 80, 80);
        return ctx.getImageData(0, 0, 80, 80).data;
      }
      const live = sample(
        stage.querySelector('[data-playground] flt-glass-pane').shadowRoot.querySelector('canvas'),
      );
      const copies = stage.querySelectorAll('.device-motion [data-geometry=' + profile + '] .fold-print');
      return [...copies].every((copy) => {
        const pixels = sample(copy);
        return pixels.reduce((sum, v, i) => sum + Math.abs(v - live[i]), 0) / pixels.length < 1;
      });
    }, profile);
    assert.ok(matched, profile + ' must already show the new layout');
    await stage.evaluate((stage) =>
      stage
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === 'paused')
        .forEach((a) => a.finish()),
    );
    await stage.locator('.device-motion').waitFor({ state: 'detached' });
  }
});

test('Duo turns keep the selected date through a reversal, cover navigation and reduced motion', async (t) => {
  const { page, mode, row } = await playground(t);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('index.html?example=schedule&device=duo', page.url()).href);
  const duo = page.locator('[data-duo]');
  const fold = page.locator('[data-fold]');
  const animation = duo.locator('.device-motion');
  const selected = () => duo.locator('.sc-list [aria-pressed=true]').getAttribute('data-day');
  await duo.locator('.sc-list').waitFor();
  await duo.locator('[data-day="6"]').click();
  await row('duo-free').click();
  await page.locator('[data-form=empty-state] [data-prop=label] input').fill('Rest day');
  assert.equal(await selected(), '6');
  assert.equal(await duo.locator('.sc-free').textContent(), 'Rest day');
  await mode('preview');
  await duo.locator('[data-day="8"]').click();
  await fold.click();
  await animation.waitFor();
  await page.waitForTimeout(165);
  await fold.click();
  await animation.waitFor({ state: 'detached' });
  assert.equal(await selected(), '8');
  assert.equal(await duo.locator('.device-body[inert]').count(), 0);
  await fold.click();
  await animation.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).searchParams.get('device'), 'cover');
  await duo.locator('[data-action=back]').click();
  assert.equal(await selected(), '8');
  await duo.locator('[data-day="12"]').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fold.click();
  assert.equal(await animation.count(), 0);
  assert.equal(await selected(), '12');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-mode-set=design]').getAttribute('aria-pressed'), 'true');
  await page.goto(new URL('index.html?example=schedule&device=cover', page.url()).href);
  await duo.locator('[data-action=back]').click();
  assert.equal(await selected(), '11');
});

test('select controls reserve the chevron gutter and both devices follow one data edit', async (t) => {
  const { page, row, doc, action } = await playground(t);
  async function checkSelects(scope) {
    const styles = await page.locator(scope + ' select:visible').evaluateAll((selects) =>
      selects.map((el) => {
        const s = getComputedStyle(el);
        return [
          s.appearance,
          s.backgroundImage.includes('svg'),
          parseFloat(s.paddingRight),
          s.backgroundPositionX,
          !!el.closest('.pg-tables, .pg-project'),
        ];
      }),
    );
    assert.ok(styles.length, scope);
    for (const [appearance, svg, gutter, position, compact] of styles) {
      assert.equal(appearance, 'none');
      assert.ok(svg, scope);
      // The regular field reserves 16 px on either side of the 18 px icon.
      // Dense table and toolbar pickers use the 32 px gutter and an 8 px inset.
      assert.equal(gutter, compact ? 32 : 50, scope);
      assert.equal(position, `calc(100% - ${compact ? 8 : 16}px)`, scope);
    }
  }
  await page.locator('[data-study]').selectOption('schedule');
  await row('periods').click();
  await checkSelects('.pg-panel');
  const entries = (await doc()).tables.find((t) => t.id === 'events').rows;
  const index = entries.findIndex((r) => r.day === '2026-12-11');
  assert.ok(index >= 0);
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  await dialog.locator('[data-table=events]').click();
  await checkSelects('[data-tables-dialog]');
  await dialog.locator('[data-cell="' + index + '-1"]').fill('Collection route');
  await dialog.locator('[data-apply]').click();
  await page.locator('[data-device=duo]').click();
  const title = page.locator('[data-duo] .sc-route strong');
  assert.equal(await title.textContent(), 'Collection route');
  assert.match(
    await page.locator('[data-duo] [aria-pressed=true] .sc-job').textContent(),
    /Collection route/,
  );
  await row('duo-range').click();
  await checkSelects('.pg-panel');
  await action('undo').click();
  await page.locator('[data-device=duo]').click();
  assert.equal(await title.textContent(), entries[index].title);
  await page.goto(new URL('../quality/index.html', page.url()).href);
  await checkSelects('.q-tools');
});

async function dragConfirm({ phone, page }, end = 320) {
  const box = await phone.boundingBox();
  const x = (v) => box.x + (v * box.width) / 360,
    y = box.y + (590 * box.height) / 720;
  await page.mouse.move(x(44), y);
  await page.mouse.down();
  await page.mouse.move(x(end), y, { steps: 15 });
  await page.mouse.up();
  await page.mouse.move(425, 435);
  await page.waitForTimeout(570);
}

async function clockFrames(editor, index, version) {
  const { page, click, mode, phone } = editor;
  await mode(version);
  await page.waitForTimeout(525);
  assert.equal(
    await phone.getAttribute('data-scene'),
    version === 'preview' ? 'playground' : index ? 'time-dashboard' : 'clock-shift',
  );
  const frames = {};
  async function capture(key) {
    await page.mouse.move(425, 435);
    await page.waitForTimeout(290);
    frames[key] = await phone.screenshot();
  }
  await capture('opening');
  if (index === 1) {
    for (const [delta, key] of [
      [410, 'periods'],
      [1200, 'days'],
    ]) {
      await page.mouse.move(726, 480);
      await page.mouse.wheel(0, delta);
      await page.mouse.move(425, 435);
      await page.waitForTimeout(1600);
      await capture(key);
    }
    return frames;
  }
  await dragConfirm(editor, 135);
  await capture('short slide');
  assert.ok(frames.opening.equals(frames['short slide']), 'a partial slide must not create a record');
  await dragConfirm(editor);
  await capture('clock in');
  // Wait for the toast to clear the bottom close button.
  await page.waitForTimeout(5200);
  await capture('working');
  await click(312, 475);
  await capture('choose out');
  await click(312, 676);
  await capture('canceled');
  assert.ok(frames.working.equals(frames.canceled), 'cancel returns to the previous state');
  for (const [label, y] of [
    ['meal', 548],
    ['break', 616],
    ['end', 475],
  ]) {
    await click(312, y);
    await capture('choose ' + label);
    await dragConfirm(editor);
    await capture(label);
    if (label !== 'end') {
      await dragConfirm(editor);
      await capture(label + ' return');
    }
  }
  await page.waitForTimeout(5200);
  await capture('total');
  assert.equal(
    new Set(
      ['opening', 'clock in', 'meal', 'meal return', 'break', 'break return', 'total'].map((k) =>
        frames[k].toString('base64'),
      ),
    ).size,
    7,
  );
  return frames;
}

test('rebuild Clock from empty and match all six actions, the shift total and Today', async (t) => {
  const editor = await playground(t);
  const { page, doc, mode, screen } = editor;
  // Capture the entire rectangular Flutter surface. Rounded corners mix
  // pixels from the reactive Prism bezel into otherwise identical frames.
  await page.addStyleTag({ content: '.pg-phone .gc-tile__stage { border-radius: 0 !important; }' });
  await page.locator('[data-study]').selectOption('clock');
  const built = await assemble(editor);
  assert.deepEqual(
    built.map((x) => x.label),
    ['A shift', 'Today'],
  );
  const before = (await doc()).tables;
  for (const i of [0, 1]) {
    await screen(i);
    const rebuilt = await clockFrames(editor, i, 'preview');
    const original = await clockFrames(editor, i, 'original');
    const differences = Object.keys(original).filter((key) => !original[key].equals(rebuilt[key]));
    if (differences.length) {
      const path = await mkdtemp(join(tmpdir(), 'aura-clock-'));
      t.diagnostic('Clock comparison frames in ' + path);
      for (const key of differences) {
        await writeFile(join(path, key + '-original.png'), original[key]);
        await writeFile(join(path, key + '-rebuilt.png'), rebuilt[key]);
      }
    }
    assert.deepEqual(differences, [], built[i].label);
    await mode('design');
    assert.deepEqual((await doc()).tables, before);
  }
});

test('Clock follows edited transitions, a live timer and shared plan fields without changing authored rows', async (t) => {
  const editor = await playground(t);
  const { page, phone, doc, screen, mode, row, action } = editor;
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('index.html?example=clock&backdrop=moon-jelly', page.url()).href);
  await row('actions').waitFor();
  const section = async (y, h) => {
    const box = await phone.boundingBox();
    return page.screenshot({ clip: { x: box.x + 16, y: box.y + y, width: box.width - 32, height: h } });
  };
  const still = async (y, h) => {
    await page.waitForTimeout(550);
    return section(y, h);
  };
  await mode('preview');
  await dragConfirm(editor);
  const working = await still(84, 35);
  const clock = await section(121, 47);
  await page.waitForTimeout(1250);
  assert.ok(!clock.equals(await section(121, 47)), 'seconds advance during preview');
  await mode('design');
  await row('meal').click();
  const paused = await still(84, 35);
  assert.ok(!paused.equals(working));
  const held = await section(121, 240);
  await page.waitForTimeout(1150);
  assert.ok(held.equals(await section(121, 240)), 'inspecting a path should not start a timer');
  await row('in').click();
  await revealSetting(page, 'nextState');
  await page.locator('[data-form=transition] [data-bind=next-state]').selectOption('meal');
  await mode('preview');
  await dragConfirm(editor);
  assert.ok((await still(84, 35)).equals(paused), 'the first action now reaches the selected state');
  await mode('design');
  await row('meal').click();
  await action('remove').click();
  assert.equal(find(await doc(), 'in').item.nextState, '');
  await action('undo').click();
  assert.equal(find(await doc(), 'in').item.nextState, 'meal');
  await screen(1);
  const original = await still(252, 85);
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  await dialog.locator('[data-table=plan]').click();
  await dialog.locator('[data-cell="0-3"]').fill('13');
  await dialog.locator('[data-apply]').click();
  assert.ok(!original.equals(await still(252, 85)), 'a later planned hour changes the countdown');
  await screen(0);
  await row('meal').click();
  assert.ok(!held.equals(await still(121, 240)), 'the same edit changes the simulated history');
});

test('rebuild Pay from empty with two forms and linked summaries', async (t) => {
  const editor = await playground(t);
  const { page, click, mode, frame, doc, phone } = editor;
  await page.locator('[data-study]').selectOption('pay');
  await assemble(editor);
  const saved = await doc();
  const next = () => click(104, 666);
  const still = async () => {
    await page.mouse.move(420, 440);
    return frame();
  };
  await mode('preview');
  const home = await still();
  await click(300, 270);
  const empty = await still();
  assert.ok(!home.equals(empty));
  await next();
  assert.ok(empty.equals(await still()), 'required account gates Continue');
  await click(143, 265);
  await click(114, 174);
  await next();
  const all = await still();
  await click(254, 349);
  assert.ok(!all.equals(await still()), 'Percent reveals a number input');
  await click(116, 485);
  await page.keyboard.type('35');
  await page.waitForTimeout(180);
  await next();
  const review = await still();
  assert.ok(!all.equals(review));
  for (const [selector, size] of [
    ['[data-resize=duo]', '890x626'],
    ['[data-pose]', '466x678'],
    ['[data-resize=ipad]', '1152x864'],
    ['[data-pose]', '864x1152'],
    ['[data-resize=iphone]', '360x720'],
  ]) {
    await page.locator(selector).click();
    await page.waitForTimeout(325);
    assert.equal(await phone.getAttribute('data-screen'), size);
  }
  assert.ok(review.equals(await still()), 'the review and answers survive fold, rotate and return');
  await next();
  await page.waitForTimeout(3700);
  const result = await still();
  assert.ok(!home.equals(result) && !review.equals(result), 'Apply shows a linked card on Pay');
  await click(300, 270);
  await next();
  await next();
  assert.ok(review.equals(await still()), 'reopening preselects the committed account and percent');
  await click(307, 664);
  await click(130, 350);
  await click(315, 89);
  await click(300, 270);
  await next();
  await next();
  assert.ok(review.equals(await still()), 'closing an edit discards the changed allocation');
  await mode('design');
  assert.deepEqual(await doc(), saved);
  await mode('preview');
  const final = await still();
  assert.ok(home.equals(final), 'Design discards every preview write');
});

test('Pay branches skip hidden answers, validate amounts and follow changes to the original card', async (t) => {
  const { page, click, mode, frame, screen, row, doc, action } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  const next = () => click(102, 667),
    back = () => click(304, 664);
  const still = async () => {
    await page.mouse.move(421, 421);
    return frame();
  };
  const open = async () => {
    await mode('preview');
    await click(307, 452);
    await click(145, 269);
    await click(174, 308);
    await next();
  };
  await open();
  await next();
  const skipped = await still();
  await back();
  await click(139, 348);
  await next();
  assert.ok(!skipped.equals(await still()), 'Yes includes Amount before Review');
  await click(124, 401);
  await page.keyboard.type('0');
  await click(20, 145);
  const invalid = await still();
  await next();
  assert.ok(invalid.equals(await still()), 'an amount below the minimum cannot advance');
  await click(109, 401);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('25');
  await page.waitForTimeout(180); // Allow Flutter to enable Review after validation.
  await next();
  const extra = await still();
  assert.ok(!skipped.equals(extra) && !invalid.equals(extra));
  await next();
  await page.waitForTimeout(3700);
  await click(307, 452);
  await next();
  await next();
  await next();
  assert.ok(extra.equals(await still()), 'the applied filing status and extra amount survive reopening');
  await back();
  await back();
  await click(254, 349);
  await next();
  const after = await still();
  assert.ok(skipped.equals(after), 'switching to No skips Amount and removes its stale value');
  await mode('design');
  await screen(1);
  await row('receipt').click();
  await revealSetting(page, 'gap');
  await page.locator('[data-form=card] [data-prop=gap] [data-choice]').selectOption('close');
  await screen(0);
  await open();
  await next();
  assert.ok(
    !skipped.equals(await still()),
    'changes to the deposit card also reach the withholding instance',
  );
  await mode('design');
  await action('undo').click();
  assert.equal(find(await doc(), 'receipt').item.gap, 'none');
});

test('form bindings follow IDs, disallow forward conditions, and detach deleted sources', () => {
  const design = payExample();
  const share = find(design, 'share');
  const ids = bindingOptions(share, 'condition', design).map((x) => x.id);
  assert.ok(ids.includes('split-pay') && !ids.includes('share'));
  assert.ok(!bindingOptions(find(design, 'split-pay'), 'condition', design).some((x) => x.id === 'share'));
  let i = 0;
  const copy = duplicate(find(design, 'allocation').item, () => String(++i));
  assert.equal(copy.children[1].showIf, copy.children[0].id);
  assert.ok(!accepts(find(design, 'receipt'), layer('instance', 'recursive', { template: 'receipt' })));
  find(design, 'account-fact').item.port = 'Renamed';
  reconcile(design);
  assert.equal(find(design, 'tax-facts-status').item.input, 'account-fact');
  design.layers.splice(1, 1);
  reconcile(design);
  assert.equal(find(design, 'tax-facts').item.template, '');
  assert.equal(find(design, 'tax-facts-status').item.input, '');
  assert.equal(find(design, 'account-result').item.showIf, '');
});

test('nested screens return to their caller after a form and interrupted device turns', async (t) => {
  const { page, doc, screen, row, action, click, mode, frame, phone } = await playground(t);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('index.html?example=pay&backdrop=moon-jelly', page.url()).href);
  await row('deposit-link').waitFor();
  await page.locator('[data-new-page]').selectOption('full-page');
  const details = (await doc()).selected;
  const target = page.locator('[data-form]:visible [data-prop=target] select');
  await action('inside').click();
  await page.locator('[data-add=button]').click();
  await revealSetting(page, 'target');
  await target.selectOption('deposit');
  await screen(0);
  await row('deposit-link').click();
  await revealSetting(page, 'target');
  await target.selectOption(details);
  await screen(0);
  await mode('preview');
  const still = async () => {
    await page.mouse.move(420, 440);
    return frame();
  };
  const home = await still();
  await click(300, 270);
  const middle = await still();
  assert.ok(!home.equals(middle));
  await click(152, 159);
  const form = await still();
  assert.ok(!form.equals(middle) && !form.equals(home), 'the intermediate button opens a form');
  for (const [device, size] of [
    ['duo', '890x626'],
    ['ipad', '1152x864'],
  ]) {
    await page.locator('[data-resize=' + device + ']').click();
    const pose = page.locator('[data-pose]');
    await pose.click();
    await page.locator('[data-frame] .device-motion').waitFor({ state: 'attached' });
    await pose.click();
    await page.locator('[data-frame] .device-motion').waitFor({ state: 'detached' });
    assert.equal(await phone.getAttribute('data-screen'), size);
    assert.equal(await phone.count(), 1);
  }
  await page.locator('[data-resize=iphone]').click();
  assert.ok(form.equals(await still()), 'turns keep the active form');
  await click(315, 89);
  assert.ok(middle.equals(await still()), 'closing the form returns to Details');
  await click(315, 89);
  assert.ok(home.equals(await still()), 'closing Details returns to the first screen');
});

for (const study of Object.keys(exercises)) {
  test('exercise ' + study + ' from empty', async (t) => {
    const editor = await playground(t);
    const { page, doc, mode } = editor;
    await page.locator('[data-study]').selectOption(study);
    assert.deepEqual((await doc()).layers, exercises[study].create().layers);
    await assemble(editor);
    const saved = await doc();
    const { click, phone } = editor;
    // Crop out the status bar and transient toast. Move the pointer off the
    // device so pressed and hovered treatments don't count as data changes.
    async function region(top = 135, height = 430) {
      await page.mouse.move(415, 440);
      await page.waitForTimeout(310);
      const box = await phone.boundingBox();
      return page.screenshot({
        clip: {
          x: Math.round(box.x) + 10,
          y: Math.round(box.y + (top * box.height) / 720),
          width: Math.floor(box.width) - 20,
          height: Math.floor((height * box.height) / 720),
        },
      });
    }
    await mode('preview');
    const home = await region();
    if (study === 'expenses') {
      await click(129, 248);
      const merchant = await region(150, 145);
      await page.keyboard.type('X');
      assert.ok(
        merchant.equals(await region(150, 145)),
        'the row press must not focus an input underneath it',
      );
      await page.mouse.move(726, 480);
      await page.mouse.wheel(0, 340);
      await page.waitForTimeout(440);
      await click(103, 463);
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('191');
      await click(100, 670);
      const over = await region();
      assert.ok(!home.equals(over), 'editing one amount updates the total and limit guard');
      await click(151, 549);
      assert.ok(over.equals(await region()), 'a report over its limit cannot be submitted');
      await click(115, 248);
      await click(261, 670);
      await click(244, 414);
      assert.ok(!over.equals(await region()), 'removing the row brings the total below the limit');
      await click(296, 678);
      assert.ok(over.equals(await region()), 'undo restores the edited amount at its original position');
    }
    if (study === 'benefits') {
      const premium = await region(135, 61);
      await click(262, 477);
      assert.ok(!premium.equals(await region(135, 61)), 'changing plans recalculates the premium');
      await click(300, 678);
      assert.ok(home.equals(await region()), 'undo restores both plan selections and the deduction');
    }
    if (study === 'marketplace') {
      await click(90, 505);
      const conflict = await region();
      assert.ok(!home.equals(conflict));
      await click(160, 355);
      assert.ok(conflict.equals(await region()), 'overlapping shift is blocked');
      await click(316, 92);
      await click(134, 579);
      const adjacent = await region();
      await click(175, 314);
      assert.ok(!adjacent.equals(await region()), 'a shift beginning at the previous end opens the picker');
      await click(126, 170);
      await click(168, 398);
      assert.ok(!home.equals(await region()), 'paired shifts leave the available list together');
      await click(299, 678);
      assert.ok(home.equals(await region()), 'one undo restores both records');
    }
    if (study === 'directory') {
      const all = await region(300, 330);
      await click(122, 161);
      await page.keyboard.type('Sam');
      assert.ok(!all.equals(await region(300, 330)), 'the first click focuses search');
      await click(139, 374);
      const employee = await region();
      await click(111, 440);
      assert.ok(!employee.equals(await region()), 'the related manager opens a new profile');
      await click(317, 92);
      assert.ok(employee.equals(await region()), 'back returns to the same employee');
      for (const profile of ['duo', 'ipad', 'iphone']) {
        await page.locator('[data-resize=' + profile + ']').click();
        await page.waitForTimeout(820);
      }
      assert.ok(
        employee.equals(await region()),
        'returning from wide detail preserves the selected employee',
      );
    }
    if (study === 'inbox') {
      await click(99, 388);
      await click(92, 453);
      const selected = await region();
      assert.ok(!home.equals(selected));
      await click(96, 232);
      await page.waitForTimeout(950);
      const failed = await region();
      assert.ok(!selected.equals(failed), 'a simulated failure reveals Retry');
      await click(95, 270);
      await page.waitForTimeout(950);
      assert.ok(!failed.equals(await region()), 'retry commits the selected batch');
      await click(297, 678);
      assert.ok(home.equals(await region()), 'undo restores both records and clears selection');
    }
    await mode('design');
    assert.deepEqual((await doc()).tables, saved.tables);
    await mode('preview');
    assert.ok(home.equals(await region()), 'returning to Design resets preview records, views and queries');
  });
}

test('collection scenarios recover locally and exiting Preview cancels an in-flight decision', async (t) => {
  const { page, row, click, mode, frame, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('inbox');
  const initial = await doc();
  const capture = async () => {
    await page.mouse.move(425, 445);
    return frame();
  };
  await mode('preview');
  const ready = await capture();
  await click(128, 384);
  await click(269, 230);
  await mode('design');
  await mode('preview');
  await page.waitForTimeout(990);
  assert.ok(ready.equals(await capture()), 'the delayed decision cannot reach the next preview');
  for (const scenario of ['empty', 'failed', 'offline', 'loading']) {
    await mode('design');
    await row('queue').click();
    await revealSetting(page, 'scenario');
    await page.locator('[data-form=collection] [data-prop=scenario] [data-choice]').selectOption(scenario);
    await mode('preview');
    assert.ok(!ready.equals(await capture()), scenario + ' has a distinct initial presentation');
    if (scenario === 'empty') continue;
    if (scenario !== 'loading') await click(175, 338);
    assert.ok(ready.equals(await capture()), scenario + ' resolves to the original inbox');
  }
  await mode('design');
  assert.deepEqual((await doc()).tables, initial.tables);
});

test('collection bindings cannot silently move to a different row or field', () => {
  const design = exercises.expenses.create();
  const claims = design.tables[0];
  const amount = find(design, 'ask-amount');
  const merchant = find(design, 'ask-merchant');
  assert.deepEqual(
    bindingOptions(amount, 'form-field', design).map((f) => f.id),
    ['amount'],
  );
  assert.ok(!bindingOptions(merchant, 'form-field', design).some((f) => f.id === 'receipt'));
  const list = find(design, 'drafts');
  assert.equal(accepts(list, layer('layout', 'recursive', { repeat: claims.id })), false);
  assert.equal(accepts(list, layer('collection', 'other')), false);
  claims.fields = claims.fields.filter((f) => f.id !== 'amount');
  reconcile(design);
  assert.equal(amount.item.writeField, '');
  assert.equal(find(design, 'total').item.amountField, '');
  assert.equal(find(design, 'send').item.limitField, '');
  assert.equal(merchant.item.writeField, 'merchant');
});

test('a schema edit cannot turn a sum into a count or remove a submission rule', async (t) => {
  const { page, doc, action } = await playground(t);
  await page.locator('[data-study]').selectOption('expenses');
  const before = await doc();
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  const kind = dialog.getByRole('combobox', { name: 'Field 3 type', exact: true });
  const save = dialog.locator('[data-apply]');
  // Data opens immediately. Wait for the column controls to load before
  // checking the actual result of validation, never for Apply to enable.
  await kind.waitFor();
  assert.ok(await save.isEnabled(), 'valid form and parent references are not broken');
  const amount = dialog.locator('[data-cell="0-2"]');
  for (const value of ['1.234', '1234567890123456.12']) {
    await amount.fill(value);
    assert.ok(await save.isDisabled(), 'the form and table both require representable USD amounts');
  }
  await amount.fill('185.00');
  assert.ok(await save.isEnabled());
  await kind.selectOption('text');
  assert.ok(await save.isDisabled());
  assert.match(await dialog.locator('[data-message]').textContent(), /Amount.*Reimbursement.*Sum/);
  await kind.selectOption('number');
  assert.ok(await save.isEnabled());
  await dialog.getByRole('button', { name: 'Remove field 6', exact: true }).click();
  assert.ok(await save.isDisabled(), 'removing the status filter would broaden a write');
  await dialog.locator('[data-cancel]').click();
  assert.deepEqual((await doc()).tables, before.tables);
  assert.deepEqual((await doc()).layers, before.layers);
});

test('Directory keeps one manager with duplicate names and can link the account button to a screen', async (t) => {
  const { page, frame, click, action, row, mode, screen } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  const capture = async () => {
    await page.mouse.move(415, 445);
    return frame();
  };
  await mode('preview');
  await click(92, 441);
  const profile = await capture();
  await mode('design');
  await action('data').click();
  await page.locator('[data-cell="2-0"]').fill('Maya Chen');
  await page.locator('[data-apply]').click();
  await mode('preview');
  await click(92, 441);
  assert.ok(profile.equals(await capture()), 'a different person called Maya is not a second manager');
  await mode('design');
  await screen(1);
  await mode('preview');
  const defaultProfile = await capture();
  await mode('design');
  await screen(0);
  await row('heading').click();
  await revealSetting(page, 'accountTarget');
  await page.locator('[data-form="top-nav"] [data-prop="accountTarget"] select').selectOption('profile');
  await mode('preview');
  const list = await capture();
  await click(39, 90);
  assert.ok(!defaultProfile.equals(list));
  assert.ok(defaultProfile.equals(await capture()), 'tapping Account opens the authored profile screen');
});

test('design checks distinguish standalone screens, stale links and impossible rules', () => {
  for (const id of ['time-off', 'schedule', 'timecard', 'clock', 'pay', ...Object.keys(exercises)]) {
    const findings = checkDesign(example(id, []));
    assert.deepEqual(
      findings.filter((f) => !f.standalone),
      [],
      id,
    );
    assert.deepEqual(
      findings.map((f) => f.id),
      id === 'clock' ? ['dashboard'] : [],
      id,
    );
  }
  const design = exercises.expenses.create();
  const amount = find(design, 'ask-amount').item;
  amount.maximum = '0';
  find(design, 'send').item.ceiling = 'no limit';
  find(design, 'past').item.navigation = 'back';
  const issues = checkDesign(design);
  assert.ok(issues.some((f) => f.key === 'maximum' && f.id === amount.id));
  assert.ok(issues.some((f) => f.key === 'ceiling'));
  assert.ok(
    issues.some((f) => f.id === 'history' && f.standalone),
    'a hidden destination is not a route',
  );
  const queue = exercises.inbox.create();
  find(queue, 'queue').item.interaction = 'none';
  assert.equal(checkDesign(queue).filter((f) => f.key === 'scope').length, 2);
  const trade = exercises.marketplace.create();
  const accept = find(trade, 'accept').item;
  accept.pairWrite = accept.property;
  assert.ok(checkDesign(trade).some((f) => f.id === 'accept' && f.key === 'pairWrite'));
});

test('connection review treats field IDs and row numbers as local to a table', () => {
  const d = exercises.expenses.create();
  d.tables.push({ ...structuredClone(d.tables[0]), id: 'other', name: 'Second set' });
  const before = structuredClone(d);
  const draft = structuredClone(d);
  find(draft, 'send').item.source = 'other';
  const affected = reviewConnections(d, draft);
  assert.deepEqual(affected.map((v) => v.key).sort(), ['limitField', 'property', 'where']);
  assert.deepEqual(
    affected
      .find((v) => v.key === 'limitField')
      .choices()
      .map((c) => c.id),
    ['amount'],
  );
  assert.equal(find(draft, 'send').item.limitField, '');
  assert.deepEqual(d, before);
  const people = exercises.directory.create();
  const copy = structuredClone(people);
  find(copy, 'profile').item.source = '';
  const lost = reviewConnections(people, copy);
  assert.ok(lost.some((c) => c.key === 'record'));
  assert.equal(lost.filter((c) => c.key === 'parentKey').length, 2);
  const deposit = payExample();
  const changed = structuredClone(deposit);
  find(changed, 'allocation').item.children.reverse();
  assert.ok(reviewConnections(deposit, changed).some((c) => c.key === 'showIf'));
});

test('connection review keeps the live action intact until remapping, with one undo', async (t) => {
  const { page, doc, row, action } = await playground(t);
  await page.locator('[data-study]').selectOption('expenses');
  await action('data').click();
  const grid = page.locator('[data-tables-dialog]');
  await grid.getByRole('button', { name: 'New table', exact: true }).click();
  await grid.locator('[data-table-name]').fill('Travel');
  for (const [name, type] of [
    ['Fare', 'number'],
    ['Decision', 'text'],
  ]) {
    await grid.getByRole('button', { name: 'Add field', exact: true }).click();
    await grid.locator('[data-field-name]').last().fill(name);
    await grid.getByRole('combobox', { name: /^Field \d+ type$/ }).last().selectOption(type);
  }
  await grid.locator('[data-apply]').click();
  await row('send').click();
  const original = await doc(),
    other = original.tables[1];
  const source = page.locator('[data-form=record-action] [data-prop=source] select');
  const review = page.locator('[data-review]');
  const apply = review.locator('[data-apply-review]');
  await revealSetting(page, 'source');
  await source.selectOption(other.id);
  assert.ok(await review.isVisible());
  assert.ok(await apply.isDisabled());
  assert.deepEqual((await doc()).layers, original.layers);
  await page.keyboard.press('Escape');
  await review.waitFor({ state: 'hidden' });
  assert.equal(await source.inputValue(), 'claims');
  await revealSetting(page, 'source');
  await source.selectOption(other.id);
  const reconnect = (k) => review.locator('[data-reconnect="' + k + '"]');
  assert.equal(await review.locator('select').count(), 3);
  assert.equal(
    await reconnect('limitField').locator('option').count(),
    3,
    'exactly one compatible number field',
  );
  for (const k of ['where', 'property']) await reconnect(k).selectOption(other.fields[1].id);
  assert.ok(await apply.isDisabled());
  await reconnect('limitField').selectOption(other.fields[0].id);
  await apply.click();
  const after = find(await doc(), 'send').item;
  assert.equal(after.source, other.id);
  assert.equal(after.limitField, other.fields[0].id);
  assert.equal(after.where, other.fields[1].id);
  assert.equal(after.property, after.where);
  assert.equal(after.ceiling, '250');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, original.layers);
  await action('redo').click();
  assert.deepEqual(find(await doc(), 'send').item, after);
});

test('design checks navigate to a broken relationship and its data cell, and follow Undo', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  const grid = page.locator('[data-tables-dialog]');
  const checks = action('checks');
  const review = page.locator('[data-review]');
  assert.equal(await checks.getAttribute('data-alert'), null);
  await action('data').click();
  const duplicate = grid.locator('[data-cell="2-6"]');
  await duplicate.fill('E01');
  await grid.locator('[data-apply]').click();
  assert.match(await checks.textContent(), /1 issue/);
  await checks.click();
  await review.locator('[data-finding=boss]').click();
  assert.equal((await doc()).selected, 'boss');
  assert.ok(await duplicate.evaluate((el) => el === document.activeElement));
  await duplicate.fill('E03');
  await grid.locator('[data-apply]').click();
  assert.equal(await checks.getAttribute('data-alert'), null);
  await action('undo').click();
  assert.match(await checks.textContent(), /1 issue/);
  await action('redo').click();
  assert.equal(await checks.getAttribute('data-alert'), null);
  await page.locator('[data-study]').selectOption('expenses');
  await page.locator('[data-select=send]').click();
  const ceiling = page.locator('[data-form=record-action] [data-prop=ceiling] input');
  await revealSetting(page, 'ceiling');
  await ceiling.fill('oops');
  const hint = page.locator('[data-form=record-action] [data-prop=ceiling] [data-check-hint]').first();
  await hint.waitFor();
  assert.ok((await ceiling.getAttribute('aria-describedby')).split(' ').includes(await hint.getAttribute('id')));
  assert.deepEqual(await hint.evaluate(el => {
    const icon = getComputedStyle(el, '::before');
    return [icon.fontFamily, icon.fontSize, getComputedStyle(el).lineHeight];
  }), ['AuraGlyphs', '18px', '16px']);
  await checks.click();
  await review.locator('[data-finding=send]').click();
  assert.ok(await ceiling.evaluate((el) => el === document.activeElement));
  await ceiling.fill('250');
  assert.equal(await hint.count(), 0);
  assert.doesNotMatch((await ceiling.getAttribute('aria-describedby')) ?? '', /pg-check-/);
  assert.equal(await checks.getAttribute('data-alert'), null);
});

test('design checks respect one-to-many links, ignore blank keys and locate missing IDs', () => {
  const d = exercises.directory.create(),
    people = d.tables[0];
  assert.deepEqual(checkDesign(d), []);
  people.rows[1].managerId = 'no-such-employee';
  assert.deepEqual(
    checkDesign(d).map((f) => f.cell),
    [{ table: 'staff', field: 'managerId', row: 1 }],
  );
  people.rows[1].managerId = '  ';
  assert.deepEqual(checkDesign(d), []);
  people.rows[2].employeeId = ' E01 ';
  assert.deepEqual(
    checkDesign(d).map((f) => f.cell),
    [{ table: 'staff', field: 'employeeId', row: 2 }],
  );
  find(d, 'boss').item.singleMatch = false;
  assert.deepEqual(checkDesign(d), [], 'a collection allowing many matches is not an identity constraint');
});

test('design checks catch invalid dates in either layout and impossible choice conditions', () => {
  const d = withDuo(example('schedule', []), 'schedule', []);
  const dates = d.tables.find((t) => t.id === 'dates');
  dates.rows.push({ begin: '2026-12-12', finish: '2026-12-10' });
  for (const layout of [d, orient(d, true)]) {
    assert.ok(
      checkDesign(layout).some(
        (f) => f.cell?.table === 'dates' && f.cell.field === 'finish' && f.cell.row === 0,
      ),
    );
  }
  const pay = payExample();
  find(pay, 'split-pay').item.options = 'All | Flat amount';
  assert.ok(checkDesign(pay).some((f) => f.id === 'share' && f.key === 'equals'));
});

test('composition inputs suggest only unambiguous local fields and respect the original row scope', () => {
  const design = exercises.directory.create();
  const orig = find(design, 'identity').item;
  const instance = find(design, 'person-detail');
  const parts = () => inputs(design, orig);
  assert.deepEqual(
    parts().map((p) => p.name),
    ['Initials', 'Name', 'Position'],
  );
  assert.deepEqual(linkedSources(design, find(design, 'person')), []);
  assert.ok(parts().every((p) => !inputOptions(design, instance, p).suggestion));
  const other = structuredClone(design.tables[0]);
  other.id = 'visitors';
  other.name = 'Visitors';
  design.tables.push(other);
  instance.parents[0].source = other.id;
  assert.equal(outsideSource(design)[instance.item.id], 'People');
  assert.deepEqual(
    parts().map((p) => inputOptions(design, instance, p).suggestion?.key),
    ['column:name', 'column:name', 'column:position'],
  );
  other.fields.push({ id: 'alias', name: ' NAME ', type: 'text' });
  assert.equal(inputOptions(design, instance, parts()[1]).suggestion, undefined);
  find(design, 'job').item.format = 'usd';
  assert.equal(inputOptions(design, instance, parts()[2]).choices.length, 0);
  other.fields.push({ id: 'pay', name: 'Position', type: 'number' });
  assert.equal(inputOptions(design, instance, parts()[2]).suggestion.id, 'pay');
  orig.repeat = 'staff';
  assert.ok(parts().every((p) => !inputOptions(design, instance, p).choices.length));
  const pay = payExample();
  const link = find(pay, 'tax-facts');
  const field = find(pay, 'account-fact').item;
  field.port = find(pay, 'filing').item.label;
  const options = () => inputOptions(pay, link, inputs(pay, find(pay, 'receipt').item)[0]);
  assert.equal(options().suggestion, undefined, 'never replace an existing answer');
  link.item.children = [];
  assert.equal(options().suggestion.id, 'filing');
  field.port = 'Account type';
  assert.equal(options().suggestion, undefined, 'a question on another screen is a manual choice');
  field.port = 'type';
  assert.ok(checkDesign(pay).some((f) => f.id === 'receipt' && f.key === 'inputs'));
});

test('composition inputs can be published from scratch, linked, customized, and restored with one undo', async (t) => {
  const { page, doc, action, row } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  await action('blank').click();
  await action('library').click();
  await page.locator('[data-add=card]').click();
  const source = (await doc()).selected;
  assert.equal((await doc()).layers[0].underStatus, true, 'an empty screen reserves the status bar');
  for (const type of ['text', 'badge']) {
    await row(source).click();
    await action('inside').click();
    await page.locator('[data-add=' + type + ']').click();
  }
  await row(source).click();
  const before = await doc();
  await action('inputs').click();
  const dialog = page.locator('[data-input-dialog]');
  const names = dialog.locator('[data-port-name]');
  const save = dialog.locator('[data-save-inputs]');
  await dialog.locator('[data-composition-name]').fill('Status card');
  await names.first().fill('Title');
  await names.last().fill(' title ');
  assert.ok(await save.isDisabled());
  assert.equal(await dialog.locator('[data-port-name][aria-invalid=true]').count(), 2);
  await names.last().fill('Status');
  assert.equal(await dialog.locator('[aria-invalid=true]').count(), 0);
  await save.click();
  const published = find(await doc(), source).item;
  assert.deepEqual(
    published.children.map((n) => n.port),
    ['Title', 'Status'],
  );
  assert.equal(published.reusable, true);
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await action('redo').click();
  await action('save').click();
  await action('library').click();
  assert.equal(await page.locator('[data-saved-index]').count(), 1);
  await page.locator('[data-link-original="' + source + '"]').click();
  const added = await doc();
  const id = added.selected;
  assert.equal(find(added, id).item.template, source);
  assert.equal(find(added, id).item.children.length, 0);
  const edit = async () => {
    await action('inputs').click();
    await dialog.getByLabel('Value for Title').selectOption('text');
    assert.ok(await save.isDisabled());
    await dialog.getByLabel('Text for Title').fill('Ready for review');
    await dialog.getByLabel('Value for Status').selectOption('text');
    await dialog.getByLabel('Text for Status').fill('Open');
  };
  await edit();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual((await doc()).layers, added.layers);
  await edit();
  await save.click();
  const changed = await doc();
  assert.deepEqual(
    find(changed, id).item.children.map((n) => n.value),
    ['Ready for review', 'Open'],
  );
  assert.deepEqual(find(changed, source).item, published);
  await action('undo').click();
  assert.deepEqual((await doc()).layers, added.layers);
  await action('redo').click();
  await action('source').click();
  await action('inputs').click();
  assert.ok(await dialog.getByRole('switch').first().isDisabled());
  await names.first().fill('Headline');
  await save.click();
  await page.locator('[data-instance-uses] summary').click();
  await page.locator('[data-jump-instance="' + id + '"]').click();
  await action('inputs').click();
  assert.equal(await dialog.getByLabel('Text for Headline').inputValue(), 'Ready for review');
  await dialog.getByLabel('Value for Headline').selectOption('');
  await save.click();
  assert.deepEqual(find(await doc(), id).item.children, [find(changed, id).item.children[1]]);
  await action('library').click();
  await page.locator('[data-saved-index]').click();
  const copies = await doc();
  const copy = find(copies, copies.selected).item;
  assert.equal(copy.reusable, false);
  assert.equal(copy.children[0].port, 'Title');
  assert.notEqual(copy.children[0].id, published.children[0].id);
});

test('linked composition in a different collection requires explicit matches and follows the new rows', async (t) => {
  const { page, doc, action, frame } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  await action('data').click();
  const grid = page.locator('[data-tables-dialog]');
  const press = (name) => grid.getByRole('button', { name, exact: true }).click();
  await press('New table');
  await grid.locator('[data-table-name]').fill('Visitors');
  for (const name of ['Position', 'Name']) {
    await press('Add field');
    await grid.locator('[data-field-name]').last().fill(name);
  }
  await press('Add row');
  await grid.locator('[data-cell="0-0"]').fill('Photographer');
  await grid.locator('[data-cell="0-1"]').fill('Tom Lee');
  await grid.locator('[data-apply]').click();
  const visitors = (await doc()).tables[1];
  await action('library').click();
  await page.locator('[data-add=collection]').click();
  await revealSetting(page, 'source');
  await page.locator('[data-form=collection] [data-prop=source] select').selectOption(visitors.id);
  await action('inside').click();
  await page.locator('[data-link-original=identity]').click();
  const added = await doc(),
    id = added.selected;
  assert.deepEqual(find(added, id).item.children, []);
  assert.ok(checkDesign(added).some((f) => f.id === id && f.key === 'inputs'));
  await action('checks').click();
  await page.locator('[data-finding="' + id + '"]').click();
  const dialog = page.locator('[data-input-dialog]');
  assert.equal(await dialog.locator('select[aria-invalid=true]').count(), 3);
  const bounds = await dialog.boundingBox();
  await dialog.getByRole('button', { name: 'Use 3 matches' }).click();
  assert.equal(await dialog.locator('select[aria-invalid=true]').count(), 0);
  assert.deepEqual(
    await dialog.boundingBox(),
    bounds,
    'accepting suggested fields keeps the dialog in place',
  );
  assert.deepEqual((await doc()).layers, added.layers);
  await dialog.locator('[data-save-inputs]').click();
  const changed = await doc();
  assert.deepEqual(
    find(changed, id).item.children.map((n) => n.column),
    [1, 1, 0].map((i) => visitors.fields[i].id),
  );
  assert.ok(!checkDesign(changed).some((f) => f.id === id));
  const bound = await frame();
  await action('undo').click();
  assert.deepEqual((await doc()).layers, added.layers);
  assert.ok(!(await frame()).equals(bound));
  await action('redo').click();
  assert.deepEqual((await doc()).layers, changed.layers);
});

test('linked composition preserves Pay answers across renames and reviews removal of a connected input', async (t) => {
  const { page, doc, action, row, screen } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  await screen(2);
  await row('tax-facts').click();
  const original = await doc();
  await action('inputs').click();
  const dialog = page.locator('[data-input-dialog]');
  const first = dialog.locator('[data-port=account-fact]');
  assert.equal(await first.inputValue(), 'answer:filing');
  await first.selectOption('answer:adjust');
  await dialog.getByLabel('Label for Account').fill('Adjustment');
  await dialog.getByLabel('Text for Account').fill('No change');
  await dialog.locator('[data-save-inputs]').click();
  const changed = await doc();
  const args = find(changed, 'tax-facts').item.children;
  assert.deepEqual(args[0], {
    ...find(original, 'tax-facts-status').item,
    label: 'Adjustment',
    value: 'No change',
    answer: 'adjust',
  });
  assert.deepEqual(args.slice(1), find(original, 'tax-facts').item.children.slice(1));
  await action('source').click();
  await row('account-fact').click();
  const port = page.locator('[data-form=definition-row] [data-prop=port] input');
  await revealSetting(page, 'port');
  await port.fill('');
  await port.fill('Destination');
  assert.equal(find(await doc(), 'tax-facts-status').item.input, 'account-fact');
  await action('remove').click();
  const review = page.locator('[data-review]');
  assert.ok(await review.isVisible());
  assert.ok((await review.locator('[data-reconnect=input]').count()) >= 2);
  await page.keyboard.press('Escape');
  assert.equal(find(await doc(), 'account-fact').item.port, 'Destination');
});

test('restoring a linked input clears its label, source and fallback together, and respects Cancel and Undo', async (t) => {
  const { page, doc, screen, row, action } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  await screen(2);
  await row('tax-facts').click();
  const before = await doc();
  const dialog = page.locator('[data-input-dialog]');
  const restore = dialog.getByRole('button', { name: 'Restore original Account' });
  const account = dialog.getByLabel('Value for Account');
  await action('inputs').click();
  await restore.click();
  assert.ok(await account.evaluate((el) => el === document.activeElement));
  assert.equal(await account.inputValue(), '');
  assert.equal(await dialog.getByLabel('Label for Account').inputValue(), '');
  assert.ok(await dialog.getByLabel('Text for Account').isHidden());
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual((await doc()).layers, before.layers);
  await action('inputs').click();
  await restore.click();
  await dialog.locator('[data-save-inputs]').click();
  assert.deepEqual(
    find(await doc(), 'tax-facts').item.children,
    find(before, 'tax-facts').item.children.slice(1),
  );
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
});

test('linked composition can reconnect its overrides when the original card is replaced', async (t) => {
  const { page, doc, screen, row, action } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  await screen(1);
  await row('receipt').click();
  await action('copy').click();
  const before = await doc();
  const copy = find(before, before.selected).item;
  await row('receipt').click();
  await action('remove').click();
  const review = page.locator('[data-review]');
  const originals = review.locator('[data-reconnect=template]');
  const ports = review.locator('[data-reconnect=input]');
  assert.equal(await originals.count(), 3);
  assert.equal(await ports.count(), 6);
  assert.deepEqual(await review.locator('section h3').evaluateAll((titles) => titles.map((h) => h.title)), [
    'Pay / Deposit summary',
    'Pay / Withholding summary',
    'Federal withholding / Withholding summary',
  ]);
  assert.ok(await ports.first().isDisabled());
  const next = review.getByRole('button', { name: 'Next unresolved connection' });
  await next.click();
  assert.ok(await originals.first().evaluate((el) => el === document.activeElement));
  await next.click();
  assert.ok(await originals.nth(1).evaluate((el) => el === document.activeElement));
  assert.equal(await ports.first().locator('option').count(), 2);
  await originals.nth(1).selectOption(copy.id);
  assert.ok(await ports.first().isEnabled());
  assert.ok(await ports.last().isDisabled());
  await next.click();
  assert.ok(await ports.first().evaluate((el) => el === document.activeElement));
  await ports.first().selectOption(copy.children[0].id);
  await originals.nth(1).selectOption({ index: (await originals.nth(1).locator('option').count()) - 1 });
  assert.equal(
    await ports.first().evaluate((el) => el.selectedIndex),
    0,
    'changing the original clears stale matches',
  );
  assert.deepEqual((await doc()).layers, before.layers);
  for (const select of await originals.all()) await select.selectOption(copy.id);
  for (const [index, select] of (await ports.all()).entries())
    await select.selectOption(copy.children[index % 3].id);
  assert.ok(await next.isHidden());
  await review.locator('[data-apply-review]').click();
  const after = await doc();
  assert.equal(find(after, 'receipt'), undefined);
  assert.equal(find(after, 'tax-facts').item.template, copy.id);
  assert.deepEqual(
    find(after, 'tax-facts').item.children.map((a) => a.input),
    copy.children.map((n) => n.id),
  );
  assert.equal(find(after, 'tax-facts-status').item.answer, 'filing');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
});

test('workspace search follows the insertion point and stays keyboard accessible', async (t) => {
  const { page, doc, action, row } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  const start = await doc();
  const query = page.locator('[data-find]');
  const selected = async (selector) => page.evaluate((s) => document.activeElement.matches(s), selector);
  await action('library').click();
  assert.ok(await selected('[data-find]'));
  await query.fill('payment sum');
  assert.equal(await page.locator('[data-library] button:visible').count(), 1);
  await query.press('ArrowDown');
  assert.ok(await selected('[data-link-original=receipt]'));
  await page.keyboard.press('ArrowUp');
  assert.ok(await selected('[data-find]'));
  await query.fill('missing component');
  assert.ok(await page.locator('[data-no-matches]').isVisible());
  await query.press('Escape');
  assert.equal(await query.inputValue(), '');
  await query.press('Escape');
  assert.ok(await selected('[data-do=library]'));
  assert.deepEqual((await doc()).layers, start.layers);
  await action('library').click();
  await query.fill('card');
  await query.press('Enter');
  const added = await doc();
  assert.equal(find(added, added.selected).item.type, 'card');
  await row(added.selected).click();
  await action('inside').click();
  await query.press('Escape');
  assert.ok(await selected('[data-do=inside]'));
  await action('inside').click();
  await query.fill('card');
  assert.ok(await page.locator('[data-no-matches]').isVisible());
  await query.fill('badge');
  await query.press('Enter');
  const nested = await doc();
  assert.equal(find(nested, nested.selected).parents.at(-1).id, added.selected);
  assert.equal(find(nested, nested.selected).item.type, 'badge');
});
test('workspace sections reveal flagged fields and the data grid can reach wide columns', async (t) => {
  const { page, action, row } = await playground(t);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('[data-study]').selectOption('expenses');
  await row('send').click();
  const validation = page.locator('[data-form=record-action] [data-section=Validation]');
  const ceiling = validation.locator('[data-prop=ceiling] input');
  await revealSetting(page, 'ceiling');
  await ceiling.fill('bad');
  await validation.locator('summary').click();
  assert.ok(await ceiling.isHidden());
  await action('checks').click();
  await page.locator('[data-finding=send]').first().click();
  assert.ok(await ceiling.isVisible());
  assert.ok(await ceiling.evaluate((n) => document.activeElement === n));
  await page.locator('[data-study]').selectOption('directory');
  await action('data').click();
  const wrap = page.locator('.pg-grid-scroll');
  await wrap.waitFor();
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(await wrap.evaluate(n => n.scrollWidth <= n.clientWidth), 'Directory fits at ' + width);
  }
  await page.setViewportSize({ width: 1024, height: 720 });
  assert.ok(await wrap.evaluate((n) => n.scrollWidth > n.clientWidth));
  await page.getByRole('button', { name: 'Next columns' }).click();
  assert.ok(await wrap.evaluate((n) => n.scrollLeft > 0));
  await page.getByRole('button', { name: 'Previous columns' }).click();
  assert.equal(await wrap.evaluate((n) => n.scrollLeft), 0);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(await page.locator('.pg-tables').evaluate(dialog =>
      [dialog, ...dialog.querySelectorAll('footer, [data-grid], .pg-grid-summary, [data-impact]')]
        .every(el => el.scrollWidth <= el.clientWidth + 1) &&
      dialog.querySelector('.pg-grid-scroll').clientHeight >= 156), 'Only the grid pans at ' + width);
  }
  await page.keyboard.press('Escape');
  for (const w of [871, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const device of ['ipad', 'iphone']) {
      await page.locator('[data-device=' + device + ']').click();
      assert.ok(
        await page.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const l = box('.pg-left'),
            r = box('.pg-right'),
            toolbar = box('.pg-tools');
          return (
            toolbar.x > l.right &&
            toolbar.right < r.x &&
            toolbar.bottom <= innerHeight &&
            Math.abs(l.height - r.height) < 1
          );
        }),
        device + ' at ' + w,
      );
    }
  }
});

test('authoring canvas follows painted rows, measures, isolates and moves without stealing Preview', async (t) => {
  const { page, phone, doc, action, mode } = await playground(t);
  await page.waitForTimeout(350);
  const box = await phone.boundingBox();
  const xy = (x, y) => [box.x + (box.width * x) / 360, box.y + (box.height * y) / 720];
  const guide = page.locator('[data-canvas-guide]');
  const point = async (x, y) => {
    await page.mouse.move(...xy(x, y));
    await page.waitForTimeout(65);
  };
  const before = await doc();
  await point(100, 156);
  assert.equal(await guide.getAttribute('data-layer-id'), 'heading');
  await page.keyboard.down('Alt');
  await point(89, 376);
  assert.match(await guide.textContent(), /×.*Insets/);
  await page.keyboard.up('Alt');
  await page.mouse.dblclick(...xy(89, 376));
  assert.equal((await doc()).focus, 'key-row');
  await page.keyboard.press('Escape');
  assert.equal((await doc()).focus, '');
  await page.waitForTimeout(250);
  for (const cancel of [true, false]) {
    await point(100, 156);
    await page.mouse.down();
    await point(100, 235);
    assert.equal(await guide.getAttribute('data-canvas-guide'), 'after');
    const card = page.locator('[data-drag-card]');
    assert.ok(await page.locator('[data-origin]').isVisible());
    assert.ok(await page.locator('[data-node=heading][data-moving]').isVisible());
    assert.ok(await page.locator('[data-node=rail][data-line=after]').isVisible());
    assert.match(await card.locator('strong').textContent(), /Section header/);
    assert.match(await card.locator('small').textContent(), /After Sequence rail/);
    const line = await guide.locator('i').boundingBox();
    assert.ok((await card.boundingBox()).y > line.y + line.height);
    if (cancel) await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.ok(await card.isHidden());
    assert.ok(await page.locator('[data-origin]').isHidden());
    assert.equal(await page.locator('[data-dragging],[data-moving],[data-drop],[data-line]').count(), 0);
    if (cancel) assert.deepEqual((await doc()).layers, before.layers);
  }
  assert.equal((await doc()).layers[0].children[2].id, 'heading');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await mode('preview');
  await point(100, 156);
  assert.ok(await guide.isHidden());
});

test('authoring drag crosses between the tree and canvas and cancels blocked and unchanged moves', async (t) => {
  const { page, phone, doc, row, action } = await playground(t);
  const original = await doc();
  const box = await phone.boundingBox();
  const point = (x, y) => [box.x + (box.width * x) / 360, box.y + (box.height * y) / 720];
  const start = async (id) => {
    await row(id).hover();
    await page.mouse.down();
  };
  const moveTo = async (coords) => {
    await page.mouse.move(...coords, { steps: 5 });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  };
  const card = page.locator('[data-drag-card]');
  await start('hours');
  await moveTo(point(185, 376));
  assert.match(await card.textContent(), /Already in this position/);
  assert.equal(await page.locator('[data-line]').count(), 0);
  await page.mouse.up();
  assert.deepEqual((await doc()).layers, original.layers);
  await start('hours');
  await moveTo(point(52, 376));
  assert.ok(await page.locator('[data-canvas-guide=before][data-across]').isVisible());
  assert.ok(await page.locator('[data-node=name][data-line=before]').isVisible());
  assert.match(await card.textContent(), /Available hours.*Before Text · Policy/);
  await page.mouse.up();
  assert.equal(find(await doc(), 'hours').index, 1);
  await action('undo').click();
  await page.waitForTimeout(250);
  await page.mouse.move(...point(100, 156));
  await page.mouse.down();
  const hours = await row('hours').boundingBox();
  await moveTo([hours.x + 60, hours.y + 6]);
  assert.equal(await card.getAttribute('data-drag-card'), 'blocked');
  assert.equal(await page.locator('[data-line]').count(), 0);
  await page.mouse.up();
  assert.deepEqual((await doc()).layers, original.layers);
  await page.mouse.move(...point(100, 156));
  await page.mouse.down();
  const rail = await row('rail').boundingBox();
  await moveTo([rail.x + 60, rail.y + rail.height - 5]);
  assert.ok(await page.locator('[data-node=rail][data-line=after]').isVisible());
  await page.mouse.up();
  assert.equal(find(await doc(), 'heading').index, 2);
  await action('undo').click();
  assert.deepEqual((await doc()).layers, original.layers);
});

test('authoring drag respects isolation and cancels when the editor loses capture', async (t) => {
  const { page, doc, action, row } = await playground(t);
  await row('key-row').click();
  await action('focus').click();
  const original = await doc();
  const drag = async (id) => {
    await row('hours').hover();
    await page.mouse.down();
    const box = await row(id).boundingBox();
    await page.mouse.move(box.x + 55, box.y + 4, { steps: 6 });
  };
  const card = page.locator('[data-drag-card]');
  await drag('key-row');
  await card.waitFor();
  assert.match(await card.innerText(), /Exit isolation/);
  assert.equal(await page.locator('[data-line]').count(), 0);
  await page.mouse.up();
  assert.deepEqual(await doc(), original);

  // Force a real capture loss, then release over a legal reorder target.
  await page.locator('[data-pg]').evaluate((root) => {
    root.addEventListener('gotpointercapture', (event) => root.releasePointerCapture(event.pointerId), {
      once: true,
    });
  });
  await drag('name');
  await page.mouse.up();
  assert.ok(await card.isHidden());
  assert.equal(await page.locator('[data-moving],[data-drop],[data-line]').count(), 0);
  assert.deepEqual(await doc(), original);
  assert.ok(await action('undo').isDisabled());
  await drag('name');
  await page.keyboard.press('Space');
  assert.ok(await card.isVisible());
  await page.mouse.up();
  assert.equal(find(await doc(), 'hours').index, 1);
  assert.equal((await doc()).focus, 'key-row');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, original.layers);
});

test('authoring drag distinguishes inserting into a card from moving after its last child', async (t) => {
  const { page, phone, doc, row, action } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  await row('deposit-link').waitFor();
  await action('blank').click();
  async function add(type, where = 'library') {
    await action(where).click();
    await page.locator('[data-add=' + type + ']').click();
    return (await doc()).selected;
  }
  const text = await add('text'),
    card = await add('card'),
    badge = await add('badge', 'inside');
  const bounds = await row(card).boundingBox();
  const box = await phone.boundingBox();
  const original = await doc();
  await row(text).hover();
  await page.mouse.down();
  await page.mouse.move(bounds.x + 60, bounds.y + bounds.height - 3, { steps: 4 });
  const line = page.locator('[data-line=after]');
  await line.waitFor();
  assert.equal(await line.getAttribute('data-node'), badge);
  assert.equal(await page.locator('[data-drop=after]').getAttribute('data-node'), card);
  await page.mouse.move(box.x + (box.width * 23) / 360, box.y + (box.height * 145) / 720, { steps: 6 });
  await page.locator('[data-canvas-guide=inside]').waitFor();
  assert.equal(await page.locator('[data-drop=inside]').getAttribute('data-node'), card);
  assert.equal(await line.count(), 0);
  await page.mouse.up();
  assert.deepEqual(
    find(await doc(), card).item.children.map((n) => n.id),
    [badge, text],
  );
  await action('undo').click();
  assert.deepEqual((await doc()).layers, original.layers);
});

test('authoring flow stages edits across screens, follows links and undoes the group', async (t) => {
  const { page, doc, action } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  const before = await doc();
  const map = page.locator('[data-flow]');
  const link = map.locator('[data-route=deposit-link]');
  await action('flow').click();
  assert.equal(await map.locator('[data-route]:visible').count(), 2);
  assert.equal(await map.locator('[data-wires] path').count(), 2);
  const size = await map.locator('[data-fit]').textContent();
  await map.locator('[data-out]').click();
  assert.notEqual(await map.locator('[data-fit]').textContent(), size);
  await map.locator('[data-fit]').click();
  await link.click();
  await page.keyboard.press('Escape');
  assert.ok(await map.isVisible());
  await link.click();
  await map.locator('[data-flow-page=withholding]').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await map.locator('[data-cancel-flow]').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await action('flow').click();
  await link.click();
  await map.locator('[data-destination]').selectOption('withholding');
  await map.getByLabel('Connect action on Pay', { exact: true }).selectOption({ label: 'Account' });
  await map.locator('[data-flow-page=deposit]').click();
  await map.getByRole('button', { name: 'Actions', exact: true }).click();
  const details = map.getByRole('region', { name: 'Selected action' });
  await details.waitFor();
  assert.ok(await details.getByRole('button', { name: 'Edit action' }).isDisabled());
  assert.equal(await details.getByRole('button', { name: /Preview/ }).count(), 0);
  await page.keyboard.press('Escape');
  assert.ok(await link.isVisible());
  assert.deepEqual((await doc()).layers, before.layers);
  await map.locator('[data-apply-flow]').click();
  assert.equal(find(await doc(), 'deposit-link').item.target, 'withholding');
  assert.equal(find(await doc(), 'pay-title').item.accountTarget, 'deposit');
  await action('flow').click();
  const account = map.locator('[data-route=pay-title][data-key=accountTarget]');
  await account.click();
  await map.locator('[data-destination]').selectOption('');
  assert.ok(await account.isVisible());
  assert.equal(await account.getAttribute('data-edited'), '');
  await account.click();
  await map.locator('[data-flow-page=deposit]').click();
  assert.ok(await map.locator('[data-apply-flow]').isDisabled());
  await map.locator('[data-cancel-flow]').click();
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await action('flow').click();
  await map.locator('[data-flow-step=allocation]').click();
  assert.equal((await doc()).selected, 'allocation');
});

test('authoring flow traces a record change to a form, opens its Inspector and previews the chosen row', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.goto(new URL('index.html?feature=facilities-repairs&design=repair-desk&motion=reduced', page.url()).href);
  await page.locator('[data-file-title]:visible').waitFor();
  const before = await doc();
  const map = page.locator('[data-flow]');
  const panel = map.getByRole('region', { name: 'Selected action' });
  await action('flow').click();
  await map.locator('[data-flow-action]').filter({ hasText: 'Reopen repair' }).press('Enter');
  assert.match(await panel.innerText(), /Status is Resolved.*Status → Open/s);
  await panel.getByRole('button', { name: /Start work/ }).press('Enter');
  await panel.getByRole('button', { name: /Resolve repair/ }).press('Enter');
  assert.match(await panel.innerText(), /Resolution note required.*Status → Resolved/s);
  await panel.getByRole('button', { name: 'Edit form' }).press('Enter');
  const selected = await doc();
  assert.equal(find(selected, selected.selected).item.label, 'Resolve repair');
  assert.deepEqual(selected.layers, before.layers);
  await action('flow').click();
  await map.getByRole('button', { name: 'Actions', exact: true }).click();
  const search = map.getByRole('searchbox');
  await search.fill('does not exist');
  assert.ok(await panel.isHidden());
  await search.fill('reopen repair');
  assert.match(await panel.innerText(), /Reopen repair/);
  await page.keyboard.press('Escape');
  assert.equal(await search.inputValue(), '');
  await page.keyboard.press('Escape');
  await map.getByRole('button', { name: 'Actions', exact: true }).click();
  assert.match(await panel.innerText(), /Reopen repair/);
  const picker = panel.getByRole('combobox', { name: 'Start from' });
  await picker.selectOption({ label: (await picker.locator('option').allTextContents()).find(o => o.includes('Loose handle')) });
  await panel.getByRole('button', { name: 'Preview action' }).click();
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  await stage.getByRole('button', { name: 'Reopen repair' }).waitFor();
  assert.match(await stage.ariaSnapshot(), /Loose handle/);
  assert.deepEqual((await doc()).layers, before.layers);
});

test('authoring flow opens a misleading state transition at its editable setting', async (t) => {
  const { page, action } = await playground(t);
  await page.goto(new URL('index.html?feature=facilities-repairs&design=repair-desk&motion=reduced', page.url()).href);
  await page.locator('[data-file-title]:visible').waitFor();
  const map = page.locator('[data-flow]');
  const panel = map.getByRole('region', { name: 'Selected action' });
  await action('flow').click();
  await map.getByRole('button', { name: 'Reopen repair', exact: true }).click();
  await panel.getByRole('button', { name: 'Edit action' }).click();
  await revealSetting(page, 'setValue');
  const value = page.locator('[data-form]:visible [data-prop=setValue] input');
  await value.fill('Resolved');
  await value.press('Tab');
  await action('flow').click();
  await map.getByRole('button', { name: 'Actions', exact: true }).click();
  await panel.getByRole('button', { name: /always writes the current value/ }).click();
  assert.ok(await value.evaluate(el => document.activeElement === el));
  await value.fill('Working');
  await value.press('Tab');
  await action('flow').click();
  await map.getByRole('button', { name: 'Actions', exact: true }).click();
  assert.match(await panel.innerText(), /Status → Working.*Resolve repair/s);
  assert.doesNotMatch(await panel.innerText(), /always writes the current value/);
});

test('authoring flow fits the full tab and restores a zoomed, panned map without losing edits', async (t) => {
  const { page, doc, action } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  const original = await doc();
  await action('flow').click();
  const flow = page.locator('[data-flow]');
  const view = flow.locator('.pg-map-view');
  const toggle = flow.locator('[data-expand-flow]');
  const zoom = async () => parseInt(await flow.locator('[data-fit]').textContent(), 10);
  const position = () => view.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  const fits = () => view.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight);
  const dialog = await flow.boundingBox();
  const initial = await zoom();
  assert.ok(await fits(), 'the whole design should fit the opening dialog');
  const wires = await flow.locator('[data-wires] path').count();
  assert.ok(wires > 0);
  await flow.getByRole('button', { name: 'Full screen', exact: true }).click();
  assert.deepEqual(await flow.boundingBox(), { x: 0, y: 0, ...page.viewportSize() });
  assert.equal(await toggle.getAttribute('aria-label'), 'Exit full screen');
  assert.ok((await zoom()) > initial);
  assert.equal(await flow.locator('[data-wires] path').count(), wires);
  assert.equal(await view.getAttribute('data-pannable'), null);
  assert.equal(await flow.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  const expanded = await zoom();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(
    (previous) => parseInt(document.querySelector('[data-flow] [data-fit]').textContent, 10) < previous,
    expanded,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.keyboard.press('Escape');
  assert.deepEqual(await flow.boundingBox(), dialog);
  assert.equal(await zoom(), initial);

  for (let i = 0; i < 4; i++) await flow.locator('[data-in]').click();
  await view.evaluate((el) => el.scrollTo(65, 300));
  const manual = await zoom();
  const pan = await position();
  assert.ok(pan.every((v) => v > 0));
  await toggle.click();
  assert.equal(await zoom(), manual);
  await toggle.click();
  assert.deepEqual(await position(), pan);
  await flow.locator('[data-fit]').click();

  const route = flow.locator('[data-route=ask-swap][data-key=target]');
  assert.ok(await fits(), 'Fit restores the overview after manual zoom');
  await route.click();
  const destination = flow.locator('[data-destination]');
  assert.equal(await destination.inputValue(), 'swap-choose');
  assert.ok(await fits(), 'the destination picker must not push the last screen out of view');
  assert.equal(await view.getAttribute('data-pannable'), null);
  await toggle.click();
  assert.equal(await destination.inputValue(), 'swap-choose');
  await page.keyboard.press('Escape'); // First leave the active connection.
  assert.ok(await destination.isHidden());
  assert.ok(await flow.evaluate((el) => el.hasAttribute('data-fullscreen')));
  await route.click();
  await destination.selectOption('choose');
  await page.keyboard.press('Escape'); // Restore the dialog, keeping the draft.
  assert.deepEqual(await flow.boundingBox(), dialog);
  assert.ok(await flow.locator('[data-apply-flow]').isEnabled());
  assert.deepEqual((await doc()).layers, original.layers);
  await toggle.click();
  await flow.locator('[data-apply-flow]').click();
  // The canvas only exposes operations on the current screen. Read the
  // connection back through Flow, just as a designer would.
  await action('flow').click();
  assert.deepEqual(await flow.boundingBox(), dialog);
  assert.equal(await toggle.getAttribute('aria-label'), 'Full screen');
  await route.click();
  assert.equal(await destination.inputValue(), 'choose');
  await flow.locator('[data-close-flow]').click();
  await action('undo').click();
  await action('flow').click();
  await route.click();
  assert.equal(await destination.inputValue(), 'swap-choose');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.ok(await flow.isHidden());
});

test('authoring flow traces and drags a link, cancels cleanly and stages a valid drop at zoom', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  const before = await doc();
  const map = page.locator('[data-flow]');
  const source = map.locator('[data-route=deposit-link]');
  const target = map.locator('[data-flow-page=withholding]');
  const apply = map.locator('[data-apply-flow]');
  const center = async (locator) => {
    const b = await locator.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const drag = async (destination) => {
    await source.hover();
    await page.mouse.down();
    await page.mouse.move(...(await center(destination)), { steps: 7 });
    await map.locator('[data-preview-wire]').waitFor({ state: 'attached' });
  };
  await action('flow').click();
  await map.locator('[data-in]').click();
  await source.hover();
  assert.equal(await map.locator('path[data-traced]').count(), 1);
  assert.ok(await map.locator('article[data-traced] [data-flow-page=deposit]').isVisible());
  await drag(target);
  assert.ok(await map.locator('article[data-landing] [data-flow-page=withholding]').isVisible());
  assert.ok(await map.locator('[data-original-wire]').count());
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.ok(await map.isVisible());
  assert.ok(await apply.isDisabled());
  assert.equal(
    await map.locator('[data-linking],[data-landing],[data-preview-wire],[data-original-wire]').count(),
    0,
  );
  await drag(map.locator('[data-flow-page=main]'));
  assert.equal(await map.locator('[data-landing]').count(), 0);
  await page.mouse.up();
  assert.ok(await apply.isDisabled());
  await drag(map.locator('[data-flow-step]').last());
  await page.mouse.up();
  assert.ok(await apply.isEnabled());
  assert.equal(await map.locator('[data-edited]').count(), 1);
  assert.ok(await map.locator('[data-destination]').isHidden());
  assert.deepEqual((await doc()).layers, before.layers);
  await apply.click();
  assert.equal(find(await doc(), 'deposit-link').item.target, 'withholding');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
  await action('flow').click();
  assert.equal(await map.locator('[data-wires] path').count(), 2);
  assert.equal(await map.locator('[data-edited]').count(), 0);
});

test('authoring flow tracks wheel scrolling under a held link and ignores keyboard activation mid-drag', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  const original = await doc();
  await action('flow').click();
  const map = page.locator('[data-flow]');
  for (let i = 0; i < 4; i++) await map.locator('[data-in]').click();
  await map.locator('[data-route=deposit-link]').hover();
  await page.mouse.down();
  const b = await map.locator('[data-flow-page=withholding]').boundingBox();
  await page.mouse.move(b.x + 32, b.y - 70, { steps: 6 });
  await map.locator('[data-landing] [data-flow-page=deposit]').waitFor();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  assert.equal(await map.locator('[data-preview-wire]').count(), 1);
  assert.ok(await map.locator('[data-destination]').isHidden());
  await page.mouse.wheel(0, 650);
  await map.locator('[data-landing] [data-flow-page=withholding]').waitFor();
  assert.match(await map.locator('footer small').innerText(), /→ Federal withholding/);
  await page.mouse.up();
  assert.deepEqual((await doc()).layers, original.layers);
  await map.locator('[data-route=deposit-link]').focus();
  await page.keyboard.press('Enter');
  assert.ok(await map.locator('[data-destination]').isVisible());
  await page.keyboard.press('Escape');
  await map.locator('[data-apply-flow]').click();
  assert.equal(find(await doc(), 'deposit-link').item.target, 'withholding');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, original.layers);
});

test('authoring flow orders destinations by action, pans on the background and separates self links', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('timecard');
  const before = await doc();
  await action('flow').click();
  const map = page.locator('[data-flow]'),
    view = map.locator('.pg-map-view');
  const order = await map
    .locator('[data-columns]>div:nth-child(2) [data-flow-page] strong')
    .allTextContents();
  assert.deepEqual(order, ['The summary', 'A day', 'A missing punch']);
  for (let i = 0; i < 3; i++) await map.locator('[data-in]').click();
  const b = await view.boundingBox();
  const start = await view.evaluate((v) => v.scrollLeft);
  await page.mouse.move(b.x + 250, b.y + 43);
  await page.mouse.down();
  await page.mouse.move(b.x + 85, b.y + 35, { steps: 6 });
  assert.ok(await map.locator('[data-panning]').count());
  await page.mouse.up();
  assert.ok((await view.evaluate((v) => v.scrollLeft)) > start + 100);
  await map.locator('[data-fit]').click();
  assert.equal(await view.evaluate((v) => v.scrollLeft), 0);
  await page.keyboard.press('Escape');
  assert.deepEqual((await doc()).layers, before.layers);
  await page.locator('[data-study]').selectOption('directory');
  await action('flow').click();
  const loops = await map.locator('[data-wires] path').evaluateAll((paths) =>
    paths
      .map((path) => path.getBBox())
      .filter((b) => b.width < 60)
      .map((b) => b.width),
  );
  assert.equal(loops.length, 2);
  assert.notEqual(loops[0], loops[1]);
});

test('authoring studio previews, names and restores isolated states without changing data or undo', async (t) => {
  const { page, doc, frame, action, mode } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  const before = await doc();
  const screen = await frame();
  const studio = page.locator('[data-studio]');
  const preset = (name) => studio.getByRole('button', { name, exact: true }).click();
  await action('studio').click();
  for (const [label, id] of [
    ['Loading', 'loading'],
    ['Empty', 'empty'],
    ['Offline', 'offline'],
    ['Error', 'failed'],
  ]) {
    await preset(label);
    assert.equal(find(await doc(), 'employees').item.scenario, id);
    assert.deepEqual((await doc()).tables, before.tables);
  }
  assert.ok(!(await frame()).equals(screen));
  await studio.locator('[data-long]').check();
  await studio.getByLabel('Scenario name').fill('Unavailable');
  await preset('Save');
  await preset('As designed');
  assert.deepEqual((await doc()).layers, before.layers);
  await studio.locator('[data-recall]').selectOption('Unavailable');
  assert.equal(find(await doc(), 'employees').item.scenario, 'failed');
  assert.ok(await studio.locator('[data-long]').isChecked());
  await mode('preview');
  assert.deepEqual((await doc()).layers, before.layers);
  await mode('design');
  await action('studio').click();
  await studio.locator('[data-recall]').selectOption('Unavailable');
  await studio.locator('[data-forget]').click();
  assert.ok(await studio.locator('[data-recall]').isHidden());
  await page.keyboard.press('Escape');
  assert.ok(await studio.isHidden());
  assert.ok(await action('undo').isDisabled());
  assert.deepEqual((await doc()).layers, before.layers);
});

test('authoring studio compares bound labels without losing the scenario or changing its data', async (t) => {
  const { page, phone, doc, action, screen } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  await action('studio').click();
  const before = await doc();
  const studio = page.locator('[data-studio]');
  const hold = studio.getByRole('button', { name: 'Hold to compare' });
  const long = studio.locator('[data-long]');
  // Crop inside the bound rows. A change to the literal top bar alone must not pass.
  const rows = async (y) => {
    await page.waitForTimeout(420);
    const box = await phone.boundingBox();
    return page.screenshot({ clip: { x: box.x + 54, y: box.y + y, width: box.width - 100, height: 58 } });
  };
  const normal = await rows(359);
  assert.ok(await hold.isDisabled());
  await long.check();
  const stressed = await rows(359);
  assert.ok(!stressed.equals(normal));
  assert.deepEqual((await doc()).tables, before.tables);
  await studio.getByLabel('Scenario name').fill('Long names');
  await studio.getByRole('button', { name: 'Save', exact: true }).click();
  const scenario = await doc();
  await hold.hover();
  await page.mouse.down();
  await page.mouse.move(400, 380);
  assert.deepEqual((await doc()).layers, before.layers);
  assert.ok((await rows(359)).equals(normal));
  await page.mouse.up();
  assert.deepEqual(await doc(), scenario);
  assert.ok((await rows(359)).equals(stressed));
  assert.equal(await studio.locator('[data-recall]').inputValue(), 'Long names');
  await hold.focus();
  await page.keyboard.down('Space');
  assert.deepEqual((await doc()).layers, before.layers);
  await page.keyboard.press('Escape');
  await page.keyboard.up('Space');
  assert.ok(await studio.isVisible());
  assert.deepEqual(await doc(), scenario);
  await page.keyboard.down('Enter');
  assert.equal(await hold.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Enter');
  assert.deepEqual(await doc(), scenario);
  await page.keyboard.press('Escape');
  await screen(1);
  await action('studio').click();
  const identity = await rows(156);
  await long.check();
  assert.ok(!(await rows(156)).equals(identity), 'linked identity also stress tests its resolved labels');
  assert.deepEqual((await doc()).tables, before.tables);
  assert.ok(await action('undo').isDisabled());
});

test('authoring studio keeps the chosen Duo day through Empty, Long labels and comparison', async (t) => {
  const { page, action } = await playground(t);
  await page.locator('[data-study]').selectOption('schedule');
  await page.locator('[data-device=duo]').click();
  const duo = page.locator('[data-duo]');
  const read = async () => JSON.parse(await duo.getAttribute('data-document'));
  const active = duo.locator('.sc-list [aria-pressed=true]');
  await duo.locator('[data-day="8"]').click();
  const before = await read();
  const title = duo.locator('.sc-route strong');
  const job = await title.textContent();
  await action('studio').click();
  const studio = page.locator('[data-studio]');
  await studio.locator('[data-long]').check();
  assert.equal(await title.textContent(), job + ' — North district operations');
  const badge = duo
    .locator('.sc-job small')
    .filter({ hasText: /^Approved$/ })
    .first();
  assert.equal(
    await badge.evaluate((el) => {
      const line = document.createRange();
      line.selectNodeContents(el);
      return line.getClientRects().length;
    }),
    1,
    'the status stays on one line when a long title wraps',
  );
  assert.equal(await active.locator('.sc-job strong').textContent(), await title.textContent());
  assert.ok(
    await duo.locator('.sc-job').evaluateAll((items) =>
      items.every((item) => {
        const row = item.parentElement.getBoundingClientRect();
        const text = item.getBoundingClientRect();
        return text.top >= row.top - 1 && text.bottom <= row.bottom + 1;
      }),
    ),
  );
  const week = duo.locator('.sc-week');
  const offset = await week.evaluate((el) => (el.scrollTop = el.scrollHeight - el.clientHeight));
  assert.ok(offset > 0);
  await studio.locator('[data-compare-state]').press('Space', { delay: 150 });
  assert.equal(await week.evaluate((el) => el.scrollTop), offset);
  await studio.getByRole('button', { name: 'Empty', exact: true }).click();
  assert.equal(await active.getAttribute('data-day'), '8');
  assert.ok(await duo.locator('.sc-free').isVisible());
  assert.deepEqual((await read()).tables, before.tables);
  const hold = studio.locator('[data-compare-state]');
  await hold.focus();
  await page.keyboard.down('Space');
  assert.equal(await title.textContent(), job);
  assert.equal(await active.getAttribute('data-day'), '8');
  await page.keyboard.up('Space');
  assert.ok(await duo.locator('.sc-free').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await active.getAttribute('data-day'), '8');
  assert.deepEqual(await read(), before);
  assert.ok(await action('undo').isDisabled());
});

test('authoring studio restores a scrolled comparison, hides absent actions and rejects partial recall', async (t) => {
  const { page, action, phone, doc, frame, row } = await playground(t);
  const study = page.locator('[data-study]');
  await study.selectOption('directory');
  await study.selectOption('time-off');
  await study.selectOption('directory');
  assert.equal(await page.locator('[data-screens-nav] button:visible').count(), 2);
  await action('studio').click();
  await page.locator('[data-long]').check();
  const top = await frame();
  await phone.hover();
  await page.mouse.wheel(0, 700);
  await page.mouse.move(20, 30);
  const scrolled = await frame();
  assert.ok(!scrolled.equals(top));
  await page.locator('[data-compare-state]').focus();
  await page.keyboard.down('Space');
  assert.ok(!(await frame()).equals(scrolled));
  await page.keyboard.up('Space');
  assert.ok((await frame()).equals(scrolled));
  await study.selectOption('clock');
  await page.locator('[data-inspect=out]').waitFor({ state: 'hidden' });
  assert.ok(await page.locator('[data-inspect=slider]').isVisible());
  await study.selectOption('pay');
  await page.setViewportSize({ width: 1220, height: 700 });
  await page.locator('[data-inspect=deposit-link]').selectOption('busy');
  await page.locator('[data-inspect=withholding-link]').selectOption('error');
  const both = (await doc()).states;
  await page.getByLabel('Scenario name').fill('Two overrides');
  await page.locator('[data-name-scenario] button').click();
  const hold = page.locator('[data-compare-state]');
  const tray = page.locator('.pg-studio-content');
  const nav = page.locator('[data-inspect=pay-navigation]');
  assert.equal(await nav.locator('option[value=pressed]').count(), 0);
  assert.equal(await nav.locator('option[value=focused]').count(), 1);
  await tray.evaluate((el) => (el.scrollTop = 0));
  const pinned = await hold.boundingBox();
  await tray.evaluate((el) => (el.scrollTop = el.scrollHeight));
  assert.ok(await tray.evaluate((el) => el.scrollTop > 0));
  assert.deepEqual(await hold.boundingBox(), pinned);
  await row('deposit-link').click();
  await revealSetting(page, 'variant');
  await page.locator('[data-form=action-row] [data-prop=variant] [data-value=compact]').click();
  await action('studio').click();
  const recall = page.locator('[data-recall]');
  await recall.selectOption('Two overrides');
  assert.ok(await page.locator('[data-state-warning]').isVisible());
  assert.deepEqual((await doc()).states, {});
  await action('undo').click();
  await recall.selectOption('Two overrides');
  assert.deepEqual((await doc()).states, both);
  assert.ok(await page.locator('[data-state-warning]').isHidden());
});

test('authoring studio shows real input errors and offers one control per date', async (t) => {
  const { page, frame, screen, action } = await playground(t);
  await screen(1);
  await action('studio').click();
  const studio = page.locator('[data-studio]');
  assert.equal(await studio.locator('[data-inspect]').count(), 3);
  const dates = await frame();
  await studio.locator('[data-inspect=start-field]').selectOption('disabled');
  assert.ok(!(await frame()).equals(dates));
  await page.locator('[data-study]').selectOption('pay');
  await screen(1);
  await action('studio').click();
  const account = await frame();
  await studio.locator('[data-inspect=type]').selectOption('error');
  assert.ok(!(await frame()).equals(account));
  await studio.getByRole('button', { name: 'As designed', exact: true }).click();
  assert.ok((await frame()).equals(account));
});

test('authoring suggestions respect the formatter even when the original column is cleared', async (t) => {
  const design = exercises.expenses.create();
  const cost = find(design, 'cost');
  cost.item.column = 'merchant';
  assert.ok(checkDesign(design).some((f) => f.id === 'cost' && f.key === 'format'));
  const { page, row, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('expenses');
  await row('cost').click();
  const form = page.locator('[data-form=text]');
  await revealSetting(page, 'column');
  await form.locator('[data-prop=column] select').selectOption('');
  await revealSetting(page, 'label');
  await form.locator('[data-prop=label] input').fill('Merchant');
  assert.equal(await form.locator('[data-suggest=merchant]').count(), 0);
  assert.equal(await form.locator('[data-prop=column] option[value=merchant]').count(), 0);
  await form.locator('[data-prop=format] select').selectOption('plain');
  await form.locator('[data-suggest=merchant]').click();
  assert.equal(find(await doc(), 'cost').item.column, 'merchant');
  assert.ok(await form.locator('[data-prop=format] option[value=usd]').isDisabled());
});

test('authoring guidance explains a blocked insert and proposes exact, optional bindings', async (t) => {
  const { page, doc, row, action } = await playground(t);
  await page.locator('[data-study]').selectOption('pay');
  await row('deposit-link').click();
  const field = page.locator('[data-form=action-row] [data-prop=target]');
  await revealSetting(page, 'target');
  await field.locator('select').selectOption('');
  assert.equal(find(await doc(), 'deposit-link').item.target, '');
  assert.ok((await action('checks').getAttribute('data-alert')) !== null);
  assert.match(await field.locator('[data-suggest] small').textContent(), /^Form · \d+ steps$/);
  await field.getByRole('button', { name: /Use Direct deposit/ }).click();
  assert.equal(find(await doc(), 'deposit-link').item.target, 'deposit');
  await action('library').click();
  await page.locator('[data-add=card]').click();
  await action('inside').click();
  await page.locator('[data-find]').fill('card');
  assert.match(await page.locator('[data-no-matches]').textContent(), /Cards cannot nest/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1220, height: 700 });
  await page.locator('[data-study]').selectOption('directory');
  await row('employee').click();
  const read = page.locator('[data-form=text] [data-prop=column]');
  await revealSetting(page, 'column');
  await read.locator('select').selectOption('');
  assert.equal(find(await doc(), 'employee').item.column, '');
  assert.equal(await read.locator('[data-suggest] small').textContent(), 'People · Maya Chen');
  assert.ok(await read.locator('[data-sample]').isHidden());
  await read.locator('[data-suggest]').scrollIntoViewIfNeeded();
  const select = read.locator('select');
  const before = await select.boundingBox();
  await read.getByRole('button', { name: /Use Name/ }).click();
  assert.equal(find(await doc(), 'employee').item.column, 'name');
  assert.ok(await read.locator('[data-suggest]').isHidden());
  assert.equal(await read.locator('[data-sample]').textContent(), 'text · Maya Chen · Leo Park');
  const sample = await read.locator('[data-sample]').boundingBox();
  assert.ok(Math.abs((await select.boundingBox()).y - before.y) < 1.5);
  assert.ok(sample.y + sample.height <= (await page.locator('[data-layer-actions]').boundingBox()).y);
  await action('undo').click();
  assert.equal(find(await doc(), 'employee').item.column, '');
  assert.equal(await read.locator('[data-suggest] small').textContent(), 'People · Maya Chen');
});

test('authoring map ranks cycles and disconnected pages once and omits inactive actions', () => {
  const design = payExample(),
    target = find(design, 'deposit-link').item;
  const submit = find(design, 'deposit-review-next').item;
  submit.target = 'main';
  target.action = 'none';
  const graph = routes(design);
  assert.ok(!graph.some((l) => l.entry.item === target));
  assert.ok(graph.some((l) => l.entry.item === submit && l.target === 'main'));
  assert.ok(checkDesign(design).some((f) => f.id === 'deposit' && f.standalone));
  target.action = 'open';
  const ranked = flowColumns(design.layers, routes(design));
  assert.deepEqual(
    ranked.map((g) => g.map((p) => p.id)),
    [['main'], ['deposit', 'withholding']],
  );
  assert.ok(!checkDesign(design).some((f) => f.standalone));
  assert.equal(routes(initial()).filter((l) => l.fixed && l.target === 'request').length, 1);
});

test('authoring recommendations skip ambiguous matches and existing bindings', () => {
  const d = exercises.directory.create();
  const employee = find(d, 'employee');
  const choices = bindingOptions(employee, 'field', d, 'column');
  assert.equal(recommend(employee, 'column', choices, d), undefined);
  employee.item.column = '';
  assert.equal(recommend(employee, 'column', choices, d).id, 'name');
  assert.equal(recommend(employee, 'column', [...choices, { id: 'copy', name: ' NAME ' }], d), undefined);
  const people = find(d, 'employees');
  people.item.target = '';
  find(d, 'profile').item.source = 'other-table';
  assert.equal(recommend(people, 'target', bindingOptions(people, 'destination', d, 'target'), d), undefined);
});

test('authoring placement distinguishes horizontal moves, nesting and dropping back on the same slot', () => {
  const d = initial(),
    index = new Map(entries(d.layers).map((e) => [e.item.id, e]));
  const from = index.get('hours'),
    to = index.get('name');
  assert.deepEqual(placement(from, to, index, 0.02, 0.8), {
    id: 'key-row',
    at: to.index,
    side: 'before',
    across: true,
  });
  assert.equal(placement(from, to, index, 0.98, 0.1), undefined);
  assert.equal(placement(index.get('legend'), to, index, 0.4, 0.4), undefined);
  assert.equal(placement(index.get('top'), to, index, 0.1, 0.1), undefined);
});

test('the built Schedule design opens from the collection with editable sources and replayable conditions', async t => {
  const {page, doc, mode, row, action, click, frame} = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=requests&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({timeout:15000});
  const title = page.locator('[data-file-title]');
  assert.equal(await title.textContent(), 'Swap and cover');
  await title.click();
  assert.equal(await page.locator('[data-write-design]').isVisible(), false);
  await page.locator('[data-close-library]').click();
  await row('hours').click();
  await page.locator('[data-domain]').click();
  assert.equal(await page.locator('[data-domain-sources]').inputValue(), 'shift.hours');
  assert.match(await page.locator('[data-domain-body]').textContent(), /Unverified/);
  await page.locator('[data-domain-close]').click();
  await action('data').click();
  const source = page.locator('[data-column-source=total]');
  assert.equal(await source.inputValue(),'shift.hours');
  await source.selectOption('');
  await page.locator('[data-tables-dialog] [data-apply]').click();
  assert.ok(await title.evaluate(el => el.hasAttribute('data-dirty')));
  await action('undo').click();
  assert.equal(await title.evaluate(el => el.hasAttribute('data-dirty')),false);
  await row('incoming').click();
  await action('studio').click();
  const recall = page.locator('[data-recall]');
  const actions = async () => entries((await doc()).layers).filter(e => e.item.operation).map(e => e.item.label);
  await recall.selectOption({label:'Swap with missing shift times'});
  assert.deepEqual(await actions(),['Decline']);
  assert.equal((await doc()).tables[0].rows[0].total,'');
  await recall.selectOption({label:'Reply permission removed'});
  assert.deepEqual(await actions(),[]);
  await recall.selectOption({label:'Cover on the old service'});
  assert.deepEqual(await actions(),['Accept','Decline']);
  await recall.selectOption({label:'Cover as designed'});
  assert.equal((await doc()).tables[0].rows[0].total,'7.5');
  await mode('preview');
  await click(180,600);
  assert.match(await page.locator('[data-sim-status]').textContent(),/Accepted/);
  const person = (id) => page.locator('[data-person="' + id + '"]').click();
  const status = () => page.locator('[data-sim-status]').textContent();
  await person('priya');
  await frame();
  assert.deepEqual(await actions(), []);
  assert.match(await status(), /no longer open/);
  assert.doesNotMatch(await status(), /Sam/);
  await person('sam');
  assert.match(await status(), /Accepted/);
  await page.locator('[data-restart-sim]').click();
  await frame();
  await click(180,660);
  assert.match(await page.locator('[data-sim-status]').textContent(),/Declined/);
  await person('priya');
  await frame();
  assert.deepEqual(await actions(), ['Accept', 'Decline']);
  await click(180,600);
  assert.match(await status(), /Accepted/);
  await person('sam');
  assert.match(await status(), /Declined/);
  await mode('design');
  await mode('preview');
  assert.deepEqual(await actions(), ['Accept','Decline']);
  await mode('design');
  assert.equal(await title.evaluate(el => el.hasAttribute('data-dirty')),false);
});

test('a workspace link cannot open or write a matching checkout design when the service is disabled', async (t) => {
  const { page } = await playground(t);
  await page.route('**/playground/library/index.json', async (route) => {
    const index = await (await route.fetch()).json();
    await route.fulfill({ json: { ...index, branch: 'work', writable: true } });
  });
  const requests = [];
  page.on('request', (request) => {
    if (request.url().includes('/library/schedule/')) requests.push(request.url());
  });
  await page.goto(new URL('index.html?workspace=local&feature=schedule&design=requests', page.url()).href);
  const error = page.locator('[data-file-note][data-error]');
  await error.waitFor({ timeout: 15000 });
  await page.locator('[data-close-library]').click();
  await page.keyboard.press('Control+s');
  await error.waitFor();
  assert.match(await error.innerText(), /local workspace/);
  assert.ok(await page.locator('[data-write-design]').isHidden());
  assert.deepEqual(requests, []);
});

test('retrying a workspace copy after a lost reply preserves its request and separates identical slugs', async (t) => {
  const { page } = await playground(t);
  const requests = [];
  let privateReads = 0;
  await page.route('**/playground/library/index.json', async (route) => {
    const index = await (await route.fetch()).json();
    await route.fulfill({ json: { ...index, writable: false, workspace: true } });
  });
  await page.route('**/playground/workspace/index.json', (route) => {
    privateReads++;
    const designs = requests.length ? [{ id: 'requests', name: 'Requests' }] : [];
    return route.fulfill({ json: { writable: true, workspaceId: 'test', identity: 'local',
      features: [{ id: 'schedule', name: 'Schedule', designs }] } });
  });
  await page.route('**/playground/workspace/schedule/requests.json', (route) => {
    requests.push(route.request().postDataJSON());
    // The first write succeeded, but the response was truncated. Refreshing
    // the picker shows the already-created copy before the retry.
    if (requests.length === 1) return route.fulfill({ body: '{' });
    return route.fulfill({ json: { document: requests[0].document, revision: 'local', domain: 'schedule' } });
  });
  await page.goto(new URL('index.html?feature=schedule&design=requests', page.url()).href);
  const title = page.locator('[data-file-title]');
  await title.waitFor({ timeout: 15000 });
  assert.equal(privateReads, 0);
  for (let i = 0; i < 2; ++i) {
    await title.click();
    if (!i) {
      await page.locator('[data-workspace-key]').fill('local-test-key');
      await page.locator('[data-workspace-key]').press('Enter');
    }
    await page.locator('[data-feature-picker]').selectOption('schedule');
    await page.locator('[data-design-name]').fill('Requests');
    await page.locator('[data-copy-design]').click();
    if (!i) {
      await page.locator('[data-file-note][data-error]').waitFor();
      await page.locator('[data-close-library]').click();
    }
  }
  await page.locator('[data-library-dialog]').waitFor({ state: 'hidden' });
  assert.ok(requests[0].requestId && requests[0].source.revision);
  assert.equal(requests[0].source.kind, 'library');
  assert.deepEqual(requests[1], requests[0]);
  assert.equal(new URL(page.url()).searchParams.get('workspace'), 'local');
  assert.equal(await title.innerText(), 'Requests');
  await title.click();
  await page.locator('[data-feature-picker]').selectOption('library:schedule');
  await page.locator('[data-design-list]').getByRole('button', { name: /^Swap and cover Open/ }).click();
  await page.locator('[data-library-dialog]').waitFor({ state: 'hidden' });
  assert.equal(new URL(page.url()).searchParams.has('workspace'), false);
  assert.equal(await title.innerText(), 'Swap and cover');
});

test('screen search, scenario repair and Duo assignments work across a large design', async (t) => {
  const { page, doc, action, screen } = await playground(t);
  await page.route('**/playground/library/schedule/requests.json', async (route) => {
    const response = await route.fetch();
    const file = await response.json();
    const { layouts, scenarios } = file.document;
    let i = 0;
    const clone = (node) => duplicate(node, () => 'large-' + ++i);
    for (let n = 2; n <= 9; n++) {
      const copy = clone(layouts.phone[0]);
      copy.label = 'Offer ' + n;
      layouts.phone.push(copy);
    }
    scenarios[0].page = 'deleted-screen';
    await route.fulfill({ response, json: file });
  });
  await page.goto(new URL('index.html?feature=schedule&design=requests&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({timeout:15000});
  const search = page.locator('[data-screen-search]');
  await search.fill('Offer 9');
  assert.equal(await page.locator('[data-screens-nav] button:visible').count(), 1);
  await search.press('Enter');
  assert.equal((await doc()).layers[(await doc()).page].label, 'Offer 9');
  assert.ok(await action('library').isEnabled());
  const cost = await page.locator('[data-form=board] [data-prop=label] input').evaluate((input) => {
    const times = [];
    for (const suffix of ['a', 'ab', 'abc', 'abcd', 'abcde', 'abcdef', '']) {
      const start = performance.now();
      input.value = 'Offer 9' + suffix;
      input.dispatchEvent(new Event('input', {bubbles:true}));
      times.push(performance.now() - start);
    }
    return times.sort((a,b) => a-b)[3];
  });
  t.diagnostic('Nine screens · median synchronous label edit ' + cost.toFixed(1) + ' ms');
  await action('checks').click();
  await page.locator('[data-finding=deleted-screen]').click();
  const repair = page.locator('[data-repair-scenario]');
  await repair.locator('select').selectOption({label:'Offer 9'});
  await repair.locator('[data-apply-review]').click();
  await action('studio').click();
  assert.ok((await page.locator('[data-recall]').textContent()).includes('Cover as designed'));
  await action('studio').click();
  await page.locator('[data-device=duo]').click();
  await page.locator('[data-layout-switch]').click();
  await page.locator('[data-new-page]').selectOption('split');
  const layout = async () => JSON.parse(await page.locator('[data-duo]').getAttribute('data-document')).layers[0];
  const second = (await layout()).id;
  await screen(0);
  assert.notEqual((await layout()).id, second);
  await page.locator('[data-device=iphone]').click();
  await page.locator('[data-duo-target]').selectOption(second);
  await page.locator('[data-device=duo]').click();
  assert.equal((await layout()).id, second);
  await page.locator('[data-device=iphone]').click();
  assert.equal((await doc()).layers[(await doc()).page].label, 'Offer 9');
});

test('participant navigation and a live row selection survive device changes and stale clicks', async (t) => {
  const { page, phone, doc, click, frame, mode } = await playground(t);
  await page.route('**/playground/library/schedule/requests.json', async (route) => {
    const response = await route.fetch();
    const file = await response.json();
    const {layouts,tables} = file.document;
    tables[0].rows.push({ id:'tuesday', cells: { ...tables[0].rows[0].cells, day:'Tuesday', start:'11',end:'14' } });
    const open = layer('button', 'open-offer', {label:'Open request', target:'incoming', full:true});
    layouts.phone.unshift(layer('board', 'offers', {
      source:'invitation', record:'tuesday', label:'Open invitations', underStatus:true,
    }, [open]));
    await route.fulfill({ response, json:file });
  });
  await page.goto(new URL('index.html?feature=schedule&design=requests&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({timeout:15000});
  await mode('preview');
  const status = () => page.locator('[data-sim-status]').textContent();
  const participant = async (name) => {
    await page.locator('[data-person=' + name + ']').click();
    await frame();
  };
  assert.equal(await status(),'Open invitations');
  await click(180,120);
  await frame();
  assert.match(await status(),/Sam/);
  const stamp = find(await doc(), 'accept').item.ticket;
  await participant('priya');
  assert.equal(await status(), 'Open invitations');
  await click(180,120);
  await frame();
  assert.match(await status(),/Priya/);
  await phone.evaluate((el, stamp) => el.dispatchEvent(new CustomEvent('aura:operation', {
    detail: JSON.stringify([stamp,'accept',1])
  })), stamp);
  assert.doesNotMatch(await status(), /Accepted/);
  await click(180,600);
  assert.match(await status(),/Accepted/);
  await participant('sam');
  assert.match(await status(),/no longer open/);
  for (const profile of ['duo','ipad','iphone']) {
    await page.locator('[data-resize=' + profile + ']').click();
    await frame();
    assert.match(await status(), /no longer open/);
    const card = await page.locator('[data-simulation]').boundingBox();
    const device = await page.locator('.pg-phone').boundingBox();
    assert.ok(card.x + card.width <= device.x, profile + ' overlaps the participant controls');
    if (profile !== 'iphone') {
      await page.locator('[data-pose]').click();
      await frame();
      assert.match(await status(),/no longer open/);
    }
  }
  await participant('priya');
  assert.match(await status(), /Accepted/);
  await page.locator('[data-restart-sim]').click();
  await frame();
  assert.equal(await status(), 'Open invitations');
});

test('Design samples match the live participant screens, keep hidden actions editable and leave Preview fresh', async (t) => {
  const { page, frame, mode, doc, click, screen, row, action } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&point=sam-cover&motion=reduced', page.url()).href);
  await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
  const capture = async () => {
    await page.mouse.move(4, 360);
    return frame();
  };
  const incoming = await capture();
  await page.locator('[data-person=maya]').click();
  await frame();
  await click(110, 265);
  const pending = await capture();
  await click(135, 665);
  const request = await capture();
  assert.ok(find(await doc(), 'cancel'));
  await mode('design');
  await screen(6);
  assert.ok((await capture()).equals(incoming), 'incoming invitation');
  await screen(4);
  assert.ok((await capture()).equals(request), 'requester progress and replies');
  assert.equal(find(await doc(), 'repeat-cover'), undefined);
  await row('repeat-cover').click();
  assert.ok(find(await doc(), 'repeat-cover'));
  await row('request').click();
  assert.ok((await capture()).equals(request));
  await screen(5);
  assert.ok((await capture()).equals(pending), 'pending sheet and schedule underneath');
  const sample = page.locator('[data-screen-sample]');
  const point = sample.locator('[data-sample-point]');
  const actor = sample.locator('[data-sample-person]');
  await sample.locator('summary').click();
  assert.equal(await point.inputValue(), 'sam-cover');
  assert.equal(await actor.inputValue(), 'maya');
  await actor.selectOption('sam');
  const empty = await capture();
  assert.ok(!empty.equals(pending), 'a request awaiting your answer is outside Pending');
  await row('no-pending').click();
  await action('remove').click();
  await row('pending').click();
  assert.ok(!(await capture()).equals(empty), 'the empty sheet has guidance');
  await action('undo').click();
  await row('pending').click();
  assert.ok((await capture()).equals(empty));
  await action('undo').click();
  assert.ok((await capture()).equals(pending));
  await point.selectOption('sam-swap');
  assert.equal(await actor.inputValue(), 'maya');
  assert.ok((await doc()).tables[0].rows.some((r) => r.queue === 'You asked' && r.heading.startsWith('Swap')));
  await point.selectOption('');
  assert.equal((await doc()).sampled, undefined);
  assert.ok((await doc()).tables[0].rows.some((r) => r.note === 'Could you take my Friday shift?'));
  await mode('preview');
  await frame();
  assert.equal((await doc()).sampled, undefined);
  assert.equal((await doc()).participant, 'maya');
  assert.ok((await doc()).tables[0].rows.every((r) => !r.queue));
});

test('a missing Design sample stays repairable without playing a different point', async (t) => {
  const { page, doc, action, screen, frame } = await playground(t);
  await page.route('**/playground/library/schedule/cover.json', async (route) => {
    const file = await (await route.fetch()).json();
    file.document.layouts.phone.find((p) => p.id === 'pending').samplePoint = 'removed-point';
    await route.fulfill({ json: file });
  });
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await screen(5);
  await frame();
  const details = page.locator('[data-screen-sample]');
  assert.equal((await doc()).sampled, undefined);
  assert.match(await details.textContent(), /Showing table rows/);
  await action('checks').click();
  await page.locator('[data-finding=pending]', { hasText: 'Design sample' }).click();
  assert.ok(await details.locator('select[data-sample-point]').isVisible());
  await details.locator('select[data-sample-point]').selectOption('sam-cover');
  assert.equal((await doc()).sampled, true);
  assert.ok((await doc()).tables[0].rows.some((r) => r.queue === 'You asked'));
  await action('undo').click();
  assert.equal((await doc()).sampled, undefined);
  assert.equal(await page.locator('[data-file-title]').getAttribute('data-dirty'), null);
});

test('a Design sample follows a generated receipt and restores the authored row when cleared', async (t) => {
  const { page, doc, screen, action } = await playground(t);
  await page.route('**/playground/library/schedule/cover.json', async (route) => {
    const file = await (await route.fetch()).json();
    const point = file.document.points.find((p) => p.id === 'closed-requests');
    point.steps.push({ ...point.start, ...point.actions[0] });
    point.start = {
      person: 'maya', page: 'past-request',
      record: { table: 'history', row: 'key', collection: 'history.key', key: 'request-2' },
    };
    point.actions = [];
    await route.fulfill({ json: file });
  });
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await screen(10);
  const summary = page.locator('[data-screen-sample] summary');
  const row = page.locator('[data-form]:not([hidden]) [data-prop=record]');
  const record = async () => find(await doc(), 'past-request').item.record;
  assert.equal(await record(), '2');
  assert.match(await summary.innerText(), /Maya · Row 2/);
  await revealSetting(page, 'source');
  assert.ok(await row.isHidden());
  await summary.click();
  await page.locator('[data-sample-point]').selectOption('');
  assert.equal(await record(), '1');
  assert.ok(await row.isVisible());
  await action('undo').click();
  assert.equal(await record(), '2');
  assert.ok(await row.isHidden());
});

test('empty Schedule outcomes take no space in Design and still accept an empty message', async (t) => {
  const { page, row, frame, action, doc } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  const schedule = async () => {
    await row('week').click();
    await page.mouse.move(5, 360);
    return frame();
  };
  const initial = await schedule();
  await row('my-news').click();
  const message = page.locator('[data-form="collection"] [data-prop="empty"] input');
  assert.equal(await message.inputValue(), '');
  await revealSetting(page, 'empty');
  await message.fill('No updates');
  assert.ok(!(await schedule()).equals(initial), 'an authored empty state must stay visible');
  await row('my-news').click();
  await revealSetting(page, 'empty');
  await message.fill('');
  assert.ok((await schedule()).equals(initial), 'clearing the message restores the original spacing');
  for (const id of ['my-news', 'their-news']) {
    await row(id).click();
    await action('remove').click();
    assert.equal(find(await doc(), id), undefined);
    assert.ok((await schedule()).equals(initial), 'removing ' + id + ' must not shift the controls');
  }
});

test('an empty bound line collapses its enclosing layouts until a fallback is supplied', async (t) => {
  const { page, row, frame, action, screen } = await playground(t);
  await page.route('**/playground/library/schedule/cover.json', async (route) => {
    const response = await route.fetch();
    const file = await response.json();
    const request = file.document.layouts.phone.find((p) => p.id === 'request');
    // Exercise the underlying row, which has no explanation yet.
    delete request.samplePoint;
    delete request.samplePerson;
    const position = request.children.findIndex((n) => n.id === 'request-meaning');
    const line = request.children[position];
    request.children[position] = layer('card', 'optional-card', {}, [
      layer('layout', 'optional-group', {}, [line]),
    ]);
    // Only the repeated table has a name field. Checking it against the
    // parent shift would hide a perfectly good row.
    request.children.splice(position + 1, 0, layer('layout', 'roster', { repeat: 'coworkers', scope: 'first' }, [
      layer('text', 'coworker-name', { column: 'name' }),
    ]));
    await route.fulfill({ response, json: file });
  });
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await screen(4);
  const request = async () => {
    await row('request').click();
    await page.mouse.move(5, 360);
    return frame();
  };
  const initial = await request();
  const fallback = page.locator('[data-form="text"] [data-prop="fallback"] input');
  await row('request-meaning').click();
  await revealSetting(page, 'fallback');
  await fallback.fill('Waiting for a response');
  assert.ok(!(await request()).equals(initial), 'a fallback brings back the whole card');
  await row('request-meaning').click();
  await revealSetting(page, 'fallback');
  await fallback.fill('');
  assert.ok((await request()).equals(initial));
  await row('optional-card').click();
  await action('remove').click();
  assert.ok((await request()).equals(initial), 'a hidden group must leave no padding or card chrome');
  await row('roster').click();
  await action('remove').click();
  assert.ok(!(await request()).equals(initial), 'a populated repeat must remain visible on a bound page');
});

async function openCoverShift(page, click) {
  // Scroll Friday clear of the floating navigation pill.
  await click(136, 384);
  await page.mouse.wheel(0, 210);
  await page.waitForTimeout(450);
  await click(120, 532);
  await showShiftActions(page);
}

async function showShiftActions(page) {
  await page.mouse.wheel(0, 650);
  await page.waitForTimeout(450);
}

test('Cover journey uses the authored picker, participant visits and current confirmations', async (t) => {
  const { page, phone, doc, mode, click, frame } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await phone.evaluate((el) =>
    el.addEventListener('aura:preview-route', (event) => {
      const [, actor, page] = JSON.parse(event.detail);
      el.dataset.testRoute = actor + '/' + page;
    }),
  );
  const route = async (expected) => assert.equal(await phone.getAttribute('data-test-route'), expected);
  await mode('preview');
  const status = () => page.locator('[data-sim-status]').textContent();
  const actor = async (name) => {
    await page.locator('[data-person=' + name + ']').click();
    await page.waitForTimeout(350);
    assert.equal((await doc()).participant, name);
  };
  const rows = async (index = 0) => (await doc()).tables[index].rows;
  const live = async () => (await rows()).find((r) => r.direction);
  const mine = async () => {
    const timeline = find(await doc(), 'assignments').item;
    assert.equal(timeline.type, 'timeline');
    const records = await rows();
    const dates = records.filter((r) => r[timeline.date] && r.key).map((r) => r.key);
    assert.deepEqual(
      dates,
      records.filter((r) => r.mine === 'yes').map((r) => r.key),
    );
    return dates;
  };
  const actions = async () =>
    entries((await doc()).layers)
      .filter((e) => e.item.operation)
      .map((e) => e.item.operation);
  const begin = async () => {
    assert.equal((await doc()).participant, 'maya');
    assert.equal(await live(), undefined);
    await openCoverShift(page, click);
    assert.deepEqual(await actions(), ['request.findSwap', 'request.findCover']);
    await click(165, 668);
    await click(135, 668); // no footer before making a selection
    assert.deepEqual(await actions(), []);
    await click(100, 432); // Sam
    await click(125, 368); // Priya
    await click(165, 668);
    assert.deepEqual(await actions(), ['request.cover']);
  };
  await begin();
  await click(110, 560);
  await page.keyboard.type('Thanks for the help!');
  await actor('sam');
  assert.equal(await live(), undefined);
  await actor('maya');
  await click(224, 668);
  assert.equal((await live()).key, 'maya-18');
  assert.equal((await live()).note, 'Thanks for the help!');
  assert.deepEqual((await rows(1)).map((r) => r.reply).filter(Boolean), ['No reply yet', 'No reply yet']);
  await actor('sam');
  assert.ok((await rows(1)).every((r) => !r.person && !r.name && !r.reply));
  await click(110, 265); // Incoming requests
  await route('sam/incoming');
  const stamp = find(await doc(), 'accept').item.ticket;
  const index = (await rows()).findIndex((r) => r.direction);
  await click(160, 615); // an open confirmation must close when switching people
  await actor('priya');
  await click(110, 265); // Incoming requests
  await click(160, 615);
  await click(243, 445);
  assert.match(await status(), /manager approval/);
  assert.ok(!(await mine()).includes('maya-18'));
  await route('priya/week');
  await click(110, 265);
  await route('priya/pending');
  await click(135, 665);
  await route('priya/incoming');
  assert.deepEqual(await actions(), []);
  await click(315, 311); // Return to Pending requests, then Schedule.
  await route('priya/pending');
  await click(315, 514);
  await route('priya/week');
  await actor('sam');
  assert.match(await status(), /closed/);
  assert.deepEqual(await actions(), []);
  await phone.evaluate(
    (el, [stamp, index]) =>
      el.dispatchEvent(
        new CustomEvent('aura:operation', {
          detail: JSON.stringify([stamp, 'accept', index]),
        }),
      ),
    [stamp, index],
  );
  assert.match(await status(), /closed/);
  assert.equal(await page.locator('[data-sim-events]').isVisible(), false);
  await actor('maya');
  assert.deepEqual((await rows(1)).map((r) => r.reply).filter(Boolean), ['Not needed', 'Accepted']);
  await click(110, 265);
  await route('maya/pending');
  await click(130, 665);
  await route('maya/request');
  assert.deepEqual(await actions(), ['request.cancel']);
  await click(128, 668); // race approval against Maya's cancellation dialog
  await page.locator('[data-sim-events] button').first().click();
  await frame();
  assert.ok(!(await mine()).includes('maya-18'));
  await click(315, 90); // Back to schedule, no stale modal
  await route('maya/week');
  assert.match(await status(), /Approved/);
  await actor('priya');
  assert.ok((await mine()).includes('maya-18'));
  await page.locator('[data-restart-sim]').click();
  await frame();
  await begin();
  await click(224, 668);
  await actor('sam');
  await click(110, 265); // Incoming requests
  await click(170, 674);
  await route('sam/week');
  assert.match(await status(), /declined/);
  await actor('priya');
  await click(110, 265); // Incoming requests
  assert.deepEqual(await actions(), ['request.accept', 'request.decline']);
  for (const profile of ['duo', 'iphone']) {
    await page.locator('[data-resize=' + profile + ']').click();
    await frame();
    if (profile === 'duo') {
      await page.locator('[data-pose]').click();
      await frame();
    }
    assert.deepEqual(await actions(), ['request.accept', 'request.decline']);
  }
  await actor('maya');
  await click(110, 265);
  await route('maya/pending');
  await click(130, 665);
  await route('maya/request');
  assert.deepEqual(await actions(), ['request.cancel']);
  await click(128, 668);
  await click(164, 410);
  assert.match(await status(), /cancelled/);
  await actor('priya');
  assert.deepEqual(await actions(), []);
  assert.match(await status(), /cancelled/);
  await mode('design');
  assert.equal(
    await page.locator('[data-file-title]').evaluate((el) => el.hasAttribute('data-dirty')),
    false,
  );
});

test('Cover picker recovers, retains choices across searches, and enforces the service limit', async (t) => {
  const { page, doc, mode, click, frame } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await mode('preview');
  const actions = async () =>
    entries((await doc()).layers).flatMap(({ item }) => (item.operation ? [item.operation] : []));
  const invited = async () => (await doc()).tables[1].rows.filter((r) => r.reply).map((r) => r.name);
  const start = async (conditions) => {
    await page.locator('[data-sim-details]').click();
    for (const [key, value] of Object.entries(conditions))
      await page.locator('[data-condition=' + key + ']').selectOption(value);
    await page.locator('[data-domain-close]').click();
    await frame();
    await openCoverShift(page, click);
    await click(165, 668);
  };
  await start({ search: 'fails' });
  assert.deepEqual(await actions(), ['request.retrySearch']);
  await click(165, 390);
  assert.deepEqual(await actions(), []);
  await click(100, 432); // Sam
  await click(257, 239); // Another team
  await click(115, 480); // Lena
  await click(115, 176);
  await page.keyboard.type('no match');
  await frame();
  await click(165, 668);
  assert.deepEqual(await actions(), ['request.cover']);
  await click(105, 560);
  await page.keyboard.type('Thanks to you both');
  await click(44, 668); // Back to the filtered picker
  assert.deepEqual(await actions(), []);
  await click(165, 668);
  await click(315, 91); // Close both steps to the same shift
  const bounds = await page.locator('[data-playground][data-aura-ready]').boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await showShiftActions(page);
  assert.deepEqual(await actions(), ['request.findSwap', 'request.findCover']);
  await click(165, 668);
  await click(165, 668);
  await click(224, 668);
  assert.deepEqual(await invited(), ['Sam Okafor', 'Lena Voss']);
  assert.equal((await doc()).tables[0].rows.find((r) => r.direction).note, 'Thanks to you both');
  await start({ search: 'fine', limit: 'one' });
  await click(100, 432);
  await click(105, 368); // Priya is unavailable while Sam is selected
  await click(165, 668);
  await click(224, 668);
  assert.deepEqual(await invited(), ['Sam Okafor']);
  await start({ search: 'empty', teams: 'own' });
  assert.deepEqual(await actions(), ['request.switchSwap']);
  await click(165, 668);
  assert.deepEqual(await actions(), ['request.findSwap', 'request.findCover']);
  await start({ search: 'noCover', teams: 'both' });
  await click(175, 612); // Ask to swap instead
  await click(155, 575);
  await click(165, 668);
  assert.deepEqual(await actions(), ['request.swap']);
  assert.equal((await doc()).tables[0].rows.find((r) => r.key === 'maya-18').giveHours, '30:00');
});

test('Send refusal keeps the review draft, offers retry or a different choice and stays private', async (t) => {
  const { page, doc, mode, click, frame, row, screen } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await screen(3);
  const normal = await frame();
  await row('refusal').click();
  assert.ok(!(await frame()).equals(normal), 'selecting the error reveals the recovery actions in Design');
  await mode('preview');
  const choose = async (value) => {
    await page.locator('[data-sim-details]').click();
    await page.locator('[data-condition=submit]').selectOption(value);
    await page.locator('[data-finish-conditions]').click();
    await frame();
    await openCoverShift(page, click);
  };
  await choose('refuses');
  await click(165, 668);
  await click(100, 432);
  await click(125, 368);
  await click(165, 668);
  await click(105, 560);
  await page.keyboard.type('Keep my original note');
  await click(224, 668);
  const refusal = await doc();
  assert.deepEqual(find(refusal, 'refusal').item.messages, ['This shift can no longer be covered.']);
  assert.ok(!find(refusal, 'send') && !find(refusal, 'edit'));
  assert.ok(find(refusal, 'retry-submit') && find(refusal, 'reselect'));
  assert.ok(refusal.tables[0].rows.every((r) => !r.queue));
  await page.locator('[data-person=sam]').click();
  await frame();
  assert.ok(!find(await doc(), 'refusal'));
  assert.ok((await doc()).tables[0].rows.every((r) => !r.queue));
  await page.locator('[data-person=maya]').click();
  await frame();
  assert.ok(find(await doc(), 'refusal'));
  await click(55, 668); // Try again
  const sent = (await doc()).tables[0].rows.filter((r) => r.queue === 'You asked');
  assert.deepEqual(sent.map((r) => r.note), ['Keep my original note']);

  await choose('multiple');
  await click(149, 591);
  await click(140, 575);
  await click(165, 668);
  await click(224, 668);
  assert.equal(find(await doc(), 'swap-refusal').item.messages.length, 2);
  await click(224, 668); // Choose another shift
  await click(46, 406); // Sunday
  await click(140, 596); // Add Tom
  await click(165, 668);
  assert.ok(!find(await doc(), 'swap-refusal'));
  assert.ok(find(await doc(), 'swap-send'));
  assert.equal((await doc()).tables[0].rows.find((r) => r.key === 'maya-18').giveHours, '26:00 or 30:00');
  await click(224, 668);
  assert.match(await page.locator('[data-sim-status]').textContent(), /Waiting for replies/);
});

test('rebuild Cover from empty through the palette, Data, Inspector and Domain', async (t) => {
  const editor = await playground(t);
  const { page, doc, mode, click } = editor;
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-file-title]', { hasText: 'Cover journey' }).waitFor({ timeout: 15000 });
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  assert.equal((await doc()).layers[0].id, 'week');
  const sources = async () => (await doc()).tables.map((t) => t.fields.map((f) => [f.fact, f.reviewed]));
  const original = await sources();
  const walk = async () => {
    await mode('preview');
    assert.equal((await doc()).participant, 'maya');
    const frames = { schedule: await editor.frame() };
    await openCoverShift(page, click);
    frames.shift = await editor.frame();
    await click(165, 668);
    frames.picker = await editor.frame();
    await click(100, 432);
    await click(257, 239);
    frames.otherTeam = await editor.frame();
    await click(108, 239);
    await click(125, 368);
    frames.chosen = await editor.frame();
    await click(165, 668);
    frames.review = await editor.frame();
    await click(224, 668);
    frames.sent = await editor.frame();
    assert.match(await page.locator('[data-sim-status]').textContent(), /Waiting for replies/);
    await page.locator('[data-person=sam]').click();
    frames.invited = await editor.frame();
    await click(110, 265);
    frames.incoming = await editor.frame();
    assert.deepEqual(
      entries((await doc()).layers).flatMap((e) => (e.item.operation ? [e.item.operation] : [])),
      ['request.accept', 'request.decline'],
    );
    await click(160, 615);
    frames.confirm = await editor.frame();
    await click(245, 445);
    assert.match(await page.locator('[data-sim-status]').textContent(), /manager approval/);
    await page.locator('[data-restart-sim]').click();
    await editor.frame();
    await openCoverShift(page, click);
    await click(149, 591);
    frames.swapPicker = await editor.frame();
    await click(140, 575);
    await click(165, 668);
    frames.swapReview = await editor.frame();
    await click(224, 668);
    assert.match(await page.locator('[data-sim-status]').textContent(), /Waiting for replies/);
    await page.locator('[data-person=sam]').click();
    await editor.frame();
    await click(110, 265);
    frames.swapIncoming = await editor.frame();
    await click(160, 615);
    frames.swapConfirmation = await editor.frame();
    return frames;
  };
  const saved = await walk();
  await mode('design');
  const rebuilt = await assemble(editor);
  assert.equal(rebuilt.filter((root) => root.children.some((n) => n.operation)).length, 8);
  assert.deepEqual(await sources(), original);
  const replay = await walk();
  for (const [name, frame] of Object.entries(saved))
    assert.ok(frame.equals(replay[name]), 'Rebuilt Cover differs at ' + name);
});

test('Swap journey exchanges the chosen shifts only after approval and preserves choices across days', async (t) => {
  const { page, doc, mode, click, frame } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await mode('preview');
  const rows = async () => (await doc()).tables[0].rows;
  const friday = async () => (await rows()).find((r) => r.key === 'maya-18');
  const mine = async () => (await rows()).filter((r) => r.mine === 'yes').map((r) => r.key);
  const actor = async (name) => {
    await page.locator('[data-person=' + name + ']').click();
    await frame();
    assert.equal((await doc()).participant, name);
  };
  await openCoverShift(page, click);
  await click(149, 591);
  await click(140, 575); // Sam on Saturday
  await click(46, 406); // Filter to Sunday. Sam remains selected.
  await click(140, 596); // Tom
  await click(165, 668);
  assert.equal((await friday()).giveHours, '26:00 or 30:00');
  assert.equal((await friday()).giveDays, '3 or 4');
  assert.equal((await friday()).returnHeading, 'You would work one of');
  await click(224, 668);
  assert.ok((await mine()).includes('maya-18'));
  await actor('tom');
  assert.equal((await friday()).returnDate, '2026-12-20');
  await actor('sam');
  assert.equal((await friday()).queue, 'Incoming requests');
  await click(110, 265);
  assert.equal((await friday()).returnDate, '2026-12-19');
  assert.equal((await friday()).hoursAfter, '40:00');
  await click(160, 615);
  await click(245, 445);
  assert.match(await page.locator('[data-sim-status]').textContent(), /manager approval/);
  assert.ok((await mine()).includes('sam-19'));
  await actor('tom');
  assert.match(await page.locator('[data-sim-status]').textContent(), /closed/);
  await actor('maya');
  await page.locator('[data-sim-events] button').first().click();
  await frame();
  assert.ok((await mine()).includes('sam-19'));
  assert.ok(!(await mine()).includes('maya-18'));
  await actor('sam');
  assert.ok((await mine()).includes('maya-18'));
  assert.ok(!(await mine()).includes('sam-19'));
});

test('review points reopen real handoffs, isolate visits, replay and return to the authored layers', async (t) => {
  const { doc, page, click, frame, mode } = await playground(t);
  const start = new URL('index.html?feature=schedule&design=cover&point=sam-cover&motion=reduced', page.url())
    .href;
  await page.goto(start);
  const replay = page.locator('[data-replay-point]');
  await replay.waitFor({ timeout: 15000 });
  const row = async () => (await doc()).tables[0].rows.find((r) => r.key === 'maya-18');
  const actor = async (id) => {
    await page.locator('[data-person=' + id + ']').click();
    await frame();
  };
  const incoming = async () => {
    const d = await doc();
    assert.equal(d.participant, 'sam');
    assert.equal(d.layers[d.page].id, 'incoming');
    assert.equal(d.tables[0].rows[d.pointRow].key, 'maya-18');
    assert.equal(find(d, 'accept').item.operation, 'request.accept');
    assert.equal(find(d, 'decline').item.operation, 'request.decline');
  };
  await frame();
  await incoming();
  assert.equal((await row()).returnDate, '');
  const first = await doc();
  await click(170, 674); // decline
  assert.match(await page.locator('[data-sim-status]').textContent(), /declined/);
  await actor('priya');
  await click(110, 265);
  assert.ok(find(await doc(), 'accept'));
  await replay.click();
  await frame();
  assert.notEqual((await doc()).run, first.run);
  await incoming();
  await click(160, 615); // Sam leaves the confirmation up.
  await actor('priya');
  await click(110, 265);
  await click(160, 615);
  await click(245, 445);
  await actor('sam');
  assert.match(await page.locator('[data-sim-status]').textContent(), /closed/);
  assert.equal(find(await doc(), 'accept'), undefined);
  await replay.click();
  await frame();
  await incoming();
  await page.locator('[data-resize=duo]').click();
  await frame();
  await page.locator('[data-pose]').click();
  await frame();
  await incoming();
  await page.locator('[data-open-points]').click();
  assert.ok(await page.locator('[data-add-point]').isHidden());
  await page.locator('[data-play-point=sam-swap]').click();
  await frame();
  await incoming();
  assert.equal((await row()).returnDate, '2026-12-19');
  assert.equal(new URL(page.url()).searchParams.get('point'), 'sam-swap');
  await page.reload();
  await replay.waitFor({ timeout: 15000 });
  await frame();
  await incoming();
  assert.equal((await row()).returnDate, '2026-12-19');
  await mode('design');
  assert.equal((await doc()).selected, 'incoming');
  assert.ok(find(await doc(), 'accept'));
  assert.ok(!new URL(page.url()).searchParams.has('point'));
  assert.equal(await page.locator('[data-file-title]').getAttribute('data-dirty'), null);
});

test('review points capture actual Cover actions, save through the library and replay after row reordering', async (t) => {
  const { doc, page, click, mode, frame, action } = await playground(t);
  let file;
  await page.route('**/playground/library/index.json', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), branch: 'work', writable: true } });
  });
  await page.route('**/playground/library/schedule/cover.json', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON();
      assert.equal(body.branch, 'work');
      assert.equal(body.revision, file.revision);
      const document = validate(body.document);
      file = { document, revision: 'edited', branch: 'work' };
    }
    file ??= await (await route.fetch()).json();
    await route.fulfill({ json: { ...file, branch: 'work', writable: true } });
  });
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await mode('preview');
  await openCoverShift(page, click);
  await click(165, 668);
  await click(100, 432);
  await click(125, 368);
  await click(165, 668);
  await click(224, 668);
  await page.locator('[data-person=sam]').click();
  await frame();
  await click(110, 265);
  await click(170, 674);
  await page.locator('[data-person=priya]').click();
  await frame();
  await click(110, 265);
  await page.locator('[data-open-points]').click();
  await page.locator('#pg-point-name').fill('Priya decides next');
  await page.locator('[data-add-point] button[type=submit]').click();
  await page.locator('[data-play-point]', { hasText: 'Priya decides next' }).waitFor();
  await page.locator('[data-close-points]').click();
  assert.equal(await page.locator('[data-file-title]').getAttribute('data-dirty'), '');
  await page.keyboard.press('Control+s');
  await page.locator('[data-file-title]:not([data-dirty])').waitFor();
  const point = file.document.points.at(-1);
  assert.equal(point.start.person, 'priya');
  assert.deepEqual(
    point.steps.map((s) => s.operation),
    ['request.findCover', 'request.cover', 'request.decline'],
  );
  assert.deepEqual(
    point.steps[1].selection.rows.map((r) => r.row),
    ['sam', 'priya'],
  );
  for (const t of file.document.tables) t.rows.reverse();
  const link = new URL(page.url());
  link.searchParams.set('point', point.id);
  await page.goto(link.href);
  await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
  await frame();
  const d = await doc();
  assert.equal(d.participant, 'priya');
  assert.equal(d.tables[0].rows[d.pointRow].key, 'maya-18');
  assert.ok(find(d, 'accept'));
  await page.locator('[data-person=maya]').click();
  await frame();
  assert.equal((await doc()).tables[1].rows.find((r) => r.person === 'sam').reply, 'Declined');

  await page.locator('[data-person=priya]').click();
  await frame();
  await page.locator('[data-open-points]').click();
  await page.getByRole('button', { name: 'Edit Priya decides next' }).click();
  await page.locator('#pg-point-name').fill('Priya reviews');
  await page.locator('[data-add-point] button[type=submit]').click();
  assert.equal(
    await page.locator('[data-play-point]', { hasText: 'Priya reviews' }).getAttribute('data-play-point'),
    point.id,
  );
  await page.getByRole('button', { name: 'Copy link to Priya reviews' }).click();
  assert.match(await page.locator('[data-point-message]').textContent(), /Save this design/);
  await page.getByRole('button', { name: 'Edit Sam’s cover invitation' }).click();
  await page.getByRole('button', { name: 'Replace with current view' }).click();
  assert.match(await page.locator('[data-play-point=sam-cover]').textContent(), /Priya/);
  await page.getByRole('button', { name: 'Edit Priya reviews' }).click();
  await page.locator('[data-remove-point]').click();
  assert.equal(await page.locator('[data-play-point]').count(), file.document.points.length - 1);
  await page.locator('[data-close-points]').click();
  await mode('design');
  await action('undo').click();
  await mode('preview');
  await page.locator('[data-open-points]').click();
  assert.equal(
    await page.locator('[data-play-point]', { hasText: 'Priya reviews' }).getAttribute('data-play-point'),
    point.id,
  );
});

test('a missing review target stays visible for repair and never starts a substitute run', async (t) => {
  const { page, doc, action } = await playground(t);
  await page.route('**/playground/library/schedule/cover.json', async (route) => {
    const file = await (await route.fetch()).json();
    file.document.points[0].start.page = 'gone';
    await route.fulfill({ json: file });
  });
  await page.goto(new URL('index.html?feature=schedule&design=cover&point=sam-cover', page.url()).href);
  await page.locator('[data-points-dialog][open]').waitFor({ timeout: 15000 });
  assert.match(await page.locator('[data-point-message]').textContent(), /missing/);
  assert.ok(await page.locator('[data-play-point=sam-cover]').isDisabled());
  assert.equal((await doc()).preview, false);
  await page.locator('[data-close-points]').click();
  await action('checks').click();
  await page.locator('[data-review] button', { hasText: 'Sam’s cover invitation' }).click();
  await page.locator('[data-play-point=sam-swap]').click();
  assert.equal((await doc()).participant, 'sam');
});

test('review points open an unrelated Directory profile from its stable record on a static build', async (t) => {
  const { page, doc, mode } = await playground(t);
  const document = serialize('Directory', withDuo(example('directory', []), 'directory'), [], []);
  const table = document.tables.find((t) => t.id === 'staff');
  const person = table.rows.at(-1);
  table.rows.reverse();
  document.version = 2;
  document.points = [
    {
      id: 'employee',
      name: 'Review profile',
      start: { page: 'profile', record: { table: table.id, row: person.id } },
      steps: [],
      actions: [],
    },
  ];
  await page.route('**/playground/library/clock/directory.json', (route) =>
    route.fulfill({ json: { document: validate(document), revision: 'static' } }),
  );
  await page.goto(new URL('index.html?feature=clock&design=directory&point=employee', page.url()).href);
  await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
  const d = await doc();
  assert.equal(d.layers[d.page].id, 'profile');
  assert.equal(d.pointRow, 0);
  assert.equal(d.participant, '');
  assert.ok(await page.locator('[data-sim-controls]').isHidden());
  await mode('design');
  assert.equal((await doc()).selected, 'profile');
});

test('a declined, expired or withdrawn invitation can start a fresh request from its outcome', async (t) => {
  const { page, doc, frame, click } = await playground(t);
  const start = async (id) => {
    await page.goto(
      new URL('index.html?feature=schedule&design=cover&motion=reduced&point=' + id, page.url()).href,
    );
    await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
    await frame();
  };
  const actor = async (name) => {
    await page.locator('[data-person=' + name + ']').click();
    await frame();
  };
  const current = async () => (await doc()).tables[0].rows.find((r) => r.key === 'maya-18');
  await start('cancellation-receipt');
  const original = (await current()).note;
  assert.match(await page.locator('[data-review-hint]').textContent(), /open the update/);
  await click(160, 615);
  await click(244, 445);
  assert.equal((await current()).feedback, 'Not accepted');
  assert.equal(find(await doc(), 'decline'), undefined);
  await actor('maya');
  assert.equal((await current()).notice, 'outgoing');
  await click(140, 280);
  assert.equal(find(await doc(), 'repeat-swap').item.label, 'Ask someone else');
  const run = (await doc()).run;
  await click(156, 662);
  const fresh = await doc();
  assert.equal(fresh.run, run, 'other visits remain in the same simulation');
  assert.ok(fresh.visit, 'only the requester starts a new task');
  assert.equal(fresh.layers[fresh.page].id, 'swap-choose');
  assert.equal(fresh.initialAnswers['swap-message'], original);
  const returns = fresh.tables.find((table) => table.id === 'returns');
  const eligible = returns.rows.filter((r) => r.available === 'yes').map((r) => r.name);
  assert.equal(eligible[0], 'Priya Nair');
  assert.ok(!eligible.includes('Sam Okafor'));
  assert.equal((await current()).notice, '');
  // Priya is now the first eligible choice. A fresh submission carries
  // the note, but the old recipient and confirmation are gone.
  await click(145, 575);
  await click(175, 669);
  await click(240, 667);
  assert.equal((await current()).note, original);
  await actor('sam');
  assert.equal((await doc()).initialAnswers, undefined);
  assert.ok(!(await doc()).tables[0].rows.some((r) => r.queue));
  await actor('priya');
  assert.equal((await current()).queue, 'Incoming requests');
  await start('sam-swap');
  await actor('maya');
  await page.getByRole('button', { name: 'Let time run out' }).click();
  await frame();
  await click(142, 283);
  assert.equal((await current()).feedback, 'Swap ran out of time');
  assert.equal(find(await doc(), 'repeat-swap').item.label, 'Ask again');
  assert.equal(find(await doc(), 'cancel'), undefined);
  await start('sam-swap');
  await click(171, 667);
  await actor('maya');
  await click(140, 265);
  await click(138, 665);
  assert.equal((await current()).verdict, 'Everyone declined');
  assert.ok(find(await doc(), 'repeat-swap'));
  assert.equal(find(await doc(), 'cancel').item.confirmDestructive, true);
  await click(168, 607);
  assert.equal((await doc()).layers[(await doc()).page].id, 'swap-choose');
});

test('conditions separate the active screen from source editing and highlight only overrides', async (t) => {
  const { page, doc, frame, mode, row } = await playground(t);
  await page.goto(
    new URL('index.html?feature=schedule&design=cover&motion=reduced&point=reply-race', page.url()).href,
  );
  await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
  await frame();
  await page.locator('[data-sim-details]').click();
  assert.ok(await page.locator('[data-domain-binding]').isHidden());
  assert.equal(await page.locator('[data-domain-options] fieldset').count(), 3);
  assert.equal(await page.locator('[data-domain-options] label[data-changed]').count(), 1);
  assert.equal(await page.locator('[data-condition=accept]').inputValue(), 'late');
  const summary = await page.locator('[data-condition-summary]').textContent();
  assert.match(summary, /Sam · Incoming request/);
  assert.match(summary, /Accept, Decline/);
  assert.doesNotMatch(summary, /Start|Ask for cover|Blocked/);
  await page.locator('[data-domain-view=sources]').click();
  assert.ok(await page.locator('[data-domain-options]').isHidden());
  assert.ok(await page.locator('[data-domain-connect]').isHidden());
  await page.locator('[data-domain-view=conditions]').click();
  await page.locator('[data-default-conditions]').click();
  assert.equal(await page.locator('[data-condition=accept]').inputValue(), 'fine');
  assert.equal(await page.locator('[data-domain-options] label[data-changed]').count(), 0);
  await page.locator('[data-finish-conditions]').click();
  await frame();
  assert.equal((await doc()).participant, 'maya');
  await page.locator('[data-open-points]').click();
  await page.locator('[data-play-point=sam-cover]').click();
  await mode('design');
  await row('decision').click();
  assert.equal((await doc()).selected, 'decision');
  await page.locator('[data-domain]').click();
  assert.ok(await page.locator('[data-domain-binding]').isVisible());
  assert.ok(await page.locator('[data-domain-settings]').isHidden());
  assert.equal(await page.locator('[data-file-title]').getAttribute('data-dirty'), null);
});

async function handoff(t, id, { editable = false } = {}) {
  const editor = await playground(t);
  const { page, phone, doc, frame } = editor;
  // The test server serves a static build. Exercise local editing in memory
  // with its real design file, without writing into a developer's checkout.
  if (editable) {
    for (const path of ['index', 'schedule/cover']) {
      await page.route('**/playground/library/' + path + '.json', async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...(await response.json()), branch: 'work', writable: true } });
      });
    }
  }
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced&point=' + id, page.url()).href);
  await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
  await frame();
  await phone.evaluate((el) => {
    el.addEventListener('aura:preview-route', (event) => (el.dataset.testRoute = event.detail));
  });
  const actor = async (person) => {
    await page.locator('[data-person=' + person + ']').click();
    await frame();
    assert.equal((await doc()).participant, person);
  };
  const route = async () => JSON.parse(await phone.getAttribute('data-test-route')).slice(1, 4);
  return { ...editor, actor, route };
}

test('multiple invitations open a list, keep their own draft and return to the right participant', async (t) => {
  const { doc, page, phone, actor, route, click } = await handoff(t, 'two-invitations');
  await actor('sam');
  const queue = async () => (await doc()).tables[0].rows.filter((r) => r.queue === 'Incoming requests');
  assert.deepEqual((await queue()).map((r) => r.key), ['maya-16', 'maya-18']);
  await click(110, 265);
  assert.deepEqual(await route(), ['sam', 'invitations', null]);
  await click(110, 569);
  assert.deepEqual(await route(), ['sam', 'incoming', 3]);
  assert.equal((await doc()).entity, 'request-1');
  const box = await phone.boundingBox();
  await page.mouse.move(box.x + 145, box.y + 425);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(400);
  await click(100, 515);
  await page.keyboard.type('Wednesday reply only');
  assert.equal(await page.locator('textarea:focus').inputValue(), 'Wednesday reply only');
  await page.mouse.wheel(0, -1500);
  await page.waitForTimeout(400);
  await click(315, 117);
  assert.deepEqual(await route(), ['sam', 'invitations', null]);
  await click(110, 664);
  assert.deepEqual(await route(), ['sam', 'incoming', 4]);
  assert.equal((await doc()).entity, 'request-2');
  await click(170, 674);
  assert.deepEqual((await queue()).map((r) => r.key), ['maya-16']);
  await click(110, 265);
  assert.deepEqual(await route(), ['sam', 'incoming', 3]);
  await actor('maya');
  assert.equal((await doc()).entity, 'request-2');
  assert.equal((await doc()).tables[1].rows[0].replyNote, '');
  assert.ok(find(await doc(), 'repeat-swap'));
  await actor('sam');
  assert.deepEqual(await route(), ['sam', 'incoming', 3]);
});

test('a closed receipt opens from Pending and survives a captured review point', async (t) => {
  const { page, click, route, doc, frame, actor } = await handoff(t, 'closed-requests', { editable: true });
  await click(314, 88);
  await click(110, 265);
  assert.deepEqual(await route(), ['maya', 'pending', null]);
  await click(128, 684);
  assert.deepEqual(await route(), ['maya', 'past-request', 0]);
  const receipt = async () => (await doc()).tables.find((table) => table.id === 'history').rows[0];
  assert.equal((await receipt()).key, 'request-1');
  assert.equal((await receipt()).result, 'Cancelled');
  assert.ok(!find(await doc(), 'history-repeat-cover'));
  await page.locator('[data-open-points]').click();
  await page.locator('#pg-point-name').fill('Cancelled Wednesday');
  await page.locator('[data-add-point] button[type=submit]').click();
  await page.locator('[data-play-point]', { hasText: /^Cancelled Wednesday/ }).click();
  await frame();
  assert.equal((await doc()).layers[(await doc()).page].id, 'past-request');
  assert.equal((await receipt()).key, 'request-1');
  await actor('tom');
  assert.equal(await receipt(), undefined);
  await actor('maya');
  assert.equal((await receipt()).note, 'Could you take Wednesday morning?');
});

test('silent closure dismisses the open request without sharing the recipient’s error', async (t) => {
  const { click, doc, route, actor } = await handoff(t, 'eligibility-changed');
  await actor('maya');
  await click(110, 265);
  await click(135, 665);
  assert.deepEqual(await route(), ['maya', 'request', 4]);
  await actor('sam');
  await click(160, 615);
  await click(245, 445);
  assert.equal((await doc()).tables[0].rows[4].feedback, 'Not accepted');
  await actor('maya');
  assert.deepEqual(await route(), ['maya', 'week', null]);
  assert.equal((await doc()).tables[0].rows[4].notice, '');
  assert.equal((await doc()).tables.find((table) => table.id === 'history').rows.length, 0);
  assert.ok(!find(await doc(), 'cancel'));
});

test('a second invitation for the same shift cannot inherit an unsent reply', async (t) => {
  const { page, phone, route, doc, actor, click, frame } = await handoff(t, 'sam-swap');
  const box = await phone.boundingBox();
  const focusReply = async () => {
    await page.mouse.move(box.x + 144, box.y + 405);
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(400);
    await click(105, 515);
    return page.locator('textarea:focus');
  };
  assert.equal((await doc()).entity, 'request-1');
  const field = await focusReply();
  await page.keyboard.type('Only for the first request');
  assert.equal(await field.inputValue(), 'Only for the first request');
  await click(315, 96);
  assert.deepEqual(await route(), ['sam', 'week', null]);
  await actor('maya');
  await page.getByRole('button', { name: 'Let time run out' }).click();
  await frame();
  await click(142, 283);
  assert.equal(find(await doc(), 'repeat-swap').item.label, 'Ask again');
  await click(156, 662);
  await click(145, 575);
  await click(175, 669);
  await click(240, 667);
  await actor('sam');
  await click(110, 265);
  assert.deepEqual(await route(), ['sam', 'incoming', 4]);
  assert.equal((await doc()).entity, 'request-2');
  assert.equal(await (await focusReply()).inputValue(), '');
});

test('Preview keeps only the foreground sheet accessible until it closes', async (t) => {
  const { page, frame, route, click } = await handoff(t, 'missing-times');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const button = (name) => stage.getByRole('button', { name, exact: true });
  await button('Decline').waitFor();
  const foreground = await stage.ariaSnapshot();
  assert.match(foreground, /Swap request, Reply by/);
  assert.match(foreground, /The shift’s day and times are not available yet/);
  assert.match(foreground, /textbox "Note to Maya"/);
  assert.doesNotMatch(foreground, /button "Accept"|Account|Scheduled|Incoming requests|Configure workspaces/);

  // Tab into the phone from the mode selector and use the real sheet control.
  await page.locator('[data-mode-set=preview]').focus();
  await page.keyboard.press('Tab');
  await frame();
  assert.ok(await button('Close').evaluate((el) => el.matches(':focus')));
  await page.keyboard.press('Enter');
  await frame();
  assert.deepEqual(await route(), ['sam', 'week', null]);
  await button('Account').waitFor();
  assert.match(await stage.ariaSnapshot(), /Incoming requests, 1 waiting for your answer/);
  assert.equal(await button('Decline').count(), 0);
  await click(110, 265);
  await button('Decline').waitFor();
  assert.equal(await button('Account').count(), 0);
});

test('Collection buttons announce each invitation once with its details', async (t) => {
  const { page, actor, click, route } = await handoff(t, 'two-invitations');
  await actor('sam');
  await click(110, 265);
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const checkInvitations = async () => {
    for (const [name, day, due] of [
      ['Cover · Maya Alvarez', 'Wed 16', 'Mon, Dec 14, 7:00 AM'],
      ['Swap · Maya Alvarez', 'Fri 18', 'Wed, Dec 16, 8:00 AM'],
    ]) {
      const row = stage.getByRole('button', { name });
      await row.waitFor();
      const words = await row.ariaSnapshot();
      assert.equal(words.split(name).length - 1, 1, words);
      assert.ok(words.includes(day) && words.includes('Reply by ' + due), words);
      assert.match(words, /Waiting for a coworker/);
    }
  };
  await checkInvitations();
  await click(110, 569);
  assert.deepEqual(await route(), ['sam', 'incoming', 3]);
  await stage.getByRole('button', { name: 'Accept', exact: true }).waitFor();
  assert.doesNotMatch(await stage.ariaSnapshot(), /Incoming requests|Swap · Maya Alvarez/);
  await click(315, 117);
  assert.deepEqual(await route(), ['sam', 'invitations', null]);
  await checkInvitations();
});

test('a blank screen offers valid first components with normal history and picker focus', async (t) => {
  const { page, action, doc, row } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  await action('blank').click();
  const first = page.locator('[data-first]');
  const choices = first.locator('[data-first-add]:visible');
  const blank = await doc();
  assert.deepEqual(blank.layers[0].children, []);
  assert.ok(await choices.count() > 0);
  await action('browse').click();
  const search = page.getByRole('searchbox', { name: 'Find a component' });
  await search.press('Escape');
  assert.ok(await action('browse').evaluate((el) => el.matches(':focus')));
  await first.locator('[data-first-add=top-nav]').press('Enter');
  const added = await doc();
  assert.equal(find(added, added.selected).item.type, 'top-nav');
  assert.equal(find(added, added.selected).item.showTools, false);
  assert.ok(await first.isHidden());
  assert.ok(await row(added.selected).evaluate((el) => el.matches(':focus')));
  await action('undo').click();
  assert.deepEqual((await doc()).layers, blank.layers);
  assert.ok(await first.isVisible());
  await action('redo').click();
  await page.locator('[data-new-page]').selectOption('sheet');
  const sheet = await doc();
  for (const type of await choices.evaluateAll((buttons) => buttons.map((b) => b.dataset.firstAdd))) {
    assert.ok(canInsert(sheet, find(sheet, sheet.selected), layer(type, 'candidate')));
  }
  assert.ok(await first.locator('[data-first-add=sheet-header]').isVisible());
  assert.ok(await first.locator('[data-first-add=top-nav]').isHidden());
});

test('a designer can discover search and undo without leaving the allowed component tree', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  await action('blank').click();
  await action('browse').click();
  const search = page.getByRole('searchbox', { name: 'Find a component' });
  await search.fill('search');
  assert.match(await page.locator('[data-no-matches]').innerText(), /inside Collection/);
  await search.fill('collection');
  await search.press('Enter');
  await action('inside').click();
  await search.fill('undo');
  assert.ok(await page.locator('[data-add="record-action"]').isVisible());
  await search.fill('search');
  await search.press('Enter');
  const added = await doc();
  assert.equal(find(added, added.selected).item.type, 'filters');
  assert.equal(find(added, added.selected).parents.at(-1).type, 'collection');
  await action('undo').click();
  await action('library').click();
  await search.fill('search');
  await page.getByRole('button', { name: 'Add Collection controls to Collection' }).click();
  const nested = await doc();
  assert.equal(find(nested, nested.selected).item.type, 'filters');
  assert.equal(find(nested, nested.selected).parents.at(-1).type, 'collection');
});

test('Data keeps long single cells and applies validated defaults only to new rows', async (t) => {
  const { page, action, doc } = await playground(t);
  await page.locator('[data-study]').selectOption('directory');
  await action('blank').click();
  await action('data').click();
  const dialog = page.locator('[data-tables-dialog]');
  const press = (name) => dialog.getByRole('button', { name, exact: true }).click();
  const input = (name) => dialog.getByRole('textbox', { name, exact: true });
  await press('Create table');
  for (const [i, name] of ['Item', 'Due', 'Quantity'].entries()) {
    await press('Add field');
    await input('Field ' + (i + 1) + ' name').fill(name);
  }
  await dialog.getByLabel('Field 2 type').selectOption('date');
  await dialog.getByLabel('Field 3 type').selectOption('number');
  await press('Add row');
  const long = 'Keep the original instructions in full. '.repeat(4) + 'End.';
  await input('Item · Row 1').fill(long);
  const due = input('New row default for Due');
  await due.fill('2027-02-29');
  assert.ok(await dialog.locator('[data-apply]').isDisabled());
  await due.fill('2028-02-29');
  const quantity = input('New row default for Quantity');
  await quantity.fill('plenty');
  assert.ok(await dialog.locator('[data-apply]').isDisabled());
  await quantity.fill('0');
  await press('Add row');
  assert.equal(await input('Due · Row 1').inputValue(), '');
  assert.equal(await input('Due · Row 2').inputValue(), '2028-02-29');
  assert.equal(await input('Quantity · Row 2').inputValue(), '0');
  await press('Apply changes');
  await action('data').click();
  assert.equal(await input('Item · Row 1').inputValue(), long);
  await quantity.fill('1');
  await press('Cancel');
  const [saved] = (await doc()).tables;
  assert.equal(saved.fields[2].defaultValue, '0');
  await action('undo').click();
  assert.deepEqual((await doc()).tables, []);
  await action('redo').click();
  assert.deepEqual((await doc()).tables, [saved]);
});

async function handover(t) {
  const ui = await playground(t);
  const { page } = ui;
  await page.goto(new URL('index.html?feature=schedule&design=shift-handover&motion=reduced', page.url()).href);
  await page.getByRole('button', { name: 'New note', exact: true }).waitFor({ timeout: 15000 });
  return ui;
}

test('rebuild Shift handover from empty including the new row default and all three screens', async (t) => {
  const editor = await handover(t);
  const rebuilt = await assemble(editor);
  assert.deepEqual(rebuilt.map((screen) => screen.type), ['board', 'modal', 'full-page']);
  const status = (await editor.doc()).tables[0].fields.find((field) => field.name === 'Status');
  assert.equal(status.defaultValue, 'Open');
});

test('duplicating a bound form field reassigns only the copy, in a single undo step', async (t) => {
  const { page, action, doc, row } = await handover(t);
  await page.getByRole('button', { name: 'New note', exact: true }).click();
  const before = await doc();
  const title = entries(before.layers).find(({ item }) => item.type === 'question' && item.label === 'Title').item;
  const target = before.tables[0].fields.find((field) => field.name === 'Status');
  await row(title.id).click();
  await action('copy').click();
  const review = page.locator('[data-review]');
  assert.match(await review.innerText(), /Copy of Title/);
  const connect = review.locator('[data-reconnect="writeField"]');
  assert.equal(await connect.locator('option[value="' + title.writeField + '"]').count(), 0);
  await connect.selectOption(target.id);
  await page.keyboard.press('Escape');
  assert.deepEqual((await doc()).layers, before.layers);
  await action('copy').click();
  await connect.selectOption(target.id);
  await review.locator('[data-apply-review]').click();
  const after = await doc();
  assert.deepEqual(find(after, title.id).item, title);
  assert.equal(find(after, after.selected).item.writeField, target.id);
  await action('undo').click();
  assert.deepEqual((await doc()).layers, before.layers);
});

test('Shift handover keeps namesakes separate, exposes Undo and creates an open note from three answers', async (t) => {
  const { page, mode } = await handover(t);
  await mode('preview');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const button = (name) => stage.getByRole('button', { name, exact: true });
  const input = (name) => stage.getByRole('textbox', { name, exact: true });
  const type = async (name, value) => {
    await input(name).click();
    await page.waitForTimeout(250);
    await page.keyboard.type(value, { delay: 10 });
    assert.equal(await input(name).inputValue(), value);
  };
  const search = 'Find a note by title';
  await type(search, 'delivery');
  await button('Restock labels Packing').waitFor({ state: 'hidden' });
  await button('Check delivery Stockroom').click();
  await button('Mark done').waitFor();
  assert.match(await stage.ariaSnapshot(), /leave the list on the desk for the afternoon team\./);
  await button('Mark done').click();
  await button('Undo').waitFor();
  assert.match(await stage.ariaSnapshot(), /Front desk[^]*heading "Done"[^]*Stockroom/);
  await button('Undo').press('Enter');
  await stage.getByRole('heading', { name: 'Done' }).waitFor({ state: 'hidden' });
  const restored = await stage.ariaSnapshot();
  assert.match(restored, /Front desk[^]*Stockroom/);
  assert.doesNotMatch(restored, /Restock labels/);
  await button('Clear search').click();
  await button('Return keys Loading bay').waitFor();
  await page.waitForTimeout(250);
  assert.ok(await input(search).evaluate((e) => e.matches(':focus')));
  await button('Add note').click();
  await input('Title').waitFor();
  assert.equal(await stage.getByRole('textbox').count(), 3);
  await button('Add note').click();
  await stage.getByText('Enter instructions.', { exact: true }).waitFor();
  await type('Title', 'Discard this draft');
  await button('Close').click();
  await input(search).waitFor();
  await button('Add note').click();
  await input('Title').waitFor();
  assert.equal(await input('Title').inputValue(), '');
  await type('Title', 'Brief visitors');
  await type('Work area', 'Office');
  await type('Instructions', 'Show visitors the sign-in book and return it to the office.');
  await button('Add note').click();
  await button('Brief visitors Office').waitFor();
  assert.doesNotMatch(await stage.ariaSnapshot(), /Discard this draft/);
  await type(search, 'visitors');
  await button('Brief visitors Office').click();
  await button('Mark done').waitFor();
  for (const name of ['150%', 'iPad']) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(650);
    assert.match(await stage.ariaSnapshot(), /Brief visitors, Office, Open[^]*return it to the office/);
  }
  await mode('design');
  await mode('preview');
  await button('Restock labels Packing').waitFor();
  assert.doesNotMatch(await stage.ariaSnapshot(), /Brief visitors/);
});

test('find layers by screen, text and binding, then inspect conditional actions without editing', async (t) => {
  const { page, action, row, doc } = await playground(t);
  await page.setViewportSize({ width: 1220, height: 700 });
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  const search = page.getByRole('searchbox', { name: 'Find screens and layers' });
  await search.waitFor({ timeout: 15000 });
  const matches = page.locator('[data-match]');
  await page.locator('[data-node=week] .pg-fold').click();
  assert.ok(await row('inbox').isHidden());
  await search.fill('my schedule quick link incoming');
  assert.equal(await matches.count(), 1);
  await search.press('Enter');
  assert.ok(await row('inbox').evaluate((el) => el.matches(':focus')));
  assert.equal(await search.inputValue(), '');
  const current = page.locator('[data-form]:visible');
  const section = (name) => current.locator('[data-section="' + name + '"]');
  assert.match(await section('Behavior').locator('summary').innerText(), /Incoming request/);
  assert.match(await section('Data').locator('summary').innerText(), /Schedule/);
  await search.fill('incoming reply note');
  assert.ok((await matches.allTextContents()).some((text) => text.includes('Note to Maya')));
  await search.fill('missing xyz');
  assert.match(await page.locator('[data-match-status]').innerText(), /No matches/);
  await search.press('Escape');
  assert.ok(await row('inbox').isVisible());
  await search.fill('sending cover try again button');
  assert.equal(await matches.count(), 1);
  await search.press('ArrowDown');
  assert.ok(await matches.evaluate((el) => el.matches(':focus')));
  await page.keyboard.press('Enter');
  assert.equal((await doc()).selected, 'retry-submit');
  assert.equal(await page.locator('[data-domain-label]').innerText(), 'Send cover request');
  const visibility = section('Visibility');
  assert.match(await visibility.locator('summary').innerText(), /After a refusal/);
  assert.ok(await visibility.locator('[data-prop=whenChosen]').isHidden());
  await visibility.locator('summary').press('Enter');
  assert.ok(await visibility.locator('[data-prop=whenChosen]').isVisible());
  await page.getByRole('button', { name: 'Expand all', exact: true }).click();
  assert.ok(await section('Appearance').locator('summary').isVisible());
  assert.equal(await current.locator('details:not([open]) [data-prop]:not([hidden])').count(), 0);
  await page.getByRole('button', { name: 'Collapse all', exact: true }).click();
  assert.ok(await action('undo').isDisabled());
  assert.equal(await page.locator('[data-file-title]').getAttribute('data-dirty'), null);
  await revealSetting(page, 'label');
  await current.locator('[data-prop=label] input').fill('Retry this operation');
  await search.fill('retry this operation');
  assert.equal(await matches.count(), 1);
  await search.press('Escape');
  await action('undo').click();
  await search.fill('retry this operation');
  assert.equal(await matches.count(), 0);
});

test('search covers authored messages, distinguishes collection parents and guides empty samples', async (t) => {
  const { page, doc, row, action } = await playground(t);
  await page.goto(new URL('index.html?feature=schedule&design=cover&motion=reduced', page.url()).href);
  const input = page.locator('[data-screen-search]');
  await input.waitFor({ timeout: 15000 });
  const initial = (await doc()).selected;
  await input.fill('ask for cover');
  assert.equal(await page.locator('[data-screens-nav] button:visible').count(), 2);
  await input.press('ArrowDown');
  for (const key of ['ArrowRight', 'Home', 'End', 'ArrowLeft']) {
    await page.keyboard.press(key);
    assert.equal((await doc()).selected, initial);
    assert.equal(await input.inputValue(), 'ask for cover');
  }
  await input.fill('no shifts to swap for');
  assert.match(await page.locator('[data-match]').first().innerText(), /No shifts to swap for/i);
  await input.fill('closed request');
  const results = await page.locator('[data-match]').allInnerTexts();
  assert.ok(results.some((label) => label.includes('Past invitations')));
  assert.ok(results.some((label) => label.includes('Past requests you sent')));
  await action('data').focus();
  await page.keyboard.press('Escape');
  assert.equal(await input.inputValue(), '');
  await input.fill('past invitations');
  await page.locator('[data-match=closed-incoming]').click();
  assert.ok(await row('closed-incoming').isVisible());
  const notice = page.locator('[data-no-sample-rows]');
  assert.match(await notice.innerText(), /No rows match “Past invitations”/);
  await action('change-sample').click();
  const point = page.locator('[data-sample-point]');
  assert.ok(await point.evaluate((el) => el.matches(':focus')));
  await point.selectOption('closed-requests');
  await page.locator('[data-sample-person]').selectOption('sam');
  assert.ok(await notice.isHidden());
  assert.equal((await doc()).selected, 'closed-incoming');
});

test('single-setting sections keep focus and a blank collection offers table creation', async (t) => {
  const { page, row, action } = await playground(t);
  await page.setViewportSize({ width: 390, height: 844 });
  await row('legend').click();
  const section = (name) => page.locator('[data-form]:visible [data-section="' + name + '"]');
  const reuse = section('Reuse');
  if (await reuse.evaluate((el) => el.open)) await reuse.locator('summary').click();
  assert.match(await reuse.locator('summary').innerText(), /off/);
  await reuse.locator('summary').press('Enter');
  await reuse.getByRole('switch').click();
  await reuse.locator('summary').press('Enter');
  assert.match(await reuse.locator('summary').innerText(), /on/);
  await page.locator('[data-study]').selectOption('expenses');
  await row('send').click();
  const content = section('Content').locator('summary');
  await content.press('Enter');
  assert.ok(await content.evaluate((el) => el.matches(':focus')));
  await content.press('Enter');
  assert.ok(await content.isVisible());
  await action('blank').click();
  await page.locator('[data-first-add=collection]').click();
  await action('edit-table').click();
  assert.ok(await page.locator('[data-tables-dialog]').isVisible());
});

test('an accepted Swap can expire before approval and both people keep their shifts', async (t) => {
  const { page, actor, click, doc, frame } = await handoff(t, 'sam-swap');
  await click(160, 615);
  await click(245, 445);
  assert.match(await page.locator('[data-sim-status]').textContent(), /manager approval/);
  await actor('maya');
  const events = page.locator('[data-sim-events]');
  assert.deepEqual(await events.locator('button').allTextContents(), ['Approve', 'Reject', 'Let time run out']);
  await events.getByRole('button', { name: 'Let time run out' }).click();
  await frame();
  for (const [who, own, other] of [['maya', 'maya-18', 'sam-19'], ['sam', 'sam-19', 'maya-18']]) {
    if (who === 'sam') await actor(who);
    const { tables } = await doc();
    const shifts = tables.find((table) => table.id === 'shifts').rows;
    assert.equal(shifts.find((r) => r.key === own).mine, 'yes');
    assert.ok(!shifts.some((r) => r.key === other && r.mine === 'yes'));
    assert.equal(tables.find((table) => table.id === 'history').rows[0].result, 'Ran out of time');
    assert.ok(await events.isHidden());
  }
});

test('guided design starts empty, uses real screen slots and shares history and Preview', async (t) => {
  const { page, doc, click, action, mode, frame } = await playground(t);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-feature-picker]').selectOption('schedule');
  await page.getByRole('button', { name: 'Guided design' }).click();
  const place = (key) => page.locator('[data-guide-place="' + key + '"]');
  const first = await doc();
  assert.deepEqual(first.layers[0].children, []);
  assert.deepEqual(first.tables, []);
  assert.deepEqual(Object.keys(first.guide), ['screen', 'top', 'rail', 'switch', 'content', 'fab', 'nav']);
  await frame();
  await click(180, 87); // The top target on the live Aura screen.
  assert.equal(find(await doc(), (await doc()).selected).item.type, 'top-nav');
  const title = page.getByRole('textbox', { name: 'Title', exact: true });
  await title.fill('Learning');
  await place('nav').press('Enter');
  await place('fab').click();
  await place('content').press('Enter');
  const search = page.getByRole('searchbox', { name: 'Find a component' });
  await search.fill('Top nav');
  await search.press('Enter');
  assert.ok(await search.isVisible());
  await search.press('Escape');
  await search.press('Escape');
  assert.ok(await place('content').evaluate((el) => el.matches(':focus')));
  await place('content').click();
  await search.fill('Section header');
  await search.press('Enter');
  await place('switch').click();
  await place('rail').click();
  const pending = await doc();
  const children = pending.layers[0].children;
  assert.deepEqual(children.map((n) => n.type),
    ['top-nav', 'sequence-rail', 'segments', 'section-header', 'fab', 'nav-pill']);
  assert.equal(children[1].pin, true);
  assert.equal(children[1].prompt, '');
  assert.ok(await page.locator('[data-guide-next]').isVisible());
  for (const [key, text] of [['firstValue', 'Morning'], ['secondValue', 'Afternoon']]) {
    await revealSetting(page, key);
    await page.locator('[data-form]:visible [data-prop="' + key + '"] input').fill(text);
  }
  assert.ok(await page.locator('[data-guide-next]').isHidden());
  await action('remove').click();
  assert.ok((await doc()).guide.rail);
  await action('undo').click();
  const restored = await doc();
  assert.equal(restored.layers[0].children[1].secondValue, 'Afternoon');
  await place('top').click();
  assert.equal(await title.inputValue(), 'Learning');
  await action('guide').click();
  assert.equal((await doc()).guide, undefined);
  assert.deepEqual((await doc()).layers, restored.layers);
  await action('guide').click();
  await mode('preview');
  assert.equal((await doc()).guide, undefined);
  await mode('design');
  assert.ok((await doc()).guide.content);
  await page.locator('[data-new-page]').selectOption('sheet');
  assert.equal((await doc()).guide, undefined);
  assert.ok(await action('guide').isHidden());
});

test('guided timeline uses editable fields, one Apply and real entry checks', async (t) => {
  const { page, action, doc, mode } = await playground(t);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-guided-design]').click();
  const search = page.getByRole('searchbox', { name: 'Find a component' });
  const add = async (name) => {
    await search.fill(name);
    await search.press('Enter');
  };
  await page.locator('[data-guide-place=content]').click();
  await add('Timeline');
  const initial = await doc();
  const timeline = async () => find(await doc(), initial.selected).item;
  const dialog = page.locator('[data-tables-dialog]');
  await page.locator('[data-guide-next]').click();
  await action('set-up-table').press('Enter');
  assert.equal(await dialog.getByRole('button', { name: 'Delete table' }).count(), 0);
  await dialog.locator('[data-cancel]').click();
  assert.deepEqual((await doc()).tables, []);
  assert.deepEqual((await timeline()).children, []);
  await action('set-up-table').click();
  const cell = (name) => dialog.getByRole('textbox', { name, exact: true });
  await cell('Table name').fill('Workshops');
  await cell('Date · Row 1').fill('2026-12-15');
  await cell('Title · Row 1').fill('Listening');
  await cell('Subtitle · Row 1').fill('Room A');
  await dialog.getByRole('button', { name: 'Add row' }).click();
  await cell('Date · Row 2').fill('2026-12-15');
  await cell('Title · Row 2').fill('Mentoring');
  await dialog.locator('[data-apply]').click();
  assert.ok(await page.locator('[data-guide-next]').isHidden());
  const ready = await doc();
  const [table] = ready.tables;
  assert.equal((await timeline()).source, table.id);
  assert.equal((await timeline()).date, table.fields[0].id);
  assert.equal((await timeline()).children[0].children[0].column, table.fields[1].id);
  await action('undo').click();
  assert.deepEqual((await doc()).tables, []);
  assert.deepEqual((await timeline()).children, []);
  await action('redo').click();
  assert.deepEqual((await doc()).layers, ready.layers);
  await action('inside').click();
  assert.match(await action('parent').textContent(), /Timeline/);
  await action('remove').click();
  const next = page.locator('[data-guide-next]');
  assert.match(await next.textContent(), /Add an entry/);
  await action('inside').click();
  await add('entry');
  assert.match(await next.textContent(), /Add a title/);
  await action('inside').click();
  await add('title');
  const entry = (await timeline()).children[0];
  assert.equal(entry.children[0].type, 'entry-title');
  assert.match(await next.textContent(), /choose the field/i);
  await page.locator('[data-form=entry-title] select[data-bind=field]').selectOption(table.fields[1].id);
  assert.ok(await next.isHidden());
  await mode('preview');
  assert.equal((await doc()).tables[0].rows[1][table.fields[1].id], 'Mentoring');
});

test('guided date ranges filter the authored timeline in Preview', async (t) => {
  const { page, doc, action, mode, frame } = await playground(t);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-guided-design]').click();
  await page.locator('[data-guide-place=rail]').click();
  const dialog = page.locator('[data-tables-dialog]');
  const field = (name) => dialog.getByRole('textbox', { name, exact: true });
  const addRow = () => dialog.getByRole('button', { name: 'Add row' }).click();
  await action('set-up-table').click();
  await field('Caption · Row 1').fill('This week');
  await field('From · Row 1').fill('2026-12-14');
  await field('Through · Row 1').fill('2026-12-20');
  await addRow();
  await field('Caption · Row 2').fill('Next week');
  await field('From · Row 2').fill('2026-12-21');
  await field('Through · Row 2').fill('2026-12-27');
  await dialog.locator('[data-apply]').click();
  const rail = (await doc()).layers[0].children[0];
  assert.equal(rail.record, '1');
  await page.locator('[data-guide-place=content]').click();
  await page.locator('[data-add=timeline]').click();
  await action('set-up-table').click();
  await field('Date · Row 1').fill('2026-12-15');
  await field('Title · Row 1').fill('Door checks');
  await addRow();
  await field('Date · Row 2').fill('2026-12-22');
  await field('Title · Row 2').fill('Team briefing');
  await dialog.locator('[data-apply]').click();
  await revealSetting(page, 'rail');
  await page.locator('[data-form=timeline] [data-prop=rail] select').selectOption(rail.id);
  await mode('preview');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  await frame();
  const first = await stage.ariaSnapshot();
  assert.match(first, /Door checks/);
  assert.doesNotMatch(first, /Team briefing/);
  await page.locator('[data-mode-set=preview]').focus();
  await page.keyboard.press('Tab');
  await frame();
  const focused = (name) => stage.getByRole('button', { name }).evaluate((el) => el.matches(':focus'));
  assert.ok(await focused(/This week/));
  await page.keyboard.press('ArrowRight');
  await frame();
  assert.ok(await focused(/Next week/));
  await page.keyboard.press('Enter');
  await frame();
  const second = await stage.ariaSnapshot();
  assert.match(second, /Team briefing/);
  assert.doesNotMatch(second, /Door checks/);
  await mode('design');
  assert.equal((await doc()).layers[0].children[0].record, '1');
});

test('Compose links open an empty Playground with an optional registered Original', async (t) => {
  const { page, doc, phone, mode, action } = await playground(t);
  const lab = new URL('../lab/compose/index.html?shape=main&match=schedule', page.url());
  await page.goto(lab.href);
  await page.locator('[data-guide-place=top]').waitFor({ timeout: 15000 });
  assert.deepEqual((await doc()).layers[0].children, []);
  const select = page.locator('[data-compare]');
  assert.equal(await select.inputValue(), 'schedule');
  await mode('original');
  assert.equal(await phone.getAttribute('data-scene'), 'schedule');
  await mode('design');
  await select.selectOption('clock');
  assert.equal((await doc()).layers[0].reference, 'clock');
  await action('undo').click();
  assert.equal(await select.inputValue(), 'schedule');
  lab.search = '?shape=open&match=missing';
  page.once('dialog', (dialog) => dialog.accept());
  await page.goto(lab.href);
  await page.locator('[data-first-add=top-nav]').waitFor({ timeout: 15000 });
  assert.equal((await doc()).guide, undefined);
  assert.equal(await select.inputValue(), '');
  assert.ok(await page.locator('[data-mode-set=original]').isDisabled());
  await action('guide').click();
  assert.ok((await doc()).guide.top);
});

test('guided flows connect a list, details, forms and approval from blank with a single undo per edit', async (t) => {
  const { page, doc, action, mode, frame, screen, row } = await playground(t);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-guided-design]').click();
  const builder = page.getByRole('dialog', { name: 'Build a flow' });
  const guide = async (label) => {
    await action('journey').click();
    await builder.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
  };
  const fill = (name, value) => builder.getByRole('textbox', { name }).fill(value);
  const choose = (name) => builder.getByRole('checkbox', { name, exact: true }).check();
  const apply = async () => {
    await builder.getByRole('button', { name: 'Apply', exact: true }).click();
    await builder.waitFor({ state: 'hidden' });
  };
  const tables = page.locator('[data-tables-dialog]');
  const field = (name) => tables.getByRole('textbox', { name, exact: true });
  const selectedHasFocus = async () => assert.ok(await row((await doc()).selected).evaluate(el => el.matches(':focus')));
  const begin = async () => {
    await guide('Show a list');
    await builder.getByRole('button', { name: 'Set up in Data' }).click();
  };
  await begin();
  await tables.locator('[data-cancel]').click();
  assert.equal((await doc()).layers[0].children.length, 0);
  assert.deepEqual((await doc()).tables, []);
  await begin();
  await field('Table name').fill('Visits');
  await field('Name · Row 1').fill('Orientation');
  await field('Detail · Row 1').fill('Room B');
  await field('Status · Row 1').fill('Open');
  await tables.locator('[data-apply]').click();
  await selectedHasFocus();
  await action('undo').click();
  assert.deepEqual((await doc()).tables, []);
  await action('redo').click();
  await guide('Open details');
  await apply();
  await selectedHasFocus();
  const [home, detail] = (await doc()).layers;
  assert.equal(home.children[0].target, detail.id);
  await guide('Request approval');
  assert.match(await builder.innerText(), /Preview roles in Data/);
  const viewport = page.viewportSize();
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(await builder.evaluate(dialog => [dialog, ...dialog.querySelectorAll('.pg-flow-setup, .pg-journey-body')]
      .every(el => el.scrollWidth <= el.clientWidth + 1)), 'Flow builder fits at ' + width);
    await builder.getByRole('button', { name: 'Apply', exact: true }).click({ trial: true });
  }
  await page.setViewportSize(viewport);
  const second = builder.locator('[name=andWhere]');
  assert.ok(await second.locator('option', { hasText: 'Status' }).isDisabled());
  await second.selectOption({ label: 'Detail' });
  await builder.locator('[name=andMatches]').fill('Room B');
  await builder.locator('[name=property]').selectOption({ label: 'Detail' });
  assert.equal(await second.inputValue(), '');
  assert.ok(await builder.locator('[name=andMatches]').isHidden());
  await builder.locator('[name=property]').selectOption({ label: 'Status' });
  await fill(/Only when/, 'Open');
  await fill('Initial value for new records', 'Open');
  await choose('Detail');
  const task = builder.getByRole('combobox', { name: 'I want to' });
  await task.selectOption({ label: 'Edit a record' });
  await fill('Button label', '');
  await task.selectOption({ label: 'Request approval' });
  assert.equal(await builder.getByRole('textbox', { name: /Only when/ }).inputValue(), 'Open');
  assert.ok(await builder.getByRole('checkbox', { name: 'Detail', exact: true }).isChecked());
  assert.equal(await builder.getByRole('textbox', { name: 'Button label' }).inputValue(), 'Request approval');
  await apply();
  const flow = await doc();
  assert.equal(flow.layers.length, 3);
  assert.equal(flow.layers[0].children.at(-1).target, flow.layers[2].id);
  assert.equal(flow.tables[0].fields.find(f => f.name === 'Status').defaultValue, 'Open');
  await action('undo').click();
  assert.deepEqual((await doc()).layers, [home, detail]);
  await action('redo').click();
  await guide('Edit a record');
  await choose('Detail');
  await apply();
  const result = await doc();
  assert.equal(result.layers[1].children.at(-1).target, result.layers[3].id);
  await screen(0);
  await guide('Create a record');
  await choose('Name');
  await apply();
  const all = await doc();
  assert.equal(all.layers[0].children.at(-1).target, all.layers[4].id);
  assert.deepEqual(checkDesign(all), []);
  // Save the queue as a reusable layout, then put the screen back.
  await screen(2);
  const queue = all.layers[2].children[0].id;
  await row(queue).click();
  await action('library').click();
  await page.locator('[data-add="layout"]').click();
  const layout = (await doc()).selected;
  await row(queue).dragTo(row(layout));
  assert.equal(find(await doc(), queue).parents.at(-1).id, layout);
  await row(layout).click();
  await action('save').click();
  await action('undo').click();
  await action('undo').click();
  assert.deepEqual((await doc()).layers, all.layers);
  await screen(0);
  await mode('preview');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  await frame();
  assert.match(await stage.ariaSnapshot(), /Orientation/);
  await mode('design');
  assert.deepEqual((await doc()).tables, result.tables);

  // Continue on the same empty-canvas exercise. A generated relationship
  // must commit its new table, key, form and collection in one edit.
  await screen(1);
  await frame();
  assert.ok(await page.locator('[data-page="1"]:visible').evaluate((el) => el.matches(':focus')));
  await action('edit-table').click();
  await tables.getByRole('button', { name: 'States', exact: true }).click();
  const states = page.locator('[data-workflow-states]');
  const pending = states.getByRole('textbox', { name: 'State · Pending' });
  assert.match(await pending.evaluate((el) => document.getElementById(el.getAttribute('aria-describedby')).textContent), /Saved copy/);
  await pending.fill('Waiting');
  await states.getByRole('button', { name: 'Use states' }).click();
  await tables.locator('[data-apply]').click();
  const renamed = await doc();
  assert.equal(renamed.layers[2].children[0].matches, 'Waiting');
  await guide('Create a record');
  const pick = (name, label) => builder.getByRole('combobox', { name, exact: true }).selectOption({ label });
  await pick('Table', 'New related table…');
  await fill('Table name', 'Notes');
  await fill('Field name', 'Reason');
  await fill('Button label', 'Cancel visit');
  await pick('Only allow when', 'Status');
  await pick('Also update parent field', 'Status');
  await builder.getByRole('combobox', { name: /Matches/ }).fill('Open');
  await builder.getByRole('combobox', { name: 'New parent value' }).fill('Declined');
  await pick('Table', 'Visits');
  assert.equal(await builder.locator('[name=tableName]').count(), 0);
  await fill('Button label', 'Another visit');
  await pick('I want to', 'Edit a record');
  await pick('I want to', 'Create a record');
  assert.equal(await builder.locator('[name=label]').inputValue(), 'Another visit');
  await pick('Table', 'New related table…');
  assert.equal(await builder.locator('[name=tableName]').inputValue(), 'Notes');
  assert.equal(await builder.locator('[name=label]').inputValue(), 'Cancel visit');
  await apply();
  const linked = await doc();
  assert.equal(linked.tables.length, 2);
  assert.equal(linked.layers.at(-1).parentKey, '@row');
  assert.equal(linked.layers.at(-1).parentValue, 'Declined');
  assert.equal(linked.layers.at(-1).matches, 'Open');
  assert.deepEqual(checkDesign(linked), []);
  await action('undo').click();
  assert.deepEqual((await doc()).layers, renamed.layers);
  assert.deepEqual((await doc()).tables, renamed.tables);
  await action('redo').click();
  assert.deepEqual((await doc()).tables, linked.tables);
  await screen(0);
  await action('library').click();
  await page.locator('[data-saved-index="0"]').click();
  const copied = await doc();
  assert.equal(find(copied, copied.selected).item.children[0].matches, 'Waiting');
});

async function openSavedFlow(t, feature, id, title) {
  const { page, mode } = await playground(t);
  const url = new URL(page.url());
  url.searchParams.set('feature', feature);
  url.searchParams.set('design', id);
  await page.goto(url.href);
  await page.getByRole('button', { name: title, exact: true }).waitFor({ timeout: 15000 });
  await mode('preview');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const button = (name) => stage.getByRole('button', { name, exact: typeof name === 'string' });
  const press = async (name) => {
    await button(name).click();
    await page.waitForTimeout(400);
  };
  return { page, stage, press, button, mode };
}

const openEquipment = (t, id, title) => openSavedFlow(t, 'equipment-reservations', id, title);

test('Equipment reservations keeps sheet edits on the chosen offer and discards cancelled input', async (t) => {
  const { page, stage, press, button } = await openEquipment(t, 'workshop-planner', 'Workshop planner');
  const typeNote = async (text) => {
    await press('Edit, Workshop note');
    assert.match(await stage.ariaSnapshot(), /South · S1/);
    await stage.getByRole('textbox', { name: 'Note' }).click();
    await page.waitForTimeout(350);
    await page.keyboard.type(text);
    await page.waitForTimeout(250);
  };
  await press(/South · S1/);
  await typeNote('HDMI please');
  await press('Save');
  assert.equal(await button(/· [NSC]1 ·/).count(), 6);
  await press(/South · S1/);
  assert.match(await stage.ariaSnapshot(), /Workshop note, HDMI please/);
  await typeNote(' changed');
  await press('Close');
  await press(/South · S1/);
  const retained = await stage.ariaSnapshot();
  assert.match(retained, /Workshop note, HDMI please/);
  assert.doesNotMatch(retained, /changed/);
  await press('Close');
  await press(/North · N1 · 09/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /HDMI please/);
  await press('Close');
  await press(/C1 · 13/);
  await press('Request approval');
  await press(/C1 · 14/);
  assert.match(await stage.ariaSnapshot(), /heading .*Conflict/);
  assert.ok(await button('Request approval').isDisabled());
});

test('Equipment reservations checks the entire batch, allowing adjacent times and separate assets', async (t) => {
  const { page, stage, press, button, mode } = await openEquipment(t, 'workshop-desk', 'Workshop desk');
  await mode('design');
  await page.locator('[data-page="1"]:visible').click();
  await page.locator('[data-select]:visible').filter({ hasText: 'Reserve projector' }).click();
  await revealSetting(page, 'scope');
  await page.locator('[data-form=record-action] [data-prop=scope] select').selectOption({ label: 'All matching rows' });
  await mode('preview');
  await press(/N1 North · 09/);
  assert.ok(await button('Reserve projector').isDisabled());
  await press('Close');
  assert.doesNotMatch(await stage.ariaSnapshot(), /Confirmed/);
  await mode('design');
  await page.locator('[data-do=edit-table]').click();
  const grid = page.locator('[data-tables-dialog]');
  for (const [row, end] of [[1, '10'], [2, '11']])
    await grid.getByRole('textbox', { name: 'End · Row ' + row, exact: true }).fill(end);
  await grid.locator('[data-apply]').click();
  await mode('preview');
  await press(/N1 North · 09/);
  await press('Reserve projector');
  await button('Retry').waitFor();
  await press('Retry');
  await button('Cancel reservation').waitFor();
  await press('Close');
  const result = await stage.ariaSnapshot();
  assert.equal(result.match(/Confirmed/g)?.length, 4);
  assert.match(result, /S1 South · 09.*Confirmed/);
});

test('Equipment reservations scopes conflicts, retries once, approves a pending row and starts fresh', async (t) => {
  const { page, stage, press, button, mode } = await openEquipment(t, 'workshop-desk', 'Workshop desk');
  await press(/N1 North · 09/);
  await press('Reserve projector');
  await button('Retry').waitFor();
  assert.match(await stage.ariaSnapshot(), /Status, Available.*Update failed/);
  await press('Retry');
  await button('Cancel reservation').waitFor();
  await press('Close');
  const result = await stage.ariaSnapshot();
  assert.match(result, /N1 North · 09.*Confirmed/);
  assert.match(result, /N1 North · 10.*Unavailable/);
  assert.match(result, /N1 North · 11.*Available/);
  assert.match(result, /S1 South · 09.*Available/);
  await press(/N1 North · 10/);
  assert.ok(await button('Reserve projector').isDisabled());
  await press('Close');
  await press(/C1 North · 13/);
  await press('Request camera');
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /C1 North · 14.*Unavailable/);
  assert.equal(await button('Coordinator review').count(), 0);
  await page.getByRole('button', { name: 'Coordinator', exact: true }).click();
  await press('Coordinator review');
  await press('Approve');
  await stage.getByRole('alertdialog').waitFor();
  await press('Approve');
  assert.match(await stage.ariaSnapshot(), /No requests waiting/);
  await press('Close');
  await page.getByRole('button', { name: 'Employee', exact: true }).click();
  await button(/C1 North · 13/).waitFor();
  assert.match(await stage.ariaSnapshot(), /C1 North · 13.*Confirmed/);
  await mode('design');
  await mode('preview');
  await button(/N1 North · 09/).waitFor();
  assert.doesNotMatch(await stage.ariaSnapshot(), /Unavailable|Confirmed|Pending/);
});

test('Equipment reservations clears hidden iPad details and searches the displayed status at 150%', async (t) => {
  const { page, stage, press, button } = await openEquipment(t, 'workshop-desk', 'Workshop desk');
  await page.locator('[data-scale="1.5"]').click();
  await page.locator('[data-resize=ipad]').click();
  await page.waitForTimeout(500);
  await press(/C1 North · 13/);
  await press('Request camera');
  const search = stage.getByRole('textbox', { name: 'Search by item or site' });
  await search.click();
  await page.waitForTimeout(350);
  await page.keyboard.type('camera');
  await page.waitForTimeout(350);
  assert.ok(await button('Withdraw request').isVisible());
  await page.keyboard.type(' missing');
  await page.waitForTimeout(350);
  assert.match(await stage.ariaSnapshot(), /No matching offers/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Select a record/);
  assert.ok(await button('Withdraw request').isHidden());
  await press('Clear search');
  assert.match(await stage.ariaSnapshot(), /Select a record/);
  assert.ok(await button('Withdraw request').isHidden());
  assert.ok(await search.evaluate((e) => e.matches(':focus')));
  await page.keyboard.type('un');
  await page.waitForTimeout(250);
  assert.equal(await search.inputValue(), 'un');
  await search.click();
  await page.waitForTimeout(250);
  await page.keyboard.press('End');
  await page.keyboard.type('available');
  await button(/C1 North · 13/).waitFor({ state: 'hidden' });
  assert.ok(await button(/C1 North · 14/).isVisible());
  assert.equal(await button(/North|South/).count(), 1);
  await press(/C1 North · 14/);
  assert.ok(await button('Request camera').isDisabled());
});

test('Named states keep withdrawal, approval and conflicts connected after a rename', async (t) => {
  const { page, stage, mode, press } = await openEquipment(t, 'workshop-desk', 'Workshop desk');
  await mode('design');
  await page.locator('[data-page="1"]:visible').click();
  await page.locator('[data-select]:visible').filter({ hasText: 'Request camera' }).click();
  await revealSetting(page, 'setValue');
  const result = page.locator('[data-form=record-action] [data-prop=setValue] input');
  const checks = page.getByRole('button', { name: /Design checks/ });
  await result.fill('Submitted');
  await result.press('Tab');
  assert.doesNotMatch(await checks.getAttribute('aria-label'), /, 0 issues/);
  await result.fill('Pending');
  await result.press('Tab');
  await page.locator('[data-do=edit-table]').click();
  const data = page.locator('[data-tables-dialog]');
  await data.getByRole('button', { name: 'States', exact: true }).click();
  const states = page.getByRole('dialog', { name: 'States', exact: true });
  assert.match(await states.ariaSnapshot(), /Withdraw request/);
  await states.getByRole('textbox', { name: 'State · Pending' }).fill('Awaiting review');
  await states.getByRole('button', { name: 'Use states' }).click();
  await data.locator('[data-apply]').click();
  assert.equal(await result.inputValue(), 'Awaiting review');
  assert.match(await checks.getAttribute('aria-label'), /, 0 issues/);
  await page.locator('[data-page="0"]:visible').click();
  await mode('preview');
  await press(/C1 North · 13/);
  await press('Request camera');
  assert.match(await stage.ariaSnapshot(), /Withdraw request/);
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /13:00.*Awaiting review[\s\S]*14:00.*Unavailable/);
  await page.getByRole('button', { name: 'Coordinator', exact: true }).click();
  await press('Coordinator review');
  await press('Approve');
  await press('Approve');
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /13:00.*Confirmed/);
});

test('Facilities repairs keeps automatic parent IDs out of guided child details and edits', async (t) => {
  const { page, mode, press, stage } = await openSavedFlow(t, 'facilities-repairs', 'repair-desk', 'Repair desk');
  await mode('design');
  await page.locator('[data-page="1"]:visible').click();
  await page.locator('[data-select]:visible').filter({ hasText: 'Notes' }).first().click();
  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  const guide = async (label) => {
    await page.locator('[data-do=journey]').click();
    await flow.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
    assert.doesNotMatch(await flow.innerText(), /Parent record/);
  };
  const apply = () => flow.getByRole('button', { name: 'Apply', exact: true }).click();
  await guide('Open details');
  assert.deepEqual(await flow.locator('[name=title] option').allTextContents(), ['Note']);
  await apply();
  await guide('Edit a record');
  await flow.getByRole('checkbox', { name: 'Note', exact: true }).check();
  await apply();
  await page.locator('[data-page="0"]:visible').click();
  await mode('preview');
  await press(/Broken light/);
  await press(/Ordered a replacement bulb/);
  await press('Edit');
  assert.doesNotMatch(await stage.ariaSnapshot(), /Parent record/);
  const note = stage.getByRole('textbox', { name: 'Note', exact: true });
  await note.click();
  await page.waitForTimeout(300);
  await page.keyboard.press('End');
  await page.keyboard.type(' Arriving Friday.');
  await press('Save');
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /Arriving Friday/);
  await press('Close');
  await press(/Leaking tap/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Arriving Friday/);
});

test('Facilities repairs keeps related notes with the ticket through cancellation, resolution and reopening', async (t) => {
  const { page, stage, press } = await openSavedFlow(t, 'facilities-repairs', 'repair-desk', 'Repair desk');
  const enter = async (name, text) => {
    await stage.getByRole('textbox', { name, exact: true }).click();
    await page.waitForTimeout(300);
    await page.keyboard.type(text, { delay: 15 });
    await page.waitForTimeout(240);
  };
  await press(/Leaking tap/);
  await press('Assign repair');
  await stage.getByRole('radio', { name: 'Arun' }).click();
  await press('Save');
  await press('Start work');
  assert.match(await stage.ariaSnapshot(), /Working[\s\S]*Arun/);
  await press('Resolve repair');
  await press('Resolve repair');
  assert.match(await stage.ariaSnapshot(), /Required/i);
  await enter('Resolution note', 'Not yet');
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /Working/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Not yet/);
  await press('Resolve repair');
  await enter('Resolution note', 'Fitted washer');
  await press('Resolve repair');
  const closed = await stage.ariaSnapshot();
  assert.match(closed, /Resolved[\s\S]*Fitted washer/);
  assert.doesNotMatch(closed, /Assign repair|Add note|Resolve repair|Not yet/);
  await press('Reopen repair');
  assert.match(await stage.ariaSnapshot(), /Open[\s\S]*Fitted washer/);
  await press('Close');
  await press(/Broken light/);
  assert.match(await stage.ariaSnapshot(), /replacement bulb/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Fitted washer/);
  await press('Close');
  await press('Report a problem');
  await enter('Problem', 'Faulty switch');
  await enter('Room', 'Hall 2');
  await enter('Description', 'Switch stuck');
  await press(/Requested by/);
  await press(/December 22/);
  await press(/Use Dec 22/);
  await press('Save');
  await press(/Faulty switch/);
  await press('Add note');
  await enter('Note', 'Check circuit');
  await press('Save');
  assert.match(await stage.ariaSnapshot(), /Open[\s\S]*Unassigned[\s\S]*Check circuit/);
  await press('Close');
  await press(/Leaking tap/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Check circuit/);
});

test('Facilities repairs clears a filtered iPad detail after a write and retains the empty state filter', async (t) => {
  const { page, stage, press, button } = await openSavedFlow(t, 'facilities-repairs', 'repair-desk', 'Repair desk');
  await page.locator('[data-resize=ipad]').click();
  await press('Open');
  await press(/Leaking tap/);
  await press('Start work');
  await button('Assign repair').waitFor({ state: 'hidden' });
  assert.match(await stage.ariaSnapshot(), /No matches/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Select a record/);
  assert.ok(await button('Open').isVisible());
  await press('Working');
  assert.match(await stage.ariaSnapshot(), /Leaking tap[\s\S]*Broken light[\s\S]*Select a record/);
  assert.ok(await button('Assign repair').isHidden());
});

test('guided date and time fields update the same local range in a list, form and detail', async (t) => {
  const { page, mode, action, screen, doc, frame } = await playground(t);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-guided-design]').click();
  const builder = page.getByRole('dialog', { name: 'Build a flow' });
  const build = async (label) => {
    await action('journey').click();
    await builder.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
  };
  const apply = () => builder.getByRole('button', { name: 'Apply', exact: true }).click();
  await build('Show a list');
  await builder.getByRole('button', { name: 'Set up in Data' }).click();
  const grid = page.locator('[data-tables-dialog]');
  const cell = (name) => grid.getByRole('textbox', { name: name + ' · Row 1', exact: true });
  await cell('Name').fill('Hall 2');
  await cell('Detail').fill('Leak');
  for (const [field, kind, value] of [
    ['Due', 'date', '2027-01-02'],
    ['Start', 'time', '08:30'],
    ['End', 'time', '10:45'],
  ]) {
    await grid.getByRole('button', { name: 'Add field', exact: true }).click();
    await grid.locator('[data-field-name]').last().fill(field);
    await grid.getByRole('combobox', { name: /^Field \d+ type$/ }).last().selectOption(kind);
    await cell(field).fill(value);
  }
  await grid.getByRole('button', { name: 'Time ranges' }).click();
  const range = page.getByRole('dialog', { name: 'Time ranges' });
  for (const [name, label] of [['Display field', 'Name'], ['Start', 'Start'], ['End', 'End']])
    await range.getByRole('combobox', { name, exact: true }).selectOption({ label });
  assert.match(await range.getByRole('status').textContent(), /Hall 2 · 08:30–10:45/);
  await range.getByRole('button', { name: 'Apply' }).click();
  await cell('Start').fill('12:00');
  assert.ok(await grid.locator('[data-apply]').isDisabled());
  await cell('Start').fill('08:30');
  await grid.locator('[data-apply]').click();
  await build('Open details');
  await apply();
  await build('Edit a record');
  for (const name of ['Due', 'Start', 'End', 'Require answers'])
    await builder.getByRole('checkbox', { name, exact: true }).check();
  await apply();
  assert.deepEqual(checkDesign(await doc()), []);
  await screen(0);
  await mode('preview');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const press = async (name) => {
    await stage.getByRole('button', { name, exact: typeof name === 'string' }).click();
    await page.waitForTimeout(400);
  };
  const nudge = async (name, key) => {
    await stage.getByRole('textbox', { name }).click();
    await page.keyboard.press(key);
    await page.waitForTimeout(200);
  };
  await press(/Hall 2 · 08:30–10:45/);
  await press('Edit');
  await nudge('Start Hour', 'ArrowUp');
  await nudge('End Minute', 'ArrowDown');
  await press(/Due Jan 2, 2027/);
  // A pushed calendar lives on a separate route from its field. It must
  // inherit the same live text-size switch without discarding the draft.
  const calendar = await frame();
  await page.locator('[data-scale="1.5"]').click();
  assert.ok(!(await frame()).equals(calendar), 'the open calendar should reflow at 150%');
  await stage.getByRole('button', { name: /December 16, 2026/ }).press('Enter');
  await press('Use Dec 16');
  await page.locator('[data-scale="1"]').click();
  await press('Save');
  assert.match(await stage.ariaSnapshot(), /Hall 2 · 09:30–10:44[\s\S]*Due, Dec 16, 2026/);
  await press('Edit');
  await nudge('End Hour', 'ArrowDown');
  await nudge('End Hour', 'ArrowDown');
  await press('Save');
  assert.match(await stage.ariaSnapshot(), /Choose a start and a later end/);
  await press('Close');
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /Hall 2 · 09:30–10:44/);
});

test('Equipment display, search and availability follow the same edited interval', async (t) => {
  const { page, mode, stage, press, button } = await openEquipment(t, 'workshop-desk', 'Workshop desk');
  await mode('design');
  await page.locator('[data-do=edit-table]').click();
  const grid = page.locator('[data-tables-dialog]');
  await grid.getByRole('textbox', { name: 'End · Row 1', exact: true }).fill('10');
  await grid.locator('[data-apply]').click();
  await mode('preview');
  await press(/N1 North · 09:00–10:00/);
  assert.match(await stage.ariaSnapshot(), /Pickup, North · 09:00–10:00/);
  await press('Reserve projector');
  await button('Retry').waitFor();
  await press('Retry');
  await button('Cancel reservation').waitFor();
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /N1 North · 10:00–12:00.*Available/);
  await stage.getByRole('textbox', { name: 'Search by item or site' }).click();
  await page.waitForTimeout(350);
  await page.keyboard.type('09:00–10:00');
  await button(/S1 South/).waitFor({ state: 'hidden' });
  assert.match(await stage.ariaSnapshot(), /N1 North · 09:00–10:00.*Confirmed/);
});

async function openReviewLink(t, feature, design, name) {
  const { page } = await playground(t);
  const url = new URL(page.url());
  const file = await page.request.get(new URL('library/' + feature + '/' + design + '.json', url).href);
  const point = (await file.json()).document.points.find((p) => p.name === name);
  url.searchParams.set('feature', feature);
  url.searchParams.set('design', design);
  url.searchParams.set('point', point.id);
  await page.goto(url.href);
  await page.locator('[data-replay-point]').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const button = (name) => stage.getByRole('button', { name, exact: typeof name === 'string' });
  async function press(name) {
    await button(name).click();
    await page.waitForTimeout(360);
  }
  async function choose(name) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(420);
  }
  return { page, stage, press, button, choose, replay: () => choose('Replay · ' + name) };
}

test('A shared review link opens the right role and a live, repeatable decision in a static build', async (t) => {
  const { page, stage, press, button, choose, replay } =
    await openReviewLink(t, 'equipment-reservations', 'workshop-desk', 'Camera awaiting approval');
  await button('Approve').waitFor();
  const actor = page.locator('[data-participants] button[aria-pressed=true]');
  assert.equal(await actor.innerText(), 'Coordinator');
  assert.match(await stage.ariaSnapshot(), /C1 North · 13:00/);
  await choose('Employee');
  await button(/C1 North · 13/).waitFor();
  assert.match(await stage.ariaSnapshot(), /C1 North · 13.*Pending/);
  assert.equal(await button('Coordinator review').count(), 0);
  assert.equal(await button('To-dos').count(), 0);
  await press(/C1 North · 13/);
  await button('Withdraw request').waitFor();
  await choose('Coordinator');
  await press('Approve');
  await press('Approve');
  await choose('Employee');
  await button('Cancel reservation').waitFor();
  assert.match(await stage.ariaSnapshot(), /Confirmed/);
  assert.equal(await button('Withdraw request').count(), 0);
  await replay();
  assert.equal(await actor.innerText(), 'Coordinator');
  await press('Decline');
  await press('Decline');
  await choose('Employee');
  await button(/C1 North · 13/).waitFor();
  assert.match(await stage.ariaSnapshot(), /C1 North · 13.*Declined/);
  assert.match(await stage.ariaSnapshot(), /14:00.*Available/);
  await choose('Restart preview');
  assert.doesNotMatch(await stage.ariaSnapshot(), /Pending|Declined|Confirmed/);
  assert.equal(new URL(page.url()).searchParams.has('point'), false);
  assert.equal(await page.locator('[data-file-title][data-dirty]').count(), 0);
});

test('A shared retry link fails once, succeeds on Retry and replays the failure on a new device', async (t) => {
  const { page, stage, press, button, replay } =
    await openReviewLink(t, 'equipment-reservations', 'workshop-desk', 'Projector update failed');
  await button('Retry').waitFor();
  assert.match(await stage.ariaSnapshot(), /Status, Available.*Update failed/);
  await press('Retry');
  await button('Cancel reservation').waitFor();
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /N1 North · 10.*Unavailable/);
  await page.locator('[data-resize=ipad]').click();
  await replay();
  await button('Retry').waitFor();
  assert.match(await stage.ariaSnapshot(), /N1 North · 10.*Available/);
  await press('Retry');
  await button('Cancel reservation').waitFor();
});

test('A shared repairs link replays the resolution with one note, its parent and back navigation', async (t) => {
  const { page, stage, press, button, replay } =
    await openReviewLink(t, 'facilities-repairs', 'repair-desk', 'Repair resolved');
  await button('Reopen repair').waitFor();
  assert.match(await stage.ariaSnapshot(), /Resolved[\s\S]*Arun[\s\S]*new washer/);
  await press('Reopen repair');
  await press('Close');
  await press(/Broken light/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /washer/);
  await replay();
  await button('Reopen repair').waitFor();
  assert.equal((await stage.ariaSnapshot()).match(/new washer/g)?.length, 1);
  await page.locator('[data-mode-set=design]').click();
  await page.locator('[data-page="0"]:visible').click();
  await page.locator('[data-mode-set=preview]').click();
  await press(/Leaking tap/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /new washer|Reopen repair/);
});

test('Guided roles from blank share a decision without sharing the other role’s screen', async (t) => {
  const { page, action, mode, screen, doc } = await playground(t);
  await page.locator('[data-open-library]').click();
  await page.locator('[data-guided-design]').click();
  const flow = page.getByRole('dialog', { name: 'Build a flow' });
  const guide = async (label) => {
    await action('journey').click();
    await flow.getByRole('combobox', { name: 'I want to' }).selectOption({ label });
  };
  const apply = () => flow.getByRole('button', { name: 'Apply', exact: true }).click();
  await guide('Show a list');
  await flow.getByRole('button', { name: 'Set up in Data' }).click();
  const data = page.locator('[data-tables-dialog]');
  await data.getByRole('textbox', { name: 'Name · Row 1' }).fill('Orientation');
  await data.getByRole('textbox', { name: 'Status · Row 1' }).fill('Open');
  await data.getByRole('button', { name: 'Preview roles' }).click();
  const roles = page.getByRole('dialog', { name: 'Preview roles' });
  await roles.getByRole('textbox', { name: 'Role · Requester' }).fill('Visitor');
  await roles.getByRole('textbox', { name: 'Role · Reviewer' }).fill('Host');
  await roles.getByRole('button', { name: 'Use roles' }).click();
  await data.locator('[data-apply]').click();
  await guide('Open details');
  await apply();
  await guide('Request approval');
  await flow.getByRole('combobox', { name: 'Who can request' }).selectOption({ label: 'Visitor' });
  await flow.getByRole('combobox', { name: 'Who can review' }).selectOption({ label: 'Host' });
  await flow.getByRole('textbox', { name: /Only when/ }).fill('Open');
  await apply();
  const built = await doc();
  const send = built.layers[1].children.at(-1);
  const link = built.layers[0].children.at(-1);
  assert.ok(send.availableTo && link.availableTo && send.availableTo !== link.availableTo);
  assert.ok(built.layers[2].children[0].children.slice(-2).every((n) => n.availableTo === link.availableTo));
  await screen(0);
  await mode('preview');
  await page.getByRole('button', { name: 'Enable accessibility' }).press('Enter');
  const stage = page.getByRole('group', { name: 'Playground', exact: true });
  const press = async (name) => {
    await stage.getByRole('button', { name, exact: typeof name === 'string' }).click();
    await page.waitForTimeout(380);
  };
  const view = (name) => page.getByRole('button', { name, exact: true }).click();
  await press(/Orientation/);
  await press('Request approval');
  await view('Host');
  await press('Review requests');
  await press('Approve');
  await press('Approve');
  await view('Visitor');
  await stage.getByRole('button', { name: 'Close', exact: true }).waitFor();
  assert.doesNotMatch(await stage.ariaSnapshot(), /Request approval/);
  await press('Close');
  assert.match(await stage.ariaSnapshot(), /Approved/);
  assert.doesNotMatch(await stage.ariaSnapshot(), /Review requests/);
});
