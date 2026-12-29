import { button, control, letter, node, type Connection } from './review-builder.ts';
import type { Feedback, FixedReview } from './review-contract.ts';
import type { Focus, JourneyComparison } from './journey-comparison-contract.ts';

export const when = (date: string) => new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
type Item = Feedback & Partial<Focus>;
type Target = { side: number; step?: number };
type Host = {
  api: Connection;
  note(text: string): void;
  run(work: () => Promise<void>): Promise<void>;
};

// Both kinds of fixed review share the discussion, draft protection and
// idempotent submission. A journey choice applies to the whole alternative.
// Its step identifies the evidence, independent of where it appears today.
export function reviewFeedback({ api, note, run }: Host, review: FixedReview | JourneyComparison,
    anchor: (side: number, step?: number) => string, redraw: () => void,
    visit?: (side: 0 | 1, step: number, view?: Pick<Focus, 'layout' | 'scale'>) => void,
    display?: Pick<Focus, 'layout' | 'scale'>, viewIsCurrent: () => boolean = () => true) {
  const journeys = 'journeys' in review;
  const path = 'reviews/' + review.id + '/';
  const area = node('section', '', 'dr-feedback');
  const timeline = node('ol');
  const form = node('form');
  const settings = node('div', '', 'dr-settings');
  const side = control(settings, journeys ? 'Reviewed step' : 'Reviewed action', node('select'));
  const kind = control(settings, 'Feedback', node('select'));
  const text = control(form, 'Comment or decision rationale', node('textarea'));
  text.maxLength = 2000;
  text.required = true;
  text.rows = 2;
  const context = node('div', '', 'dr-target');
  context.role = 'status';
  function describe() {
    const target = targets.get(side.value);
    context.hidden = !target;
    if (!target) return;
    context.dataset.side = letter(target.side);
    const design = review.sides[target.side]!;
    const view = display ? ' · ' + (display.layout === 'phone' ? 'Phone' : 'Tablet') +
      ' · ' + display.scale * 100 + '% text' : '';
    const title = 'title' in design ? design.title : design.document.name;
    context.replaceChildren(node('strong', letter(target.side) + ' · ' + title + view));
    if (kind.value === 'approve' || kind.value === 'reject')
      context.append(node('small', journeys ? 'Final for this journey, across all steps.' :
        'Final for this action and revision.'));
  }
  form.prepend(settings, context);
  kind.onchange = describe;
  form.append(node('button', 'Post feedback', 'dr-primary'));
  const targets = new Map<string, Target>();
  const key = (i: number, step?: number) => step ? i + '/' + step : String(i);
  side.add(new Option(journeys ? 'Choose a step…' : 'Choose an action…', ''));
  side.required = true;
  function add(i: number, step?: number) {
    const value = key(i, step);
    targets.set(value, { side: i, step });
    side.add(new Option(anchor(i, step), value));
  }
  if (journeys) review.sides.forEach((j, i) => j.steps.forEach((_, index) => add(i, index + 1)));
  else review.sides.forEach((_, i) => add(i));
  let selected = '';
  function choices() {
    selected = side.value;
    kind.replaceChildren(new Option('Comment', 'comment'));
    const target = targets.get(selected);
    describe();
    if (!target || !api.writable() || review.feedback.some(f => f.kind !== 'comment' &&
        (f.side === target.side || (journeys && f.kind === 'approve')))) return;
    const name = letter(target.side);
    kind.append(new Option(journeys ? 'Choose ' + name : 'Approve', 'approve'),
      new Option(journeys ? 'Reject ' + name : 'Reject', 'reject'));
  }
  const guard = () => note('Finish your feedback or clear the message before switching targets.');
  side.onchange = () => {
    if (text.value.trim() && selected) {
      side.value = selected;
      guard();
      return;
    }
    choices();
    const target = targets.get(selected);
    if (target?.step) {
      visit?.(target.side as 0 | 1, target.step);
      focusForm(side);
    }
  };
  function write(i: number, question = false, step?: number) {
    const value = key(i, step);
    if (text.value.trim() && ((selected && selected !== value) || (question && kind.value !== 'comment'))) {
      guard();
      text.focus();
      return;
    }
    if (selected !== value) {
      side.value = value;
      choices();
    }
    if (question) kind.value = 'comment';
    if (step) visit?.(i as 0 | 1, step);
    describe();
    focusForm(text);
  }
  function focusForm(input: HTMLElement) {
    area.dataset.writing = '';
    area.scrollIntoView({ block: 'start' });
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'nearest' });
  }
  function draw() {
    const intent = kind.value;
    timeline.replaceChildren();
    for (const f of review.feedback as Item[]) {
      const item = node('li');
      item.dataset.side = letter(f.side);
      item.dataset.kind = f.kind;
      const tag = f.kind === 'approve' ? (journeys ? 'Chosen' : 'Approved') : f.kind === 'reject' ? 'Rejected' : 'Comment';
      const label = tag + ' · ' + anchor(f.side, f.step);
      const view = f.layout && f.scale ? { layout: f.layout, scale: f.scale } : undefined;
      const step = f.step;
      item.append(step && visit ? button(label, () => visit(f.side, step, view)) : node('strong', label),
        node('div', f.text), node('small', [f.author, when(f.createdAt), view?.layout, view && view.scale * 100 + '% text'].filter(Boolean).join(' · ')));
      timeline.append(item);
    }
    choices();
    if ([...kind.options].some(o => o.value === intent)) kind.value = intent;
    else if (text.value.trim()) {
      // A later refresh must preserve this empty choice as well. Never
      // silently convert a blocked decision rationale into a comment.
      kind.prepend(new Option('Decision already made', ''));
      kind.value = '';
      kind.required = true;
    }
    describe();
  }
  async function update(input?: object) {
    if (journeys) review.feedback = (await api.request<JourneyComparison>('workspace', path +
      (input ? 'comparison-feedback' : 'comparison'), input)).feedback;
    else review.feedback = (await api.request<FixedReview>('workspace', path + (input ? 'feedback' : 'fixed'), input)).feedback;
    draw();
    redraw();
  }
  const bar = node('div', '', 'dr-bar');
  bar.append(node('h3', 'Feedback'), button('Refresh feedback', () => void run(async () => {
    await update();
    note('Feedback updated.');
  })));
  area.append(bar, timeline, form);
  let pending: { requestId: string; key: string } | undefined;
  form.onsubmit = e => {
    e.preventDefault();
    if (!viewIsCurrent()) return note('Keep the current preview or apply the new settings before posting.');
    if (!text.value.trim()) return note('Write a comment or explain your decision.');
    const target = targets.get(side.value);
    if (!target || !kind.value) return note('Choose a target and feedback type.');
    const input = { ...target, ...(display && { layout: display.layout, scale: display.scale }),
      kind: kind.value, text: text.value.trim(), ...(kind.value !== 'comment' && { seen: review.feedback.length }) };
    const payload = JSON.stringify(input);
    if (pending?.key !== payload) pending = { requestId: crypto.randomUUID(), key: payload };
    const requestId = pending.requestId;
    void run(async () => {
      await update({ ...input, requestId });
      pending = undefined;
      text.value = '';
      side.value = '';
      choices();
      note('Feedback saved for ' + anchor(input.side, input.step) + '.');
    });
  };
  draw();
  return { area, write, describe, focus: () => focusForm(side), hasDraft: () => !!text.value.trim() };
}
