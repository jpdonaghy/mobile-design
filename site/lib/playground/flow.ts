import { components, type Layer } from './catalog.ts';
import { routes } from './checks.ts';
import { flowMap } from './flow-map.ts';
import type { FlowTools } from './flow-action-panel.ts';
import { bindingOptions, entries, type Design } from './model.ts';

type Route = ReturnType<typeof routes>[number];
function element<K extends keyof HTMLElementTagNameMap>(tag: K, label = '') {
  const el = document.createElement(tag);
  el.textContent = label;
  return el;
}

// Breadth-first ranks keep forms near the screen that opens them and
// terminate on cycles. Disconnected screens still have a place on the map.
export function flowColumns(pages: Layer[], links: Route[]) {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const rank = new Map<string, number>();
  if (pages.length) rank.set(pages[0]!.id, 0);
  for (const [id, level] of rank) {
    for (const link of links)
      if (link.page.id === id && link.target && !rank.has(link.target) && byId.has(link.target))
        rank.set(link.target, level + 1);
  }
  const groups: Layer[][] = [];
  // Match the order of the outgoing actions. The authored screen sequence
  // and the positions of cards during staged edits stay untouched.
  for (const [id, level] of rank) (groups[level] ??= []).push(byId.get(id)!);
  const standalone = pages.filter((page) => !rank.has(page.id));
  if (standalone.length) groups.push(standalone);
  return groups;
}

