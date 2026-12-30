// One employee task, two revisions. Both start with an empty claims table.
// All authoring, recording, comparison and handoff go through the UI.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expenseWorkspace, button, field, claimPreview, previewFrame, reviews, startRecording, saveRevision,
} from './expenses.mjs';

const short = { side: 'A', name: 'Mileage, compact', reason: 'Include the bridge toll.', steps: 9 };
const detailed = {
  side: 'B', name: 'Mileage, guided',
  reason: 'The bridge toll on your receipt is missing. Add the $12 toll to your mileage amount and resubmit the claim.',
  steps: 10,
};
const distanceHelp = 'Enter miles driven for work. Leave out your regular commute and any personal stops.';
const distanceError = 'Enter the distance you drove for this trip in miles.';

async function revise(page) {
  // Keep the business rules intact. Compare a form with guidance
  // and a full-screen detail on tablet against the original split view.
  await button(page, 'Collection Records').click();
  const split = page.getByRole('switch', { name: 'Show detail beside list on wide screens' });
  assert.ok(await split.isChecked());
  await split.click();
  for (const screen of ['Add claim', 'Correct claim']) {
    await button(page.getByRole('group', { name: 'Screens' }), screen).click();
    await button(page, /Form field .*Distance/).click();
    await field(page, 'Help text').fill(distanceHelp);
    await field(page, 'Error message').fill(distanceError);
    await field(page, 'Error message').press('Tab');
  }
  await button(page, 'Design checks, 0 issues').waitFor();
  await saveRevision(page);
}

async function task(page, frame, layout, version) {
  const role = await previewFrame(page, frame, layout);
  const { stage, press, snapshot, type, setDate, select, show, manager, decide } = await claimPreview(page, frame, role);
  await press('Add claim');
  if (version === detailed) {
    await press('Save');
    assert.match(await snapshot(), /Category.*Required.*Amount.*Required.*Date.*Required/s);
  }
  await select('Mileage');
  await press('Save');
  const invalid = await snapshot();
  if (version === detailed) {
    assert.equal(await field(stage, 'Distance').inputValue(), '');
    assert.ok(invalid.includes(distanceError), invalid);
  } else {
    assert.match(invalid, /Distance.*Required/s);
    assert.doesNotMatch(invalid, /regular commute/);
  }
  await setDate(16);
  await type('Amount', '500.01');
  await type('Distance', '650');
  await press('Save');
  await press('Mileage Amount $500.01');
  const draft = await show('Draft', '500.01');
  assert.equal(draft.includes('textbox "Search"'), layout === 'tablet' && version === short, draft);
  await manager('500.01', true);
  await decide('Return', version.reason);
  await role('Employee');
  await show('Returned', '500.01', version.reason);
  await press('Correct claim');
  const correction = await snapshot();
  assert.equal(correction.includes(distanceHelp), version === detailed, correction);
  await type('Amount', '512.01', true);
  await press('Save');
  await show('Returned', '512.01', version.reason);
  await manager('512.01', true);
  await decide('Send to Finance');
  await role('Finance');
  await press('Finance queue');
  assert.match(await snapshot(), /Mileage Amount \$512\.01.*Approve.*Return/s);
  await decide('Approve');
  await role('Employee');
  const approved = await show('Approved', '512.01', version.reason);
  assert.match(approved, /Returned Manager.*With Finance Manager Approved Finance/s);
  assert.ok(await button(stage, 'Submit claim').isHidden());
}

