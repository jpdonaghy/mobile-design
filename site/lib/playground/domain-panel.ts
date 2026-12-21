import {
  availableSources,
  domainFor,
  mapSource,
  bindings,
  consumers,
  previewRun,
  project,
  sourceFindings,
  type Context,
  type Domain,
  type Simulation,
} from './provenance.ts';
import { entries, type Design, type Entry } from './model.ts';

const providers = import.meta.glob<{ domain: Domain }>('../../../features/*/domain.ts');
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
    apply(next: Design): void;
    visit(id: string, split: boolean): void;
  },
) {
  const get = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const dialog = get<HTMLDialogElement>('[data-domain-dialog]');
  const trigger = get<HTMLButtonElement>('[data-domain]');
  const panel = get('[data-domain-body]');
  const summary = get('[data-simulation]');
  const options = get('[data-domain-options]');
  const fields = get<HTMLSelectElement>('[data-domain-columns]');
  const sources = get<HTMLSelectElement>('[data-domain-sources]');
  const connect = get<HTMLButtonElement>('[data-domain-connect]');
  let base: Domain | undefined,
    domain: Domain | undefined,
    sim: Simulation | undefined,
    context: Context = {};
  const people = get('[data-participants]');
  let run: ReturnType<typeof previewRun> | undefined;
  let generation = 0,
    ticket = 0,
    person = '',
    notice = '';
  const routes = new Map<string, { page: string; index: number | null; selected?: number[] }>();
  let recordIndex = -1;
  let hasOperations = false;
  function invalidate() {
    run?.close();
    run = sim = cache = last = undefined;
    generation++;
    ticket++;
    routes.clear();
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
    editor.refresh();
  }
  function setup() {
    options.replaceChildren();
    person = domain!.participants[0]!.id;
    get('[data-people]').hidden = domain!.participants.length < 2;
    people.replaceChildren(
      ...domain!.participants.map(({ id, name }) => {
        const button = el('button', name);
        button.dataset.person = id;
        button.onclick = () => {
          if (!preview || id === person) return;
          person = id;
          notice = '';
          cache = undefined;
          editor.refresh();
        };
        return button;
      }),
    );
    for (const { key, label, values } of domain!.options) {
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
      options.append(control);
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
    const load = providers['../../../features/' + feature + '/domain.ts'];
    if (load)
      void load().then((module) => {
        if (currentKey !== key || signal.aborted) return;
        base = module.domain;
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
  function describe() {
    if (!domain || !sim) return;
    panel.replaceChildren();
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
    if (active || action || domain.open) {
      line(
        'From the start',
        sim.start ? 'Blocked · ' + sim.start : 'Available under these conditions.',
        sim.start ? 'warning' : '',
      );
      line(sim.actor, sim.path);
      for (const [key, label] of Object.entries(domain.operations)) {
        if (!Object.hasOwn(sim.blocked, key)) continue;
        const reason = sim.blocked[key];
        line(label.name, reason ? 'Blocked · ' + reason : 'Offered in simulation', reason ? 'warning' : '');
      }
      if (sim.conflict) line('Conflict', sim.conflict, 'warning');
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
      const upstream = source.inputs?.[0];
      const seen = (upstream ? domain.sources[upstream] : source)?.seen[sim.service] ?? 'unchecked';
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
      if (links.length) {
        const group = el('div', '');
        group.className = 'pg-source-uses';
        group.append(el('small', 'Used by'));
        for (const use of links) {
          const button = el('button', (use.split ? 'Duo · ' : '') + use.name);
          button.disabled = preview;
          button.onclick = () => {
            dialog.close();
            editor.visit(use.id, use.split);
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
    get('[data-domain-desc]').textContent =
      active || domain.open
        ? 'Fictional records. Changing conditions starts a fresh run.'
        : 'Connect a table column once. Each use follows its source.';
    pick();
    dialog.showModal();
  }
  connect.onclick = () => {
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
    editor.apply(next);
  };
  fields.onchange = pick;
  sources.onchange = describe;
  trigger.onclick = show;
  get('[data-sim-details]').onclick = show;
  get('[data-domain-close]').onclick = () => dialog.close();
  get('[data-restart-sim]').onclick = restart;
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
      if (!preview || !run) return;
      const [session, actor, page, index, selected] = JSON.parse((event as CustomEvent<string>).detail);
      if (session !== generation || actor !== person || !document.layers.some((n) => n.id === page)) return;
      const previous = routes.get(person);
      if (selected != null && (!Array.isArray(selected) || !selected.every(Number.isInteger))) return;
      routes.set(person, { page, index, selected });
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
      const operation = page && entries([page]).find((e) => e.item.id === id)?.item.operation;
      if (!operation || sim.blocked[String(operation)] !== null) return;
      notice = sim.execute(String(operation), { selected, fields });
      // A cancelled default tells the canvas the operation succeeded and
      // its authored destination may now be opened.
      if (sim.accepted) event.preventDefault();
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
    trigger.hidden = !domain;
    summary.hidden = true;
    if (!domain) return view;
    const edited =
      last?.layers !== design.layers ||
      last.tables !== design.tables ||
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
    if (cache !== view || page.id !== pageId || !sim || summary.dataset.mode !== mode) {
      pageId = page.id;
      recordIndex = index;
      active = entries([page]).some((e) => !!e.item.operation);
      sim = run.screen(design, { ...page, record: String(index + 1) }, person, route?.selected);
      if (preview && route && sim.onVisit)
        sim.onVisit(entries([page]).flatMap((e) => (e.item.operation ? [String(e.item.operation)] : [])));
      if (edited && !editingLabel && hasOperations) {
        for (const board of design.layers) {
          const controls = entries([board]).filter((e) => e.item.operation);
          if (!controls.length) continue;
          const result = run.screen(design, board);
          if (result.conflict)
            findings.push({
              id: board.id,
              key: 'domain',
              path: board.label,
              message: 'Conflict · ' + result.conflict,
            });
          for (const { item } of controls) {
            const why = result.blocked[String(item.operation)];
            if (why?.startsWith('Connect '))
              findings.push({
                id: item.id,
                key: 'domain',
                path: board.label + ' / ' + item.label,
                message: why,
              });
          }
        }
      }
      ticket++;
      cache = view;
      projected =
        (active && !domain.open) || (preview && hasOperations)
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
            cache = undefined;
            editor.refresh();
          };
          return button;
        }),
      );
      summary.dataset.mode = mode;
    }
    const names = bindings(entry, design)
      .map((b) => b.field.fact)
      .filter(Boolean);
    get('[data-domain-label]').textContent = String(
      entry.item.operation || names.join(' + ') || (active ? sim.actor : 'Sources and rules'),
    );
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
    get('[data-restart-sim]').hidden = !run.changed && !notice;
    return projected ?? view;
  }
  const review = {
    capture: () => (active ? { ...context } : undefined),
    restore(saved: Context) {
      if (
        !domain ||
        !active ||
        !['design', 'today'].includes(saved.mode!) ||
        Object.keys(saved).length !== domain.options.length + 1 ||
        domain.options.some((option) => !Object.hasOwn(option.values, saved[option.key]!))
      )
        return false;
      context = { ...saved };
      for (const select of options.querySelectorAll('select'))
        select.value = saved[select.dataset.condition!]!;
      restart();
      return true;
    },
  };
  return {
    scope,
    show,
    display,
    review,
    get session() {
      return preview && hasOperations && domain
        ? {
            run: generation,
            participant: person,
            ...(domain.open ? { page: 0, projection: ticket, initials: sim?.initials } : {}),
          }
        : {};
    },
    get domain() {
      return domain;
    },
    get findings() {
      return findings;
    },
  };
}
