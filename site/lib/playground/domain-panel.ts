import {
  availableSources,
  observationSource,
  domainFor,
  mapSource,
  bindings,
  consumers,
  previewRun,
  project,
  reviewConditions,
  showsResult,
  sourceFindings,
  type Context,
  type Domain,
  type Simulation,
} from './provenance.ts';
import { operationFindings } from './findings.ts';
import { entries, type Design, type Entry } from './model.ts';
import { offered, preparePoint, recordStep, visitAt, type ReviewPoint, type ReviewStep } from './points.ts';
import { sampleInspector } from './screen-sample.ts';
import { captureRecords, type CapturedVisit, type VisitData } from './record-review.ts';

const providers = import.meta.glob<{ domain: Domain }>('../../../features/*/domain.ts');
export function loadDomain(feature?: string) {
  return providers['../../../features/' + feature + '/domain.ts']?.().then(m => m.domain);
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
export function domainPanel(
  root: HTMLElement,
  signal: AbortSignal,
  editor: {
    refresh(): void;
    apply?(next: Design): void;
    visit?(id: string, split: boolean): void;
    observed?(id: string, accepted: boolean, message: string): void;
  },
) {
  const get = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const dialog = get<HTMLDialogElement>('[data-domain-dialog]');
  const trigger = get<HTMLButtonElement>('[data-domain]');
  // Fixed reviews share this live session and the Flutter event bridge.
  // Only the editor owns an Inspector and can change the conditions.
  const samples = editor.apply && sampleInspector(root, editor.apply);
  let sample: Simulation | undefined;
  const panel = get('[data-domain-body]');
  const summary = get('[data-sim-controls]');
  const options = get('[data-domain-options]');
  const fields = get<HTMLSelectElement>('[data-domain-columns]');
  const sources = get<HTMLSelectElement>('[data-domain-sources]');
  const connect = get<HTMLButtonElement>('[data-domain-connect]');
  let base: Domain | undefined,
    domain: Domain | undefined,
    sim: Simulation | undefined,
    context: Context = {};
  const people = get('[data-participants]');
  const rolePicker = get<HTMLSelectElement>('[data-role-picker]');
  const settings = get('[data-domain-settings]');
  const defaults = get<HTMLButtonElement>('[data-default-conditions]');
  const overview = get('[data-condition-summary]');
  const views = root.querySelectorAll<HTMLButtonElement>('[data-domain-view]');
  const buttonsFor = (id: string) =>
    entries(document.layers.filter((n) => n.id === id))
      .filter((e) => e.item.operation)
      .map((e) => String(e.item.operation));
  let run: ReturnType<typeof previewRun> | undefined;
  let ready: Promise<void> = Promise.resolve();
  let steps: ReviewStep[] = [];
  let cannotCapture = '';
  let playing: ReviewPoint | undefined;
  let startIndex: number | null = null;
  let reviewVisit: VisitData | undefined;
  let fresh: { page: string; person: string; answers: Context; visit: number } | undefined;
  let generation = 0,
    boardRevision = 0,
    ticket = 0,
    person = '',
    notice = '';
  const routes = new Map<
    string,
    { page: string; index: number | null; selected?: number[]; entity?: string }
  >();
  let dismiss = false;
  let recordIndex = -1;
  let hasOperations = false;
  function invalidate() {
    run?.close();
    run = sim = cache = last = undefined;
    generation++;
    ticket++;
    routes.clear();
    steps = [];
    playing = undefined;
    startIndex = null;
    reviewVisit = undefined;
    fresh = undefined;
    cannotCapture = '';
    notice = '';
  }
  signal.addEventListener('abort', invalidate);
  let pageId = '';
  let currentKey = '',
    active = false,
    preview = false;
  let document: Design, entry: Entry;
  let last: Design | undefined,
    findings: ReturnType<typeof sourceFindings> = [];
  let cache: Design | undefined, projected: Design | undefined;
  const rows = () => document.tables.flatMap((t) => t.fields.map((field) => ({ table: t, field })));
  function restart() {
    invalidate();
    if (domain?.open) person = domain.participants[0]!.id;
    // A provider without a journey restarts the scenario for the current
    // participant. Only local designs take their identity from Preview roles.
    else if (!domain) person = document.roles?.[0]?.id ?? '';
    editor.refresh();
  }
  let roster: readonly { id: string; name: string }[] | undefined;
  function switchPerson(id: string) {
    if (!preview || id === person) return;
    person = id;
    notice = '';
    cache = undefined;
    editor.refresh();
  }
  rolePicker.onchange = () => switchPerson(rolePicker.value);
  function listPeople(participants: NonNullable<typeof roster>) {
    if (roster === participants) return;
    roster = participants;
    get('[data-people]').hidden = participants.length < 2;
    const usePicker = !samples || !domain && (participants.length > 3 || participants.some((p) => p.name.length * participants.length > 24));
    people.hidden = usePicker;
    rolePicker.hidden = !usePicker;
    if (usePicker) {
      rolePicker.replaceChildren(...participants.map((p) => new Option(p.name, p.id)));
      people.replaceChildren();
      return;
    }
    people.replaceChildren(
      ...participants.map(({ id, name }) => {
        const button = el('button', name);
        button.dataset.person = id;
        button.onclick = () => switchPerson(id);
        return button;
      }),
    );
  }
  function setup() {
    person = domain!.participants[0]!.id;
    listPeople(domain!.participants);
    if (!samples) {
      invalidate();
      return;
    }
    options.replaceChildren();
    const groups = new Map<string, HTMLElement>();
    for (const { key, label, values, group = 'Settings' } of domain!.options) {
      let section = groups.get(group);
      if (!section) {
        section = el('fieldset', '');
        section.append(el('legend', group));
        groups.set(group, section);
        options.append(section);
      }
      const control = el('label', label),
        select = el('select', '');
      select.replaceChildren(...Object.entries(values).map(([id, text]) => new Option(text, id)));
      select.dataset.condition = key;
      context[key] = select.value;
      select.onchange = () => {
        context[key] = select.value;
        restart();
        describe();
      };
      control.append(select);
      section.append(control);
    }
    invalidate();
  }
  function scope(feature: string, key: string) {
    if (currentKey === key) return;
    currentKey = key;
    context = { mode: 'design' };
    invalidate();
    base = domain = undefined;
    hasOperations = false;
    findings = [];
    active = false;
    const load = loadDomain(feature);
    ready = Promise.resolve();
    if (load)
      ready = load.then((loaded) => {
        if (currentKey !== key || signal.aborted) return;
        last = undefined;
        base = loaded;
        domain = domainFor(base, document);
        setup();
        editor.refresh();
      });
  }
  function line(name: string, text: string, emphasis = '') {
    const row = el('div', '');
    row.className = 'pg-source-row';
    if (emphasis) row.dataset.level = emphasis;
    row.append(el('strong', name), el('span', text));
    panel.append(row);
  }
  function switchView(view: string) {
    const conditions = view === 'conditions';
    settings.hidden = get('[data-conditions-footer]').hidden = !conditions;
    panel.hidden = conditions;
    get('[data-domain-binding]').hidden = conditions || !fields.options.length;
    for (const b of views) b.ariaPressed = String(b.dataset.domainView === view);
    get('[data-domain-desc]').textContent = conditions
      ? 'Changing a setting starts a fresh preview with fictional records.'
      : preview
        ? 'Inspect a binding here. Switch to Design to change it.'
        : 'Connect a column once. Every layer using it follows the same source.';
    get('.pg-domain-scroll').scrollTop = 0;
    describe();
  }
  for (const b of views) b.onclick = () => switchView(b.dataset.domainView!);
  if (samples) get('[data-finish-conditions]').onclick = () => dialog.close();
  if (samples) defaults.onclick = () => {
    context = { mode: 'design' };
    for (const select of options?.querySelectorAll('select') ?? []) {
      select.selectedIndex = 0;
      context[select.dataset.condition!] = select.value;
    }
    restart();
    describe();
  };
  function describe() {
    if (!domain || !sim) return;
    panel.replaceChildren();
    const authored = new Set(buttonsFor(pageId));
    if (!settings.hidden) {
      overview.replaceChildren();
      const page = document.layers.find((p) => p.id === pageId);
      if (page && hasOperations) {
        overview.append(el('strong', sim.actor + ' · ' + page.label));
        const status = el('span', notice || sim.status || sim.path);
        overview.append(status);
        const available: string[] = [];
        for (const key of authored) {
          const label = domain.operations[key]?.name ?? key;
          if (sim.blocked[key]) overview.append(el('small', label + ' · ' + sim.blocked[key]));
          else if (sim.blocked[key] === null) available.push(label);
        }
        if (available.length) overview.append(el('small', 'Available here · ' + available.join(', ')));
        if (sim.conflict) overview.append(el('small', sim.conflict));
      }
      overview.hidden = !overview.childElementCount;
      defaults.disabled =
        context.mode === 'design' && domain.options.every((o) => context[o.key] === Object.keys(o.values)[0]);
      for (const s of options.querySelectorAll('select'))
        s.closest('label')!.toggleAttribute('data-changed', s.selectedIndex !== 0);
      return;
    }
    const action = fields.value === 'operation';
    const field = rows()[Number(fields.value)]?.field;
    const id = sources.value;
    panel.scrollTop = 0;
    const op = action ? domain.operations[id] : undefined;
    const selected = action ? entry.item.operation : field?.fact;
    const reviewed = action ? entry.item.reviewed : field?.reviewed;
    const revision = action ? op?.revision : domain.sources[id]?.revision;
    connect.disabled =
      (!field && !action) || (id === (selected ?? '') && revision === reviewed) || (!!id && !revision);
    connect.textContent =
      connect.disabled && id
        ? 'Connected'
        : !id
          ? 'Disconnect'
          : id === selected
            ? 'Review source'
            : 'Connect';
    if (id && id === selected && revision !== reviewed)
      line('Changed', 'Review this definition before accepting the new revision.', 'warning');
    if (action && op) {
      const state = sample ?? sim;
      line(state.actor, state.path);
      for (const [key, label] of Object.entries(domain.operations)) {
        if (key !== id || !Object.hasOwn(state.blocked, key)) continue;
        const reason = state.blocked[key];
        line(label.name, reason ? 'Blocked · ' + reason : 'Offered in simulation', reason ? 'warning' : '');
      }
      if (state.conflict) line('Conflict', state.conflict, 'warning');
    }
    if (op?.answers?.length)
      line(
        'Form inputs',
        'Use a form field on this screen and save the answer to a column mapped to ' +
          op.answers.join(', ') +
          '.',
      );
    if (op?.selection)
      line(
        'Selections',
        'Show selected rows from the picker table on this screen. Bind ' +
          op.selection.id +
          ' and display ' +
          op.selection.label +
          '.',
      );
    if (op) for (const rule of op.rules) line('Condition', rule);
    if (!id)
      line(
        'Sample only',
        action ? 'Choose an operation to simulate on press.' : 'This column has no business source attached.',
      );
    for (const fact of op?.facts ?? (id ? [id] : [])) {
      const source = domain.sources[fact];
      if (!source) {
        line('Unverified', 'Source unavailable · ' + fact, 'warning');
        continue;
      }
      const { upstream, source: observed } = observationSource(domain, fact);
      const seen = observed?.seen[sim.service] ?? 'unchecked';
      line(fact, source.meaning);
      if (source.how) line('Derived', source.how + ' From ' + source.inputs!.join(', '));
      if (active && sim.missing[fact]) line('Blocked', sim.missing[fact]!, 'warning');
      line(
        seen === 'seen' ? 'Observed' : 'Unverified',
        (upstream ? upstream + ' · ' : '') +
          sim.service +
          ' service · ' +
          seen +
          ' · ' +
          source.grain +
          (source.note ? '. ' + source.note : ''),
      );
      const links = consumers(document, domain, upstream ?? fact);
      if (preview && links.length) {
        const uses = new Set(links.map((l) => l.id));
        const pages = document.layers.filter((p) => entries([p]).some((e) => uses.has(e.item.id)));
        if (pages.length) line('Used on', pages.map((p) => p.label).join(' · '));
      } else if (links.length) {
        const group = el('div', '');
        group.className = 'pg-source-uses';
        group.append(el('small', 'Used by'));
        for (const use of links) {
          const button = el('button', (use.split ? 'Duo · ' : '') + use.name);
          button.disabled = preview;
          button.onclick = () => {
            dialog.close();
            editor.visit?.(use.id, use.split);
          };
          group.append(button);
        }
        panel.append(group);
      }
    }
    if (entry.item.format === 'duration' && entry.item.until)
      line('Calculation', 'Elapsed time is end minus start. It can differ from supplied hours.');
    if (revision) line('Reference', domain.name + ' catalog · ' + revision + ' · Observation date unknown');
  }
  function pick() {
    if (!domain) return;
    const action = fields.value === 'operation';
    const field = rows()[Number(fields.value)]?.field;
    const selected = String(action ? (entry.item.operation ?? '') : (field?.fact ?? ''));
    const available = action ? Object.keys(domain.operations) : availableSources(domain, field);
    sources.replaceChildren(
      new Option(action ? 'No operation' : 'Sample only', ''),
      ...available.map((id) => new Option(id, id)),
    );
    if (selected && !available.includes(selected))
      sources.add(new Option(selected + ' · unavailable', selected));
    sources.value = selected;
    describe();
  }
  function show() {
    if (!domain) return;
    const choices = rows();
    const associated = bindings(entry, document);
    const first = associated[0]?.field;
    const button =
      entry.item.type === 'button' && ['board', 'sheet', 'full-page'].includes(entry.parents[0]?.type ?? '');
    fields.replaceChildren(
      ...(button ? [new Option(entry.item.label + ' · On press', 'operation')] : []),
      ...choices.map(({ table, field }, i) => new Option(table.name + ' · ' + field.name, String(i))),
    );
    if (first && !button) fields.value = String(choices.findIndex((x) => x.field === first));
    connect.hidden = preview;
    get('[data-domain-binding]').hidden = !fields.options.length;
    get('[data-domain-heading]').textContent = domain.name + ' domain';
    pick();
    switchView(preview ? 'conditions' : 'sources');
    dialog.showModal();
  }
  if (samples) connect.onclick = () => {
    if (preview) return;
    const next = structuredClone(document);
    const id = sources.value;
    if (fields.value === 'operation') {
      const item = entries(next.layers).find((e) => e.item.id === entry.item.id)!.item;
      if (id) {
        item.operation = id;
        item.reviewed = domain!.operations[id]!.revision;
      } else {
        delete item.operation;
        delete item.reviewed;
      }
    } else {
      const field = next.tables.flatMap((t) => t.fields)[Number(fields.value)]!;
      mapSource(domain!, field, id);
    }
    dialog.close();
    editor.apply?.(next);
  };
  if (samples) {
    fields.onchange = pick;
    sources.onchange = describe;
    trigger.onclick = show;
    get('[data-sim-details]').onclick = show;
    get('[data-domain-close]').onclick = () => dialog.close();
    get('[data-restart-sim]').onclick = restart;
  }
  for (const choice of root.querySelectorAll<HTMLButtonElement>('[data-availability]'))
    choice.onclick = () => {
      if (context.mode === choice.dataset.availability) return;
      context.mode = choice.dataset.availability!;
      restart();
      describe();
    };
  const canvas = get('[data-playground]');
  canvas.addEventListener(
    'aura:preview-route',
    (event) => {
      if (!preview || (!run && !currentKey.includes('/'))) return;
      const [session, actor, page, index, selected] = JSON.parse((event as CustomEvent<string>).detail);
      if (session !== generation || actor !== person || !document.layers.some((n) => n.id === page)) return;
      const previous = routes.get(person);
      if (selected != null && (!Array.isArray(selected) || !selected.every(Number.isInteger))) return;
      const same = previous && previous.page === page && previous.index === index;
      if (previous && !same) run?.leave(person);
      routes.set(person, { page, index, selected, entity: same ? previous.entity : undefined });
      if (!domain || !hasOperations) return;
      if (
        page === pageId &&
        (index ?? -1) === recordIndex &&
        JSON.stringify(previous?.selected) === JSON.stringify(selected)
      )
        return;
      cache = undefined;
      notice = '';
      editor.refresh();
    },
    { signal },
  );
  canvas.addEventListener(
    'aura:operation',
    (event) => {
      if (!preview || !sim || !active) return;
      const [stamp, id, index, selected, fields] = JSON.parse((event as CustomEvent<string>).detail);
      if (stamp !== ticket || index !== recordIndex) return;
      const page = document.layers.find((p) => p.id === pageId);
      const button = page && entries([page]).find((e) => e.item.id === id)?.item;
      const operation = button?.operation;
      if (!operation || !showsResult(button!, !!sim.errors) || sim.blocked[String(operation)] !== null)
        return;
      notice = sim.execute(String(operation), { selected, fields });
      // Only the pinned start can answer a walkthrough. A later visit may
      // offer the same action for another task or after a simulated event.
      if (playing && !dismiss && !cannotCapture && steps.length === playing.steps.length &&
          playing.start.page === pageId && playing.start.person === person && (startIndex ?? -1) === index)
        editor.observed?.(id, sim.accepted, notice);
      // A cancelled default tells the canvas the operation succeeded and
      // its authored destination may now be opened.
      if (sim.changedOnFailure)
        cannotCapture =
          'Replay the point or restart before capturing a new handoff. The service changed this request.';
      if (sim.accepted) {
        event.preventDefault();
        // Only the person starting a new task discards their old draft.
        const renew = sim.controls?.[String(operation)]?.renew;
        if (renew && page && button?.target) {
          const next = document.layers.find((p) => p.id === button.target);
          const table = document.tables.find((t) => t.id === next?.source);
          const answers: Context = {};
          for (const { item, parents } of entries(document.layers)) {
            if (item.type !== 'question' || parents[0]?.source !== table?.id) continue;
            const field = table?.fields.find((f) => f.id === item.writeField);
            if (field?.fact && Object.hasOwn(renew, field.fact)) answers[item.id] = renew[field.fact]!;
          }
          playing = undefined;
          startIndex = sim.controls?.[String(operation)]?.renewIndex ?? index;
          fresh = { page: String(button.target), person, answers, visit: ticket };
          routes.set(person, { page: fresh.page, index: startIndex });
        }
      }
      if (sim.accepted || sim.refused) {
        try {
          steps.push(recordStep(document, domain!, sim, page!, index, person, id, { selected, fields }));
        } catch {
          cannotCapture = 'An action has no stable record. Restart after checking Data.';
        }
      }
      ticket++;
      cache = undefined;
      editor.refresh();
    },
    { signal },
  );

  function display(design: Design, view: Design, current: Entry, mode: string, editingLabel: boolean) {
    document = design;
    entry = current;
    if (preview !== (mode === 'preview')) {
      invalidate();
      person = domain?.participants[0]?.id ?? '';
    }
    preview = mode === 'preview';
    summary.hidden = true;
    if (samples) {
      trigger.hidden = !domain;
      get('[data-sim-details]').hidden = !domain;
      get('[data-availability]').parentElement!.hidden = !domain;
      get('[data-restart-sim]').textContent = domain ? 'Restart request' : 'Restart preview';
    }
    if (!domain) {
      if (!editingLabel && (last?.layers !== design.layers || last.tables !== design.tables ||
        last.alternate?.layers !== design.alternate?.layers)) {
        findings = sourceFindings(design);
        last = design;
      }
      sample = samples?.display(design, current.parents[0] ?? current.item, undefined, mode === 'design');
      if (!design.roles?.some((role) => role.id === person)) person = design.roles?.[0]?.id ?? '';
      if (preview && design.roles?.length) {
        listPeople(design.roles);
        if (!rolePicker.hidden) rolePicker.value = person;
        for (const button of people.querySelectorAll('button'))
          button.ariaPressed = String(button.dataset.person === person);
        summary.hidden = false;
        get('[data-sim-events]').hidden = true;
        if (samples) get('[data-restart-sim]').hidden = false;
        get('[data-sim-status]').textContent = 'Roles share records. Each keeps its own screen and drafts.';
      }
      return view;
    }
    const edited =
      last?.layers !== design.layers ||
      last.tables !== design.tables ||
      last.points !== design.points ||
      last.alternate?.layers !== design.alternate?.layers;
    if (edited && !editingLabel) {
      const variant = domainFor(base!, design);
      if (variant.open !== domain.open) {
        domain = variant;
        context = { mode: context.mode! };
        setup();
      }
      if (last && !preview) invalidate();
      findings = sourceFindings(design, domain);
      hasOperations = entries(design.layers).some((e) => !!e.item.operation);
      last = design;
      cache = undefined;
    }
    run ??= previewRun(domain, context);
    const route = preview ? routes.get(person) : undefined;
    const page =
      (route && design.layers.find((n) => n.id === route.page)) ||
      (preview && domain.open && design.layers[0]) ||
      current.parents[0] ||
      current.item;
    const index = route ? (route.index ?? -1) : Number(page.record || 0) - 1;
    sample = samples?.display(design, page, domain, mode === 'design');
    if (cache !== view || page.id !== pageId || !sim || summary.dataset.mode !== mode) {
      pageId = page.id;
      recordIndex = index;
      active = entries([page]).some((e) => !!e.item.operation);
      sim = run.screen(design, { ...page, record: String(index + 1) }, person, route?.selected);
      // An old detail must never silently switch to another business
      // record just because both records share the same authored row.
      dismiss = !!route?.entity && route.entity !== sim.entity;
      if (preview && route && sim.onVisit && !dismiss && !route.entity)
        sim.onVisit(entries([page]).flatMap((e) => (e.item.operation ? [String(e.item.operation)] : [])));
      if (route && !dismiss) route.entity = sim.entity;
      if (edited && !editingLabel && hasOperations) {
        findings.push(...operationFindings(design, run));
      }
      ticket++;
      cache = view;
      projected = sample
        ? project(view, sample, false, pageId)
        : (active && !domain.open) || (preview && hasOperations)
          ? project(view, sim, preview, pageId, ticket)
          : view;
      const actions = get('[data-sim-events]');
      const observed = sim;
      actions.hidden = !sim.events?.length;
      actions.replaceChildren(
        ...(sim.eventLabel ? [el('span', sim.eventLabel)] : []),
        ...(sim.events ?? []).map((event) => {
          const button = el('button', event.label);
          button.onclick = () => {
            if (!preview || observed !== sim) return;
            notice = event.apply();
            // External events can replace the board's task list with new
            // outcomes. Keep the participant and open detail intact.
            if (page.type === 'board') boardRevision++;
            cannotCapture = 'Capture the handoff before making a simulated decision.';
            cache = undefined;
            editor.refresh();
          };
          return button;
        }),
      );
      summary.dataset.mode = mode;
    }
    if (samples) {
      const fields = bindings(entry, design).filter((b) => b.field.fact);
      const operation = entry.item.operation;
      const label = get('[data-domain-label]');
      label.textContent = operation
        ? domain.operations[String(operation)]?.name ?? 'Check operation'
        : fields.length > 1
          ? fields.length + ' connected fields'
          : fields[0]?.field.name ?? (active ? (sample ?? sim).actor : 'Sources and rules');
      label.title = String(operation || fields.map((b) => b.field.fact).join(' + '));
    }
    for (const choice of root.querySelectorAll('[data-availability]'))
      choice.ariaPressed = String(choice.getAttribute('data-availability') === context.mode);
    for (const button of people.querySelectorAll('button'))
      button.ariaPressed = String(button.dataset.person === person);
    summary.hidden = !preview || !hasOperations;
    get('[data-sim-status]').textContent = domain.open
      ? notice || sim.status || page.label
      : !active
        ? page.label
        : notice ||
          sim.status ||
          (sim.conflict
            ? 'Conflict · ' + sim.conflict
            : Object.values(sim.blocked).find(Boolean) ||
              (sim.start ? 'Start blocked · ' + sim.start : sim.actor + ' · Simulation'));
    if (!rolePicker.hidden) rolePicker.value = person;
    if (samples) get('[data-restart-sim]').hidden = !run.changed && !notice;
    return projected ?? view;
  }
  const review = {
    capture: () => (active ? { ...context } : undefined),
    restore(saved: Context) {
      const values = domain && active && reviewConditions(domain, saved);
      if (!values) return false;
      context = values;
      for (const select of options?.querySelectorAll('select') ?? [])
        select.value = context[select.dataset.condition!]!;
      restart();
      return true;
    },
  };
  function capture(): Omit<ReviewPoint, 'id' | 'name'> {
    if (cannotCapture) throw Error(cannotCapture);
    const route = routes.get(person);
    const page = document.layers.find((n) => n.id === route?.page);
    if (!preview || !route || !page) throw Error('Open a screen in Preview first.');
    const live = domain && hasOperations;
    if (!live) {
      let captured: CapturedVisit | undefined;
      const receive = (event: Event) => {
        captured = JSON.parse((event as CustomEvent<string>).detail);
      };
      canvas.addEventListener('aura:current-point', receive);
      try {
        canvas.dispatchEvent(new Event('aura:request-point'));
      } finally {
        canvas.removeEventListener('aura:current-point', receive);
      }
      if (captured?.error) throw Error(captured.error);
      if (!captured || captured.run !== generation || captured.actor !== person || captured.page !== page.id)
        throw Error('Wait for the current screen to finish opening.');
      return { ...captureRecords(document, captured), actions: [], steps: [] };
    }
    if (live && (!sim || pageId !== page.id)) throw Error('Wait for this screen to finish opening.');
    return {
      start: visitAt(document, page, route.index, live ? person : undefined, live ? domain : undefined, sim),
      ...(live ? { conditions: { ...context } } : {}),
      steps: structuredClone(steps),
      actions: offered(page, live ? sim : undefined),
    };
  }
  function play(point: ReviewPoint) {
    const prepared = preparePoint(document, domain, point);
    invalidate();
    preview = true;
    if (point.conditions) {
      context = reviewConditions(domain!, point.conditions)!;
      for (const select of options?.querySelectorAll('select') ?? [])
        select.value = context[select.dataset.condition!]!;
    }
    person = point.start.person ?? domain?.participants[0]?.id ?? '';
    run = prepared.run;
    playing = point;
    startIndex = prepared.index;
    reviewVisit = prepared.review;
    steps = structuredClone(point.steps);
    routes.set(person, { page: prepared.page.id, index: startIndex });
  }
  return {
    scope,
    restart,
    show,
    revealSample: () => samples?.reveal(),
    sampleBlock: (operation: string) => sample?.blocked[operation],
    get sampleRecord() {
      return sample?.sampleRecord;
    },
    get sampleTables() {
      return sample ? projected?.tables : undefined;
    },
    capture,
    play,
    get ready() {
      return ready;
    },
    get playing() {
      return playing?.id;
    },
    display,
    review,
    get session() {
      if (sample) return { sampled: true, initials: sample.initials };
      if (!preview || (!(hasOperations && domain) && !document.roles && !currentKey.includes('/'))) return {};
      const entry =
        fresh?.person === person
          ? fresh
          : playing && (!playing.start.person || playing.start.person === person)
            ? playing.start
            : undefined;
      return {
        run: generation,
        boardRevision,
        participant: person,
        ...(!domain && document.roles ? { page: 0, participantName: document.roles.find(r => r.id === person)?.name } : {}),
        ...(reviewVisit ? { review: reviewVisit } : {}),
        ...(sim?.entity && preview ? { entity: sim.entity, entityPage: pageId } : {}),
        ...(dismiss ? { dismissVisit: true } : {}),
        ...(fresh && fresh.person === person ? { initialAnswers: fresh.answers, visit: fresh.visit } : {}),
        ...(hasOperations && domain?.open ? { page: 0, projection: ticket, initials: sim?.initials } : {}),
        ...(entry
          ? { page: document.layers.findIndex((p) => p.id === entry.page), pointRow: startIndex }
          : {}),
      };
    },
    get domain() {
      return domain;
    },
    get findings() {
      return findings;
    },
  };
}