async function record(page, version) {
  const panel = await startRecording(page, 'phone', version.name);
  if (version === detailed) {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 900, height: 420 });
    await button(panel, 'Add expectation').click();
    await pick(panel, 'Action to check', /Manager .* Send to Finance$/);
    await pick(panel, 'Expected result', /Status → With Finance/);
    await pick(panel, 'Check at', /Amount/);
    await field(panel, 'Boundary value').fill('512.01');
    const body = panel.locator('[data-decision-body]');
    assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await button(panel, 'Keep expectation').click();
    assert.match(await panel.locator('.dr-expectations').innerText(), /Untested.*Amount = \$512\.01/s);
    await page.setViewportSize(size);
  }
  await task(page, panel.frameLocator('iframe'), 'phone', version);
  await panel.getByText(version.steps + ' steps recorded').waitFor();
  const log = panel.getByRole('list', { name: 'Journey steps' });
  assert.equal(await log.getByRole('listitem').count(), version.steps);
  assert.match(await log.innerText(), /Distance · Required.*Manager.*Reason · Required.*Correct claim.*Finance.*Approved/s);
  await button(panel, 'Save journey').click();
  await panel.getByText(/Journey saved\./).waitFor();
  if (version === detailed) {
    assert.match(await panel.locator('.dr-expectations').innerText(), /Verified · Step 9.*Amount = \$512\.01/s);
    assert.doesNotMatch(await panel.locator('.dr-replay').innerText(), /Verified/);
  }
  await panel.locator('[data-close-decisions]').click();
}

const comparison = 'How should we help employees correct a mileage claim?';
const comment = 'The full-width detail gives me room to read the manager’s note before I correct the amount.';
const rationale = 'Use the guided form. The distance guidance explains what to count and the wider detail keeps the correction visible.';
const followUp = 'Check the smaller layout after delivery.';

async function pick(panel, name, pattern) {
  const select = panel.getByRole('combobox', { name, exact: true });
  const labels = await select.locator('option').allTextContents();
  const matches = labels.filter(label => pattern.test(label));
  assert.equal(matches.length, 1, labels.join('\n'));
  await select.selectOption({ label: matches[0] });
}

async function pair(page) {
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  const panel = reviews(page);
  await button(panel, 'Compare journeys').click();
  await field(panel, 'Comparison name').fill(comparison);
  await pick(panel, 'Journey A', /Mileage, compact.*Revision 1/);
  await pick(panel, 'Journey B', /Mileage, guided.*Revision 2/);
  await button(panel, 'Save comparison').click();
  await panel.getByRole('combobox', { name: 'Review step' }).waitFor();
  return panel;
}

const sideFrame = (panel, version) => panel.frameLocator('iframe[title="Journey ' + version.side + '"]');
const live = (panel, version) => panel.getByRole('region', { name: 'Live ' + version.side, exact: true });

async function compare(page, layout) {
  const panel = reviews(page);
  const devices = panel.getByRole('combobox', { name: 'Compare on' });
  if (layout === 'tablet') {
    await devices.selectOption(layout);
    await button(panel, 'Apply preview').click();
  }
  assert.equal(await devices.inputValue(), layout);
  assert.equal(await panel.getByRole('combobox', { name: 'Text size' }).inputValue(), '1.5');
  for (const version of [short, detailed]) {
    await task(page, sideFrame(panel, version), layout, version);
    if (layout === 'tablet' && version === short) {
      // The split list adds an action beside tablet details. Keep this
      // discrepancy visible while checking the remaining decisions.
      const replay = live(panel, version);
      await replay.getByText('9 steps checked · 3 differences').waitFor();
      assert.equal(await button(replay, /Review difference A/).count(), 3);
      await replay.getByText('Step 3 differs · available actions').waitFor();
      assert.match(await replay.innerText(), /Observed · Available next · Add claim/);
    } else await live(panel, version).getByText('All ' + version.steps + ' steps matched').waitFor();
    if (version === detailed)
      assert.match(await live(panel, version).locator('.dr-replay').innerText(), /Verified · Step 9/);
  }
  if (layout === 'tablet') {
    const replay = live(panel, short);
    await button(replay, 'Review difference A · Step 3').click();
    const linked = new URL(await copy(page, 'Copy step link'));
    assert.equal(linked.searchParams.get('side'), 'A');
    assert.equal(linked.searchParams.get('step'), '3');
    assert.equal(linked.searchParams.get('layout'), 'tablet');
    assert.match(await copy(page, 'Copy handoff'), /No journey approved/);
  }
  // Finishing B must leave A's record, thread and player intact.
  for (const version of [short, detailed]) {
    const stage = sideFrame(panel, version).getByRole('group', { name: 'Playground', exact: true });
    const claim = await stage.ariaSnapshot();
    assert.ok(claim.includes(version.reason), claim);
    assert.ok(!claim.includes(version === short ? detailed.reason : short.reason), claim);
    assert.match(claim, /Status, Approved/);
  }
}

