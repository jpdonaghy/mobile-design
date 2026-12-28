import { showJourney } from './journey-panel.ts';
import { stateBindings, stateSuggestions, updateSavedStates } from './states.ts';
import {
  caption,
  layerName,
  components,
  composable,
  fixedRailFields,
  layer,
  newForm,
  recordForm,
  newStep,
  pinned,
  type Layer,
  type Value,
} from './catalog.ts';
import { pointPanel } from './point-panel.ts';
import { withPoints } from './points.ts';
import { domainPanel } from './domain-panel.ts';
import { designLibrary } from './library.ts';
import { exercises } from './exercises.ts';
import { adaptiveStage, profileFromUrl, family, type Profile } from './viewport.ts';
import { duoStage } from './duo.ts';
import { blank, example, withDuo, type Study } from './examples.ts';
import { linkedSources, inputs, outsideSource } from './compositions.ts';
import { editInputs } from './inputs.ts';
import { componentPicker } from './picker.ts';
import { bodyPart, screenGuide, screenIndex } from './screen-guide.ts';
import { canvasTools } from './canvas.ts';
import { showFlow } from './flow.ts';
import { stateStudio, supportsState } from './studio.ts';
import { layerSearch } from './layer-search.ts';
import { inspectorPanels } from './inspector-panels.ts';
import { inspectorSections } from './inspector-sections.ts';
import { recommend } from './workspace.ts';
import { editTables } from './tables.ts';
import { setupFor, tableDraft } from './table-setup.ts';
import { designReview } from './review.ts';
import { inScope, type Cell } from './checks.ts';
import { boundField } from './time-off.ts';
import {
  accepts,
  placementProblem,
  canInsert,
  canvasDesign,
  screenSize,
  screenLimit,
  selectedScreen,
  bounds,
  duplicate,
  entries,
  History,
  initial,
  orient,
  isSplit,
  linkable,
  move,
  type Design,
  type Entry,
  bindingOptions,
  bindingTable,
  recordLinks,
  sourceOf,
  reconcile,
  isSlot,
} from './model.ts';

function mount() {
  const root = document.querySelector<HTMLElement>('[data-pg]');
  if (root) edit(root);
}

