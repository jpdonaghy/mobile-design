import '../../styles/playground-journey-comparison.css';
import { button, control, letter, node, type Connection } from './review-builder.ts';
import { reviewFeedback, when } from './review-feedback.ts';
import { disclosure, journeyBrief, sideMark } from './review-evidence.ts';
import { showChecks } from './journey-checks.ts';
import { expectationReport } from './journey-expectations.ts';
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
const recordedOutcome: Record<Checkpoint['outcome'], string> = {
  invalid: 'Validation blocked saving', saved: 'Form saved', changed: 'Action completed',
  offline: 'Offline', fail: 'Update failed', undo: 'Change undone',
};

// Each column is an alignment, never a new step number. Keep the original
// numbers visible, including gaps, without putting 128 buttons in the Tab order.
function stepMap(rows: ReturnType<typeof compareJourneys>['rows'], choose: (index: number) => void) {
  const map = node('div', '', 'dr-step-map');
  const key = node('div', '', 'dr-step-key');
  key.append(...both.map(sideMark));
  const track = node('div', '', 'dr-step-track');
  track.role = 'toolbar';
  track.ariaLabel = 'Recorded step map';
  const columns = rows.map((row, i) => {
    const column = button('', () => choose(i));
    const labels = row.steps.map((step, side) => letter(side) + ' ' + (step ?? 'missing'));
    const detail = row.differences.length ? 'Changed' : 'Same';
    column.title = [...labels, detail, row.lines[0][0] || row.lines[1][0]].join(' · ');
    column.ariaLabel = column.title;
    column.toggleAttribute('data-changed', !!row.differences.length);
    for (const step of row.steps) column.append(node('span', String(step ?? '—')));
    column.onkeydown = e => {
      const target = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: rows.length - 1 }[e.key];
      if (target === undefined || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (!columns[target]) return;
      choose(target);
      columns[target].focus();
    };
    return column;
  });
  track.append(...columns);
  map.append(key, track);
  function mark(index: number) {
    columns.forEach((column, i) => {
      column.tabIndex = i === index ? 0 : -1;
      if (i === index) column.setAttribute('aria-current', 'step');
      else column.removeAttribute('aria-current');
    });
    // Scroll the map alone. A shared step link must not jump the dialog.
    const active = columns[index]!;
    const inset = columns[0]!.offsetLeft;
    const left = active.offsetLeft - inset, right = active.offsetLeft + active.offsetWidth + inset;
    if (left < track.scrollLeft) track.scrollLeft = left;
    else if (right > track.scrollLeft + track.clientWidth) track.scrollLeft = right - track.clientWidth;
  }
  return { map, mark };
}