export function showFlow(
  dialog: HTMLDialogElement,
  design: Design,
  current: string,
  visit: (id: string) => void,
  commit: (layers: Layer[], id: string) => void,
  tools: Omit<FlowTools, 'edit'>,
) {
  const get = <T extends HTMLElement = HTMLElement>(s: string) => dialog.querySelector<T>(s)!;
  const draft = { ...design, layers: structuredClone(design.layers) };
  const links = routes(draft);
  const original = new Map(links.map((l) => [l, l.target]));
  const columns = get('[data-columns]'),
    view = get('.pg-map-view'),
    map = get('.pg-map');
  const status = get('footer small'),
    count = get('[data-map-count]');
  const apply = get<HTMLButtonElement>('[data-apply-flow]'),
    back = get('[data-stop-link]');
  const destination = get<HTMLSelectElement>('[data-destination]');
  const closer = get('[data-close-flow]'),
    expand = get<HTMLButtonElement>('[data-expand-flow]');
  const fit = get('[data-fit]'),
    minus = get<HTMLButtonElement>('[data-out]'),
    plus = get<HTMLButtonElement>('[data-in]');
  const cards = new Map<string, HTMLButtonElement>(),
    ports = new Map<Route, HTMLButtonElement>();
  const extras = new Map<Layer, HTMLSelectElement>();
  const pages = draft.layers;
  const groups = flowColumns(pages, links);
  const zoomControls = get('.pg-zoom');
  const modes = document.createElement('aura-segments');
  modes.className = 'pg-choice pg-flow-modes';
  modes.role = 'group';
  modes.ariaLabel = 'Flow view';
  const routesMode = element('button', 'Map'), actionsMode = element('button', 'Actions');
  routesMode.ariaPressed = 'true';
  actionsMode.ariaPressed = 'false';
  modes.append(routesMode, actionsMode);
  zoomControls.before(modes);
  const detail = element('div');
  detail.className = 'pg-flow-actions';
  detail.hidden = true;
  view.after(detail);
  let pan: [number, number] = [0, 0];
  let last = design.selected;
  let disposed = false;
  let active: Route | undefined;
  let allowed: string[] = [];
  let zoom = 1,
    minimumZoom = 0.45,
    fitted = true;
  let motion: Animation | undefined;
  let restore: { x: number; y: number; left: number; top: number } | undefined;
  const options = (link: Route) => bindingOptions(link.entry, 'destination', draft, link.key);
  function connect(link: Route | undefined, id: string) {
    if (!link || link.fixed || (id && !options(link).some((o) => o.id === id))) return;
    active = link;
    link.entry.item[link.key] = link.target = id;
    stop();
  }
  function stop() {
    const prior = active;
    active = undefined;
    refresh();
    if (prior) {
      const port = ports.get(prior)!;
      (port.hidden ? extras.get(prior.page) : port)?.focus({ preventScroll: true });
    }
  }
  function activate(link: Route) {
    if (active === link) return stop();
    active = link;
    const choices = options(link);
    allowed = choices.map((o) => o.id);
    destination.replaceChildren(
      new Option('No destination', ''),
      ...choices.map((o) => new Option(o.name, o.id)),
    );
    destination.value = active.target;
    refresh();
    destination.focus({ preventScroll: true });
  }
  function refresh() {
    const changed = links.filter((l) => l.target !== original.get(l)).length;
    apply.disabled = !changed;
    destination.hidden = back.hidden = !active;
    actionsMode.disabled = !!active;
    const connected = links.filter((l) => l.target).length;
    count.textContent =
      pages.length +
      (pages.length === 1 ? ' screen' : ' screens') +
      ' · ' +
      connected +
      (connected === 1 ? ' link' : ' links');
    status.textContent = active
      ? 'Open from ' + active.name
      : changed
        ? changed + (changed === 1 ? ' pending change' : ' pending changes')
        : links.some((l) => !l.fixed)
          ? 'Drag an action to a screen, or click to choose a destination.'
          : 'Select a screen or step to inspect its layers.';
    for (const [id, button] of cards) {
      button.disabled = !!active && !allowed.includes(id);
      button.parentElement!.toggleAttribute('data-receiver', !!active && !button.disabled);
    }
    for (const [link, port] of ports) {
      const target = pages.find((p) => p.id === link.target);
      // Keep a removed optional route in place until Apply so it can be restored.
      port.hidden =
        !link.target &&
        !original.get(link) &&
        link !== active &&
        !(
          link.key === 'target' &&
          (link.entry.item.type === 'collection' ||
            link.entry.item.type === 'action-row' ||
            (link.entry.item.type === 'button' && link.page.type !== 'modal'))
        );
      port.ariaPressed = String(active === link);
      port.toggleAttribute('data-edited', link.target !== original.get(link));
      port.toggleAttribute('data-connected', !!target);
      port.title = link.name + ' → ' + (target?.label || 'No destination');
      port.ariaLabel = port.title;
      port.querySelector('small')!.textContent =
        target?.label === link.name ? '' : target?.label || 'Connect';
    }
    for (const [page, picker] of extras) {
      const remaining = links.filter((l) => l.page === page && ports.get(l)!.hidden);
      picker.hidden = !remaining.length;
      picker.replaceChildren(
        new Option('＋ Connect action', ''),
        ...remaining.map((l) => new Option(l.name, String(links.indexOf(l)))),
      );
    }
    // An optional connection can add a row to a card. Refit the live
    // layout while preserving the designer's manual zoom and pan.
    if (fitted) fitAll();
    else diagram.draw(active);
  }
  function open(id: string) {
    if (active) return;
    if (!apply.disabled) {
      status.textContent = 'Apply or cancel your edits before leaving the map.';
      return;
    }
    dialog.close();
    visit(id);
  }
  // Inspect a staged destination without committing it. Switching views
  // preserves the edit batch, fullscreen mode and the exact manual pan.
  async function inspect(id: string) {
    if (active || view.hidden) return;
    const { actionPanel } = await import('./flow-action-panel.ts');
    if (disposed || !dialog.open || active || view.hidden) return;
    pan = [view.scrollLeft, view.scrollTop];
    view.hidden = zoomControls.hidden = true;
    detail.hidden = false;
    routesMode.ariaPressed = 'false';
    actionsMode.ariaPressed = 'true';
    if (apply.disabled) status.textContent = 'Follow a possible next action, or try the journey in Preview.';
    actionPanel(detail, draft, id, current, !apply.disabled, {
      ...tools, edit: open,
      inspect(issue) { dialog.close(); tools.inspect(issue); },
      preview(point) { dialog.close(); tools.preview(point); },
    }, (selected) => { last = selected; });
  }
  function showMap() {
    if (detail.hidden) return;
    detail.hidden = true;
    detail.replaceChildren();
    view.hidden = zoomControls.hidden = false;
    routesMode.ariaPressed = 'true';
    actionsMode.ariaPressed = 'false';
    refresh();
    if (!fitted) view.scrollTo(...pan);
    routesMode.focus();
  }
  actionsMode.onclick = () => void inspect(last);
  routesMode.onclick = showMap;
  columns.replaceChildren();
  for (const group of groups) {
    const column = element('div');
    columns.append(column);
    for (const page of group) {
      const node = element('article'),
        title = element('button');
      node.toggleAttribute('data-current', page.id === current);
      title.dataset.flowPage = page.id;
      const kind = components[page.type]!.name;
      title.append(
        element('small', String(pages.indexOf(page) + 1).padStart(2, '0') + '   ·   ' + kind),
        element('strong', page.label || kind),
      );
      title.title = page.label || kind;
      title.onclick = () => (active ? connect(active, page.id) : open(page.id));
      cards.set(page.id, title);
      node.append(title);
      node.onclick = (event) => {
        if (active && event.target === node) connect(active, page.id);
      };
      column.append(node);
      const layers = entries([page]);
      for (const { item } of layers) {
        if (item.type !== 'record-action') continue;
        const action = element('button', item.label);
        action.dataset.flowAction = item.id;
        action.ariaLabel = item.label;
        action.title = 'Trace ' + item.label;
        action.onclick = () => active ? cards.get(page.id)!.click() : void inspect(item.id);
        node.append(action);
      }
      const parts = layers.filter(
        (e) => e.item.operation || ['step', 'list-pane', 'detail-pane'].includes(e.item.type),
      );
      for (const { item } of parts) {
        const step = element(
          'button',
          item.operation ? item.label + ' · ' + item.operation : item.label || components[item.type]!.name,
        );
        step.dataset.flowStep = item.id;
        step.onclick = () => (active ? cards.get(page.id)!.click() : open(item.id));
        step.title = step.textContent!;
        node.append(step);
      }
      for (const link of links.filter((l) => l.page === page)) {
        const port = element('button');
        port.dataset.route = link.entry.item.id;
        port.dataset.key = link.key;
        port.append(element('span', link.name), element('small'));
        port.disabled = link.fixed;
        port.onclick = () => activate(link);
        node.append(port);
        ports.set(link, port);
      }
      const more = element('select');
      more.ariaLabel = 'Connect action on ' + page.label;
      more.onchange = () => {
        if (more.value) activate(links[Number(more.value)]!);
      };
      extras.set(page, more);
      node.append(more);
    }
  }
  const diagram = flowMap(dialog, cards, ports, (link) => options(link).map((o) => o.id), connect);
  function center() {
    return {
      x: (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth,
      y: (view.scrollTop + view.clientHeight / 2) / view.scrollHeight,
    };
  }
  function scale(n: number, focus = center()) {
    motion?.cancel();
    zoom = Math.max(minimumZoom, Math.min(1.6, n));
    map.style.zoom = String(zoom);
    fit.textContent = Math.round(zoom * 100) + '%';
    minus.disabled = zoom <= minimumZoom;
    plus.disabled = zoom >= 1.6;
    view.scrollTo(
      focus.x * view.scrollWidth - view.clientWidth / 2,
      focus.y * view.scrollHeight - view.clientHeight / 2,
    );
    diagram.draw(active);
  }
  function fitAll() {
    fitted = true;
    restore = undefined;
    // Measure at the same scale every time. Fractional CSS zoom changes
    // line wrapping and pixel rounding, particularly on tall maps.
    map.style.zoom = '1';
    let fittedZoom = Math.min(1, view.clientWidth / map.offsetWidth, view.clientHeight / map.offsetHeight);
    // Recheck the rendered extents after reflow. Integer scroll dimensions
    // catch even the scrollbar caused by rounding a fractional card height.
    for (let pass = 0; pass < 3; pass++) {
      map.style.zoom = String(fittedZoom);
      const correction = Math.min(view.clientWidth / view.scrollWidth, view.clientHeight / view.scrollHeight);
      if (correction >= 1) break;
      fittedZoom *= correction;
    }
    // Large flows can need a smaller overview than the usual zoom range.
    // Let zooming out return to that overview after a manual zoom in.
    minimumZoom = Math.min(0.45, fittedZoom);
    scale(fittedZoom, { x: 0, y: 0 });
  }
  function setFullscreen(full: boolean) {
    dialog.toggleAttribute('data-fullscreen', full);
    expand.title = expand.ariaLabel = full ? 'Exit full screen' : 'Full screen';
  }
  function toggleFullscreen() {
    diagram.cancel();
    const entering = !dialog.hasAttribute('data-fullscreen');
    if (view.hidden) return setFullscreen(entering);
    const focus = center();
    const previous = zoom;
    // A larger viewport can clamp a pan near an edge. Remember the original
    // center on each axis unless the designer moved it while expanded.
    if (!entering && restore) {
      if (view.scrollLeft === restore.left) focus.x = restore.x;
      if (view.scrollTop === restore.top) focus.y = restore.y;
    }
    setFullscreen(entering);
    if (!fitted) {
      scale(zoom, focus);
      restore = entering ? { ...focus, left: view.scrollLeft, top: view.scrollTop } : undefined;
      return;
    }
    fitAll();
    // The cards and wires move as one surface. Only the final layout is drawn.
    if (
      zoom !== previous &&
      !view.hasAttribute('data-pannable') &&
      document.documentElement.dataset.motion !== 'reduced' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      motion = map.animate([{ scale: String(previous / zoom) }, { scale: '1' }], {
        duration: 220,
        easing: getComputedStyle(dialog).getPropertyValue('--aura-decelerate').trim(),
      });
    }
  }
  function resize() {
    if (dialog.open && !view.hidden && fitted && !view.hasAttribute('data-linking')) fitAll();
  }
  function step(by: number) {
    fitted = false;
    restore = undefined;
    scale(zoom + by);
  }
  fit.onclick = fitAll;
  minus.onclick = () => step(-0.15);
  plus.onclick = () => step(0.15);
  expand.onclick = toggleFullscreen;
  destination.onchange = () => connect(active, destination.value);
  closer.onclick = get('[data-cancel-flow]').onclick = () => dialog.close();
  function backOut(event: Event) {
    if (diagram.cancel()) return event.preventDefault();
    if (active) {
      event.preventDefault();
      stop();
    } else if (!detail.hidden) {
      event.preventDefault();
      showMap();
    } else if (dialog.hasAttribute('data-fullscreen')) {
      event.preventDefault();
      toggleFullscreen();
    }
  }
  // Chrome can make subsequent native cancel events non-cancelable.
  // Consume Escape before it can close the dialog and lose a staged link.
  dialog.onkeydown = (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    if (event.repeat) return event.preventDefault();
    backOut(event);
  };
  dialog.oncancel = backOut;
  back.onclick = stop;
  apply.onclick = () => {
    dialog.close();
    commit(draft.layers, design.selected);
  };
  dialog.onclose = () => {
    disposed = true;
    modes.remove();
    detail.remove();
    view.hidden = zoomControls.hidden = false;
    if (dialog.open) return;
    window.removeEventListener('resize', resize);
    motion?.cancel();
    setFullscreen(false);
    columns.replaceChildren();
    closer.onclick =
      expand.onclick =
      get('[data-cancel-flow]').onclick =
      apply.onclick =
      fit.onclick =
      minus.onclick =
      plus.onclick =
      back.onclick =
        null;
    dialog.onclose = dialog.oncancel = dialog.onkeydown = destination.onchange = null;
  };
  window.addEventListener('resize', resize);
  dialog.showModal();
  refresh();
}
