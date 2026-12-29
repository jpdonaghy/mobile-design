import { button, letter, node, path } from './review-builder.ts';
import type { FixedReview } from './review-contract.ts';
import { differences, disposition } from './review-handoff.ts';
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
    navigation.append(summary);
    overview.hidden = true;
    handoff.ariaExpanded = 'false';
  }

  function start(i: number) {
    hide();
    const view = views[i]!;
    const name = letter(i);
    const label = node('h3', 'Step ' + (i + 1) + ' of 3 · ' + title(i));
    const instructions = node('div', view.guide?.exercise ?? 'Run “' + view.model.action.label + '” in this saved preview.');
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
    steps.replaceChildren(label, instructions);
    if (view.observation) steps.append(view.observation);
    steps.append(nav);
    steps.setAttribute('aria-label', 'Walkthrough ' + name);
    view.column.insertBefore(steps, view.controls);
    focus(label);
  }

  function card(i: number) {
    const side = review.sides[i]!;
    const view = views[i]!;
    const { model, guide } = view;
    const section = node('article');
    const name = letter(i);
    const line = (label: string, value: string) => section.append(node('small', label), node('div', value));
    const decision = review.feedback.find(f => f.side === i && f.kind !== 'comment');
    const state = decision ? (decision.kind === 'approve' ? 'Approved' : 'Rejected') : 'Undecided';
    section.append(node('strong', title(i)), node('small', state + ' · ' + path(side)));
    line('Start', model.label);
    line('Action', model.action.label + ' · ' + model.page.label);
    if (guide?.when.length) {
      if (guide.when.length === 1) line('Requires', guide.when[0]!);
      else {
        const list = node('ul');
        guide.when.forEach(text => list.append(node('li', text)));
        const rules = node('details');
        rules.append(node('summary', 'Requirements · ' + guide.when.length), list);
        section.append(rules);
      }
    }
    line(model.action.operation ? 'Operation' : 'Result', guide?.effect ?? model.result);
    if (model.next.length) line('Next', model.next.join(' or '));
    if (guide) {
      line('Acceptance example', guide.exercise);
      section.append(node('small', 'Open service questions'));
      const questions = node('ul');
      for (const question of guide.questions) questions.append(node('li', question));
      section.append(questions);
    } else {
      line('Open service questions', 'This player predates rule summaries. Check the action, permissions and refusal behaviour with engineering.');
    }
    const ids = node('details');
    ids.append(node('summary', 'Pinned identifiers'), node('small', 'Revision · ' + side.revision),
      node('small', 'Action · ' + side.action));
    if (side.point) ids.append(node('small', 'Start · ' + side.point));
    if (side.row) ids.append(node('small', 'Record · ' + side.row));
    section.append(ids, bar(button('Replay ' + name, () => start(i)), button('Ask about ' + name, () => ask(i))));
    return section;
  }

  function draw() {
    const { decision, label } = disposition(review);
    summary.textContent = decision ? label + ' · ' + title(decision.side) + ' · ' + views[decision.side]!.model.action.label : label;
    if (overview.hidden) return;
    const [a, b] = review.sides;
    const revisions = path(a) === path(b) && a.action === b.action && a.revision !== b.revision;
    const order: [number, number] = revisions && a.number > b.number ? [1, 0] : [0, 1];
    const pair = node('div', '', 'dr-pair');
    for (const i of order) pair.append(card(i));
    const first = views[order[0]]!, second = views[order[1]]!;
    const rows = first.guide && second.guide ? differences(first.guide, second.guide)
      : [['Result', first.model.result, second.model.result]];
    const difference = node('div');
    for (const [label, left, right] of rows) difference.append(node('div',
      label + ' · ' + letter(order[0]) + ' · ' + left + ' / ' + letter(order[1]) + ' · ' + right));
    if (!rows.length) difference.textContent = 'Same stated effect · ' + first.guide.effect + '. Compare the starting points.';
    overview.replaceChildren(bar(heading, history), summary,
      node('strong', revisions ? 'Earlier and later revisions' : 'Reviewed alternatives'),
      difference,
      node('div', 'These examples run on saved data and simulations. Confirm service behaviour separately. Record unresolved questions in Feedback.', 'dr-caption'),
      pair);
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