function edit(root: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  document.addEventListener('astro:before-swap', () => controller.abort(), { once: true });
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const action = (name: string) => get<HTMLButtonElement>(`[data-do="${name}"]`);
  const canvas = get('[data-playground]');
  const duo = duoStage(root, signal, choose);
  const deviceButtons = root.querySelectorAll<HTMLButtonElement>('[data-device]');
  let split = false;
  let profile: Profile = profileFromUrl();
  const responsive = adaptiveStage(root, signal, (next) => {
    profile = next;
    render();
  });
  const prefersSplit = (design?: Design) => {
    if (!design) return study === 'schedule';
    const phone = orient(design, false);
    const layout = selectedScreen(phone).duo;
    if (layout !== undefined) return !!layout && !!phone.alternate?.layers.some((p) => p.id === layout);
    return study === 'schedule' || !!phone.alternate?.layers[0]?.children?.length;
  };
  const stack = get('[data-stack]');
  const library = get('[data-library]');
  const template = get<HTMLTemplateElement>('[data-layer-template]');
  const status = get('[data-status]');
  function visit(id: string, alternate: boolean) {
    if (alternate !== split) changeDevice(alternate);
    if (find(id)) choose(id);
  }
  const domain = domainPanel(root, signal, {
    refresh: render,
    visit,
    apply(next) {
      history.change(next);
      render();
    },
  });
  const panels = inspectorPanels(root);
  const studio = stateStudio(root, signal, render, domain.review, panels.guides);
  const sections = inspectorSections(root, signal);
  const review = designReview(root, (finding) => {
    focus = '';
    if (finding.key === 'point') return points.show();
    if (finding.scenario !== undefined) return studio.repair(currentKey, history.current, finding.scenario);
    visit(finding.id, finding.split ?? split);
    if (finding.key === 'samplePoint') return domain.revealSample();
    if (finding.key === 'duo') return duoTarget.focus();
    if (finding.key === 'domain') return domain.show();
    if (finding.key === 'inputs') return perform('inputs');
    if (finding.key === 'children') return action('inside').focus();
    if (finding.key === 'source' && !action('set-up-table').hidden) return action('set-up-table').focus();
    if (finding.cell) return openTables(finding.cell.table, finding.cell);
    const form = get('[data-form="' + selected().item.type + '"]');
    const prop = form.querySelector<HTMLElement>('[data-prop="' + finding.key + '"]:not([hidden])');
    const section = prop?.closest('details');
    if (section) section.open = true;
    const field =
      prop?.querySelector<HTMLElement>('select:enabled,input:enabled,button:enabled') ??
      rows.get(finding.id)?.querySelector<HTMLElement>('[data-select]');
    field?.focus({ preventScroll: true });
    (prop ?? field)?.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
  const studyPicker = get<HTMLSelectElement>('[data-study]');
  const addScreen = get<HTMLSelectElement>('[data-new-page]');
  const nav = get('[data-screens-nav]');
  const duoTarget = get<HTMLSelectElement>('[data-duo-target]');
  const navigator = layerSearch(root, signal, () => history.current, () => tree(), (id) => {
    focus = '';
    choose(id);
    rows.get(id)?.querySelector<HTMLButtonElement>('[data-select]')?.focus({ preventScroll: true });
  });
  const search = navigator.input;
  const compare = get<HTMLSelectElement>('[data-compare]');
  const references: { label: string; scene: string }[] = JSON.parse(compare.dataset.references!);
  const workspaces = new Map<
    string,
    { history: History; saved: Layer[]; original: Design; revision?: string | null }
  >();
  let study: Study = 'time-off';
  let samples: string[][][] = [];
  let history = new History();
  studyPicker.disabled = true;
  let currentKey: string = study;
  let revision: string | null | undefined;
  let previousExample = study as Study;
  const files = designLibrary(root, signal, {
    study: () => study,
    read: () => ({ design: history.current, parts: saved, scenarios: studio.export(currentKey) }),
    example: () => switchStudy(previousExample),
    saved: (design, key) => {
      // The first save gives the draft a durable key. Keep the active
      // screen, selection, guide and undo path in this editing session.
      if (key !== currentKey) {
        studio.restore(key, studio.export(currentKey));
        workspaces.delete(currentKey);
        currentKey = key;
      }
      original = orient(design, split);
      revision = files.active?.revision;
      history.end();
      render();
    },
    load: (content, key, fileRevision, guided) => {
      const stored = workspaces.get(key);
      const reuse = key !== currentKey && stored && stored.revision === fileRevision;
      if (!reuse) {
        workspaces.set(key, {
          history: new History(content.design),
          original: content.design,
          saved: content.parts,
          revision: fileRevision,
        });
        studio.restore(key, content.scenarios);
      }
      switchStudy(content.design.layers[0]?.type === 'screen' ? 'time-off' : 'document', key, guided);
    },
  });
  const points = pointPanel(
    root,
    domain,
    files,
    () => history.current,
    (next) => {
      history.change(withPoints(history.current, next));
      render();
    },
    (point) => {
      if (split) changeDevice(false, profile);
      domain.play(point);
      focus = adding = state = '';
      step = 0;
      history.current = { ...history.current, selected: point.start.page };
      switchMode('preview');
    },
  );
  function switchStudy(next: Study, key: string = next, guided = false) {
    guiding = guided;
    history.end();
    if (
      key !== currentKey &&
      (!currentKey.includes('/') || !get('[data-file-title]').hasAttribute('data-dirty'))
    )
      workspaces.set(currentKey, { history, original, saved, revision });
    else if (key !== currentKey) workspaces.delete(currentKey);
    if (!key.includes('/')) previousExample = next;
    currentKey = key;
    navigator.clear();
    mode = 'design';
    launchModal = false;
    study = next;
    studyPicker.value = study === 'document' ? previousExample : study;
    const stored = workspaces.get(key);
    revision = stored?.revision;
    saved = stored?.saved ?? [];
    split = family(profile) === 'duo' && prefersSplit(stored?.history.current);
    original = orient(stored?.original ?? withDuo(example(study, samples), study, samples), split);
    history = stored?.history ?? new History({ ...original });
    history.current = orient(history.current, split);
    shown = focus = adding = state = '';
    step = 0;
    folded.clear();
    rows.clear();
    stack.replaceChildren();
    // pageControls owns both the cached labels and their buttons. Time Off
    // temporarily hides this navigator and uses its own fixed tabs.
    const url = new URL(location.href);
    url.searchParams.delete('preview');
    if (files.active || study === 'time-off') url.searchParams.delete('example');
    else url.searchParams.set('example', study);
    if (location.href !== url.href) window.history.replaceState(window.history.state, '', url);
    render();
  }
  function pageControls(index: number) {
    const refs = (files.active ? references : JSON.parse(studyPicker.selectedOptions[0]!.dataset.screens!)) as {
      label: string;
      scene: string;
    }[];
    const multi = study !== 'time-off';
    const title = studyPicker.selectedOptions[0]!.text;
    if (studyPicker.title !== title) studyPicker.title = title;
    get('.pg-pages').hidden = multi || split;
    nav.hidden = addScreen.hidden = !multi;
    search.hidden = !multi || (history.current.layers.length < 5 && tree().length < 24);
    if (!multi) navigator.clear();
    if (search.hidden) search.value = '';
    if (addScreen.dataset.split !== String(split)) {
      addScreen.dataset.split = String(split);
      for (const option of addScreen.options)
        if (option.value) {
          option.hidden = option.disabled = (option.value === 'split') !== split;
        }
      addScreen.options[0]!.text = split ? '＋ Layout' : '＋ Screen';
    }
    const current = history.current.layers[index]!;
    const layouts = history.current.alternate?.layers ?? [];
    duoTarget.parentElement!.hidden =
      split ||
      !multi ||
      !!selected().parents.length ||
      (!layouts.some((p) => p.children?.length) && layouts.length < 2 && current.duo === undefined);
    if (!duoTarget.parentElement!.hidden) {
      const opts = layouts.map((p) => [p.label, p.id] as const);
      if (current.duo && !layouts.some((p) => p.id === current.duo))
        opts.push(['Missing layout', String(current.duo)]);
      const stamp = JSON.stringify(opts);
      if (duoTarget.dataset.options !== stamp) {
        duoTarget.dataset.options = stamp;
        duoTarget.replaceChildren(
          new Option('Automatic', '@auto'),
          new Option('Responsive', ''),
          ...opts.map(([name, id]) => new Option(name, id)),
        );
      }
      duoTarget.value = String(current.duo ?? '@auto');
    }
    compare.parentElement!.hidden = split || !multi || !refs.length || !!selected().parents.length;
    if (multi) {
      const labels = history.current.layers.map((n) => n.label);
      if (nav.dataset.pages !== JSON.stringify(labels)) {
        nav.toggleAttribute('data-list', labels.length > 2 || labels.some((label) => label.length > 17));
        nav.dataset.pages = JSON.stringify(labels);
        nav.replaceChildren(
          ...labels.map((label, i) => {
            const b = document.createElement('button');
            b.dataset.page = String(i);
            const number = document.createElement('small');
            number.textContent = String(i + 1).padStart(2, '0');
            number.ariaHidden = 'true';
            const name = document.createElement('span');
            name.textContent = label;
            b.append(number, name);
            b.title = label;
            return b;
          }),
        );
      }
      navigator.filter();
      const source = files.active ? 'library' : study;
      if (compare.dataset.example !== source) {
        compare.dataset.example = source;
        compare.replaceChildren(
          new Option(files.active ? 'No original' : 'By screen order', ''),
          ...refs.map((r) => new Option(r.label, r.scene)),
        );
      }
      compare.value = String(history.current.layers[index]!.reference ?? '');
    }
    const scene = files.active
      ? refs.find((r) => r.scene === current.reference)?.scene ?? ''
      : String(current.reference || refs[index]?.scene || '');
    get<HTMLButtonElement>('[data-mode-set=original]').disabled = split ? study !== 'schedule' : !scene;
    return scene;
  }
  let original = initial();
  let state = '';
  const startTables = history.current.tables;
  let saved: Layer[] = [];
  const rows = new Map<string, HTMLElement>();
  const folded = new Set(['distribution', 'type-step', 'length', 'note', 'confirm', 'dates-footer']);
  let launchPage = 1;
  let focus = '',
    mode = 'design',
    launchModal = false,
    adding = '',
    shown = '',
    scale = 1,
    compact = false;
  let step = 0;
  let guiding = false;
  let contentPicker = false;
  const guide = get('[data-screen-guide]');
  const places = get('#pg-places');
  const newId = () => 'added-' + crypto.randomUUID();
  let indexed: Layer[] | undefined,
    allEntries: Entry[] = [];
  const tree = () => {
    if (indexed !== history.current.layers) {
      indexed = history.current.layers;
      allEntries = entries(indexed);
    }
    return allEntries;
  };
  const find = (id: string) => tree().find((e) => e.item.id === id)!;
  const selected = () => find(history.current.selected);
  const defaults = (n: Layer) =>
    entries(original.layers).find((e) => e.item.id === n.id)?.item ?? layer(n.type, n.id);
  const resetProps = (n: Layer) => {
    const result: Layer = { ...defaults(n), ...(n.children ? { children: n.children } : {}) };
    // Restoring presentation must preserve field bindings and valid containment.
    for (const { key, binding } of components[n.type]!.props) if (binding) result[key] = n[key];
    if (n.duo !== undefined) result.duo = n.duo;
    if ('port' in n) result.port = n.port;
    if ('reusable' in n) result.reusable = n.reusable;
    if (n.key) result.key = n.key;
    if (n.after) result.after = n.after;
    const entry = find(n.id);
    if (result.direction === 'row' && n.children?.some((c) => !accepts({ ...entry, item: result }, c)))
      result.direction = 'column';
    if (
      result.repeat &&
      (entry.parents.some((p) => p.repeat) ||
        entries(n.children ?? []).some((e) => e.item.repeat || e.item.type === 'timeline'))
    )
      result.repeat = '';
    return result;
  };
  const candidate = (type: string) => (type === 'step' ? newStep('candidate') : layer(type, 'candidate'));
  const pageOf = (e: Entry) => e.parents[0] ?? e.item;
  const stepOf = (e: Entry) => [...e.parents, e.item].find((n) => n.type === 'step');
  const clearGuide = canvasTools(
    root,
    signal,
    () => ({ design: history.current, focus, active: mode === 'design' && !adding }),
    rows,
    reposition,
    (id) => {
      focus = id;
      choose(id);
    },
  );
  const setPressed = (button: HTMLElement, on: boolean) => {
    if (button.ariaPressed !== String(on)) button.ariaPressed = String(on);
  };
  function changeDevice(next: boolean, device: Profile = next ? 'duo' : 'iphone') {
    profile = device;
    if (next === split && isSplit(history.current) === split) return render();
    history.end();
    split = next;
    navigator.clear();
    history.current = orient(history.current, next);
    original = orient(original, next);
    focus = shown = adding = state = '';
    step = 0;
    folded.clear();
    render();
  }
  function changePage(page: number) {
    navigator.clear();
    focus = '';
    step = 0;
    const target = history.current.layers[page]!;
    choose(target.type !== 'modal' ? target.id : target.children![0]!.children![0]!.id);
  }
  function choose(id: string) {
    navigator.clear();
    history.end();
    studio.show(false);
    history.current = { ...history.current, selected: id };
    adding = '';
    render();
  }
  let pickerTrigger = action('library');
  const showPicker = componentPicker(root, signal, () => {
    libraryFor();
    pickerTrigger.focus({ preventScroll: true });
  }, (type) => {
    // The Layers picker targets the screen. Offer the nearest valid parent
    // explicitly so a search never silently changes the insertion point.
    if (contentPicker) return;
    const entry = selected();
    const part = candidate(type);
    const path = [...entry.parents, entry.item];
    const start = path.findIndex((n) => n.id === adding);
    if (start < 0) return;
    const target = path.slice(start + 1)
      .findLast((n) => canInsert(history.current, find(n.id), part));
    if (!target) return;
    const add = document.createElement('button');
    add.type = 'button';
    add.textContent = 'Add ' + components[type]!.name + ' to ' + caption(target);
    add.onclick = () => insert(part, target.id);
    return add;
  });
  function libraryFor(parent?: Layer, trigger = 'library', content = false) {
    if (!parent && library.hidden) return;
    if (parent && studio.open) {
      studio.show(false);
      render();
    }
    if (parent) {
      navigator.clear();
      pickerTrigger = content ? get<HTMLButtonElement>('[data-guide-place=content]') : action(trigger);
    }
    contentPicker = content;
    adding = parent?.id ?? '';
    library.hidden = !parent;
    stack.hidden = !!parent;
    get('[data-left-title]').textContent = content ? 'Add content' : parent ? 'Add to ' + caption(parent).toLowerCase() : 'Layers';
    action('library').ariaExpanded = String(!!parent);
    action('library').ariaLabel = parent ? 'Back to layers' : 'Add component';
    if (!parent) return showPicker(false);
    const dest = find(parent.id);
    for (const btn of library.querySelectorAll<HTMLButtonElement>('[data-add]')) {
      const part = candidate(btn.dataset.add!);
      const reason = content && !bodyPart(part)
        ? 'Use the numbered place for this component in Screen guide.'
        : placementProblem(dest, part);
      btn.hidden = !!reason;
      btn.disabled = !canInsert(history.current, dest, part);
      btn.title = reason || (btn.disabled ? 'This screen has reached its layer limit.' : '');
    }
    get('[data-fields]').hidden = parent.type !== 'step' || pageOf(dest).adapter !== 'absence';
    for (const btn of library.querySelectorAll<HTMLButtonElement>('[data-field]')) {
      btn.hidden = false;
      btn.disabled = !canInsert(history.current, dest, boundField(btn.dataset.field!, 'candidate'));
      btn.title = btn.disabled ? 'Already in the request or at the layer limit' : '';
    }
    const links = get('[data-linked-shelf]');
    const linkHeading = document.createElement('span');
    linkHeading.className = 'pg-library-label';
    linkHeading.textContent = 'Linked compositions';
    links.replaceChildren(linkHeading);
    if (canInsert(history.current, dest, candidate('instance'))) {
      const row = get<HTMLTemplateElement>('[data-link-template]').content.querySelector('button')!;
      for (const original of linkedSources(history.current, dest)) {
        const button = row.cloneNode(true) as HTMLButtonElement;
        button.dataset.linkOriginal = original.item.id;
        button.querySelector('strong')!.textContent = original.item.label;
        const count = inputs(history.current, original.item).filter((p) => p.item.port).length;
        button.querySelector('small')!.textContent =
          pageOf(original).label + ' · ' + count + (count === 1 ? ' input' : ' inputs');
        links.append(button);
      }
    }
    links.hidden = links.childElementCount === 1;
    const shelf = get('[data-saved]');
    shelf.replaceChildren();
    const heading = document.createElement('span');
    heading.className = 'pg-library-label';
    heading.textContent = 'Saved copies';
    shelf.append(heading);
    saved.forEach((part, index) => {
      if ((content && !bodyPart(part)) || !canInsert(history.current, dest, part)) return;
      const button = document.createElement('button');
      button.className = 'pg-row';
      button.dataset.savedIndex = String(index);
      button.textContent = part.label;
      shelf.append(button);
    });
    shelf.hidden = shelf.childElementCount === 1;
    showPicker(true);
  }

  function renderGuide(page: Layer, current: Entry) {
    guide.hidden = page.type !== 'board' || !!focus || mode !== 'design' || studio.open || studio.comparing;
    places.hidden = !guiding;
    action('guide').ariaExpanded = String(guiding);
    if (guide.hidden) return;
    get('[data-do=guide] span').textContent = guiding ? 'Hide' : 'By numbers';
    if (!guiding) return;
    const targets: Record<string, unknown> = { screen: page.id };
    const direct = current.parents[1] ?? current.item;
    const next = get<HTMLButtonElement>('[data-guide-next]');
    next.hidden = true;
    next.onclick = null;
    const slots = screenGuide(history.current, find(page.id));
    for (const slot of slots) {
      const b = get<HTMLButtonElement>('[data-guide-place=' + slot.id + ']');
      const filled = !!slot.existing;
      const add = !slot.part || !filled;
      const issue = entries(slot.members).map(({ item }) => review.firstIssue(item.id)).find(Boolean);
      const detail = slot.disabled ? 'Layer limit' : slot.detail;
      if (issue && (next.hidden || slot.members.includes(direct))) {
        next.hidden = false;
        next.textContent = slot.number + ' · ' + components[find(issue.id).item.type]!.name + ' · ' + issue.message;
        next.onclick = () => review.visit(issue);
      }
      b.disabled = slot.disabled;
      b.querySelector('small')!.textContent = detail;
      b.toggleAttribute('data-filled', filled);
      b.toggleAttribute('data-problem', !!issue);
      b.toggleAttribute('data-active', slot.members.includes(direct));
      b.querySelector('svg')!.toggleAttribute('hidden', !add);
      const instruction = slot.disabled || slot.inline || (!slot.part && !filled)
        ? detail : !slot.part ? 'Add content · ' + detail : (add ? 'Add ' : 'Edit ') + detail;
      b.ariaLabel = slot.number + ' ' + slot.label + ' · ' + instruction;
      if (add && !slot.disabled) targets[slot.id] = {
        number: slot.number,
        label: slot.inline ? slot.detail : filled ? 'Add content' : slot.label,
        tall: !slot.part && !filled,
      };
    }
    const help = places.querySelector('p')!;
    help.hidden = !next.hidden;
    help.textContent = slots.some((s) => s.id === 'content' && s.existing)
      ? 'Select a list and use Build a flow to open details. Choose Content to add more.'
      : 'Choose a number here or on the canvas. For lists and forms, use Build a flow in the inspector.';
    return targets;
  }

  function usePlace(place: string) {
    if (!guiding || guide.hidden || mode !== 'design') return;
    const page = pageOf(selected());
    const slot = screenGuide(history.current, find(page.id)).find((p) => p.id === place);
    if (!slot || slot.disabled) return;
    if (!slot.part) return libraryFor(page, 'library', true);
    if (slot.existing) return choose(slot.existing.id);
    if (slot.inline) {
      choose(slot.inline.id);
      return update('pin', true);
    }
    insert(slot.part, page.id, screenIndex(page, slot.part));
  }

  function renderTree(top: Layer, current: Entry) {
    const active = current.item.id;
    const path = new Set(current.parents.map((n) => n.id));
    current.parents.forEach((p) => folded.delete(p.id));
    const byId = new Map(tree().map((e) => [e.item.id, e]));
    const visible = entries([top]).filter((e) => !e.parents.some((p) => folded.has(p.id)));
    const visibleIds = new Set(visible.map((e) => e.item.id));
    for (const [id, row] of rows)
      if (!visibleIds.has(id)) {
        row.remove();
        rows.delete(id);
      }
    visible.forEach(({ item, parents }, i) => {
      let branch = rows.get(item.id);
      if (!branch) {
        branch = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
        branch.dataset.node = item.id;
        const row = branch.querySelector<HTMLButtonElement>('.pg-row')!;
        row.dataset.select = item.id;
        row.querySelector('path')!.setAttribute('d', components[item.type]!.icon);
        rows.set(item.id, branch);
      }
      if (stack.children[i] !== branch) stack.insertBefore(branch, stack.children[i] ?? null);
      branch.style.setProperty('--depth', String(parents.length));
      const fold = branch.querySelector<HTMLButtonElement>('.pg-fold')!;
      fold.hidden = !item.children?.length;
      fold.ariaExpanded = String(!folded.has(item.id));
      fold.ariaLabel = (folded.has(item.id) ? 'Expand ' : 'Collapse ') + layerName(item);
      const row = branch.querySelector<HTMLButtonElement>('.pg-row')!;
      setPressed(row, item.id === active);
      row.toggleAttribute(
        'data-movable',
        !!parents.length && !isSlot(item) && !pinned(item) && item.id !== focus,
      );
      branch.toggleAttribute('data-path', path.has(item.id));
      const title = row.querySelector('strong')!,
        subtitle = row.querySelector('small')!;
      const name = caption(item);
      const summary = item.type === 'step' || composable(item) ? item.label : name;
      const hint =
        item.type === 'step' || composable(item)
          ? name
          : item.type === 'shape'
            ? item.shape
            : item.column
              ? sourceOf(byId.get(item.id)!, history.current.tables)?.fields.find((f) => f.id === item.column)
                  ?.name
              : item.type === 'timeline'
                ? sourceOf(byId.get(item.id)!, history.current.tables)?.name
                : item.label;
      if (title.textContent !== summary) title.textContent = summary;
      const detail = hint === summary ? '' : String(hint ?? '');
      if (subtitle.textContent !== detail) subtitle.textContent = detail;
      const condition =
        item.showWith &&
        sourceOf(byId.get(item.id)!, history.current.tables)?.fields.find((f) => f.id === item.showWith)
          ?.name;
      const rule = item.operationError || item.whenChosen === 'refused'
        ? 'Shown after the service refuses an operation'
        : item.whenChosen === 'ready'
        ? 'Shown before an operation is refused'
        : item.whenChosen === 'some'
        ? 'Shown with a selection'
        : item.whenChosen === 'empty'
        ? 'Shown when no choices are available'
        : item.showIf
        ? 'Shown when ' + (byId.get(String(item.showIf))?.item.label || 'an answer') +
          (item.equals ? ' equals ' + item.equals : ' has a value')
        : item.multipleFrom
        ? 'Shown for multiple selections'
        : item.whenListsEmpty
        ? 'Shown when the other collections in this group are empty'
        : condition
          ? 'Shown when ' + condition + ' has a value'
          : item.operation && domain.sampleBlock(String(item.operation));
      row.toggleAttribute('data-conditional', !!rule);
      const titleText = [summary, detail, rule]
        .filter(Boolean)
        .join(' · ');
      if (row.title !== titleText) row.title = titleText;
    });
    const first = get('[data-first]');
    first.hidden = (!guide.hidden && guiding) || !!top.children?.some((part) => !pinned(part)) || !!focus || !components[top.type]!.accepts;
    if (!first.hidden) {
      const target = byId.get(top.id)!;
      let count = 0;
      for (const button of first.querySelectorAll<HTMLButtonElement>('[data-first-add]')) {
        button.hidden = count === 3 || !canInsert(history.current, target, candidate(button.dataset.firstAdd!));
        if (!button.hidden) count++;
      }
      first.hidden = !count;
    }
    const branch = rows.get(active);
    if (!branch || stack.hidden) return;
    // Make room for the children of the expanded branch. Keep the list
    // steady while editing properties or moving within the visible range.
    const reveal =
      shown !== active && !folded.has(active) ? Math.min(4, current.item.children?.length ?? 0) : 0;
    const bottom = branch.offsetTop + branch.offsetHeight * (reveal + 1);
    if (branch.offsetTop < stack.scrollTop || bottom > stack.scrollTop + stack.clientHeight)
      stack.scrollTop = branch.offsetTop - (stack.clientHeight - branch.offsetHeight) / 2;
  }

  // The starter imports its sample rows exactly once. A blank document
  // never sees them, even when the Flutter view is remounted for Original.
  async function receiveSamples() {
    if (!canvas.dataset.samples) return;
    observer.disconnect();
    samples = JSON.parse(canvas.dataset.samples);
    original = withDuo(initial(samples), study, samples);
    studyPicker.disabled = false;
    for (const b of deviceButtons) b.disabled = false;
    for (const d of [history.current, ...history.past, ...history.future]) {
      if (d.tables === startTables) d.tables = original.tables;
      d.alternate ??= original.alternate;
    }
    const exampleKey = new URLSearchParams(location.search).get('example');
    split = false;
    if (exampleKey && Object.hasOwn(exercises, exampleKey)) switchStudy(exampleKey as Study);
    else if (
      exampleKey === 'schedule' ||
      exampleKey === 'timecard' ||
      exampleKey === 'clock' ||
      exampleKey === 'pay'
    )
      switchStudy(exampleKey);
    else render();
    await files.start(references);
    await points.openLink();
    root.ariaBusy = 'false';
  }
  const observer = new MutationObserver(receiveSamples);
  observer.observe(canvas, { attributes: true, attributeFilter: ['data-samples'] });
  signal.addEventListener('abort', () => observer.disconnect());

  // A binding can reveal controls above the field. Keep the edited select
  // under the pointer and leave its sample above the Inspector footer.
  function applyBinding(select: HTMLSelectElement, value: string) {
    const prop = select.closest<HTMLElement>('[data-prop]')!;
    const scroller = get('[data-inspector]');
    const top = select.getBoundingClientRect().top;
    update(prop.dataset.prop!, value);
    if (root.querySelector('dialog[open]') || !select.getClientRects().length) return;
    const bounds = scroller.getBoundingClientRect();
    const row = prop.getBoundingClientRect();
    const offset = select.getBoundingClientRect().top - top;
    scroller.scrollTop += Math.min(
      row.top - bounds.top - 12,
      Math.max(offset, row.bottom - bounds.bottom + 18),
    );
    select.focus({ preventScroll: true });
  }

  function linkSelect(select: HTMLSelectElement, entry: Entry, key: string) {
    const kind = select.dataset.bind!;
    const choices = bindingOptions(entry, kind, history.current, key);
    const table = bindingTable(entry, kind, history.current, key);
    const prop = select.closest<HTMLElement>('[data-prop]')!;
    const suggestion = recommend(entry, key, choices, history.current);
    const field = table?.fields.find((f) => f.id === (suggestion?.id ?? entry.item[key]));
    const examples: string[] = [];
    const linked = field && table && recordLinks(tree(), table).get(field.id);
    if (linked) {
      examples.push('Record link', history.current.tables.find((t) => t.id === linked)?.name ?? 'Missing table');
    } else if (field && table) {
      const shown = domain.sampleTables?.find((t) => t.id === table.id) ?? table;
      for (const row of shown.rows) {
        const value = row[field.id]?.trim();
        if (value) examples.push(value);
        if (examples.length === 2) break;
      }
    }
    const previous = prop.querySelector<HTMLButtonElement>('[data-suggest]');
    if (suggestion) {
      const button = previous ?? document.createElement('button');
      const destination =
        kind === 'destination' && history.current.layers.find((n) => n.id === suggestion.id);
      const steps =
        destination && destination.type === 'modal' && destination.children?.[0]?.children?.length;
      const context = destination
        ? steps
          ? `Form · ${steps} ${steps === 1 ? 'step' : 'steps'}`
          : components[destination.type]!.name
        : [table?.name, examples[0] ?? field?.type].filter(Boolean).join(' · ');
      const label = document.createElement('span');
      const detail = document.createElement('small');
      label.textContent = 'Use ' + suggestion.name;
      if (table && field) {
        const source = document.createElement('span');
        source.textContent = table.name;
        const value = document.createElement('span');
        value.textContent = examples[0] ?? field.type;
        if (context.length > 26) {
          detail.dataset.stacked = '';
          detail.append(source, value);
        } else detail.append(source, ' · ', value);
      } else detail.textContent = context;
      button.replaceChildren(label, detail);
      button.dataset.suggest = suggestion.id;
      button.ariaLabel = label.textContent;
      button.ariaDescription = context;
      button.title = [label.textContent, context].filter(Boolean).join(' · ');
      button.onclick = () => applyBinding(select, suggestion.id);
      if (!previous) prop.append(button);
    } else previous?.remove();
    const sample = select.parentElement!.querySelector<HTMLElement>('[data-sample]');
    if (sample) {
      sample.hidden = !field || !!suggestion;
      sample.textContent = field && !suggestion ? [field.type, ...examples].join(' · ') : '';
      const hint = prop.querySelector<HTMLElement>('[data-default-help]');
      if (hint) hint.hidden = !table || !!entry.item.adapter;
    }
    const prompt = select.dataset.placeholder!;
    const options = [{ id: '', name: prompt }, ...choices];
    const signature = JSON.stringify(options);
    if (select.dataset.options !== signature) {
      select.replaceChildren(...options.map((o) => new Option(o.name, o.id)));
      select.dataset.options = signature;
    }
    select.value = String(entry.item[key] ?? '');
    select.disabled = choices.length === 0;
    if (select.disabled && table && ['maxChars', 'limitFrom'].includes(key)) {
      select.options[0]!.textContent = 'Add a number field in ' + table.name;
    } else if (select.disabled)
      select.options[0]!.textContent =
        kind === 'answer' || kind === 'condition'
          ? 'Add a form field'
          : kind === 'template'
            ? 'Add a card'
            : kind === 'input'
              ? 'Name an input on the original'
              : kind === 'next-state'
                ? 'Add a state'
                : kind === 'rail'
                  ? 'Add a date rail'
                  : kind === 'segments'
                    ? 'Add a segmented control'
                    : kind === 'under' || kind === 'destination'
                      ? 'Add a screen'
                      : kind === 'record' && table
                        ? 'Add rows in Data'
                        : kind === 'table'
                          ? 'Create a table in Data'
                          : kind === 'range'
                            ? 'No range picker'
                            : !table
                              ? 'Choose a table first'
                              : 'No matching fields';
  }

  function inspector(entry: Entry, guide: HTMLElement, form: HTMLElement) {
    const { item, parents, index } = entry;
    const parent = parents.at(-1);
    const block = components[item.type]!;
    const movable = parent && !pinned(item) && item.id !== focus;
    const removablePage = !parent && study !== 'time-off' && history.current.layers.length > 1;
    get('[data-layer-actions]').hidden = !movable && !removablePage;
    if (removablePage) {
      for (const name of ['up', 'down', 'copy']) action(name).hidden = true;
      action('remove').disabled = false;
    }
    if (movable) {
      const { first, end } = bounds(parent);
      for (const name of ['up', 'down', 'copy']) action(name).hidden = isSlot(item);
      action('up').disabled = index <= first;
      action('down').disabled = index >= end - 1 || parent.children![index + 1]?.type === 'page-footer';
      action('copy').disabled = !canInsert(history.current, find(parent.id), item);
      action('remove').disabled =
        (parent.type === 'page-footer' && parent.children!.length === 1) ||
        (parent.type === 'steps' && parent.children!.length <= (pageOf(entry).adapter ? 3 : 1));
    }
    action('revert').disabled = JSON.stringify(item) === JSON.stringify(resetProps(item));
    action('parent').hidden = !parent || item.id === focus;
    if (parent) action('parent').textContent = '‹ ' + layerName(parent);
    get('[data-type]').textContent =
      item.type === 'modal' && item.children?.[0]?.children?.length === 1 ? 'Record form' : block.name;
    const launch = action('launch');
    const destination =
      study === 'time-off' ? 1 : history.current.layers.findIndex((n) => n.id === item.target);
    launch.hidden = destination < 0 || item.type !== 'action-row' || item.action !== 'open';
    if (!launch.hidden) launch.textContent = 'Preview · ' + history.current.layers[destination]!.label;
    get('[data-container]').hidden =
      !block.accepts || (item.type === 'timeline-entry' && item.children!.length === 4);
    get('[data-composition]').hidden = !composable(item);
    const linked = item.type === 'instance';
    const original = linked ? find(String(item.template))?.item : item;
    const ports = original && linkable(original) ? inputs(history.current, original) : [];
    const count = ports.filter((p) => p.item.port).length;
    const setup = action('inputs');
    setup.hidden = !ports.length;
    action('inside').hidden =
      linked &&
      !!original &&
      !ports.some((p) => p.item.port && !item.children!.some((n) => n.input === p.item.id));
    get('[data-do=inputs] span').textContent =
      linked && count
        ? 'Connect inputs · ' + count
        : linked
          ? 'Set up original inputs'
          : count
            ? 'Edit inputs · ' + count
            : 'Set up inputs';
    const uses = get<HTMLDetailsElement>('[data-instance-uses]');
    const instances = linkable(item) ? tree().filter((e) => e.item.template === item.id) : [];
    uses.hidden = !instances.length;
    if (shown !== item.id) uses.open = false;
    if (instances.length) {
      uses.querySelector('summary')!.textContent =
        'Used in ' + instances.length + (instances.length === 1 ? ' place' : ' places');
      uses.querySelector('div')!.replaceChildren(
        ...instances.map((e) => {
          const jump = document.createElement('button');
          jump.dataset.jumpInstance = e.item.id;
          jump.textContent = pageOf(e).label + ' · ' + e.item.label;
          return jump;
        }),
      );
    }
    const source = action('source');
    source.hidden = item.type !== 'instance' || !item.template;
    if (!source.hidden) source.textContent = 'Edit original · ' + find(String(item.template)).item.label;
    const inside = action('inside');
    inside.hidden ||= get('[data-container]').hidden;
    inside.ariaLabel =
      item.type === 'steps'
        ? 'Add a step'
        : item.type === 'timeline'
          ? item.children!.length
            ? 'Edit entry'
            : 'Add an entry'
          : linked
            ? 'Add override'
            : 'Add to ' + caption(item).toLowerCase();
    action('focus').hidden = split || item.type === 'action-stack';
    action('focus').ariaLabel = focus === item.id ? 'Show screen' : 'Isolate';
    action('focus').setAttribute('aria-pressed', String(focus === item.id));
    inside.dataset.hint = inside.ariaLabel;
    get('[data-do=inside] span').textContent =
      item.type === 'timeline' && item.children?.length ? 'Edit entry' : linked ? 'Override' : 'Add';
    action('inside').disabled =
      screenSize(entry) >= screenLimit ||
      (item.type === 'steps' && !canInsert(history.current, entry, newStep('candidate'))) ||
      !!(
        (split || ['activity-list', 'action-stack'].includes(item.type)) &&
        block.accepts &&
        !block.accepts.some((type) => canInsert(history.current, entry, candidate(type)))
      );
    if (inside.disabled && split) inside.hidden = true;
    const table =
      history.current.tables.find((t) => t.id === item.sumSource) ?? sourceOf(entry, history.current.tables);
    const inherited = parents.some((n) => n.repeat);
    const rowData = inherited || !!table;
    const collection = [...parents, item].findLast((part) => part.type === 'collection');
    const sample = collection && domain.sampleTables?.find((t) => t.id === collection.source);
    const notice = get('[data-no-sample-rows]');
    notice.hidden = !sample || !collection || sample.rows.some((row) => inScope(collection, row));
    if (!notice.hidden) notice.querySelector('div')!.textContent =
      'No rows match “' + collection!.label + '” in this sample.';
    const inForm = pageOf(entry).type === 'modal';
    const writes = item.type === 'button' && item.action === 'submit' && pageOf(entry).adapter === 'absence';
    const hasData =
      rowData ||
      'sumSource' in item ||
      'record' in item ||
      isSlot(item) ||
      item.type === 'layout' ||
      item.type === 'select-field' ||
      item.type === 'timeline' ||
      writes;
    get('[data-count]').textContent = String(history.current.tables.length);
    get('[data-do=edit-table] span').textContent = table
      ? table.name + ' · ' + table.rows.length + (table.rows.length === 1 ? ' row' : ' rows')
      : 'Manage tables';
    get('[data-do=edit-table] em').textContent = table ? 'Edit' : 'Open';
    const page = pageOf(entry);
    action('journey').hidden = !!focus || split || !['board', 'full-page'].includes(page.type);
    get('[data-do=journey] em').textContent = collection?.source && !collection.target && collection.interaction === 'none'
      ? 'Open details' : page.source ? 'Forms & actions' : 'Lists & forms';
    const dataSetup = setupFor(history.current, entry);
    action('set-up-table').hidden = !dataSetup;
    if (dataSetup) {
      get('[data-do=set-up-table] span').textContent = 'Set up ' + dataSetup.toLowerCase();
      get('[data-do=set-up-table] small').textContent = item.type === 'collection'
        ? 'Enter records for a searchable list. Use Build a flow to add details.'
        : item.type === 'timeline'
        ? 'Add a table with Date, Title and Subtitle. Entries on the same date share a day.'
        : 'Add a table with Caption, From and Through. A timeline can follow the selected dates.';
    }
    if (item.type === 'timeline' && item.children!.length) action('inside').disabled = false;
    const statePicker = guide.querySelector<HTMLSelectElement>('[data-state-preview]');
    if (statePicker) {
      for (const opt of statePicker.options) opt.hidden = !supportsState(item, opt.value);
      statePicker.parentElement!.hidden =
        split || ![...statePicker.options].some((o) => o.value && !o.hidden);
      statePicker.value = state;
    }
    if (shown !== item.id) {
      get('[data-saved-note]').textContent = '';
      get('[data-inspector]').scrollTop = 0;
    }
    const canWeight =
      item.repeat &&
      item.direction === 'row' &&
      (!item.children?.length || (item.children.length === 1 && item.children[0]!.type === 'shape'));
    const stateFields = stateBindings(entry, history.current);
    for (const prop of form.querySelectorAll<HTMLElement>('[data-prop]')) {
      const key = prop.dataset.prop!;
      // Show new controls on older files without writing a default on open.
      const setting = item[key] ?? block.props.find((p) => p.key === key)?.initial ?? '';
      prop.hidden =
        (key === 'availableTo' && (!history.current.roles?.length || (item.type === 'button' && inForm))) ||
        (['button', 'modal'].includes(item.type) && ['where', 'andWhere'].includes(key) &&
          !item[key] && (!bindingTable(entry, 'current-field', history.current, key) ||
            (key === 'andWhere' && !item.where))) ||
        (key === 'record' && domain.sampleRecord?.page === item.id) ||
        (key === 'underStatus' && item.children?.some((n) => n.type === 'top-nav') === true) ||
        (key === 'reusable' && !linkable(item)) ||
        (item.type === 'argument' && !!item.column && ['answer', 'value'].includes(key)) ||
        (key === 'filterTarget' && !item.filter) ||
        (key === 'toolTarget' && !item.tool) ||
        (key === 'matches' && !item.where) ||
        (key === 'andMatches' && !item.andWhere) ||
        (key === 'whenListsEmpty' &&
          !item.whenListsEmpty && !parent?.children?.some((n) => n.type === 'collection')) ||
        (key === 'descending' && !item.sortBy) ||
        (item.type === 'modal' && key === 'source' && !!item.adapter) ||
        (key === 'writeMode' && (!item.source || !!item.adapter)) ||
        (item.type === 'modal' && (
          (key === 'parentSource' && !item.parentSource && (!item.source || !!item.adapter || item.writeMode !== 'create')) ||
          (['relation', 'parentKey', 'parentProperty'].includes(key) && !item.parentSource) ||
          (key === 'parentValue' && !item.parentProperty))) ||
        (item.type === 'modal' && ['titleColumn', 'subtitleColumn'].includes(key) &&
          (!item.source || !!item.adapter || (item.writeMode === 'create' && !item.parentSource))) ||
        (item.type === 'question' && key === 'writeField' && !pageOf(entry).source) ||
        (item.type === 'collection' &&
          ((key === 'choiceCount' && item.interaction !== 'selected') ||
            (key === 'listHeading' && item.presentation === 'names') ||
            (['target', 'beside'].includes(key) && item.interaction !== 'open') ||
            (['limitFrom', 'instructions', 'singleHint', 'countLabel', 'hiddenLabel', 'limitLabel'].includes(
              key,
            ) &&
              item.interaction !== 'multiple') ||
            (['failure', 'limitFrom', 'emptyDetail', 'otherDetail'].includes(key) && !pageOf(entry).source) ||
            (['singleHint', 'limitLabel'].includes(key) && !item.limitFrom) ||
            (key === 'relation' && !pageOf(entry).source) ||
            (['parentKey', 'singleMatch'].includes(key) && !item.relation))) ||
        (item.type === 'filters' &&
          ((key === 'allLabel' && (!item.facet || !!item.segmented)) ||
            (key === 'segmented' && !item.facet) ||
            ([
              'calendarAnchor',
              'calendarTitle',
              'calendarWork',
              'markedLabel',
              'anchorLabel',
              'availableLabel',
            ].includes(key) &&
              !item.calendarDate) ||
            (['refineBy', 'firstGroup'].includes(key) && (!item.segmented || !item.facet)) ||
            (key === 'refineLabel' && (!item.segmented || !item.refineBy)) ||
            (['label', 'searchField'].includes(key) && !item.searchable))) ||
        (item.type === 'rollup' && key === 'unitCost' && !item.factorTable) ||
        (item.type === 'record-action' &&
          ((['setValue', 'property'].includes(key) && !['set', 'exclusive'].includes(String(item.effect))) ||
            (key === 'otherValue' && item.effect !== 'exclusive') ||
            (key === 'messageField' && item.effect !== 'notice') ||
            (key === 'reviewQueue' && !item.reviewQueue && (item.effect !== 'set' || item.scope !== 'row' ||
              !bindingOptions(entry, 'queue', history.current).length)) ||
            (key === 'approvalAction' && (!item.reviewQueue || !item.checkOverlap)) ||
            (key === 'undoable' && item.effect === 'notice') ||
            (key === 'minRows' && !item.countTable) ||
            (key === 'ceiling' && !item.limitField) ||
            (key === 'blocked' &&
              !item.limitField &&
              !item.countTable &&
              !item.checkOverlap &&
              item.pair === 'none') ||
            (['dayField', 'startField', 'endField', 'statusField', 'reserved', 'overlapGroup', 'overlapLabel'].includes(key) &&
              !item.checkOverlap) ||
            (key.startsWith('pair') &&
              (item.effect !== 'set' ||
                item.scope !== 'row' ||
                (key !== 'pair' && item.pair === 'none'))))) ||
        (key === 'port' && !parents.some((p) => p.type === 'card' || p.type === 'layout')) ||
        (key === 'elevation' &&
          item.type === 'instance' &&
          find(String(item.template))?.item.type !== 'card') ||
        (key === 'equals' && !item.showIf) ||
        (key === 'showIf' &&
          item.type === 'step' &&
          (index === 0 || index === parent!.children!.length - 1)) ||
        (key === 'bind' && study !== 'time-off') ||
        (item.type === 'definition-row' && key === 'answer' && (!!item.column || item.bind !== 'literal')) ||
        (item.type === 'question' &&
          ((['multiline', 'maxChars'].includes(key) && item.kind !== 'text') ||
            (['minimum', 'maximum', 'format'].includes(key) && item.kind !== 'number') ||
            (['source', 'option'].includes(key) && item.kind !== 'select') ||
            (key === 'options' && !['choices', 'attachment'].includes(String(item.kind))) ||
            (key === 'prompt' && (item.kind === 'choices' || item.kind === 'time')))) ||
        (item.type === 'transition' &&
          ((key === 'delay' && item.timing !== 'after') ||
            (key === 'moment' && item.timing !== 'planned'))) ||
        (item.type === 'badge' &&
          ['positiveMatch', 'negativeMatch'].includes(key) &&
          (!item.column || !!item.follow)) ||
        (item.type === 'milestones' && key === 'stopColumn' && item.layout !== 'segments') ||
        (item.type === 'milestones' && key === 'upcoming' && (item.layout === 'segments' || !!item.stepColumn)) ||
        (item.type === 'milestones' &&
          key === 'completed' &&
          (!!item.stepColumn || (item.layout !== 'segments' && !!item.upcoming))) ||
        (item.type === 'week-strip' &&
          ((key === 'markLabel' && !item.markedDate) ||
            (['optionDate', 'optionsLabel'].includes(key) && !item.optionTable) ||
            (key === 'otherLabel' && !item.optionTable && !item.otherDate) ||
            (key === 'changeLabel' && item.highlight === 'none'))) ||
        (item.type === 'badge' && item.follow && ['tone', 'label', 'column'].includes(key)) ||
        (item.type === 'big-value' &&
          ((['fromHour', 'toHour', 'subtract'].includes(key) && item.metric !== 'difference') ||
            (key === 'seconds' && item.metric !== 'elapsed'))) ||
        (item.type === 'milestone' && ['offset', 'duration'].includes(key) && !item.clock) ||
        (item.type === 'quick-link' &&
          ((key === 'count' && !!item.column) ||
            (!item.source && ['where', 'matches', 'countRows', 'manyTarget'].includes(key)) ||
            (!!item.source && ['count', 'column'].includes(key)))) ||
        (['sheet-header', 'full-page'].includes(item.type) && key === 'sub' && !!item.subtitleColumn) ||
        (key === 'appendLength' && (!item.clock || !item.duration)) ||
        (key === 'threshold' && !['duration', 'end'].includes(String(item.when))) ||
        (split && key === 'hideFlagged') ||
        (item.type === 'banner' &&
          ((key === 'operationError' && parent?.type !== 'full-page' && !item.operationError) ||
            (item.operationError && ['titleColumn', 'message', 'column', 'toneColumn', 'showWith'].includes(key)) ||
            (!item.operationError && ((key === 'message' && !!item.column) || (key === 'label' && !!item.titleColumn))))) ||
        (item.type === 'event-step' && key === 'status' && !!item.column) ||
        (item.type === 'fact' && key === 'value' && !!item.column) ||
        (['sumDate', 'sumStart', 'sumEnd', 'portion'].includes(key) && !item.sumSource) ||
        (key === 'amount' && !!item.sumSource) ||
        (key === 'railStatus' && !item.rail) ||
        (['dateFrom', 'dateTo', 'record', 'caption', 'badgeColumn'].includes(key) &&
          !item.source &&
          item.type !== 'sheet-header') ||
        (key === 'height' && item.type !== 'sheet') ||
        (item.type === 'sequence-rail' &&
          ((fixedRailFields.includes(key) && !!item.source) ||
            (key === 'pin' && !item.pin && parent?.type !== 'board'))) ||
        (item.type === 'timeline' &&
          ((['filterMode', 'alternate'].includes(key) && !item.segments) ||
            (key === 'flagValue' && !item.flag))) ||
        (item.type === 'entry-value' && ['until', 'otherwise'].includes(key) && item.format !== 'duration') ||
        (item.type === 'text' &&
          ((key === 'format' && !item.column && item.format === 'plain') ||
            (key === 'quote' && (!item.column || item.format !== 'plain')) ||
            (key === 'prefix' && (!item.column || item.format !== 'clock')) ||
            (key === 'until' && (!item.column || !['span', 'duration'].includes(String(item.format)))) ||
            (['fallback', 'mutedFallback'].includes(key) && !item.column))) ||
        (item.type === 'sheet-actions' &&
          ((key === 'counter' && item.behavior !== 'confirm') ||
            (key === 'clearField' && item.behavior !== 'save') ||
            (['copyFrom', 'copyTo', 'clock', 'toast'].includes(key) && !item.secondary))) ||
        (item.type === 'action-row' &&
          ((key === 'settled' && !!item.settledField) ||
            (key === 'settledField' && !rowData) ||
            (['settledField', 'settled', 'doneTitle', 'doneSub', 'undoLabel'].includes(key) &&
              item.action !== 'confirm') ||
            (key === 'suffix' && !item.sumSource) ||
            (key === 'target' && (item.action === 'none' || study === 'time-off')))) ||
        (item.type === 'timeline-entry' &&
          ['target', 'alternateTarget', 'requires', 'hideUnavailable'].includes(key) &&
          !item.tappable) ||
        (key === 'hideUnavailable' && !item.requires) ||
        (key === 'weight' && !canWeight) ||
        (key === 'gap' && !!item.weight && !!canWeight) ||
        (key === 'hug' && parent?.direction !== 'row') ||
        (key === 'repeat' &&
          (parents.some((p) => p.type === 'collection') ||
            entries(item.children ?? []).some((e) => e.item.type === 'collection') ||
            inherited ||
            entries(item.children ?? []).some((e) => e.item.repeat || e.item.type === 'timeline'))) ||
        (key === 'alignTop' && item.direction !== 'row') ||
        (key === 'scope' && item.type === 'layout' && !item.repeat) ||
        (['termColumn', 'column'].includes(key) && !rowData && !isSlot(item)) ||
        (key === 'label' && !!item.termColumn) ||
        (['value', 'bind'].includes(key) && item.type === 'definition-row' && !!item.column) ||
        (key === 'label' &&
          !!item.column &&
          ['text', 'badge', 'section-header', 'alert'].includes(item.type)) ||
        (key === 'value' && !!item.column && item.type === 'progress-ring') ||
        (key === 'suffix' && item.type === 'text' && !item.column) ||
        (['suffix', 'detailLabel'].includes(key) && item.type === 'select-field' && !item.detail) ||
        (key === 'matchTone' && !item.match) ||
        (item.type === 'button' &&
          ((['supporting', 'leading'].includes(key) && item.variant !== 'row') ||
            (['icon', 'size', 'full'].includes(key) && item.variant === 'row') ||
            (['placement', 'whenChosen', 'manyLabel'].includes(key) && pageOf(entry).type !== 'full-page') ||
            (key === 'manyLabel' && item.whenChosen !== 'some') ||
            (!!item.operation && key === 'navigation') ||
            (key === 'action' && !inForm) ||
            (key === 'navigation' && (inForm || study === 'time-off')) ||
            (key === 'target' && !item.operation && !inForm && item.navigation !== 'open') ||
            (key === 'guard' && (!inForm || !['next', 'submit'].includes(String(item.action)))) ||
            (key === 'target' && (study === 'time-off' || (inForm && item.action !== 'submit'))) ||
            ((key === 'source' || key.startsWith('write') || key === 'statusLabel') && !writes) ||
            (key === 'statusLabel' && !item.writeStatus))) ||
        (key === 'value' && item.type === 'definition-row' && item.bind !== 'literal') ||
        (key === 'waiting' && !item.after);
      const link = prop.querySelector<HTMLSelectElement>('select[data-bind]');
      if (link && !prop.hidden) linkSelect(link, entry, key);
      const choice = prop.querySelector<HTMLSelectElement>('select[data-choice]');
      if (choice) {
        choice.value = String(setting);
        if (item.type === 'text' && key === 'format') {
          const field = table?.fields.find((f) => f.id === item.column);
          for (const option of choice.options)
            option.disabled = option.value !== 'plain' && !!field && field.type !== 'number';
        }
        if (item.type === 'button' && key === 'action')
          for (const option of choice.options)
            if (option.value === 'skip') option.hidden = pageOf(entry).adapter !== 'absence';
            else if (option.value === 'remove') option.hidden = !pageOf(entry).source;
      }
      const input = prop.querySelector('input');
      if (input) {
        if (input.type === 'text') stateSuggestions(input, stateFields.get(key));
        if (key === 'pin' && item.type === 'sequence-rail') {
          input.disabled = !item.pin && !!parent?.children?.some((n) => n !== item && n.type === item.type && n.pin);
          prop.title = input.disabled ? 'Only one rail can be pinned to a screen.' : '';
        }
        if (input.type === 'checkbox') input.checked = !!setting;
        else if (input !== document.activeElement) input.value = String(setting);
        if (input.type === 'range') {
          const progress = (Number(setting) - Number(input.min)) / (Number(input.max) - Number(input.min));
          input.style.setProperty('--progress', progress * 100 + '%');
        }
        const output = prop.querySelector('output');
        if (output) output.textContent = String(setting);
      }
      for (const option of prop.querySelectorAll<HTMLButtonElement>('[data-value]')) {
        option.hidden = option.dataset.value === 'third' && !item.third;
        option.disabled =
          key === 'direction' &&
          option.dataset.value === 'row' &&
          item.children!.some((n) => !accepts({ ...entry, item: { ...item, direction: 'row' } }, n));
        setPressed(option, setting === option.dataset.value);
      }
    }
    action('edit-table').hidden = !hasData && !form.querySelector('[data-prop]:not([hidden]) [data-bind=table]');
  }

  let pendingCheck = 0;
  let editingLabel = false;
  signal.addEventListener('abort', () => clearTimeout(pendingCheck));
  function render() {
    clearTimeout(pendingCheck);
    pendingCheck = 0;
    clearGuide();
    const current = selected();
    if (shown !== current.item.id || mode !== 'design' || !supportsState(current.item, state)) state = '';
    const page = pageOf(current);
    const pageIndex = history.current.layers.indexOf(page);
    const activeStep = stepOf(current);
    if (activeStep) step = page.children![0]!.children!.indexOf(activeStep);
    else if (page.type === 'modal') step = Math.min(step, page.children![0]!.children!.length - 1);
    if (focus && !current.parents.some((n) => n.id === focus) && current.item.id !== focus) focus = '';
    const top = focus ? find(focus).item : page;
    const ref = mode === 'original';
    const preview = mode === 'preview';
    const activeSplit = isSplit(history.current);
    root.toggleAttribute('data-split', activeSplit);
    root.toggleAttribute('data-wide', profile !== 'iphone');
    const device = family(profile);
    for (const b of deviceButtons) setPressed(b, b.dataset.device === device);

    const layoutSwitch = get('[data-layout-switch]');
    layoutSwitch.hidden = device !== 'duo';
    layoutSwitch.textContent = activeSplit ? 'Use responsive layout' : 'Edit split layout';
    if (mode !== 'design') studio.show(false);
    files.sync();
    domain.scope(files.active?.feature ?? study, currentKey);
    const view = studio.render(history.current, currentKey, page, step, activeSplit);
    if (mode === 'design' && !activeSplit && tree().length > screenLimit)
      view.document = canvasDesign(view.document, page);
    view.document = domain.display(history.current, view.document, current, mode, editingLabel);
    points.display(preview);
    if (editingLabel) pendingCheck = window.setTimeout(render, 140);
    else review.refresh(history.current, points.checks(), studio.export(currentKey));
    const wire = JSON.stringify({
      guide: renderGuide(page, current),
      outsideSource: outsideSource(history.current),
      layers: view.document.layers,
      tables: view.document.tables,
      states: view.states,
      reveal: view.reveal,
      comparing: studio.comparing || undefined,
      selected: history.current.selected,
      page: launchModal ? launchPage : pageIndex,
      ...domain.session,
      step: !launchModal && page.type === 'modal' ? step : 0,
      preview,
      compact,
      focus: launchModal ? '' : focus,
      state,
      focusScope: focus ? find(focus).parents.find((n) => n.repeat)?.scope : '',
      focusTable: !launchModal && focus ? (find(focus).parents.find((n) => n.repeat)?.repeat ?? '') : '',
    });
    if (!activeSplit && canvas.dataset.playground !== wire) canvas.dataset.playground = wire;
    if (ref) delete canvas.dataset.textScale;
    else if (canvas.dataset.textScale !== String(scale)) canvas.dataset.textScale = String(scale);
    const reference = pageControls(launchModal ? launchPage : pageIndex);
    const scene = ref ? reference : 'playground';
    if (!activeSplit && canvas.dataset.scene !== scene) {
      canvas.toggleAttribute('data-scene-scroll', ref);
      canvas.dataset.scene = scene;
    }
    root.toggleAttribute('data-preview', mode !== 'design');
    root.toggleAttribute('data-original', ref);
    for (const panel of root.querySelectorAll<HTMLElement>('.pg-panel')) panel.inert = mode !== 'design';
    for (const button of root.querySelectorAll<HTMLElement>('[data-mode-set]'))
      setPressed(button, button.dataset.modeSet === mode);
    for (const button of root.querySelectorAll<HTMLElement>('[data-page]'))
      setPressed(button, Number(button.dataset.page) === pageIndex);
    if (!nav.hidden && nav.hasAttribute('data-list') && shown !== current.item.id) {
      const active = nav.querySelector<HTMLElement>('[aria-pressed=true]');
      if (
        active &&
        (active.offsetTop < nav.scrollTop ||
          active.offsetTop + active.offsetHeight > nav.scrollTop + nav.clientHeight)
      )
        nav.scrollTop = active.offsetTop - (nav.clientHeight - active.offsetHeight) / 2;
    }
    for (const button of root.querySelectorAll<HTMLElement>('[data-scale]'))
      setPressed(button, Number(button.dataset.scale) === scale);
    setPressed(action('compact'), compact);
    action('compact').dataset.hint = compact ? 'Restore regular density' : 'Use compact density';
    action('compact').closest<HTMLElement>('.pg-options')!.hidden = activeSplit || ref;
    action('undo').disabled = !history.past.length;
    action('redo').disabled = !history.future.length;
    action('blank').textContent = study === 'time-off' ? 'Clear Time Off' : files.active ? 'Clear design' : 'Start empty';
    action('blank').dataset.hint = study === 'time-off'
      ? 'Keep the Time Off frames. For a new feature, open Feature designs.'
      : 'Clear both device layouts and shared tables. Undo restores them.';
    const emptyLayout = orient(withDuo(blank(study), study, [], false), split);
    action('blank').disabled =
      !history.current.tables.length &&
      JSON.stringify(history.current.layers) === JSON.stringify(emptyLayout.layers) &&
      JSON.stringify(history.current.alternate?.layers) === JSON.stringify(emptyLayout.alternate?.layers);
    action('reset').dataset.hint = files.active
      ? 'Restore the last saved layouts and tables.'
      : 'Restore the example on both devices, including its shared tables.';
    action('reset').disabled =
      JSON.stringify(history.current.layers) === JSON.stringify(original.layers) &&
      JSON.stringify(history.current.alternate?.layers) === JSON.stringify(original.alternate?.layers) &&
      JSON.stringify(history.current.tables) === JSON.stringify(original.tables) &&
      JSON.stringify(history.current.roles) === JSON.stringify(original.roles) &&
      JSON.stringify(history.current.points ?? []) === JSON.stringify(original.points ?? []);
    action('back').hidden = !focus;
    action('return').hidden = !ref;
    get('.pg-responsive').hidden = ref || (preview && activeSplit);
    duo(activeSplit ? view.document : undefined, mode, studio.comparing);
    responsive(profile, activeSplit);
    action('library').disabled = !adding && screenSize(current) >= screenLimit;
    if (!adding) libraryFor();
    renderTree(top, current);
    panels.show(current.item.type, (guide, form) => {
      inspector(current, guide, form);
      review.annotate(current.item.id, form, rows);
      sections(form, current.item, shown !== current.item.id);
    });
    shown = current.item.id;
  }

  function commit(layers: Layer[], id: string, group?: string) {
    commitDesign({ ...history.current, layers, selected: id }, group);
  }
  function commitDesign(draft: Design, group?: string) {
    const apply = () => {
      history.change(reconcile(draft, history.current), group);
      adding = '';
      render();
    };
    // A text edit cannot move a layer to a different table. Keep keystrokes
    // out of the connection review path.
    if (group) return apply();
    review.propose(history.current, draft, apply);
    if (get<HTMLDialogElement>('[data-review]').open) render();
  }
  function update(key: string, value: Value, group?: string) {
    const { item } = selected();
    if (item[key] === value) return;
    if (group && key === 'label' && tree().length > screenLimit) {
      // A label cannot change a binding. Keep other screen trees shared
      // across undo steps and check the graph after the typing burst.
      const active = pageOf(selected());
      const copy = structuredClone(active);
      entries([copy]).find((e) => e.item.id === item.id)!.item.label = String(value);
      const layers = history.current.layers.map((p) => (p === active ? copy : p));
      history.change({ ...history.current, layers }, group);
      editingLabel = true;
      try {
        render();
      } finally {
        editingLabel = false;
      }
      return;
    }
    const layers = structuredClone(history.current.layers);
    const node = entries(layers).find((e) => e.item.id === item.id)!.item;
    if (key === 'duo' && value === '@auto') delete node.duo;
    else node[key] = value;
    if (node.type === 'argument' && key === 'column' && value) node.answer = '';
    if (node.type === 'argument' && key === 'answer' && value) node.column = '';
    if (node.type === 'modal' && key === 'parentSource' && !value)
      Object.assign(node, { parentKey: '', relation: '', parentProperty: '', parentValue: '' });
    if (node.type === 'modal' && key === 'parentProperty' && !value) node.parentValue = '';
    if (key === 'timing') {
      if (value !== 'after') node.delay = '';
      if (value !== 'planned') node.moment = '';
    }
    if (key === 'third' && !value && node.value === 'third') node.value = 'first';
    commit(layers, item.id, group);
  }
  function insert(part: Layer, inside: string, at?: number) {
    const parent = find(inside);
    if (!parent || !canInsert(history.current, parent, part)) return;
    const layers = structuredClone(history.current.layers);
    const dest = entries(layers).find((e) => e.item.id === inside)!.item;
    const copy = duplicate(part, newId);
    const position = at ?? (dest.type === 'board' && guiding ? screenIndex(dest, copy) : bounds(dest).end);
    dest.children!.splice(position, 0, copy);
    folded.delete(inside);
    commit(layers, copy.id);
    rows.get(copy.id)?.querySelector<HTMLButtonElement>('button.pg-row')?.focus({ preventScroll: true });
    status.textContent = caption(copy) + ' added';
  }
  function reposition(id: string, to: string, index: number) {
    const next = move(history.current, id, to, index);
    if (next) commit(next.layers, next.selected);
  }
  function travel(redo: boolean) {
    const before = history.current;
    history.step(redo);
    updateSavedStates(saved, before, history.current);
    if (isSplit(history.current) !== split) return changeDevice(!split);
    adding = '';
    render();
  }
  // Launching a linked screen must not change the selected layer, undo
  // history or isolation. Returning to Design restores the same workspace.
  function switchMode(next: string, open = false) {
    launchModal = open;
    history.end();
    adding = '';
    mode = next;
    render();
  }
  function openTables(table?: string, cell?: Cell, proposal?: Design) {
    editTables(
      get<HTMLDialogElement>('[data-tables-dialog]'),
      proposal ?? history.current,
      table,
      newId,
      (next) => {
        updateSavedStates(saved, history.current, next);
        history.change(next);
        adding = '';
        render();
      },
      cell,
      domain.domain,
      !!files.active,
      !!proposal,
      saved,
      !domain.domain && study !== 'time-off' && !split,
    );
  }
  function perform(name: string) {
    const entry = selected();
    const { item, index, parents } = entry;
    const parent = parents.at(-1);
    switch (name) {
      case 'guide':
        guiding = !guiding;
        adding = '';
        render();
        return;
      case 'studio':
      case 'studio-close':
        state = adding = '';
        studio.show(!studio.open);
        render();
        if (!studio.open) action('studio').focus({ preventScroll: true });
        return;
      case 'flow':
        clearGuide();
        return showFlow(
          get<HTMLDialogElement>('[data-flow]'),
          history.current,
          pageOf(entry).id,
          (id) => {
            focus = '';
            choose(id);
            if (find(id).item.operation) domain.show();
          },
          commit,
        );
      case 'checks':
        if (pendingCheck) render();
        return review.show();
      case 'journey':
        return showJourney(get<HTMLDialogElement>('[data-journey]'), history.current, newId,
          (next) => commitDesign(next),
          ({ design, table }) => openTables(table.id, {
            table: table.id, row: 0, field: table.fields[0]!.id,
          }, design), !domain.domain && study !== 'time-off' && !split);
      case 'set-up-table': {
        const draft = tableDraft(history.current, newId);
        if (draft) openTables(draft.table.id, {
          table: draft.table.id, row: 0, field: draft.table.fields[0]!.id,
        }, draft.design);
        return;
      }
      case 'data':
      case 'edit-table': {
        const table =
          name === 'data'
            ? undefined
            : (history.current.tables.find((t) => t.id === entry.item.sumSource)?.id ??
              sourceOf(entry, history.current.tables)?.id);
        return openTables(table);
      }
      case 'change-sample':
        return domain.revealSample();
      case 'browse':
      case 'library': {
        const page = pageOf(entry);
        const target = focus
          ? find(focus).item
          : page.type === 'modal'
            ? page.children![0]!.children![step]
            : page;
        libraryFor(adding ? undefined : target, name);
        return;
      }
      case 'launch':
        launchPage = study === 'time-off' ? 1 : history.current.layers.findIndex((n) => n.id === item.target);
        return switchMode('preview', true);
      case 'return':
        return switchMode('design');
      case 'back':
        focus = '';
        return render();
      case 'inside':
        if (item.type === 'timeline' && item.children!.length) return choose(item.children![0]!.id);
        if (item.type === 'steps') {
          // Preserve the final review and its submit action.
          const end = item.children!.at(-1)!;
          const review = entries([end]).some((x) => x.item.type === 'button' && x.item.action === 'submit');
          return insert(newStep('candidate'), item.id, review ? item.children!.length - 1 : undefined);
        }
        return libraryFor(item, 'inside');
      case 'inputs': {
        const original = item.type === 'instance' ? find(String(item.template)) : entry;
        const target =
          item.type === 'instance' && !inputs(history.current, original.item).some((p) => p.item.port)
            ? original
            : entry;
        return editInputs(
          get<HTMLDialogElement>('[data-input-dialog]'),
          history.current,
          target,
          newId,
          commit,
        );
      }
      case 'source':
        focus = '';
        return choose(String(item.template));
      case 'parent':
        if (parent) choose(parent.id);
        return;
      case 'focus':
        focus = focus === item.id ? '' : item.id;
        adding = '';
        return render();
      case 'save':
        {
          const copy = structuredClone(item);
          for (const e of entries([copy])) if (e.item.reusable) e.item.reusable = false;
          saved.push(copy);
          files.sync(true);
        }
        get('[data-saved-note]').textContent = 'Added to the library. Save your design to keep this copy.';
        return;
      case 'undo':
      case 'redo':
        return travel(name === 'redo');
      case 'blank':
      case 'reset':
        if (name === 'reset') updateSavedStates(saved, history.current, original);
        history.change(
          name === 'blank' ? orient(withDuo(blank(study), study, [], false), split) : { ...original },
        );
        state = '';
        focus = adding = '';
        step = 0;
        return render();
      case 'copy':
        if (parent) insert(item, parent.id, index + 1);
        return;
      case 'up':
      case 'down':
        if (parent) reposition(item.id, parent.id, index + (name === 'up' ? -1 : 2));
        return;
      case 'remove':
      case 'revert': {
        const layers = structuredClone(history.current.layers);
        const container = parent ? entries(layers).find((e) => e.item.id === parent.id)!.item : undefined;
        const list = container?.children ?? layers;
        if (name === 'remove' && !container && study !== 'time-off' && layers.length > 1) {
          layers.splice(index, 1);
          commit(layers, layers[Math.min(index, layers.length - 1)]!.id);
          return;
        }
        if (name === 'remove' && container && !pinned(item)) {
          list.splice(index, 1);
          commit(layers, container.id);
        } else {
          list[index] = structuredClone(resetProps(item));
          commit(layers, item.id);
        }
      }
    }
  }

  canvas.addEventListener(
    'aura:open-modal',
    (event) => {
      const id = (event as CustomEvent<string>).detail;
      launchPage = id ? history.current.layers.findIndex((n) => n.id === id) : 1;
      if (launchPage < 0) return;
      switchMode(mode === 'original' ? 'original' : 'preview', true);
    },
    { signal },
  );
  canvas.addEventListener(
    'aura:guide-place',
    (event) => usePlace((event as CustomEvent<string>).detail),
    { signal },
  );
  canvas.addEventListener(
    'aura:select-layer',
    (event) => {
      const id = (event as CustomEvent<string>).detail;
      if (mode === 'design' && find(id)) choose(id);
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = (event.target as Element).closest('button');
      if (!button || button.disabled) return;
      const data = button.dataset;
      if (data.modeSet) return switchMode(data.modeSet);
      if (data.do === 'return') return switchMode('design');
      if (data.scale) {
        scale = Number(data.scale);
        return render();
      }
      if (data.do === 'compact') {
        compact = !compact;
        return render();
      }
      if (data.resize && mode === 'preview' && !split) return changeDevice(false, data.resize as Profile);
      if (mode !== 'design') return;
      if (data.layoutSwitch !== undefined) return changeDevice(!split, 'duo');
      if (data.device)
        return changeDevice(data.device === 'duo' && prefersSplit(history.current), data.device as Profile);
      if (data.page !== undefined) return changePage(Number(data.page));
      if (button.classList.contains('pg-fold')) {
        const id = button.closest<HTMLElement>('[data-node]')!.dataset.node!;
        if (folded.has(id)) folded.delete(id);
        else {
          folded.add(id);
          if (selected().parents.some((p) => p.id === id)) return choose(id);
        }
        return render();
      }
      if (data.select) {
        if (folded.has(data.select)) folded.delete(data.select);
        return choose(data.select);
      }
      if (data.guidePlace) return usePlace(data.guidePlace);
      if (data.firstAdd) return insert(candidate(data.firstAdd), pageOf(selected()).id);
      if (data.add) return insert(candidate(data.add), adding);
      if (data.field) return insert(boundField(data.field, 'candidate'), adding);
      if (data.jumpInstance) {
        focus = '';
        return choose(data.jumpInstance);
      }
      if (data.linkOriginal) {
        const original = find(data.linkOriginal).item;
        return insert(
          layer('instance', 'candidate', { template: original.id, label: original.label }),
          adding,
        );
      }
      if (data.savedIndex !== undefined) return insert(saved[Number(data.savedIndex)]!, adding);
      if (data.value) return update(button.closest<HTMLElement>('[data-prop]')!.dataset.prop!, data.value);
      if (data.do) perform(data.do);
    },
    { signal },
  );
  root.addEventListener(
    'input',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || mode !== 'design') return;
      const key = input.closest<HTMLElement>('[data-prop]')?.dataset.prop;
      if (!key) return;
      const { item } = selected();
      // An in-use name can be replaced, but clearing it midway through a
      // rename must not disconnect the instances that refer to its ID.
      if (key === 'port' && !input.value.trim() && tree().some((e) => e.item.input === item.id)) return;
      const def = components[item.type]!.props.find((p) => p.key === key)!;
      const group = item.id + '.' + key;
      if (input.type === 'range') return update(key, input.valueAsNumber, group);
      if (input.type === 'checkbox') return update(key, input.checked);
      update(key, input.value.trim() ? input.value : def.optional ? '' : def.initial, group);
    },
    { signal },
  );
  root.addEventListener(
    'change',
    (event) => {
      history.end();
      const select = event.target;
      if (!(select instanceof HTMLSelectElement) || mode !== 'design') return;
      if (select === studyPicker) return switchStudy(select.value as Study);
      if (select === duoTarget) return update('duo', select.value);
      if (select === addScreen && select.value) {
        if ((select.value === 'split') !== split) return;
        navigator.clear();
        const next =
          select.value === 'record-form'
            ? recordForm(newId())
            : select.value === 'modal'
              ? newForm(newId())
              : layer(
                  select.value,
                  newId(),
                  split ? { label: 'Split layout ' + (history.current.layers.length + 1) } : {},
                );
        step = 0;
        select.value = '';
        focus = '';
        return commit([...structuredClone(history.current.layers), next], next.id);
      }
      if (select === compare) return update('reference', select.value);
      if (select.hasAttribute('data-state-preview')) {
        state = select.value;
        render();
      }
      if (select.dataset.bind) return applyBinding(select, select.value);
      if (select.hasAttribute('data-choice'))
        update(select.closest<HTMLElement>('[data-prop]')!.dataset.prop!, select.value);
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    (event) => {
      history.end();
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'text') return;
      const key = input.closest<HTMLElement>('[data-prop]')?.dataset.prop;
      if (key) input.value = String(selected().item[key] ?? '');
    },
    { signal },
  );
  // The Flutter view handles keys at window capture. Document listeners
  // otherwise miss Escape after the user has interacted with the phone.
  window.addEventListener(
    'keydown',
    (event) => {
      const escape = event.key === 'Escape' && !event.repeat;
      if (adding && escape && (event.target as Element)?.closest?.('[data-library],[data-find]')) return;
      const inPhone = escape && event.target instanceof Node && canvas.contains(event.target);
      if (
        (event.defaultPrevented && !inPhone) ||
        event.isComposing ||
        document.querySelector('dialog[open], :popover-open')
      )
        return;
      if (escape && search.value && mode === 'design') {
        event.preventDefault();
        navigator.clear();
        search.focus();
        return;
      }
      if (escape && studio.open) {
        event.preventDefault();
        if (!studio.endComparison()) perform('studio-close');
        return;
      }
      if (escape && (mode !== 'design' || adding || focus)) {
        event.preventDefault();
        if (mode !== 'design') {
          switchMode('design');
          get('[data-mode-set="design"]').focus();
        } else if (adding) {
          libraryFor();
          action('library').focus();
        } else perform('back');
        return;
      }
      if (mode !== 'design' || (event.target as Element).closest('input,textarea,[contenteditable]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        travel(event.shiftKey);
      }
    },
    { signal, capture: true },
  );
  if (canvas.dataset.samples) receiveSamples();
  const target = new URLSearchParams(location.search).get('preview');
  if (target === history.current.layers[1]?.id) switchMode('preview', true);
  else render();
}

document.addEventListener('astro:page-load', mount);
