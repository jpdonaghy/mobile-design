// Regression fixture from two independent public designs. After the initial
// copies, two people use the real picker, retained player, feedback and editor.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { designStore } from '../design-store.mjs';
import { connectWorkspace } from '../workspace-store.ts';
import { databaseSettings } from './settings.mjs';
import { localDatabase } from './local-database.mjs';
import { domain } from '../../features/schedule/domain.ts';
import { decisionOptions } from '../../site/lib/playground/decision.ts';
import { entries } from '../../site/lib/playground/model.ts';
import { deserialize, serialize } from '../../site/lib/playground/document.ts';
import { changeProperty } from '../../site/lib/playground/operations.ts';

const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const panel = page => page.locator('[data-decision-dialog]');
const sides = page => panel(page).frameLocator('iframe').locator('.dr-side');

async function unlock(page, url, key) {
  await page.goto(url);
  const input = page.locator('[data-workspace-key]');
  await input.fill(key);
  await input.press('Enter');
}

async function choose(select, pattern) {
  const opt = select.locator('option').filter({ hasText: pattern });
  await opt.waitFor({ state: 'attached' });
  await select.selectOption({ label: await opt.textContent() });
}

async function pair(page, other, layout) {
  const dialog = panel(page);
  await button(page, 'Compare & review').click();
  await button(dialog, 'New comparison').click();
  await dialog.getByRole('textbox').fill('Should a failed repair return to triage?');
  await dialog.getByLabel('Layout').selectOption(layout);
  await dialog.getByLabel('Text size').selectOption('1.5');
  for (const [i, name] of ['Repair desk', other].entries()) {
    const group = dialog.locator('fieldset').nth(i);
    await group.getByLabel('Saved design').selectOption({ label: name });
    await choose(group.getByLabel('Action'), /Reopen repair/);
    await choose(group.getByLabel('Start from'), /Loose handle/);
    const summary = await group.locator('.dr-record').textContent();
    assert.match(summary, name === 'Maintenance log' ? /Sol/ : /Jo/);
  }
  await button(dialog, 'Swap sides').click();
  assert.match(await dialog.locator('fieldset').first().locator('.dr-record').textContent(),
    other === 'Maintenance log' ? /Underway/ : /Working/);
  await button(dialog, 'Swap sides').click();
  await button(dialog, 'Preview comparison').click();
  await button(dialog, 'Save fixed review').waitFor();
  await sides(page).locator('[data-aura-ready]').nth(1).waitFor();
  await button(dialog, 'Save fixed review').click();
  await button(dialog, 'Copy fixed link').click();
  await dialog.getByText(/Link copied/).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  assert.deepEqual([...new URL(link).searchParams.keys()], ['workspace', 'review']);
  return link;
}

async function exercise(page, layout, next) {
  const columns = sides(page);
  const a = columns.nth(0), b = columns.nth(1);
  for (const column of [a, b]) {
    const host = column.locator('[data-aura-ready]');
    await host.waitFor();
    assert.equal(await host.getAttribute('data-screen'), layout === 'phone' ? '360x720' : '1152x864');
    assert.equal(await host.getAttribute('data-text-scale'), '1.5');
    await button(column, 'Reopen repair').waitFor();
  }
  await button(a, 'Reopen repair').press('Enter');
  await button(a, 'Start work').waitFor();
  await a.getByText('Now · Status · Open').waitFor();
  assert.ok(await button(b, 'Reopen repair').isVisible());
  await button(b, 'Reopen repair').press('Space');
  await button(b, next).waitFor();
  await b.locator('.dr-outcome').filter({ hasText: next === 'Resolve repair' ? 'Working' : 'Underway' }).waitFor();
  await button(a, 'Reset A').click();
  await button(a, 'Reopen repair').waitFor();
  assert.ok(await button(b, next).isVisible());
  await button(b, 'Reset B').click();
  await button(b, 'Reopen repair').waitFor();
}

