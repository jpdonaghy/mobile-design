import { button, control, node, savedDesign, savedRevisions, type Connection } from './review-builder.ts';
import { journeyPlayer } from './journey-player.ts';
import { designChanges } from './changes.ts';
import { diagnose, explain } from './journey-summary.ts';
import { planEditor, showChecks } from './journey-checks.ts';
import { expectationReport } from './journey-expectations.ts';
import type { Document } from './document.ts';
import { journeyLimit, journeyBytes, mismatch, readFailure, type Checkpoint, type JourneyRun,
  type JourneyView, type Difference, type FailureLink,
  type FixedJourney, type JourneySpec } from './journey-contract.ts';

const route = (id: string) => 'reviews/' + id + '/journey';
type Host = {
  api: Connection;
  signal: AbortSignal;
  screen: (name: string, ...nodes: HTMLElement[]) => void;
  run: (operation: () => Promise<void>) => Promise<void>;
  note: (text: string) => void;
  all: () => HTMLElement;
  copy: (id: string, failure?: FailureLink) => HTMLElement;
  pin: (id: string, failure?: FailureLink) => void;
  unsaved: (pending: boolean) => void;
};

export function journeyReviews(host: Host) {
  const { api, run, screen, all, note, signal } = host;
  async function savedRevision(path: string, requested?: string) {
    const { revisions } = await savedRevisions(api, path);
    const head = requested ? revisions.find(r => r.revision === requested) : revisions[0];
    if (requested && !head) throw Error('The compared revision is unavailable for this design.');
    if (!head) throw Error('Choose a saved design.');
    const { document, domain, revision } = await api.request<{ document: Document; domain?: string; revision: string }>(
      'workspace', path + '/revisions/' + head.revision);
    if (revision !== head.revision || domain || document.layouts.phone[0]?.type === 'screen')
      throw Error('Choose a responsive design with local records. For a service action use New comparison.');
    return { document, number: head.number, revision };
  }

  function create() {
    const form = node('form', '', 'dr-recording');
    const designs = savedDesign(api, form);
    const current = api.current();
    if (current) designs.value = current.feature + '/' + current.id;
    designs.required = true;
    const name = control(form, 'Journey name', node('input'));
    name.required = true;
    name.maxLength = 120;
    const settings = node('div', '', 'dr-bar');
    const layout = control(settings, 'Layout', node('select'));
    layout.add(new Option('Phone', 'phone'));
    layout.add(new Option('Tablet', 'tablet'));
    const scale = control(settings, 'Text size', node('select'));
    scale.add(new Option('100%', '1'));
    scale.add(new Option('150%', '1.5'));
    const start = node('button', 'Start recording', 'dr-primary');
    start.type = 'submit';
    form.append(settings, node('p', 'Starts from the latest save. Use fictional data. The workspace will see answers, reasons, validation and actions.'), start);
    form.onsubmit = event => {
      event.preventDefault();
      const title = name.value.trim();
      if (!title) return note('Name this journey.');
      void run(async () => {
        const [feature, design] = designs.value.split('/') as [string, string];
        const saved = await savedRevision(designs.value);
        const runtime = await api.request<{ player: string; renderer: string }>('workspace', 'reviews/preview/runtime');
        await play({ ...saved, ...runtime, title, feature, design, layout: layout.value as JourneyRun['layout'],
          scale: Number(scale.value) as JourneyRun['scale'] });
      });
    };
    screen('Record journey', all(), form);
  }

  async function open(id: string, mode?: 'latest' | URLSearchParams) {
    const fixed = await api.request<FixedJourney>('workspace', route(id));
    const report = mode instanceof URLSearchParams ? readFailure(mode, fixed) : undefined;
    const saved = mode === 'latest' || (report && report.compared !== fixed.revision)
      ? await savedRevision(fixed.feature + '/' + fixed.design, report?.compared) : {};
    await play({ ...fixed, ...saved, layout: report?.layout ?? fixed.layout }, fixed, report);
    host.pin(id, report);
  }

  async function play(data: JourneyRun & Pick<JourneySpec,'feature'|'design'|'title'>, fixed?: FixedJourney, report?: FailureLink) {
    if (signal.aborted) return;
    const { feature, design, title, layout, scale, revision, renderer } = data;
    const bar = node('div', '', 'dr-bar');
    const status = node('strong');
    status.role = 'status';
    const list = node('ol');
    list.setAttribute('aria-label', 'Journey steps');
    const instructions = node('div', '', 'dr-trace');
    const grid = node('div', '', 'dr-journey');
    const { frame, start } = journeyPlayer('Journey preview', data, observe, current => { view = current; });
    const info = node('details');
    info.append(node('summary', 'Versions'), node('small', 'Design · ' + revision),
      node('small', 'Player · ' + renderer));
    if (fixed) info.append(node('small', 'Recorded by ' + fixed.author + ' · Revision ' + fixed.number + ' · ' + fixed.revision),
      node('small', 'Brief · ' + (fixed.briefRevision ?? 'No pinned brief')));
    bar.append(all(), node('span', 'Revision ' + data.number + ' · ' + layout + ' · ' + scale * 100 + '% text'));
    const prompt = node('p', fixed
      ? 'Follow the highlighted step in Preview.'
      : 'Set expectations before the first step. Reset clears the run and keeps your expectations.');
    const steps: Checkpoint[] = [];
    const expected = fixed?.steps;
    const plan = fixed?.expectations ?? [];
    const evidence = node('div', '', 'dr-evidence');
    const editor = fixed ? undefined : planEditor(data.document, plan, frame, render);
    const recorded = fixed && showChecks('Recorded', expectationReport(fixed.document, plan, fixed.steps));
    function checkRun(actual: Checkpoint[]) {
      const remove = !fixed && !actual.length ? (i: number) => { plan.splice(i, 1); render(); } : undefined;
      const report = expectationReport(data.document, plan, actual, fixed?.document);
      const checks = showChecks(fixed ? 'This replay' : 'Expectations', report, remove);
      if (fixed) checks.className = 'dr-replay';
      evidence.replaceChildren(...(recorded ? [recorded] : []),
        ...(plan.length || (!fixed && report.untested.length) ? [checks] : []));
      evidence.hidden = !evidence.childElementCount;
      editor?.update(!!actual.length);
    }
    const describe = explain(data.document);
    const describeExpected = fixed ? explain(fixed.document) : describe;
    const diagnosis = diagnose(data.document);
    let view: JourneyView | undefined;
    const tools = node('div', '', 'dr-bar');
    const blocked = button('I can’t continue', () => {
      const details = view ? diagnosis.current(view) : [];
      fail('action unavailable', ['The reviewer could not finish this step.', ...details]);
    });
    let failed = false;
    let pending: { data: string; id: string } | undefined;
    const save = button('Save journey', () => void run(async () => {
      const input: JourneySpec = { title, feature, design, layout, scale, revision, renderer, steps: structuredClone(steps) };
      if (plan.length) input.expectations = structuredClone(plan);
      const key = JSON.stringify(input);
      if (pending?.data !== key) pending = { data: key, id: crypto.randomUUID() };
      const id = pending.id;
      const saved = await api.request<FixedJourney>('workspace', route(id), input);
      host.unsaved(false);
      await play(saved, saved);
      host.pin(id);
      note('Journey saved. Copy its link to share this revision.');
    }), 'dr-primary');
    save.disabled = true;
    if (fixed) {
      bar.append(host.copy(fixed.id), button('Replay pinned journey', () => void run(() => open(fixed.id))),
        button('Try latest revision', () => void run(() => open(fixed.id, 'latest'))));
      const other = layout === 'phone' ? 'tablet' : 'phone';
      bar.append(button('Restart on ' + other, () => void run(() => play({ ...data, layout: other }, fixed))));
    } else bar.append(save);
    const row = ([label, ...lines]: string[]) => {
      const item = node('li');
      item.append(node('strong', label), ...lines.map(line => node('small', line)));
      return item;
    };
    function fail(issue: Difference, observed: string[]) {
      if (!fixed || failed) return;
      failed = true;
      const step = String(steps.length + 1);
      status.textContent = 'Step ' + step + ' differs · ' + issue;
      const actual = node('div');
      actual.dataset.different = '';
      actual.append(node('strong', 'Observed'), ...observed.map(line => node('small', line)));
      const item = list.querySelector<HTMLElement>('[aria-current]')!;
      item.prepend(node('small', 'Expected'));
      item.append(actual);
      list.scrollTop = item.offsetTop;
      tools.replaceChildren(host.copy(fixed.id, { step, pinned: fixed.revision, compared: revision, layout, issue }),
        node('small', 'Revision ' + fixed.number + ' → ' + data.number + ' · Workspace access required'));
    }
    function render() {
      const total = steps.length;
      const count = expected?.length;
      status.textContent = !count ? total + (total === 1 ? ' step recorded' : ' steps recorded') :
        total === count ? (count === 1 ? '1 step matched' : 'All ' + count + ' steps matched') :
          'Step ' + (total + 1) + ' of ' + count;
      list.replaceChildren(...(expected ?? steps).map((step, i, all) => {
        const item = row(describeExpected(step, all[i - 1]));
        if (i < total && expected) item.dataset.matched = '';
        if (i === (expected ? total : total - 1)) item.setAttribute('aria-current', 'step');
        return item;
      }));
      const active = list.querySelector<HTMLElement>('[aria-current]') ?? list.lastElementChild as HTMLElement | null;
      if (active) list.scrollTop = active.offsetTop;
      save.disabled = !total;
      if (!fixed) host.unsaved(!!total || !!plan.length);
      checkRun(steps);
      const next = expected?.[total];
      tools.replaceChildren(...(next ? [blocked] : []));
      if (next && fixed?.revision !== revision) {
        const reason = diagnosis.blocked(next, steps.at(-1));
        if (reason) fail('action unavailable', [reason]);
      }
    }
    function observe(step: Checkpoint | null) {
      if (signal.aborted || !frame.isConnected) return;
      if (!step) {
        failed = false;
        view = undefined;
        steps.length = 0;
        render();
        return;
      }
      if (failed) return;
      const want = expected?.[steps.length];
      if (expected && !want) return;
      const problem = want && mismatch(want, step);
      if (problem) {
        checkRun([...steps, step]);
        const lines = describe(step, steps.at(-1));
        if (problem === 'available actions') {
          for (const action of want.offered) {
            if (step.offered.some(a => a.id === action.id && a.row === action.row)) continue;
            const missing = { ...want, action: action.id, row: action.row };
            const reason = diagnosis.blocked(missing, step);
            lines.push('Missing · ' + describeExpected(missing, want)[0] + (reason ? ' · ' + reason : ''));
          }
        }
        fail(problem, lines);
        return;
      }
      steps.push(structuredClone(step));
      if (steps.length > journeyLimit || new TextEncoder().encode(JSON.stringify(steps)).length > journeyBytes) {
        save.disabled = true;
        failed = true;
        status.textContent = 'Journey too long. Reset and record a shorter task.';
        return;
      }
      render();
    }
    instructions.append(status, prompt);
    if (editor) instructions.append(editor.element);
    instructions.append(evidence);
    if (report && fixed) {
      const i = Number(report.step) - 1;
      const summary = node('section', '', 'dr-reported');
      const want = fixed.steps[i]!;
      summary.append(node('strong', 'Reported step ' + report.step + ' · ' + report.issue),
        node('small', 'Recorded on revision ' + fixed.number + ' · Tested on revision ' + data.number),
        node('small', describeExpected(want, fixed.steps[i - 1])[0]),
        node('small', 'Replay from step 1 to verify this report.'));
      instructions.append(summary);
    }
    if (fixed && fixed.revision !== revision) {
      const changes = designChanges(fixed.document, data.document);
      const details = node('details');
      details.append(node('summary', 'Changes since recording · ' + changes.length),
        ...changes.map(c => node('small', [c.path, c.before + ' → ' + c.after].join(' · '))));
      instructions.append(details);
    }
    instructions.append(list, tools, info);
    grid.append(frame, instructions);
    screen(title, bar, grid);
    render();
    note('Starting Preview…');
    await start();
    note('');
  }
  return { open, create };
}
