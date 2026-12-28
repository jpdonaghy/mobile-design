import { scenarioDestinations, type Scenario } from './document.ts';
import { components, type Layer } from './catalog.ts';
import { entries, type Design, type Entry } from './model.ts';

type Snapshot = Pick<Scenario, 'states' | 'long' | 'conditions'>;
const initial = (): Snapshot => ({ states: {}, long: false });
// These labels resolve at paint time, after row and composition bindings.
const resolvedText = new Set(['text', 'definition-row', 'entry-title', 'instance']);
const stressText = new Set([
  'button',
  'top-nav',
  'question',
  'field',
  'field-shell',
  'section-header',
  'action-row',
  'alert',
  'banner',
  'quick-link',
  'panel-title',
  'pane-nav',
  'pane-title',
  'fact',
  'badge',
]);
const presets: Record<string, string[]> = {
  'As designed': [],
  Populated: ['ready'],
  Loading: ['loading', 'busy', 'pending'],
  Empty: ['empty'],
  Error: ['failed', 'error'],
  Offline: ['offline'],
  Disabled: ['disabled'],
};

function groupFor({ item, parents }: Entry) {
  const owner = [...parents, item]
    .reverse()
    .find((n) =>
      n.type === 'layout'
        ? n.label && n.label !== components.layout!.name
        : ['collection', 'section-container', 'card', 'action-stack', 'footer', 'quick-links'].includes(
            n.type,
          ),
    );
  if (owner) return owner.label || components[owner.type]!.name;
  if (['button', 'record-action', 'action-row', 'sheet-actions', 'fab'].includes(item.type)) return 'Actions';
  if (['field-shell', 'field', 'question', 'binary-choice'].includes(item.type)) return 'Fields';
  return 'Screen';
}

function controlName(item: Layer) {
  if (item.type === 'list-row' && item.showRange && item.portion !== 'all')
    return components['list-row']!.props.find((p) => p.key === 'portion')!.choices![String(item.portion)]!;
  if (item.type === 'collection') return 'Records';
  if (item.type === 'nav-pill') return 'Navigation bar';
  return item.label || components[item.type]!.name;
}

// Use longer, readable copy without changing quantities or date strings.
function extendedLabel({ type, label }: Layer) {
  if (/\d/.test(label) || label.length >= 44) return label;
  if (/\bas of$/i.test(label)) return label + ' the selected date';
  if (label.endsWith('?')) return 'For this request, ' + label[0]!.toLowerCase() + label.slice(1);
  if (type === 'button' && /^continue$/i.test(label)) return label + ' to the next step';
  if (type === 'field' || type === 'field-shell' || type === 'question') return label + ' for this request';
  if (type === 'fact' || type === 'panel-title') return label + ' for this assignment';
  if (type === 'badge') return label + ' pending review';
  if (type === 'button' || type === 'quick-link') return label + ' for this pay period';
  if (type === 'action-row') return label + ' preferences and details';
  return label + ' for all locations';
}