async function copy(page, label) {
  const panel = reviews(page);
  await page.bringToFront();
  await button(panel, label).click();
  await panel.getByText(label === 'Copy handoff' ? /Handoff copied/ : /Link copied/).waitFor();
  return page.evaluate(() => navigator.clipboard.readText());
}

async function shareStep(page) {
  const panel = reviews(page);
  const steps = panel.getByRole('combobox', { name: 'Review step' });
  const labels = await steps.locator('option').allTextContents();
  assert.equal(labels.length, detailed.steps);
  assert.match(labels[0], /^A — · B 1/);
  assert.match(labels[1], /^A 1 · B 2/);
  await pick(panel, 'Review step', /^A 5 · B 6/);
  await pick(panel, 'Link to step', /^B · Step 6 · Revision 2/);
  const link = new URL(await copy(page, 'Copy step link'));
  const params = link.searchParams;
  assert.match(params.get('review'), /^pair-/);
  assert.equal(params.get('side'), 'B');
  assert.equal(params.get('step'), '6');
  assert.equal(params.get('layout'), 'tablet');
  assert.equal(params.get('scale'), '150');
  assert.ok(params.get('left') && params.get('right'));
  assert.notEqual(params.get('left'), params.get('right'));
  assert.doesNotMatch(link.href, /toll|Mileage|Lodging|Distance/i);
  return link.href;
}

async function checkAnchor(page) {
  const panel = reviews(page);
  const step = panel.getByRole('combobox', { name: 'Review step' });
  await step.waitFor();
  assert.match(await step.locator('option:checked').innerText(), /^A 5 · B 6/);
  assert.equal(await panel.getByRole('combobox', { name: 'Compare on' }).inputValue(), 'tablet');
  assert.equal(await panel.getByRole('combobox', { name: 'Link to step' }).inputValue(), 'B');
  for (const version of [short, detailed]) {
    const card = panel.getByRole('article').filter({ hasText: version.name });
    await card.locator('summary').click();
    assert.ok((await card.innerText()).includes(version.reason));
    await previewFrame(page, sideFrame(panel, version), 'tablet');
  }
  return panel;
}

async function post(panel, message) {
  await field(panel, 'Comment or decision rationale').fill(message);
  await button(panel, 'Post feedback').click();
  await panel.getByText(/Feedback saved for /).waitFor();
  await panel.locator('.dr-feedback').getByText(message, { exact: true }).waitFor();
}

