import { caption, components, layerName } from './catalog.ts';
import { bindingTable, type Design, type Entry } from './model.ts';

const normalize = (s: string) => s.toLocaleLowerCase().replace(/[-_]+/g, ' ').trim();

// Index the authoring tree, including folded and conditionally hidden layers.
// Resolve binding names once per edit and only when someone searches.
function indexLayers(design: Design, nodes: Entry[]) {
  const labels = new Map(nodes.map(({ item }) => [item.id, layerName(item)]));
  return nodes.flatMap((entry) => {
    const { item, parents } = entry;
    if (!parents.length) return [];
    const type = caption(item);
    const page = parents[0]!;
    const group = parents.slice(1).findLast((p) => p.type === 'collection');
    const screen = [page.label, group?.label].filter(Boolean).join(' · ');
    const title = layerName(item);
    const links = new Set<string>();
    const copy: string[] = [];
    if (item.type === 'timeline' && item.label) copy.push(item.label);
    for (const { key, binding, choices } of components[item.type]!.props) {
      const value = item[key];
      if (!binding && !choices && key !== 'label' && typeof value === 'string' && value.trim())
        copy.push(value);
      if (!binding || !item[key] || binding === 'record') continue;
      const table = bindingTable(entry, binding, design, key);
      const name =
        binding === 'table'
          ? table?.name
          : table
            ? table.fields.find((f) => f.id === item[key])?.name
            : labels.get(String(item[key]));
      if (name) links.add(name);
    }
    const fields = [...links];
    const description = [type, ...fields, ...copy, item.operation].filter(Boolean).join(' ');
    return [{ item, title, type, screen, fields, copy, match: normalize(title + ' ' + description) }];
  });
}

export function layerSearch(
  root: HTMLElement,
  signal: AbortSignal,
  current: () => Design,
  tree: () => Entry[],
  select: (id: string) => void,
) {
  const input = root.querySelector<HTMLInputElement>('[data-screen-search]')!;
  const nav = root.querySelector<HTMLElement>('[data-screens-nav]')!;
  const list = root.querySelector<HTMLElement>('[data-layer-results]')!;
  const status = root.querySelector<HTMLElement>('[data-match-status]')!;
  const template = root.querySelector<HTMLTemplateElement>('[data-match-row]')!;
  const panel = root.querySelector<HTMLElement>('.pg-left')!;
  let from: Design | undefined;
  let index: ReturnType<typeof indexLayers> = [];

  function filter() {
    const query = normalize(input.value);
    const words = query.split(/\s+/);
    const design = current();
    let count = 0;
    for (const b of nav.querySelectorAll<HTMLButtonElement>('button[data-page]')) {
      const page = design.layers[Number(b.dataset.page)];
      const title = page?.title && !page.titleColumn ? String(page.title) : '';
      b.hidden = !!query && !words.every((word) => normalize(b.title + ' ' + title).includes(word));
      if (!b.hidden) count++;
    }
    nav.hidden = !count;
    panel.toggleAttribute('data-searching', !!query);
    list.hidden = !query;
    if (!query) {
      if (list.childElementCount) list.replaceChildren();
      status.textContent = '';
      return;
    }
    if (from?.layers !== design.layers || from.tables !== design.tables) {
      index = indexLayers(design, tree());
      from = design;
    }
    const hits = index.filter(
      ({ screen, match }) =>
        words.some((w) => match.includes(w)) &&
        words.every((w) => match.includes(w) || normalize(screen).includes(w)),
    );
    const buttons = hits.map(({ item, title, type, screen, fields, copy }) => {
      const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
      button.dataset.match = item.id;
      button.querySelector('path')!.setAttribute('d', components[item.type]!.icon);
      const snippet = copy.find((line) =>
        words.some((w) => !normalize(title).includes(w) && normalize(line).includes(w)),
      );
      button.querySelector('strong')!.textContent = snippet || title;
      const field = fields.find((name) => words.some((w) => normalize(name).includes(w)));
      const path = [screen, snippet ? title : type !== title && type, field].filter(Boolean).join(' · ');
      button.querySelector('small')!.textContent = path;
      button.title = (snippet || title) + ' · ' + path;
      return button;
    });
    list.replaceChildren(...buttons);
    list.scrollTop = 0;
    status.textContent =
      !hits.length && !count
        ? 'No matches. Try a component, screen or field name.'
        : [
            count && (count === 1 ? '1 screen' : count + ' screens'),
            hits.length && (hits.length === 1 ? '1 layer' : hits.length + ' layers'),
          ]
            .filter(Boolean)
            .join(' · ');
  }
  function clear() {
    if (!input.value) return;
    input.value = '';
    filter();
  }
  list.onclick = (event) => {
    const id = (event.target as Element).closest<HTMLElement>('[data-match]')?.dataset.match;
    if (id) select(id);
  };
  function keys(event: KeyboardEvent) {
    if (!input.value || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const targets = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('[data-screens-nav] button:not([hidden]),[data-match]'),
    );
    const target = event.target as HTMLButtonElement;
    if (event.key === 'Escape') {
      clear();
      input.focus();
    } else if (event.key === 'Enter' && event.target === input) {
      targets[0]?.click();
    } else if (event.target !== input && (event.key === 'Home' || event.key === 'End')) {
      targets.at(event.key === 'Home' ? 0 : -1)?.focus();
    } else if (
      ['ArrowDown', 'ArrowUp'].includes(event.key) ||
      (event.target !== input && ['ArrowLeft', 'ArrowRight'].includes(event.key))
    ) {
      const next = targets.indexOf(target) + (['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1);
      (next < 0 ? input : targets[next])?.focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
  input.oninput = filter;
  for (const region of [input, nav, list] as HTMLElement[])
    region.addEventListener('keydown', keys, { signal, capture: true });
  return { input, filter, clear };
}