// A specimen can be interactive in the gallery while its composed use is
// purely presentational. Only expose states the Playground can actually paint.
export function supportsState(item: Layer, value: string) {
  if (!value) return true;
  // The liquid navigation lens stays closed in reduced motion.
  if (item.type === 'nav-pill' && value === 'pressed')
    return (
      document.documentElement.dataset.motion !== 'reduced' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  if (['card', 'instance', 'argument', 'definition-row', 'activity-row'].includes(item.type)) return false;
  if (item.type === 'list-row') return !!item.tappable;
  if (item.type === 'action-row' && ['busy', 'error'].includes(value)) return item.variant === 'card';
  if (item.type === 'timeline' && value !== 'empty')
    return item.children?.some((n) => n.tappable || n.target || n.alternateTarget) ?? false;
  if (item.type === 'field-shell' && value === 'pending' && item.children?.[0]?.after) return false;
  return true;
}

function options(root: HTMLElement, item: Layer) {
  if (item.type === 'split') return { empty: 'No records' };
  if (item.type === 'collection')
    return components.collection!.props.find((p) => p.key === 'scenario')!.choices!;
  const result: Record<string, string> = {};
  for (const o of root.querySelectorAll<HTMLOptionElement>(
    '[data-guide="' + item.type + '"] [data-state-preview] option',
  )) {
    if (!o.value || !supportsState(item, o.value)) continue;
    result[o.value] = o.text;
  }
  if (item.type === 'field-shell') {
    result.disabled = 'Disabled';
    if (item.children?.[0]?.type === 'select-field') result.loading = 'Loading';
  }
  return result;
}

function stateOptions(choices: Record<string, string>) {
  return [new Option('Default', ''), ...Object.entries(choices).map(([id, label]) => new Option(label, id))];
}

// Only named snapshots are saved with the document. A preview never
// changes authored layers, table rows or editor history.
export function stateStudio(
  root: HTMLElement,
  signal: AbortSignal,
  refresh: () => void,
  review: {
    capture(): Scenario['conditions'];
    restore(conditions: Record<string, string>): boolean;
  },
) {
  const tray = root.querySelector<HTMLElement>('[data-studio]')!;
  const get = <T extends HTMLElement = HTMLElement>(s: string) => tray.querySelector<T>(s)!;
  const trigger = root.querySelector<HTMLButtonElement>('[data-do=studio]')!;
  const panel = get('[data-state-list]'),
    strip = get('[data-presets]');
  const long = get<HTMLInputElement>('[data-long]'),
    form = get<HTMLFormElement>('[data-name-scenario]');
  const compare = get<HTMLButtonElement>('[data-compare-state]');
  const name = form.querySelector('input')!,
    save = form.querySelector('button')!;
  const recall = get<HTMLSelectElement>('[data-recall]'),
    remove = get<HTMLButtonElement>('[data-forget]');
  const scenarios = new Map<string, Map<string, Snapshot>>();
  let scope = '',
    instance: Layer | undefined,
    saved = new Map<string, Snapshot>(),
    snapshot = initial();
  const selectors = new Map<string, HTMLSelectElement>();
  const variants = new Map<string, Record<string, string>>();
  let unavailable = false;
  let reveal: string | undefined;
  let splitView = false;
  const warning = get('[data-state-warning]');
  // A preference can change while the Inspector or a saved scenario is open.
  function motionChanged() {
    if (instance) {
      for (const { item } of entries([instance])) {
        if (item.type !== 'nav-pill') continue;
        const select = selectors.get(item.id);
        if (!select) continue;
        const choices = options(root, item);
        select.replaceChildren(...stateOptions(choices));
        if (snapshot.states[item.id] === 'pressed' && !choices.pressed) {
          snapshot = initial();
          unavailable = true;
        }
      }
      sync();
    }
    refresh();
  }
  const motion = new MutationObserver(motionChanged);
  motion.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  signal.addEventListener('abort', () => motion.disconnect());
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', motionChanged, { signal });
  function availability() {
    const masked = [...selectors].filter(([id, select]) => select.disabled && snapshot.states[id]).length;
    warning.textContent = unavailable
      ? 'This scenario no longer fits the design. No overrides were applied.'
      : masked
        ? 'Some overrides are hidden by the current screen state.'
        : '';
    warning.hidden = !warning.textContent;
    for (const btn of strip.querySelectorAll('button')) {
      const expected = variants.get(btn.textContent!)!;
      const active = [...selectors].every(
        ([id, select]) => (select.disabled ? undefined : expected[id]) === snapshot.states[id],
      );
      btn.hidden =
        Object.keys(expected).length > 0 && Object.keys(expected).every((id) => selectors.get(id)!.disabled);
      btn.ariaPressed = String(active && (!snapshot.long || btn.textContent !== 'As designed'));
    }
  }
  root.querySelector('[data-playground]')!.addEventListener(
    'aura:studio-layers',
    (event) => {
      if (tray.hidden || splitView || held !== undefined) return;
      const rendered = new Set<string>(JSON.parse((event as CustomEvent<string>).detail));
      for (const [id, select] of selectors) {
        select.disabled = !rendered.has(id);
        select.parentElement!.hidden = select.disabled && !snapshot.states[id];
      }
      availability();
    },
    { signal },
  );
  let held: number | string | undefined;
  function comparison(source?: number | string) {
    held = source;
    compare.ariaPressed = String(held !== undefined);
    compare.querySelector('span')!.textContent = held === undefined ? 'Hold to compare' : 'As designed';
  }
  function endComparison() {
    if (held === undefined) return false;
    comparison();
    refresh();
    return true;
  }
  compare.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary || held !== undefined || compare.disabled) return;
    compare.setPointerCapture(event.pointerId);
    comparison(event.pointerId);
    refresh();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    compare.addEventListener(
      type,
      (event) => {
        if (event.pointerId === held) endComparison();
      },
      { signal },
    );
  }
  compare.onkeydown = (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (event.repeat || held !== undefined) return;
    comparison(event.key);
    refresh();
  };
  compare.onkeyup = (event) => {
    if (event.key === held) endComparison();
  };
  compare.onblur = endComparison;
  window.addEventListener('blur', endComparison, { signal });
  function show(open: boolean) {
    tray.hidden = !open;
    trigger.ariaExpanded = String(open);
    if (!open && instance) {
      comparison();
      scope = '';
      instance = undefined;
      snapshot = initial();
    }
  }
  function validate() {
    const key = name.value.trim();
    save.disabled = (compare.disabled && !review.capture()) || !key || saved.has(key);
    name.setCustomValidity(saved.has(key) ? 'Choose another name.' : '');
    name.setAttribute('aria-invalid', String(saved.has(key)));
    get('footer p').textContent = saved.has(key)
      ? 'Choose a different scenario name.'
      : 'Save design to keep scenarios';
    save.title = saved.has(key) ? 'Choose another name' : 'Save this scenario';
  }
  function sync() {
    comparison();
    compare.disabled = !snapshot.long && !Object.keys(snapshot.states).length;
    for (const [id, select] of selectors) {
      select.value = snapshot.states[id] || '';
      select.parentElement!.toggleAttribute('data-override', !!select.value);
    }
    availability();
    long.checked = snapshot.long;
    remove.disabled = !recall.value;
    validate();
  }
  function changed() {
    unavailable = false;
    recall.value = '';
    sync();
    refresh();
  }
  function list() {
    recall.parentElement!.hidden = !saved.size;
    recall.replaceChildren(
      new Option('Saved scenarios', ''),
      ...[...saved.keys()].map((key) => new Option(key, key)),
    );
  }
  function build(page: Layer, part: Layer, split: boolean) {
    unavailable = false;
    splitView = split;
    const heading = get('[data-studio-scope]');
    heading.title = heading.textContent = page === part ? page.label : page.label + ' / ' + part.label;
    selectors.clear();
    variants.clear();
    panel.replaceChildren();
    strip.replaceChildren();
    const items = entries([part]).filter((entry) => entry.parents.at(-1)?.type !== 'field-shell');
    long.parentElement!.hidden = !items.some(
      ({ item: n }) => resolvedText.has(n.type) || (stressText.has(n.type) && n.label),
    );
    const groups = new Map<string, HTMLElement>();
    const controls = items.flatMap((entry) => {
      const { item } = entry;
      if (split && item !== page) return [];
      const choices = options(root, item);
      return Object.keys(choices).length
        ? [{ item, choices, group: groupFor(entry), title: controlName(item) }]
        : [];
    });
    for (const control of controls) {
      const { item, choices, group } = control;
      let section = groups.get(group);
      if (!section) {
        section = document.createElement('section');
        section.ariaLabel = group;
        const h = document.createElement('h4');
        h.textContent = group;
        section.append(h);
        panel.append(section);
        groups.set(group, section);
      }
      const label = document.createElement('label'),
        title = document.createElement('span');
      const kind = components[item.type]!.name;
      const peers = controls.filter((n) => n.group === group && n.title === control.title);
      const similar = peers.filter((n) => n.item.type === item.type);
      title.textContent = control.title;
      if (peers.length > 1) title.textContent += ' · ' + kind;
      if (similar.length > 1) title.textContent += ' ' + (similar.indexOf(control) + 1);
      title.title = title.textContent;
      const select = document.createElement('select');
      select.dataset.inspect = item.id;
      select.ariaLabel = 'State of ' + title.textContent + ' in ' + group;
      select.append(...stateOptions(choices));
      select.onchange = () => {
        if (select.value) snapshot.states[item.id] = select.value;
        else delete snapshot.states[item.id];
        reveal = select.value ? item.id : undefined;
        changed();
        reveal = undefined;
      };
      selectors.set(item.id, select);
      label.append(title, select);
      section.append(label);
    }
    for (const [label, preferred] of Object.entries(presets)) {
      const states: Record<string, string> = {};
      for (const [id, select] of selectors) {
        const key = preferred.find((k) => [...select.options].some((o) => o.value === k));
        if (key) states[id] = key;
      }
      if (preferred.length && !Object.keys(states).length) continue;
      variants.set(label, states);
      const btn = document.createElement('button');
      btn.textContent = label;
      btn.onclick = () => {
        const visible = Object.entries(states).filter(([id]) => !selectors.get(id)!.disabled);
        snapshot = { states: Object.fromEntries(visible), long: !!preferred.length && snapshot.long };
        changed();
      };
      strip.append(btn);
    }
    compare.hidden = !selectors.size && long.parentElement!.hidden;
    if (compare.hidden) {
      panel.textContent =
        'This selection has no inspectable states. Choose a screen with content or controls.';
    }
    name.value = '';
    list();
    sync();
    get('.pg-studio-content').scrollTop = 0;
  }
  long.onchange = () => {
    snapshot.long = long.checked;
    changed();
  };
  name.oninput = validate;
  form.onsubmit = (event) => {
    event.preventDefault();
    if (save.disabled) return;
    const key = name.value.trim();
    const conditions = review.capture();
    saved.set(
      key,
      structuredClone({ states: snapshot.states, long: snapshot.long, ...(conditions && { conditions }) }),
    );
    refresh();
    name.value = '';
    list();
    recall.value = key;
    sync();
  };
  recall.onchange = () => {
    const choice = saved.get(recall.value);
    // Recall is atomic. Keep the saved copy intact so Undo can make it valid again.
    unavailable =
      !!choice &&
      ((choice.long && !!long.parentElement!.hidden) ||
        Object.entries(choice.states).some(
          ([id, value]) => ![...(selectors.get(id)?.options ?? [])].some((o) => o.value === value),
        ));
    if (choice?.conditions && !unavailable) unavailable = !review.restore(choice.conditions);
    snapshot = choice && !unavailable ? structuredClone(choice) : initial();
    sync();
    refresh();
  };
  remove.onclick = () => {
    unavailable = false;
    saved.delete(recall.value);
    refresh();
    list();
    sync();
  };
  signal.addEventListener('abort', () => scenarios.clear());
  function render(design: Design, study: string, page: Layer, step: number, split: boolean) {
    if (tray.hidden) return { document: design, states: undefined };
    const part = page.type === 'modal' ? page.children![0]!.children![step]! : page;
    const key = JSON.stringify([study, split, page.id, part.id]);
    if (key !== scope || instance !== part) {
      instance = part;
      scope = key;
      saved = scenarios.get(key) ?? new Map();
      scenarios.set(key, saved);
      snapshot = initial();
      build(page, part, split);
    }
    if (held !== undefined) return { document: design, states: undefined };
    const { states } = snapshot;
    if (!snapshot.long && !Object.keys(states).length) return { document: design, states };
    const layers = structuredClone(design.layers);
    const nodes = entries(layers);
    const clone = nodes.find((e) => e.item.id === part.id)!.item;
    for (const { item } of entries([clone])) {
      if (snapshot.long && resolvedText.has(item.type)) item.longLabels = true;
      if (snapshot.long && stressText.has(item.type) && item.label) item.label = extendedLabel(item);
      if ((item.type === 'collection' || item.type === 'split') && states[item.id])
        item.scenario = states[item.id]!;
    }
    return { document: { ...design, layers }, states, reveal };
  }
  return {
    show,
    render,
    endComparison,
    export(study: string): Scenario[] {
      const result: Scenario[] = [];
      for (const [scope, choices] of scenarios) {
        const [key, split, page, part] = JSON.parse(scope);
        if (key !== study) continue;
        for (const [name, snapshot] of choices)
          result.push({ layout: split ? 'split' : 'phone', page, part, name, ...snapshot });
      }
      return result;
    },
    restore(study: string, list: Scenario[]) {
      show(false);
      for (const key of scenarios.keys()) if (JSON.parse(key)[0] === study) scenarios.delete(key);
      for (const { layout, page, part, name, ...snapshot } of list) {
        const key = JSON.stringify([study, layout === 'split', page, part]);
        if (!scenarios.has(key)) scenarios.set(key, new Map());
        scenarios.get(key)!.set(name, snapshot);
      }
    },
    repair(study: string, design: Design, index: number) {
      const all = this.export(study);
      const scenario = all[index]!;
      const dialog = root.querySelector<HTMLDialogElement>('[data-repair-scenario]')!;
      const select = dialog.querySelector('select')!;
      const apply = dialog.querySelector<HTMLButtonElement>('[data-apply-review]')!;
      const choices = scenarioDestinations(design, scenario).filter(
        (d) =>
          !all.some(
            (s) =>
              s !== scenario &&
              s.layout === scenario.layout &&
              s.name === scenario.name &&
              s.page === d.page &&
              s.part === d.part,
          ),
      );
      dialog.querySelector('p')!.textContent = 'Choose where to open “' + scenario.name + '”.';
      select.replaceChildren(
        new Option('Choose a screen or step', ''),
        ...choices.map((d, i) => new Option(d.label, String(i))),
      );
      select.onchange = () => {
        const target = choices[select.selectedIndex - 1];
        const dropped = target && Object.keys(scenario.states).filter((id) => !target.nodes.has(id));
        apply.disabled = !target;
        dialog.querySelector('small')!.textContent = !choices.length
          ? 'No available destinations.'
          : dropped?.length
            ? 'This removes ' + dropped.length + ' missing state overrides.'
            : '';
      };
      select.dispatchEvent(new Event('change'));
      dialog.querySelector<HTMLButtonElement>('[data-cancel-review]')!.onclick = () => dialog.close();
      apply.onclick = () => {
        const target = choices[select.selectedIndex - 1];
        if (!target) return;
        scenario.page = target.page;
        scenario.part = target.part;
        for (const id of Object.keys(scenario.states)) if (!target.nodes.has(id)) delete scenario.states[id];
        this.restore(study, all);
        dialog.close();
        refresh();
      };
      dialog.showModal();
    },
    get comparing() {
      return held !== undefined;
    },
    get open() {
      return !tray.hidden;
    },
  };
}
