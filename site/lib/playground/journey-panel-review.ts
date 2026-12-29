import { button, control, node, savedDesign, savedRevisions, type Connection } from './review-builder.ts';
import { designChanges } from './changes.ts';
import { explain } from './journey-summary.ts';
import type { Document } from './document.ts';
import { journeyLimit, journeyBytes, mismatch, type Checkpoint, type JourneyRun,
  type FixedJourney, type JourneySpec } from './journey-contract.ts';

const route = (id: string) => 'reviews/' + id + '/journey';
type Host = {
  api: Connection;
  signal: AbortSignal;
  screen: (name: string, ...nodes: HTMLElement[]) => void;
  run: (operation: () => Promise<void>) => Promise<void>;
  note: (text: string) => void;
  all: () => HTMLElement;
  copy: (id: string) => HTMLElement;
  pin: (id: string) => void;
  unsaved: (pending: boolean) => void;
};

export function journeyReviews(host: Host) {
  const { api, run, screen, all, note, signal } = host;
  async function latest(path: string) {
    const { revisions } = await savedRevisions(api, path);
    const head = revisions[0];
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
    form.append(settings, node('p', 'Start at the latest saved revision. Use fictional records. Saving shares submitted values, decision reasons, validation results and available actions with this workspace.'), start);
    form.onsubmit = event => {
      event.preventDefault();
      const title = name.value.trim();
      if (!title) return note('Name this journey.');
      void run(async () => {
        const [feature, design] = designs.value.split('/') as [string, string];
        const saved = await latest(designs.value);
        const runtime = await api.request<{ player: string; renderer: string }>('workspace', 'reviews/preview/runtime');
        await play({ ...saved, ...runtime, title, feature, design, layout: layout.value as JourneyRun['layout'],
          scale: Number(scale.value) as JourneyRun['scale'] });
      });
    };
    screen('Record journey', all(), form);
  }

  async function open(id: string, useLatest = false) {
    const fixed = await api.request<FixedJourney>('workspace', route(id));
    const saved = useLatest ? await latest(fixed.feature + '/' + fixed.design) : {};
    await play({ ...fixed, ...saved }, fixed);
    host.pin(id);
  }

  async function play(data: JourneyRun & Pick<JourneySpec,'feature'|'design'|'title'>, fixed?: FixedJourney) {
    if (signal.aborted) return;
    const { feature, design, title, layout, scale, revision, renderer } = data;
    const bar = node('div', '', 'dr-bar');
    const status = node('strong');
    status.role = 'status';
    const list = node('ol');
    list.setAttribute('aria-label', 'Journey steps');
    const instructions = node('div', '', 'dr-trace');
    const grid = node('div', '', 'dr-journey');
    const frame = node('iframe');
    frame.title = 'Journey preview';
    frame.referrerPolicy = 'no-referrer';
    const info = node('details');
    info.append(node('summary', 'Versions'), node('small', 'Design · ' + revision),
      node('small', 'Player · ' + renderer));
    if (fixed) info.append(node('small', 'Recorded by ' + fixed.author + ' · Revision ' + fixed.number + ' · ' + fixed.revision));
    bar.append(all(), node('span', 'Revision ' + data.number + ' · ' + layout + ' · ' + scale * 100 + '% text'));
    const prompt = node('p', fixed
      ? 'Follow the highlighted step in Preview. Each check compares records, history, participant, destination and available actions.'
      : 'Work through the task in Preview, switching roles as needed. Check each result before saving. Reset journey clears this run.');
    const steps: Checkpoint[] = [];
    const expected = fixed?.steps;
    const describe = explain(data.document);
    const describeExpected = fixed ? explain(fixed.document) : describe;
    let failed = false;
    let pending: { data: string; id: string } | undefined;
    const save = button('Save journey', () => void run(async () => {
      const input: JourneySpec = { title, feature, design, layout, scale, revision, renderer, steps: structuredClone(steps) };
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
      bar.append(host.copy(fixed.id), button('Replay pinned journey', () => void run(() => play(fixed, fixed))),
        button('Try latest revision', () => void run(() => open(fixed.id, true))));
      const other = layout === 'phone' ? 'tablet' : 'phone';
      bar.append(button('Restart on ' + other, () => void run(() => play({ ...data, layout: other }, fixed))));
    } else bar.append(save);
    const row = ([label, ...lines]: string[]) => {
      const item = node('li');
      item.append(node('strong', label), ...lines.map(line => node('small', line)));
      return item;
    };
    function render() {
      const total = steps.length;
      const count = expected?.length;
      status.textContent = !count ? total + (total === 1 ? ' step recorded' : ' steps recorded') :
        total === count ? 'All ' + count + ' steps matched' : 'Step ' + (total + 1) + ' of ' + count;
      list.replaceChildren(...(expected ?? steps).map((step, i, all) => {
        const item = row(describeExpected(step, all[i - 1]));
        if (i < total && expected) item.dataset.matched = '';
        if (i === (expected ? total : total - 1)) item.setAttribute('aria-current', 'step');
        return item;
      }));
      const active = list.querySelector<HTMLElement>('[aria-current]') ?? list.lastElementChild as HTMLElement | null;
      if (active) list.scrollTop = active.offsetTop;
      save.disabled = !total;
      if (!fixed) host.unsaved(!!total);
    }
    function observe(step: Checkpoint | null) {
      if (signal.aborted || !frame.isConnected) return;
      if (!step) {
        failed = false;
        steps.length = 0;
        render();
        return;
      }
      if (failed) return;
      const want = expected?.[steps.length];
      if (expected && !want) return;
      const problem = want && mismatch(want, step);
      if (problem) {
        status.textContent = 'Step ' + (steps.length + 1) + ' differs · ' + problem;
        const actual = node('div');
        actual.append(node('strong', 'Observed'), ...describe(step, steps.at(-1)).map(line => node('small', line)));
        actual.dataset.different = '';
        list.querySelector('[aria-current]')?.append(actual);
        failed = true;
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
    if (fixed && fixed.revision !== revision) {
      const changes = designChanges(fixed.document, data.document);
      const details = node('details');
      details.append(node('summary', 'Changes since recording · ' + changes.length),
        ...changes.map(c => node('small', [c.path, c.before + ' → ' + c.after].join(' · '))));
      instructions.append(details);
    }
    instructions.append(list, info);
    grid.append(frame, instructions);
    if (!/^\/[\w/-]*\/runtime\/[a-f0-9]{64}\/player\.html$/.test(data.player) ||
        new URL(data.player, location.origin).origin !== location.origin) throw Error('Invalid journey player.');
    const loaded = new Promise<void>(resolve => { frame.onload = () => resolve(); });
    frame.src = data.player;
    screen(title, bar, grid);
    render();
    note('Starting Preview…');
    let timer = 0;
    try {
      const mount = async () => {
        await loaded;
        const start = frame.contentWindow?.mountJourney;
        if (!start) throw Error('The retained player is unavailable. Check the local runtime.');
        await start({ document: data.document, number: data.number, player: data.player, renderer,
          revision, layout, scale }, height => { frame.style.height = height + 'px'; }, observe);
      };
      await Promise.race([mount(), new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(Error('Unable to open Preview. Check the saved player.')), 20000);
      })]);
      note('');
    } finally {
      window.clearTimeout(timer);
    }
  }
  return { open, create };
}
