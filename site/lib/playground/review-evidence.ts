import { letter, node, sideMark } from './review-builder.ts';
import { chosenJourney, journeyDiscussion, verification } from './journey-comparison.ts';
import { showChecks } from './journey-checks.ts';
import { expectationReport } from './journey-expectations.ts';
import type { JourneyComparison } from './journey-comparison-contract.ts';
import type { Feedback } from './review-contract.ts';

export { sideMark };

export function disclosure(label: string, ...content: HTMLElement[]) {
  const section = node('details');
  section.append(node('summary', label), ...content);
  return section;
}

// Decisions refer to the original side and revision even when a different
// preview is active or the comparison is ordered by revision date.
export function decisionNote(choice: Feedback | undefined, title: string, detail = '') {
  const block = node('div', '', 'dr-verdict');
  if (choice) {
    block.dataset.side = letter(choice.side);
    block.append(sideMark(choice.side));
  }
  block.append(node('strong', title));
  if (choice) {
    const time = new Date(choice.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    block.append(node('div', choice.text), node('small', [choice.author, time, detail].filter(Boolean).join(' · ')));
  }
  return block;
}

export function journeyBrief() {
  const element = disclosure('Engineering handoff');
  element.className = 'dr-delivery';
  const body = node('div', '', 'dr-brief');
  element.append(body);
  let previous: JourneyComparison['feedback'] | undefined;
  function update(pair: JourneyComparison) {
    // A step change doesn't change the handoff or collapse an open checklist.
    if (previous === pair.feedback) return;
    previous = pair.feedback;
    const opened = new Set([...body.querySelectorAll('details[open]')].map(d => d.id));
    const choice = chosenJourney(pair);
    const summary = choice ? decisionNote(choice, 'Chosen · ' + pair.sides[choice.side].title,
      'Step ' + choice.step + ' · ' + choice.layout + ' · ' + choice.scale * 100 + '% text')
      : decisionNote(undefined, 'No journey approved. Resolve the choice before implementation.');
    const versions = node('div', '', 'dr-pair');
    const checks = node('div', '', 'dr-checks');
    pair.sides.forEach((run, i) => {
      const side = node('section', '', 'dr-version');
      side.dataset.side = letter(i);
      const label = node('strong', run.title);
      const pinned = disclosure('Pinned identifiers', node('small', run.feature + '/' + run.design),
        node('small', 'Revision · ' + run.revision), node('small', 'Journey · ' + run.id),
        node('small', 'Brief · ' + (run.briefRevision ?? 'No pinned brief')), node('small', 'Player · ' + run.renderer));
      pinned.id = 'dr-source-' + i;
      side.append(sideMark(i), label, node('small', 'Revision ' + run.number + ' · ' +
        run.layout + ' · ' + run.scale * 100 + '% text'), pinned);
      versions.append(side);
      if (choice && choice.side !== i) return;
      const list = node('ol', '', 'dr-verification');
      for (const step of verification(run)) {
        const row = node('li');
        const action = node('div');
        action.append(node('strong', step.action), node('small', step.actor));
        const checks = node('ul');
        for (const check of step.checks) checks.append(node('li', check));
        row.append(action, node('span', step.expected));
        if (step.checks.length) row.append(checks);
        list.append(row);
      }
      const checklist = disclosure('Verify ' + letter(i) + ' · ' + run.steps.length +
        (run.steps.length === 1 ? ' step' : ' steps'), list);
      checklist.id = 'dr-verify-' + i;
      checks.append(showChecks('Recorded expectations · ' + letter(i),
        expectationReport(run.document, run.expectations, run.steps)), checklist);
    });
    body.replaceChildren(summary, versions, node('small', 'Replay from step 1 with fictional records. Check each participant’s available actions.'), checks);
    for (const [i, group] of journeyDiscussion(pair).entries()) {
      if (!group.notes.length) continue;
      const notes = node('ol');
      for (const f of group.notes) {
        const note = node('li');
        note.append(node('strong', [letter(f.side), 'Step ' + f.step, f.kind === 'reject' ? 'Rejected' : 'Comment',
          f.author, f.layout, f.scale * 100 + '% text'].join(' · ')), node('div', f.text));
        notes.append(note);
      }
      const other = disclosure(group.title + ' · ' + notes.childElementCount, notes);
      other.id = 'dr-other-' + i;
      body.append(other);
    }
    for (const section of body.querySelectorAll('details')) section.open = opened.has(section.id);
  }
  return { element, update };
}
