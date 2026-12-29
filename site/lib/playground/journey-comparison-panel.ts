import '../../styles/playground-journey-comparison.css';
import { button, control, letter, node, type Connection } from './review-builder.ts';
import { reviewFeedback, when } from './review-feedback.ts';
import { journeyPlayer } from './journey-player.ts';
import { explain } from './journey-summary.ts';
import { journeyReplay } from './journey-replay.ts';
import type { Checkpoint, JourneySummary } from './journey-contract.ts';
import { comparisonFocus, comparisonParams, type JourneyComparison } from './journey-comparison-contract.ts';
import { compareJourneys, handoff } from './journey-comparison.ts';

type Host = {
  api: Connection;
  signal: AbortSignal;
  screen(name: string, ...nodes: HTMLElement[]): void;
  run(work: () => Promise<void>): Promise<void>;
  note(text: string): void;
  all(): HTMLElement;
  link(params: Record<string, string>): string;
  pin(params: Record<string, string>): void;
};
const path = (id: string) => 'reviews/' + id + '/comparison';
const both = [0, 1] as const;
const bar = (...items: HTMLElement[]) => {
  const group = node('div', '', 'dr-bar');
  group.append(...items);
  return group;
};
const source = (j: JourneySummary) => [
  j.title, 'Revision ' + (j.number ?? j.revision), j.layout, j.scale * 100 + '% text',
].join(' · ');