test('Expense claims · compare two whole journeys and share a decision', { timeout: 250000 }, async t => {
  const { page, newParticipant, author, reviewer, errors } = await expenseWorkspace(t);
  await record(page, short);
  await revise(page);
  await record(page, detailed);
  const panel = await pair(page);
  await panel.locator('[data-close-decisions]:enabled').waitFor();
  await pick(panel, 'Review step', /^A — · B 1/);
  await panel.getByText('No corresponding step in A.').waitFor();
  const map = panel.getByRole('toolbar', { name: 'Recorded step map' });
  const cursor = map.locator('button[aria-current=step]');
  await cursor.press('End');
  assert.equal(await map.locator('button[tabindex="0"]').count(), 1);
  await cursor.press('Home');
  await cursor.press('ArrowRight');
  assert.ok(await cursor.evaluate(el => document.activeElement === el));
  await panel.getByRole('region', { name: 'Recorded steps' }).getByText(/Wording/).waitFor();
  await pick(panel, 'Review step', /^A 5 · B 6/);
  const linkedStep = panel.locator('.dr-recorded article[aria-current=true]');
  assert.equal(await linkedStep.count(), 1);
  assert.equal(await linkedStep.getAttribute('data-side'), await panel.getByLabel('Link to step').inputValue());
  assert.equal(await linkedStep.evaluate(el => getComputedStyle(el).borderInlineStartWidth), '0px');
  for (const card of await panel.getByRole('article').all()) await card.locator('summary').click();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const body = panel.locator('[data-decision-body]');
    assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth), 'Review overflows at ' + width);
  }
  await compare(page, 'phone');
  await compare(page, 'tablet');
  const link = await shareStep(page);
  const colleague = await newParticipant(link, reviewer);
  const comments = await checkAnchor(colleague);
  await button(comments, 'Discuss B').click();
  assert.equal(await comments.getByRole('combobox', { name: 'Feedback' }).locator('option').count(), 1);
  const draft = field(comments, 'Comment or decision rationale');
  await draft.fill('Check this detail before posting');
  assert.ok(await colleague.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))));
  await button(comments, 'Discuss A').click();
  await comments.getByText(/Finish your feedback/).waitFor();
  assert.equal(await draft.inputValue(), 'Check this detail before posting');
  assert.match(await comments.getByRole('combobox', { name: 'Reviewed step' }).locator('option:checked').innerText(), /^B · Step 6/);
  await button(comments, 'Apply preview').click();
  await comments.getByText(/Post or clear your feedback/).waitFor();
  assert.equal(await draft.inputValue(), 'Check this detail before posting');
  colleague.once('dialog', dialog => dialog.dismiss());
  await button(comments, 'All reviews').click();
  assert.equal(await draft.inputValue(), 'Check this detail before posting');
  await comments.getByRole('combobox', { name: 'Compare on' }).selectOption('phone');
  await button(comments, 'Post feedback').click();
  await comments.getByText(/Keep the current preview or apply/).waitFor();
  await button(comments, /Use current preview for feedback/).click();
  assert.equal(await draft.inputValue(), 'Check this detail before posting');
  assert.equal(await comments.getByRole('combobox', { name: 'Compare on' }).inputValue(), 'tablet');
  await post(comments, comment);
  assert.ok(await colleague.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))));
  await colleague.context().close();

  await page.bringToFront();
  await button(panel, 'Discuss B').click();
  await pick(panel, 'Feedback', /^Choose B/);
  const reason = field(panel, 'Comment or decision rationale');
  await reason.fill(rationale);
  await button(panel, 'Post feedback').click();
  await panel.getByText(/New feedback arrived/).waitFor();
  assert.equal(await reason.inputValue(), rationale);
  await button(panel, 'Refresh feedback').click();
  await panel.locator('.dr-feedback').getByText(comment, { exact: true }).waitFor();
  assert.equal(await reason.inputValue(), rationale);
  // Another author is considering the other journey. Repeated refreshes must
  // never turn an unposted rationale into a comment without an explicit choice.
  const second = await newParticipant(link, author);
  const competing = await checkAnchor(second);
  await button(competing, 'Discuss A').click();
  await pick(competing, 'Feedback', /^Choose A/);
  const competingDraft = field(competing, 'Comment or decision rationale');
  await competingDraft.fill('Review the compact option again.');
  await page.bringToFront();
  await post(panel, rationale);
  await second.bringToFront();
  for (let i = 0; i < 2; i++) {
    await button(competing, 'Refresh feedback').click();
    await competing.getByText('Feedback updated.').waitFor();
    assert.equal(await competing.getByRole('combobox', { name: 'Feedback' }).inputValue(), '');
    assert.equal(await competingDraft.inputValue(), 'Review the compact option again.');
  }
  await competingDraft.clear();
  await second.context().close();
  await page.bringToFront();
  await button(panel, 'Discuss B').click();
  await post(panel, followUp);
  await panel.locator('[data-close-decisions]').click();

  // Another save must not retarget the pinned review or its engineering handoff.
  await field(page, 'Help text').fill('Later draft for a different meeting');
  await field(page, 'Help text').press('Tab');
  await saveRevision(page);
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  await button(panel, /How should we help employees correct a mileage claim/).click();
  await checkAnchor(page);
  await panel.getByRole('status').filter({ hasText: 'Chosen · B · Step 6 · Revision 2' }).waitFor();
  await panel.locator('[data-close-decisions]').click();

  const engineer = await newParticipant(link, reviewer);
  const handoff = await checkAnchor(engineer);
  await handoff.locator('.dr-feedback').getByText(comment, { exact: true }).waitFor();
  await handoff.locator('.dr-feedback').getByText(rationale, { exact: true }).waitFor();
  await handoff.getByText('Engineering handoff', { exact: true }).click();
  const brief = handoff.locator('.dr-delivery');
  await brief.getByText(rationale, { exact: true }).waitFor();
  assert.match(await brief.innerText(), /Step 6 · tablet · 150% text/);
  assert.match(await brief.innerText(), /Verified · Step 9.*Untested boundary.*Before approval.*After approval/s);
  assert.equal(await brief.locator('.dr-checks summary').count(), 1);
  await brief.getByText(/Verify B/).click();
  const checklist = brief.locator('.dr-verification');
  const steps = checklist.locator(':scope > li');
  assert.equal(await steps.count(), detailed.steps);
  assert.equal(await steps.nth(5).locator('strong').innerText(), 'Return');
  assert.equal(await steps.nth(5).locator('small').innerText(), 'Manager');
  assert.match(await steps.nth(6).innerText(), /Preserve earlier decisions/);
  const wide = engineer.viewportSize();
  for (const width of [320, 390, 768, 1024]) {
    await engineer.setViewportSize({ width, height: 840 });
    assert.ok(await checklist.evaluate(list => list.scrollWidth <= list.clientWidth + 1));
  }
  await engineer.setViewportSize(wide);
  assert.doesNotMatch(await brief.innerText(), /Later draft for a different meeting|bridge toll|preview:/);
  const text = await copy(engineer, 'Copy handoff');
  assert.match(text, /Approved · B · Step 6.*tablet · 150% text/);
  assert.ok(text.includes('Rationale · ' + rationale));
  assert.ok(text.includes(comment));
  assert.ok(text.indexOf('Before approval') < text.indexOf(comment));
  assert.ok(text.indexOf('After approval') > text.indexOf(comment));
  assert.ok(text.indexOf(followUp) > text.indexOf('After approval'));
  assert.match(text, /B · Verified · Step 9.*Send to Finance.*Amount = \$512\.01.*With Finance/);
  assert.ok(text.includes('Check full-width details on tablet'));
  assert.match(text, /A · Mileage, compact.*Revision 1.*9 steps/);
  assert.match(text, /B · Mileage, guided.*Revision 2.*10 steps/);
  assert.match(text, /B · Step 6.*Manager.*Return.*Reason required.*Decision history/);
  assert.match(text, /B · Step 7.*Correct claim.*Preserve earlier decisions/);
  assert.match(text, /B · Step 10.*Finance.*Approve/);
  assert.doesNotMatch(text, /Later draft for a different meeting|bridge toll|preview:/);
  const target = new URL(text.split('\n').at(-1));
  assert.equal(target.origin, new URL(link).origin);
  assert.deepEqual(Object.fromEntries(target.searchParams), Object.fromEntries(new URL(link).searchParams));

  await engineer.context().close();
  assert.deepEqual(errors, []);
});
