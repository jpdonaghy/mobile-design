import { components, type Layer } from './catalog.ts';
import { entries, type Design } from './model.ts';

type Snapshot = { states: Record<string, string>; long: boolean };
const initial = (): Snapshot => ({ states: {}, long: false });
const stressText = new Set([
  'text',
  'button',
  'top-nav',
  'question',
  'field',
  'field-shell',
  'section-header',
  'action-row',
  'alert',
  'definition-row',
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

function options(root: HTMLElement, item: Layer) {
  if (item.type === 'split') return { empty: 'No records' };
  if (item.type === 'collection')
    return components.collection!.props.find((p) => p.key === 'scenario')!.choices!;
  const result: Record<string, string> = {};
  for (const o of root.querySelectorAll<HTMLOptionElement>(
    '[data-guide="' + item.type + '"] [data-state-preview] option',
  )) {
    if (
      !o.value ||
      (item.type === 'action-row' && item.variant !== 'card' && ['busy', 'error'].includes(o.value))
    )
      continue;
    result[o.value] = o.text;
  }
  return result;
}

// The tray is a lens over the current screen or form step. Named looks live
// only in the editor session. They never enter a design, its tables or history.
export function stateStudio(root: HTMLElement, signal: AbortSignal, refresh: () => void) {
  const tray = root.querySelector<HTMLElement>('[data-studio]')!;
  const get = <T extends HTMLElement = HTMLElement>(s: string) => tray.querySelector<T>(s)!;
  const trigger = root.querySelector<HTMLButtonElement>('[data-do=studio]')!;
  const panel = get('[data-state-list]'),
    strip = get('[data-presets]');
  const long = get<HTMLInputElement>('[data-long]'),
    form = get<HTMLFormElement>('[data-name-scenario]');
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
  function show(open: boolean) {
    tray.hidden = !open;
    trigger.ariaExpanded = String(open);
    if (!open && instance) {
      scope = '';
      instance = undefined;
      snapshot = initial();
    }
  }
  function validate() {
    const key = name.value.trim();
    save.disabled = !key || saved.has(key);
    name.setCustomValidity(saved.has(key) ? 'Choose another name.' : '');
    name.setAttribute('aria-invalid', String(saved.has(key)));
    get('footer p').textContent = saved.has(key)
      ? 'Choose a different scenario name.'
      : 'Design only · Saved until reload';
    save.title = saved.has(key) ? 'Choose another name' : 'Save this scenario';
  }
  function sync() {
    for (const [id, select] of selectors) select.value = snapshot.states[id] || '';
    for (const btn of strip.querySelectorAll('button')) {
      const expected = variants.get(btn.textContent!)!;
      const active =
        selectors.size === 0 || [...selectors.keys()].every((id) => expected[id] === snapshot.states[id]);
      btn.ariaPressed = String(active && (!snapshot.long || btn.textContent !== 'As designed'));
    }
    long.checked = snapshot.long;
    remove.disabled = !recall.value;
    validate();
  }
  function changed() {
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
    get('[data-studio-scope]').textContent = page === part ? page.label : page.label + ' / ' + part.label;
    selectors.clear();
    variants.clear();
    panel.replaceChildren();
    strip.replaceChildren();
    const items = entries([part]).map((e) => e.item);
    long.parentElement!.hidden = !items.some((n) => stressText.has(n.type) && n.label);
    for (const item of items) {
      if (split && item !== page) continue;
      const choices = options(root, item);
      if (!Object.keys(choices).length) continue;
      const label = document.createElement('label'),
        title = document.createElement('span');
      const kind = components[item.type]!.name;
      const repeated = items.some((n) => n !== item && n.label === item.label);
      title.textContent = !item.label ? kind : repeated ? item.label + ' · ' + kind : item.label;
      title.title = title.textContent;
      const select = document.createElement('select');
      select.dataset.inspect = item.id;
      select.ariaLabel = 'State of ' + title.textContent;
      select.append(
        new Option('Default', ''),
        ...Object.entries(choices).map(([id, label]) => new Option(label, id)),
      );
      select.onchange = () => {
        if (select.value) snapshot.states[item.id] = select.value;
        else delete snapshot.states[item.id];
        changed();
      };
      selectors.set(item.id, select);
      label.append(title, select);
      panel.append(label);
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
        snapshot = { states: { ...states }, long: !!preferred.length && snapshot.long };
        changed();
      };
      strip.append(btn);
    }
    if (!selectors.size && long.parentElement!.hidden) {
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
    saved.set(key, structuredClone(snapshot));
    name.value = '';
    list();
    recall.value = key;
    sync();
  };
  recall.onchange = () => {
    const choice = saved.get(recall.value);
    snapshot = choice ? structuredClone(choice) : initial();
    for (const [id, value] of Object.entries(snapshot.states))
      if (![...(selectors.get(id)?.options ?? [])].some((o) => o.value === value)) delete snapshot.states[id];
    sync();
    refresh();
  };
  remove.onclick = () => {
    saved.delete(recall.value);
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
    const { states } = snapshot;
    if (!snapshot.long && !Object.keys(states).length) return { document: design, states };
    const layers = structuredClone(design.layers);
    const nodes = entries(layers);
    const clone = nodes.find((e) => e.item.id === part.id)!.item;
    for (const { item } of entries([clone])) {
      if (snapshot.long && stressText.has(item.type) && item.label)
        item.label = [item.label, item.label, item.label].join(' · ');
      if (item.type === 'collection' && states[item.id]) item.scenario = states[item.id]!;
    }
    const tables =
      split && states[page.id] === 'empty'
        ? design.tables.map((t) => (t.id === page.source ? { ...t, rows: [] } : t))
        : design.tables;
    return { document: { ...design, layers, tables }, states };
  }
  return {
    show,
    render,
    get open() {
      return !tray.hidden;
    },
  };
}
