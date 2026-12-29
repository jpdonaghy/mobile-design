import { button, letter, node, path } from './review-builder.ts';
import type { FixedReview } from './review-contract.ts';
import { differences, disposition } from './review-handoff.ts';
import { decisionNote, disclosure, sideMark } from './review-evidence.ts';
import type { preview } from './review-preview.ts';

type View = Awaited<ReturnType<typeof preview>>;
const bar = (...items: HTMLElement[]) => {
  const row = node('div', '', 'dr-bar');
  row.append(...items);
  return row;
};
const focus = (el: HTMLElement) => {
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'start' });
};

// The order is the order the author fixed. It never changes after feedback.
// Replaying resets only the requested side and never writes a decision.
export function walkthrough(review: FixedReview, views: View[], thread: HTMLElement, ask: (i: number) => void) {
  const panel = node('section', '', 'dr-handoff');
  const overview = node('div', '', 'dr-brief');
  const summary = node('strong');
  summary.role = 'status';
  const steps = node('section', '', 'dr-guide');
  const showHistory = () => focus(thread.querySelector('h3')!);
  const title = (i: number) => {
    const side = review.sides[i]!;
    return letter(i) + ' · ' + side.document.name + ' · Revision ' + side.number;
  };
  const heading = node('h3', 'Engineering handoff');
  const history = button('Decision history', showHistory);
  const guide = button('Start walkthrough', () => start(0));
  const handoff = button('Engineering handoff', () => {
    if (overview.hidden) open();
    else {
      hide();
      handoff.focus();
    }
  });
  const navigation = bar(guide, handoff, summary);
  panel.append(navigation, overview);

  function hide() {
    steps.remove();
    summary.hidden = false;
    overview.hidden = true;
    handoff.ariaExpanded = 'false';
  }

  function start(i: number) {
    hide();
    const view = views[i]!;
    const name = letter(i);
    const label = node('h3', 'Step ' + (i + 1) + ' of 3 · ' + title(i));
    const instructions = disclosure('Acceptance example', node('div', view.guide?.exercise ??
      'Run “' + view.model.action.label + '” in this saved preview.'));
    const nav = bar();
    if (i === 1) nav.append(button('Back to A', () => start(0)));
    nav.append(i === 0 ? button('Next · Try B', () => start(1)) : button('Next · Handoff', () => open(true)),
      button('End walkthrough', () => {
        hide();
        guide.focus();
      }));
    // Older fixed links retain their own player and may only expose the
    // original Reset control. Never replace them with a live renderer.
    if (view.reset) view.reset();
    else view.controls.querySelector<HTMLButtonElement>('button')?.click();
    steps.dataset.side = name;
    steps.replaceChildren(label, node('strong', 'Expected · ' + (view.guide?.effect ?? view.model.result)), instructions);
    if (view.observation) steps.append(view.observation);
    steps.append(nav);
    steps.setAttribute('aria-label', 'Walkthrough ' + name);
    view.column.insertBefore(steps, view.controls);
    focus(label);
  }

  function card(i: number) {
    const side = review.sides[i]!;
    const { model, guide } = views[i]!;
    const section = node('article', '', 'dr-version');
    const name = letter(i);
    section.dataset.side = name;
    const state = node('span', '', 'dr-state');
    section.append(sideMark(i), node('strong', side.document.name), state,
      node('small', 'Revision ' + side.number + ' · ' + path(side)));
    const facts = node('dl', '', 'dr-facts');
    function line(label: string, value: string) {
      facts.append(node('dt', label), node('dd', value));
    }
    line('Start', model.label);
    line('Action', model.action.label + ' · ' + model.page.label);
    if (guide?.when.length === 1) line('Requires', guide.when[0]!);
    line(model.action.operation ? 'Operation' : 'Result', guide?.effect ?? model.result);
    if (model.next.length) line('Next', model.next.join(' or '));
    section.append(facts, bar(button('Replay ' + name, () => start(i)), button('Ask about ' + name, () => ask(i))));
    if (guide) {
      if (guide.when.length > 1) {
        const rules = node('ul');
        guide.when.forEach(text => rules.append(node('li', text)));
        section.append(disclosure('Requirements · ' + guide.when.length, rules));
      }
      section.append(disclosure('Acceptance example', node('div', guide.exercise)));
      const questions = node('ul');
      for (const question of guide.questions) questions.append(node('li', question));
      section.append(disclosure('Open service questions · ' + guide.questions.length, questions));
    } else {
      section.append(node('small', 'This player predates rule summaries. Check permissions and refusal behaviour with engineering.'));
    }
    const ids = disclosure('Pinned identifiers', node('small', 'Revision · ' + side.revision),
      node('small', 'Action · ' + side.action));
    if (side.point) ids.append(node('small', 'Start · ' + side.point));
    if (side.row) ids.append(node('small', 'Record · ' + side.row));
    section.append(ids);
    return { section, state };
  }

  // Keep evidence in revision order, even when the chosen side comes last.
  // Only the verdict and status labels change when a reviewer replies.
  const [a, b] = review.sides;
  const revisions = path(a) === path(b) && a.action === b.action && a.revision !== b.revision;
  const order: [number, number] = revisions && a.number > b.number ? [1, 0] : [0, 1];
  const pair = node('div', '', 'dr-pair');
  const cards = views.map((_, i) => card(i));
  const first = views[order[0]]!, second = views[order[1]]!;
  const rows = first.guide && second.guide ? differences(first.guide, second.guide)
    : [['Result', first.model.result, second.model.result]];
  const matrix = node('table', '', 'dr-matrix');
  const header = matrix.createTHead().insertRow();
  header.append(node('th', revisions ? 'Revision' : 'Alternative'));
  for (const i of order) {
    pair.append(cards[i]!.section);
    const label = node('th', title(i));
    label.scope = 'col';
    label.dataset.side = letter(i);
    header.append(label);
  }
  const data = matrix.createTBody();
  for (const [key, left, right] of rows) {
    const row = data.insertRow();
    const field = node('th', key);
    field.scope = 'row';
    row.append(field, node('td', left), node('td', right));
  }
  matrix.setAttribute('aria-label', revisions ? 'Earlier and later revisions' : 'Reviewed alternatives');
  const outcome = node('div');
  overview.append(bar(heading, history), outcome,
    rows.length ? matrix : node('div', 'Same stated effect · ' + first.guide.effect + '. Compare the starting points.'),
    node('small', 'Simulated on saved data. Confirm service behaviour with engineering.'), pair);

  function draw() {
    const { decision, label } = disposition(review);
    summary.textContent = decision ? label + ' · ' + title(decision.side) + ' · ' + views[decision.side]!.model.action.label : label;
    summary.hidden = !overview.hidden;
    outcome.replaceChildren(decisionNote(decision, summary.textContent, review.layout + ' · ' + review.scale * 100 + '% text'));
    cards.forEach(({ section, state }, i) => {
      const entry = review.feedback.find(f => f.side === i && f.kind !== 'comment');
      state.textContent = entry ? (entry.kind === 'approve' ? 'Approved' : 'Rejected') : 'Undecided';
      section.toggleAttribute('data-chosen', decision?.side === i);
    });
  }
  function open(last = false) {
    steps.remove();
    overview.hidden = false;
    handoff.ariaExpanded = 'true';
    heading.textContent = (last ? 'Step 3 of 3 · ' : '') + 'Engineering handoff';
    draw();
    focus(heading);
  }
  hide();
  return { panel, draw };
}