export function journeyComparisons(host: Host) {
  const { api, run, screen, all, note } = host;
  function create(saved: JourneySummary[], record: () => void) {
    const form = node('form', '', 'dr-recording');
    screen('Compare journeys', all(), form);
    form.append(node('p', 'Choose two saved runs of the same task. Each keeps its own design revision, steps and original player.'));
    const eligible = saved.filter(j => saved.some(other => other.feature === j.feature && other.id !== j.id));
    if (!eligible.length) {
      form.append(node('p', 'First record two journeys in the same feature. Make a change between recordings to compare revisions.'),
        button('Record journey', record, 'dr-primary'));
      return;
    }
    const name = control(form, 'Comparison name', node('input'));
    name.required = true;
    name.maxLength = 120;
    const a = control(form, 'Journey A', node('select'));
    const b = control(form, 'Journey B', node('select'));
    a.required = b.required = true;
    const caption = (j: JourneySummary) => {
      const feature = api.features().find(f => f.id === j.feature);
      const design = feature?.designs.find(d => d.id === j.design);
      return source(j) + ' · ' + (design?.name || j.design) + ' · ' + (feature?.name || j.feature) +
        ' · ' + when(j.createdAt) + ' · ' + j.id.slice(0, 8);
    };
    a.add(new Option('Choose the first journey…', ''));
    for (const j of eligible) a.add(new Option(caption(j), j.id));
    function update() {
      const first = eligible.find(j => j.id === a.value);
      const previous = b.value;
      b.disabled = !first;
      b.replaceChildren(new Option(first ? 'Choose a second journey…' : 'Choose A first', ''));
      for (const j of eligible) if (j.feature === first?.feature && j.id !== a.value)
        b.add(new Option(caption(j), j.id));
      if ([...b.options].some(o => o.value === previous)) b.value = previous;
    }
    a.onchange = update;
    update();
    const swap = button('Swap sides', () => {
      if (!b.value) return note('Choose both journeys first.');
      const first = a.value;
      a.value = b.value;
      update();
      b.value = first;
    });
    form.append(bar(swap, node('button', 'Save comparison', 'dr-primary')));
    let pending: { id: string; key: string } | undefined;
    form.onsubmit = e => {
      e.preventDefault();
      const input = { title: name.value.trim(), journeys: [a.value, b.value] };
      if (!input.title || !b.value) return note('Name the comparison and choose both journeys.');
      const key = JSON.stringify(input);
      if (pending?.key !== key) pending = { key, id: crypto.randomUUID() };
      const id = pending.id;
      void run(async () => show(await api.request<JourneyComparison>('workspace', path(id), input)));
    };
  }

  async function open(id: string, params?: URLSearchParams) {
    await show(await api.request<JourneyComparison>('workspace', path(id)), params);
  }

  async function show(pair: JourneyComparison, params?: URLSearchParams) {
    if (host.signal.aborted) return;
    const focus = comparisonFocus(pair, params);
    const { rows, changes } = compareJourneys(pair);
    const locate = (side: 0 | 1, step: number) => rows.findIndex(r => r.steps[side] === step);
    let current = !params?.has('step') && !pair.feedback.some(f => f.kind === 'approve')
      ? 0 : locate(focus.side, focus.step);
    if (current < 0) throw Error('The recorded step is unavailable.');
    const address = () => host.link(comparisonParams(pair, focus));
    const root = node('div', '', 'dr-comparison');
    const status = node('strong', '', 'dr-outcome');
    status.role = 'status';
    const brief = node('details', '', 'dr-evidence');
    const report = node('pre');
    brief.append(node('summary', 'Engineering handoff'), report);
    const fallback = node('pre');
    fallback.hidden = true;
    async function copy(text: string, copied: string) {
      fallback.hidden = true;
      try {
        await navigator.clipboard.writeText(text);
        note(copied);
      } catch {
        fallback.hidden = false;
        fallback.textContent = text;
        fallback.tabIndex = 0;
        fallback.focus();
        note('Select and copy the text below. Workspace access is required.');
      }
    }
    const toolbar = bar(all(), button('Live previews', () => {
      layout.focus({ preventScroll: true });
      settings.scrollIntoView({ block: 'start' });
    }, 'dr-primary'),
      button('Copy handoff', () => copy(handoff(pair, address()), 'Handoff copied. Share only with the review team.')),
      button('Feedback', () => thread.focus()), status);
    const info = node('details', '', 'dr-evidence');
    info.append(node('summary', 'Design changes · ' + changes.length),
      ...changes.map(change => node('small', change)));
    const evidence = node('section', '', 'dr-guide');
    evidence.setAttribute('aria-label', 'Recorded steps');
    const nav = node('div', '', 'dr-step-nav');
    const picker = control(nav, 'Review step', node('select'));
    rows.forEach((row, i) => {
      const heading = row.lines[0][0] || row.lines[1][0];
      picker.add(new Option('A ' + (row.steps[0] ?? '—') + ' · B ' + (row.steps[1] ?? '—') +
        (row.differences.length ? ' · Changed' : '') + ' · ' + heading, String(i)));
    });
    const prev = button('Previous step', () => select(current - 1));
    const next = button('Next step', () => select(current + 1));
    const skip = button('Next difference', () => {
      for (let n = 1; n <= rows.length; n++) {
        const index = (current + n) % rows.length;
        if (rows[index]!.differences.length) return select(index);
      }
    });
    nav.append(bar(prev, next, skip));
    picker.onchange = () => select(Number(picker.value));
    const differences = node('div', '', 'dr-differences');
    differences.role = 'status';
    const cards = node('div', '', 'dr-pair');
    const selected = node('span', '', 'dr-caption');
    const linkTarget = node('select');
    linkTarget.ariaLabel = 'Link to step';
    linkTarget.onchange = () => select(current, linkTarget.value === 'A' ? 0 : 1);
    const copyStep = button('Copy step link', () => copy(address(), 'Link copied. Workspace access is required.'));
    evidence.append(nav, differences, cards, bar(linkTarget, copyStep, selected));
    const anchor = (i: number, step?: number) => letter(i) + ' · Step ' + step + ' · Revision ' + pair.sides[i]!.number;
    const thread = reviewFeedback(host, pair, anchor, redraw, (side, step, view) => {
      select(locate(side, step), side);
      evidence.scrollIntoView({ block: 'nearest' });
      if (view && (view.layout !== focus.layout || view.scale !== focus.scale)) {
        layout.value = view.layout;
        scale.value = String(view.scale);
        note('Select Apply preview to restart both journeys with the settings used for this feedback.');
      }
    }, focus);
    function redraw() {
      const chosen = pair.feedback.find(f => f.kind === 'approve');
      const declined = pair.feedback.filter(f => f.kind === 'reject');
      status.textContent = chosen ? 'Chosen · ' + anchor(chosen.side, chosen.step) :
        declined.length ? 'Rejected · ' + declined.map(f => letter(f.side)).join(' and ') : 'Awaiting decision';
      const count = pair.feedback.filter(f => f.step === rows[current]!.steps[f.side]).length;
      selected.textContent = count ? 'Feedback here · ' + count : '';
      report.textContent = handoff(pair, address());
      host.pin(comparisonParams(pair, focus));
    }

    // The trace is immutable evidence. Moving through it never fills a
    // live form, advances a preview or claims a successful replay.
    function select(index: number, preferred = focus.side) {
      const row = rows[index];
      if (!row) return;
      current = index;
      picker.value = String(index);
      prev.disabled = index === 0;
      next.disabled = index === rows.length - 1;
      skip.disabled = !rows.some((r, i) => index !== i && r.differences.length);
      focus.side = row.steps[preferred] ? preferred : preferred ? 0 : 1;
      focus.step = row.steps[focus.side]!;
      differences.textContent = row.differences.join(' · ') || 'No recorded difference at this step';
      cards.replaceChildren();
      linkTarget.replaceChildren();
      for (const i of both) if (row.steps[i])
        linkTarget.add(new Option(anchor(i, row.steps[i]!), letter(i)));
      linkTarget.value = letter(focus.side);
      for (const i of both) {
        const step = row.steps[i], name = letter(i);
        const card = node('article');
        const heading = node('strong', name + ' · ' + pair.sides[i].title);
        if (step) {
          const [title, ...lines] = row.lines[i];
          const discuss = button('Discuss ' + name, () => thread.write(i, false, step));
          const aside = node('details');
          aside.append(node('summary', 'Step ' + step + ' · ' + title), ...lines.map(l => node('small', l)));
          card.append(bar(heading, discuss), aside);
          if (lines.length) card.append(node('small', lines[0]));
        } else card.append(heading, node('small', 'No corresponding step in ' + name + '.'));
        cards.append(card);
      }
      redraw();
    }

    const settings = node('form', '', 'dr-bar');
    const layout = control(settings, 'Compare on', node('select'));
    layout.add(new Option('Phone', 'phone'));
    layout.add(new Option('Tablet', 'tablet'));
    layout.value = focus.layout;
    const scale = control(settings, 'Text size', node('select'));
    scale.add(new Option('100%', '1'));
    scale.add(new Option('150%', '1.5'));
    scale.value = String(focus.scale);
    const apply = node('button', 'Apply preview');
    apply.type = 'submit';
    settings.append(apply, node('small', 'Both live previews restart from the beginning. Reviewing a step above leaves them untouched.'));
    const grid = node('div', '', 'dr-pair dr-runs');
    async function start() {
      focus.layout = layout.value === 'tablet' ? 'tablet' : 'phone';
      focus.scale = scale.value === '1.5' ? 1.5 : 1;
      redraw();
      grid.replaceChildren();
      const players = both.map(i => {
        const journey = pair.sides[i];
        const name = letter(i);
        const section = node('section', '', 'dr-live');
        section.setAttribute('aria-label', 'Live ' + name);
        const info = node('details', '', 'dr-evidence');
        info.append(node('summary', name + ' · ' + journey.document.name + ' · Revision ' + journey.number),
          node('small', 'Recorded · ' + source(journey) + ' · ' + journey.author),
          node('small', 'Design · ' + journey.revision), node('small', 'Player · ' + journey.renderer));
        const progress = node('strong', '', 'dr-outcome');
        progress.role = 'status';
        const instructions = node('div', '', 'dr-caption');
        const replay = journeyReplay(journey.steps);
        const describe = explain(journey.document);
        const alerts = node('div', '', 'dr-replay-issues');
        const jump = (step: number) => {
          select(locate(i, step), i);
          picker.focus({ preventScroll: true });
          evidence.scrollIntoView({ block: 'nearest' });
        };
        const inspect = button('Review current step ' + name, () => jump(replay.step));
        function update(step: Checkpoint | null) {
          if (!step) alerts.replaceChildren();
          const result = replay.observe(step);
          if (!result) return;
          const { number, status, issue, expected, previous, next, stopped } = result;
          if (issue && step) {
            const difference = node('article', '', 'dr-reported');
            const observation = (sample: Checkpoint) => {
              const lines = describe(sample, previous);
              return issue === 'available actions'
                ? lines.find(line => line.startsWith('Available next · ')) ?? 'No further actions'
                : lines.join(' · ');
            };
            difference.append(node('strong', 'Step ' + number + ' differs · ' + issue),
              node('small', 'Expected · ' + observation(expected)),
              node('small', 'Observed · ' + observation(step)),
              button('Review difference ' + name + ' · Step ' + number, () => jump(number)));
            alerts.append(difference);
          }
          progress.textContent = status;
          instructions.textContent = stopped ? 'Reset this journey to try again.' :
            next ? describe(next, journey.steps[replay.step - 2]).slice(0, 2).join(' · ') : 'Replay complete';
        }
        update(null);
        const player = journeyPlayer('Journey ' + name, { ...journey, layout: focus.layout, scale: focus.scale }, update);
        section.append(info, bar(progress, inspect), instructions, player.frame, alerts);
        grid.append(section);
        return player;
      });
      note('Starting both previews…');
      await Promise.all(players.map(p => p.start()));
      note('');
    }
    settings.onsubmit = e => {
      e.preventDefault();
      if (thread.hasDraft()) return note('Post or clear your feedback before changing the preview.');
      void run(start);
    };
    root.append(toolbar, fallback, bar(info, brief), evidence, settings, grid, thread.area);
    screen(pair.title, root);
    select(current);
    await start();
  }
  return { open, create };
}