export function journeyComparisons(host: Host) {
  const { api, run, screen, all, note } = host;
  function create(saved: JourneySummary[], record: () => void) {
    const form = node('form', '', 'dr-recording');
    screen('Compare journeys', all(), form);
    const eligible = saved.filter(j => saved.some(other => other.feature === j.feature && other.id !== j.id));
    if (!eligible.length) {
      form.append(node('p', 'Record two journeys in one feature to compare them.'),
        button('Record journey', record, 'dr-primary'));
      return;
    }
    const name = control(form, 'Comparison name', node('input'));
    name.required = true;
    name.maxLength = 120;
    const choices = both.map(i => {
      const group = node('div', '', 'dr-run-choice');
      group.dataset.side = letter(i);
      const select = control(group, 'Journey ' + letter(i), node('select'));
      const caption = node('small');
      group.prepend(sideMark(i));
      group.append(caption);
      form.append(group);
      return { select, caption };
    });
    const a = choices[0]!.select;
    const b = choices[1]!.select;
    a.required = b.required = true;
    const identity = (j: JourneySummary) => {
      const feature = api.features().find(f => f.id === j.feature);
      const design = feature?.designs.find(d => d.id === j.design);
      return [design?.name || j.design, feature?.name || j.feature, when(j.createdAt)].join(' · ');
    };
    const caption = (j: JourneySummary) => [source(j), identity(j), j.id.slice(0, 8)].join(' · ');
    a.add(new Option('Choose the first journey…', ''));
    for (const j of eligible) a.add(new Option(caption(j), j.id));
    function describeSelection() {
      for (const { select, caption } of choices) {
        const run = eligible.find(j => j.id === select.value);
        caption.textContent = run ? identity(run) : '';
      }
    }
    function update() {
      const first = eligible.find(j => j.id === a.value);
      const previous = b.value;
      b.disabled = !first;
      b.replaceChildren(new Option(first ? 'Choose a second journey…' : 'Choose A first', ''));
      for (const j of eligible) if (j.feature === first?.feature && j.id !== a.value)
        b.add(new Option(caption(j), j.id));
      if ([...b.options].some(o => o.value === previous)) b.value = previous;
      describeSelection();
    }
    a.onchange = update;
    b.onchange = describeSelection;
    update();
    const swap = button('Swap sides', () => {
      if (!b.value) return note('Choose both journeys first.');
      const first = a.value;
      a.value = b.value;
      update();
      b.value = first;
      describeSelection();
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
    const brief = journeyBrief();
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
    const map = stepMap(rows, i => select(i));
    const changed = rows.filter(row => row.differences.length).length;
    const heading = bar(node('h3', 'Recorded steps'), node('small', changed + ' of ' + rows.length + ' changed'));
    const nav = node('div', '', 'dr-step-nav');
    const picker = control(nav, 'Review step', node('select'));
    rows.forEach((row, i) => {
      const heading = row.lines[0][0] || row.lines[1][0];
      picker.add(new Option('A ' + (row.steps[0] ?? '—') + ' · B ' + (row.steps[1] ?? '—') +
        (row.differences.length ? ' · Changed' : '') + ' · ' + heading, String(i)));
    });
    const prev = button('Previous', () => select(current - 1));
    prev.ariaLabel = 'Previous step';
    const next = button('Next', () => select(current + 1));
    next.ariaLabel = 'Next step';
    const skip = button('Next difference', () => {
      for (let n = 1; n <= rows.length; n++) {
        const index = (current + n) % rows.length;
        if (rows[index]!.differences.length) return select(index);
      }
    });
    nav.append(map.map, bar(prev, next, skip));
    picker.onchange = () => select(Number(picker.value));
    const differences = node('div', '', 'dr-differences');
    differences.role = 'status';
    const cards = node('div', '', 'dr-pair dr-recorded');
    const selected = node('span', '', 'dr-caption');
    const linkTarget = node('select');
    linkTarget.ariaLabel = 'Link to step';
    linkTarget.onchange = () => select(current, linkTarget.value === 'A' ? 0 : 1);
    const copyStep = button('Copy step link', () => copy(address(), 'Link copied. Workspace access is required.'));
    evidence.append(heading, nav, differences, cards, bar(linkTarget, copyStep, selected));
    const reports = pair.sides.map(run => expectationReport(run.document, run.expectations, run.steps));
    const checks = node('div', '', 'dr-pair');
    const results: string[] = [];
    for (const i of both) {
      const report = reports[i]!;
      checks.append(showChecks('Recorded · ' + letter(i), report));
      results.push(...report.findings.map(f => f.state), ...report.untested.map(() => 'Untested'));
    }
    if (results.length) {
      const counts = [...new Set(results)].map(s => results.filter(r => r === s).length + ' ' + s);
      evidence.append(disclosure('Recorded expectations · ' + counts.join(' · '), checks));
    }
    const anchor = (i: number, step?: number) => letter(i) + ' · Step ' + step + ' · Revision ' + pair.sides[i]!.number;
    const viewIsCurrent = () => layout.value === focus.layout && Number(scale.value) === focus.scale;
    const thread = reviewFeedback(host, pair, anchor, redraw, (side, step, view) => {
      select(locate(side, step), side);
      if (view) {
        layout.value = view.layout;
        scale.value = String(view.scale);
        syncSettings();
        note(viewIsCurrent() ? '' : 'Apply preview to restart both journeys at the settings used for this feedback.');
        (viewIsCurrent() ? evidence : settings).scrollIntoView({ block: 'start' });
      }
    }, focus, viewIsCurrent);
    function redraw() {
      const chosen = pair.feedback.find(f => f.kind === 'approve');
      const declined = pair.feedback.filter(f => f.kind === 'reject');
      status.textContent = chosen ? 'Chosen · ' + anchor(chosen.side, chosen.step) :
        declined.length ? 'Rejected · ' + declined.map(f => letter(f.side)).join(' and ') : 'Awaiting decision';
      const count = pair.feedback.filter(f => f.step === rows[current]!.steps[f.side]).length;
      selected.textContent = count ? 'Feedback here · ' + count : '';
      brief.update(pair);
      host.pin(comparisonParams(pair, focus));
    }

    // The trace is immutable evidence. Moving through it never fills a
    // live form, advances a preview or claims a successful replay.
    // Don't lose an explicit side preference when passing through a gap.
    let preferred = focus.side;
    function select(index: number, side?: 0 | 1) {
      const row = rows[index];
      if (!row) return;
      if (side !== undefined) preferred = side;
      const same = current === index && cards.childElementCount > 0;
      current = index;
      map.mark(index);
      fallback.hidden = true;
      picker.value = String(index);
      const atEdge = (index === 0 && document.activeElement === prev) ||
        (index === rows.length - 1 && document.activeElement === next);
      prev.disabled = index === 0;
      next.disabled = index === rows.length - 1;
      if (atEdge) picker.focus({ preventScroll: true });
      skip.disabled = !rows.some((r, i) => index !== i && r.differences.length);
      focus.side = row.steps[preferred] ? preferred : preferred ? 0 : 1;
      focus.step = row.steps[focus.side]!;
      if (same) {
        linkTarget.value = letter(focus.side);
        for (const i of both) cards.children[i]!.ariaCurrent = String(i === focus.side);
        redraw();
        return;
      }
      differences.replaceChildren(...row.differences.map(d => node('span', d)));
      if (!row.differences.length) differences.textContent = 'No recorded difference at this step';
      cards.replaceChildren();
      linkTarget.replaceChildren();
      for (const i of both) if (row.steps[i])
        linkTarget.add(new Option(anchor(i, row.steps[i]!), letter(i)));
      linkTarget.value = letter(focus.side);
      for (const i of both) {
        const step = row.steps[i], name = letter(i);
        const card = node('article');
        card.dataset.side = name;
        card.ariaCurrent = String(i === focus.side);
        const title = bar(sideMark(i), node('strong', pair.sides[i].title));
        card.ariaLabel = name + ' · ' + pair.sides[i].title;
        card.append(title);
        if (step) {
          const [action, , ...lines] = row.lines[i];
          const checkpoint = pair.sides[i].steps[step - 1]!;
          const discuss = button('Discuss ' + name, () => thread.write(i, false, step));
          const aside = node('details');
          aside.append(node('summary', 'Step ' + step + ' · ' + action), ...lines.map(l => node('small', l)));
          title.append(discuss);
          card.append(node('small', recordedOutcome[checkpoint.outcome]), aside);
          for (const f of reports[i]!.findings) if (f.step === step)
            card.append(node('small', f.state + ' · ' + f.label));
        } else card.append(node('small', 'No corresponding step in ' + name + '.'));
        cards.append(card);
      }
      redraw();
    }

    const previews = node('section', '', 'dr-previews');
    previews.ariaLabel = 'Live previews';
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
    settings.append(apply);
    const restart = node('small');
    const restore = () => {
      layout.value = focus.layout;
      scale.value = String(focus.scale);
      syncSettings();
      note('Kept the current preview.');
    };
    const keep = button('Keep current preview', () => {
      restore();
      layout.focus();
    });
    const useCurrent = button('', () => {
      restore();
      thread.area.querySelector('textarea')?.focus();
    });
    thread.area.querySelector('form')!.prepend(useCurrent);
    settings.append(keep);
    function syncSettings() {
      const current = viewIsCurrent();
      keep.hidden = useCurrent.hidden = current;
      const actual = (focus.layout === 'tablet' ? 'Tablet' : 'Phone') + ' · ' + focus.scale * 100 + '% text';
      useCurrent.textContent = 'Use current preview for feedback · ' + actual;
      restart.textContent = current ? 'Apply restarts both journeys from step 1.' :
        'Showing ' + actual + '. Apply to restart both journeys.';
    }
    settings.onchange = syncSettings;
    const grid = node('div', '', 'dr-pair dr-runs');
    async function start() {
      focus.layout = layout.value === 'tablet' ? 'tablet' : 'phone';
      focus.scale = scale.value === '1.5' ? 1.5 : 1;
      thread.describe();
      syncSettings();
      fallback.hidden = true;
      redraw();
      grid.replaceChildren();
      const players = both.map(i => {
        const journey = pair.sides[i];
        const name = letter(i);
        const section = node('section', '', 'dr-live');
        section.dataset.side = name;
        section.setAttribute('aria-label', 'Live ' + name);
        const info = node('details', '', 'dr-evidence');
        info.append(node('summary', journey.title + ' · Revision ' + journey.number),
          node('small', journey.document.name),
          node('small', 'Recorded · ' + source(journey) + ' · ' + journey.author),
          node('small', 'Design · ' + journey.revision), node('small', 'Player · ' + journey.renderer));
        const progress = node('strong', '', 'dr-outcome');
        progress.role = 'status';
        const instructions = node('div', '', 'dr-caption');
        const replay = journeyReplay(journey.steps);
        const describe = explain(journey.document);
        const alerts = node('div', '', 'dr-replay-issues');
        const actual: Checkpoint[] = [];
        const live = node('div', '', 'dr-replay');
        const jump = (step: number) => {
          select(locate(i, step), i);
          picker.focus({ preventScroll: true });
          picker.scrollIntoView({ block: 'nearest' });
        };
        const inspect = button('Review current step ' + name, () => jump(replay.step));
        function update(step: Checkpoint | null) {
          if (!step) alerts.replaceChildren();
          const result = replay.observe(step);
          if (!result) return;
          if (step) actual.push(step);
          else actual.length = 0;
          if (journey.expectations?.length) live.replaceChildren(showChecks('This replay',
            expectationReport(journey.document, journey.expectations, actual)));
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
        section.append(bar(sideMark(i), info), bar(progress, inspect), instructions, player.frame, alerts);
        if (journey.expectations?.length) section.append(live);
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
    previews.append(settings, restart, grid);
    const board = node('div', '', 'dr-comparison-board');
    board.append(evidence, previews);
    root.append(toolbar, fallback, bar(info, brief.element), board, thread.area);
    screen(pair.title, root);
    select(current);
    await start();
  }
  return { open, create };
}