test('decision reviews · Facilities repairs, fixed links, feedback and a reversible rule change', { timeout: 150000 }, async t => {
  const db = localDatabase(randomUUID());
  const runtime = mkdtempSync(join(tmpdir(), 'aura-decisions-'));
  let connection, server, browser;
  t.after(async () => {
    await browser?.close();
    await server?.stop();
    await connection?.close();
    db.stop();
    rmSync(runtime, { recursive: true, force: true });
  });
  const author = randomUUID(), reviewer = randomUUID();
  Object.assign(process.env, await db.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
    AURA_WORKSPACE_RUNTIME: runtime, ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1', AURA_WORKSPACE_COPY: '',
  });
  connection = await connectWorkspace(databaseSettings());
  const workspace = connection.forIdentity('local');
  const library = designStore();
  const feature = 'returns';
  await workspace.createFeature(feature, { name: 'Repairs', purpose: 'Repeat faults', brief: 'Choose what happens after a failed fix.' });
  const id = 'repair-desk';
  const original = library.read('facilities-repairs', id).document;
  const alternative = library.read('facilities-repairs', 'maintenance-log').document;
  const { design, parts, scenarios } = deserialize(original);
  const action = entries(design.layers).find(e => e.item.label === 'Reopen repair').item.id;
  const changed = serialize('Resume work', changeProperty(design, action, 'setValue', 'Working'), parts, scenarios);
  assert.deepEqual(changed.tables, original.tables);
  assert.deepEqual(changed.points, original.points);
  const save = (id, document, revision = null) => workspace.save(feature, id, { document, revision, requestId: randomUUID() });
  const first = await save(id, original);
  await save('maintenance-log', alternative);
  await save('resume-work', changed);

  server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const url = origin + '/sub/path/playground/index.html?workspace=local';
  const { instance, context, page } = await open({ media: 'reduced-motion', dpr: 1 });
  browser = instance;
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
  const guest = await instance.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  for (const tab of [page, guest]) {
    tab.setDefaultTimeout(15000);
    tab.on('pageerror', error => errors.push(error.message));
    await tab.route('**/*', route => {
      const target = new URL(route.request().url());
      if (!['http:', 'https:'].includes(target.protocol) || target.origin === origin) return route.continue();
      errors.push('External request ' + target.origin);
      return route.abort();
    });
  }
  await unlock(page, url, author);
  const fixed = await pair(page, 'Maintenance log', 'phone');
  await unlock(guest, fixed, reviewer);
  await exercise(guest, 'phone', 'Finish repair');
  assert.equal(await panel(guest).getByRole('combobox', { name: 'Feedback' }).locator('option').count(), 1);
  const anchor = panel(guest).getByRole('combobox', { name: 'Reviewed action' });
  assert.equal(await anchor.inputValue(), '');
  await button(sides(guest).last(), 'Feedback on B').click();
  assert.equal(await anchor.inputValue(), '1');
  const comment = 'Keep the original assignee when work resumes.';
  await panel(guest).locator('textarea').fill(comment);
  await button(guest, 'Post feedback').click();
  await panel(guest).getByText(comment).waitFor();
  await button(page, 'Refresh feedback').click();
  await panel(page).getByText(comment).waitFor();
  await button(sides(page).first(), 'Feedback on A').click();
  const reason = 'Another inspection delays urgent work.';
  await panel(page).getByRole('combobox', { name: 'Feedback' }).selectOption('reject');
  await panel(page).locator('textarea').fill(reason);
  await button(page, 'Post feedback').click();
  await panel(page).getByText(reason).waitFor();
  await panel(page).getByRole('combobox', { name: 'Reviewed action' }).selectOption('1');
  await panel(page).getByRole('combobox', { name: 'Feedback' }).selectOption('approve');
  await panel(page).locator('textarea').fill('Keep work underway.');
  await button(page, 'Post feedback').click();
  await panel(page).getByText('Approved · B · Reopen repair · Revision 1').waitFor();
  await button(sides(page).nth(1), 'Copy latest design link').click();
  await panel(page).getByText(/Link copied/).waitFor();
  const working = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(working.searchParams.get('design'), 'maintenance-log');
  assert.equal(working.searchParams.has('review'), false);
  await page.goto(url);
  const isolated = await pair(page, 'Resume work', 'tablet');
  await exercise(page, 'tablet', 'Resolve repair');
  assert.equal(await panel(page).getByText(/Approved ·/).count(), 0);
  await button(sides(page).nth(1), 'Inspect latest B').click();
  await page.locator('[data-file-title]').filter({ hasText: 'Resume work' }).waitFor();
  // The new rule deliberately invalidates the earlier captured point.
  // Checks takes the designer directly to the affected point for repair.
  await page.locator('[data-do=checks]').click();
  await page.locator('[data-finding]').filter({ hasText: 'Review points / Repair resolved' }).click();
  await button(page, 'Open Preview to replace').click();
  await page.locator('[data-repair-point]').click();
  await button(page, 'Replace with current view').waitFor();
  await button(page, 'Close review points').click();
  await button(page, 'Back to review').click();
  await button(page, 'Copy fixed link').waitFor();
  await page.goto(url);
  await pair(page, 'Resume work', 'phone');
  await exercise(page, 'phone', 'Resolve repair');

  const updated = serialize(original.name, changeProperty(design, action, 'label', 'Report repeat fault'), parts, scenarios);
  const latest = await save(id, updated, first.revision);
  await page.goto(isolated);
  const left = sides(page).nth(0);
  await left.getByText('Adopt B result in A').click();
  await button(left, 'Apply to draft and inspect').click();
  const label = page.locator('[data-form=record-action]:visible [data-prop=label] input');
  await label.waitFor({ state: 'attached' });
  assert.equal(await label.inputValue(), 'Report repeat fault');
  const value = page.locator('[data-form=record-action]:visible [data-prop=setValue] :is(input,select)').first();
  assert.equal(await value.inputValue(), 'Working');
  await page.keyboard.press('Control+z');
  assert.equal(await value.inputValue(), 'Open');
  assert.equal(await label.inputValue(), 'Report repeat fault');
  await button(page, 'Back to review').click();
  await exercise(page, 'tablet', 'Resolve repair');
  // A second save no longer changes what a fresh engineer sees. Pair
  // revisions in reverse order and keep the walkthrough in author order.
  const bind = revision => {
    const result = decisionOptions(design).find(o => o.action === action);
    const { label, ...start } = result.starts.find(o => o.label.includes('Loose handle'));
    return { feature, id, action, revision, ...start };
  };
  const newer = await save(id, changed, latest.revision);
  const ruleChange = await workspace.createReview(randomUUID(), {
    title: 'Return the fault to the original owner', layout: 'phone', scale: 1,
    sides: [bind(newer.revision), bind(first.revision)],
  });
  await workspace.feedback(ruleChange.id, {
    kind: 'approve', seen: 0, side: 0, text: 'Resume work with the same person.', requestId: randomUUID(),
  });
  const remove = items => items.filter(item => item.id !== action).map(item => {
    if (item.children) item.children = remove(item.children);
    return item;
  });
  updated.layouts.phone = remove(updated.layouts.phone);
  await save(id, updated, newer.revision);
  const engineer = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 820 } });
  engineer.setDefaultTimeout(10000);
  engineer.on('pageerror', error => errors.push(error.message));
  await engineer.route('**/*', route => {
    const target = new URL(route.request().url());
    if (!['http:', 'https:'].includes(target.protocol) || target.origin === origin) return route.continue();
    errors.push('External request ' + target.origin);
    return route.abort();
  });
  await unlock(engineer, url + '&review=' + ruleChange.id, reviewer);
  const handoff = panel(engineer).locator('.dr-handoff');
  await button(handoff, 'Engineering handoff').click();
  assert.match(await handoff.innerText(), /Approved action · A · Resume work · Revision 3 · Reopen repair/);
  const changes = handoff.getByRole('table', { name: 'Earlier and later revisions' });
  assert.deepEqual(await changes.getByRole('columnheader').allTextContents(), [
    'Revision', 'B · Repair desk · Revision 1', 'A · Resume work · Revision 3',
  ]);
  assert.deepEqual(await changes.getByRole('row').filter({ hasText: 'Result' }).getByRole('cell').allTextContents(),
    ['Status → Open', 'Status → Working']);
  await handoff.getByText('Resume work with the same person.').waitFor();
  const questions = handoff.locator('[data-chosen] summary').filter({ hasText: 'Open service questions' });
  await questions.click();
  assert.match(await handoff.innerText(), /Status is Resolved/);
  assert.match(await handoff.innerText(), /Open service questions/);
  assert.ok(await handoff.evaluate(el => el.scrollWidth <= el.clientWidth));
  await button(handoff, 'Ask about B').click();
  const question = panel(engineer).getByRole('textbox', { name: 'Comment or decision rationale' });
  await question.fill('How will the service handle simultaneous reopens?');
  await button(handoff, 'Ask about A').click();
  assert.equal(await panel(engineer).getByLabel('Reviewed action').inputValue(), '1');
  assert.equal(await question.inputValue(), 'How will the service handle simultaneous reopens?');
  await button(panel(engineer), 'Post feedback').click();
  await panel(engineer).getByText(/Feedback saved for B/).waitFor();
  await button(handoff, 'Decision history').click();
  await panel(engineer).locator('.dr-feedback').getByText('Resume work with the same person.').waitFor();
  assert.ok(await questions.evaluate(el => el.parentElement.open));
  await button(handoff, 'Start walkthrough').press('Enter');
  const a = sides(engineer).first(), b = sides(engineer).last();
  await button(a, 'Reopen repair').press('Enter');
  await a.locator('.dr-guide').getByText(/Record now shows Working.*is unavailable/).waitFor();
  await button(a, 'Next · Try B').press('Enter');
  await button(b, 'Reopen repair').press('Enter');
  await b.locator('.dr-guide').getByText(/Record now shows Open.*is unavailable/).waitFor();
  await button(b, 'Next · Handoff').click();
  await handoff.getByText('Step 3 of 3 · Engineering handoff').waitFor();
  await button(handoff, 'Replay A').click();
  await engineer.setViewportSize({ width: 1400, height: 925 });
  await button(a, 'Reopen repair').waitFor();
  assert.equal(await a.locator('.dr-guide').getByText(/Record now shows/).count(), 0);
  await guest.goto(fixed);
  await panel(guest).getByText(reason).waitFor();
  await exercise(guest, 'phone', 'Finish repair');
  await button(sides(guest).first(), 'Inspect latest A').click();
  await panel(guest).getByText(/no longer available/).waitFor();
  // A provider-backed point and a saved action in a filtered queue use
  // the same Preview session and keyboard bridge as authored details.
  const saved = [];
  for (const [feature, id, label, start] of [
    ['schedule', 'cover', 'Accept', 'cover invitation'],
    ['equipment-reservations', 'workshop-desk', 'Approve', 'Camera awaiting approval'],
  ]) {
    const original = library.read(feature, id);
    const source = { kind: 'library', feature, id, revision: original.revision };
    const copy = await workspace.save('returns', id, {
      document: original.document, revision: null, source, requestId: randomUUID(),
    });
    const options = decisionOptions(deserialize(original.document).design, id === 'cover' ? domain : undefined);
    const option = options.find(o => o.label === label);
    const { label: display, ...choice } = option.starts.find(o => o.label.includes(start));
    saved.push({ feature: 'returns', id, revision: copy.revision, action: option.action, ...choice });
  }
  const mixed = await workspace.createReview(randomUUID(), {
    title: 'Independent decisions', layout: 'phone', scale: 1, sides: saved,
  });
  await guest.goto(url + '&review=' + mixed.id);
  const cover = sides(guest).first(), queue = sides(guest).last();
  await cover.locator('[data-reviewed]').filter({ hasText: 'Accept' }).waitFor();
  await button(queue, 'Approve').press('Enter');
  await queue.getByText('Approve?', { exact: true }).waitFor();
  assert.equal(await button(queue, 'Decline').count(), 0);
  await button(queue, 'Approve').press('Enter');
  await button(queue, 'Approve').waitFor({ state: 'hidden' });
  await button(cover, 'Accept').press('Enter');
  await button(cover, 'Go back').waitFor();
  await button(cover, 'Accept').press('Enter');
  await cover.locator('[data-sim-status]').filter({ hasText: /Accepted/i }).waitFor();
  await button(cover, 'Reset A').click();
  await button(cover, 'Accept').waitFor();
  await button(queue, 'Reset B').click();
  await button(queue, 'Approve').waitFor();
  // Both branches of a simulated service operation use actual saved
  // conditions, participant, record and normal confirmation callbacks.
  const savedCover = deserialize(library.read('schedule', 'cover').document).design;
  const accept = decisionOptions(savedCover, domain).find(o => o.action === saved[0].action);
  const refusal = accept.starts.find(o => o.label.includes('no longer eligible'));
  const responses = await workspace.createReview(randomUUID(), {
    title: 'Accept before and after eligibility changes', layout: 'phone', scale: 1,
    sides: [saved[0], { ...saved[0], point: refusal.point }],
  });
  await engineer.goto(url + '&review=' + responses.id);
  await button(handoff, 'Engineering handoff').click();
  assert.deepEqual(await handoff.getByRole('row').filter({ hasText: 'Next acceptance' }).getByRole('cell').allTextContents(),
    ['As expected', 'No longer eligible']);
  await button(handoff, 'Start walkthrough').click();
  for (const side of [a, b]) {
    await button(side, 'Accept').press('Enter');
    await button(side, 'Go back').waitFor();
    assert.equal(await side.locator('.dr-guide').getByText(/Simulation/).count(), 0);
    await button(side, 'Accept').press('Enter');
    if (side === a) {
      await side.locator('.dr-guide').getByText(/Simulation accepted/).waitFor();
      await button(a, 'Next · Try B').click();
    } else {
      await side.locator('.dr-guide').getByText(/Simulation stopped.*no longer eligible/i).waitFor();
    }
  }
  assert.deepEqual(errors, []);
});
