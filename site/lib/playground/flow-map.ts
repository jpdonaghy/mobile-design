import type { routes } from './checks.ts';

type Route = ReturnType<typeof routes>[number];
type Point = { x: number; y: number };
const path = () => document.createElementNS('http://www.w3.org/2000/svg', 'path');

// Use the right margin for returns to the same screen. Nest the arcs in
// port order so a manager link and a reports link can be followed separately.
function wire(start: Point, end: Point, height: number, lane: number, loop: boolean) {
  const { x, y } = start,
    { x: tx, y: ty } = end;
  const head = loop ? ' m6 -4 -6 4 6 4' : ' m-6 -4 6 4 -6 4';
  const from = `M${x} ${y}`;
  if (loop) {
    const right = x + 22 + lane;
    return from + ` H${right - 12} q12 0 12 -12 V${ty + 12} q0 -12 -12 -12 H${tx}` + head;
  }
  if (tx > x && tx - x < 160) {
    const bend = (tx - x) * 0.55;
    return from + ` C${x + bend} ${y} ${tx - bend} ${ty} ${tx} ${ty}` + head;
  }
  // Long or backward connections stay in the gutters around the cards.
  const inset = 14 + (lane % 5) * 6,
    bottom = height - inset,
    turn = tx > x ? 10 : -10;
  return (
    from +
    ` H${x + inset - 10} q10 0 10 10 V${bottom - 10} q0 10 ${turn} 10 H${tx - inset - turn} q${turn} 0 ${turn} -10 V${ty + 10} q0 -10 10 -10 H${tx}` +
    head
  );
}

export function flowMap(
  dialog: HTMLDialogElement,
  cards: Map<string, HTMLButtonElement>,
  ports: Map<Route, HTMLButtonElement>,
  choices: (link: Route) => string[],
  connect: (link: Route, id: string) => void,
) {
  const view = dialog.querySelector<HTMLElement>('.pg-map-view')!;
  const map = dialog.querySelector<HTMLElement>('.pg-map')!;
  const svg = dialog.querySelector<SVGSVGElement>('[data-wires]')!;
  const status = dialog.querySelector('footer small')!;
  const paths = new Map<Route, SVGPathElement>();
  const controller = new AbortController();
  const { signal } = controller;
  let active: Route | undefined, traced: Route | undefined;
  let pending:
    { pointer: number; start: Point; scroll: Point; source?: Route; dragging: boolean } | undefined;
  let latestPoint: Point | undefined;
  let frame = 0,
    suppress = false;
  const preview = path();
  preview.setAttribute('data-preview-wire', '');
  let target: HTMLButtonElement | undefined,
    message = '';
  function trace(link?: Route) {
    if (traced) {
      paths.get(traced)?.removeAttribute('data-traced');
      cards.get(traced.target)?.parentElement?.removeAttribute('data-traced');
    }
    traced = link;
    if (link) {
      paths.get(link)?.setAttribute('data-traced', '');
      cards.get(link.target)?.parentElement?.setAttribute('data-traced', '');
    }
  }
  // CSS zoom scales both the SVG and the cards. Convert viewport pixels
  // once per update, including when the map is scrolled or centered.
  function space() {
    const bounds = map.getBoundingClientRect(),
      ratio = bounds.width / map.offsetWidth;
    return (x: number, y: number) => ({ x: (x - bounds.x) / ratio, y: (y - bounds.y) / ratio });
  }
  const center = (rect: DOMRect) => rect.y + rect.height / 2;
  function draw(selected?: Route) {
    active = selected;
    trace();
    paths.clear();
    const local = space(),
      height = map.offsetHeight;
    const groups = new Map<string, Route[]>();
    for (const link of ports.keys()) {
      if (!cards.has(link.target)) continue;
      const key = (link.target === link.page.id ? 'loop:' : 'to:') + link.target;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(link);
    }
    let lane = 0;
    for (const group of groups.values()) {
      const b = cards.get(group[0]!.target)!.getBoundingClientRect();
      const slots = Math.max(1, group.length - 1);
      const step = Math.min(13, (b.height - 20) / slots);
      const gap = Math.min(8, 24 / slots);
      group.forEach((link, i) => {
        const a = ports.get(link)!.getBoundingClientRect();
        const loop = link.page.id === link.target;
        const dy = (i - (group.length - 1) / 2) * step * (loop ? -1 : 1);
        const line = path();
        const from = local(a.right, center(a)),
          to = local(loop ? b.right : b.left, center(b) + dy);
        line.setAttribute('d', wire(from, to, height, loop ? i * gap : lane++, loop));
        paths.set(link, line);
      });
    }
    svg.replaceChildren(...paths.values());
    trace(active);
    pannable();
  }
  function begin(e: PointerEvent, source?: Route) {
    if (!e.isPrimary || e.button !== 0 || e.pointerType === 'touch' || source?.fixed) return;
    pending = {
      pointer: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      scroll: { x: view.scrollLeft, y: view.scrollTop },
      source,
      dragging: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  for (const [link, port] of ports) {
    const reveal = () => {
      if (!pending?.dragging && !active) trace(link);
    };
    const restore = () => {
      if (!pending?.dragging && !active) trace();
    };
    port.onpointerenter = port.onfocus = reveal;
    port.onpointerleave = port.onblur = restore;
    port.onpointerdown = (e) => begin(e, link);
  }
  view.addEventListener(
    'pointerdown',
    (e) => {
      suppress = false;
      if (!(e.target as Element).closest('article') && view.hasAttribute('data-pannable')) begin(e);
    },
    { signal },
  );
  view.addEventListener(
    'click',
    (e) => {
      // Space can dispatch a keyboard click on keyup while the pointer
      // is held, even after cancelling its keydown.
      if (pending?.dragging || (suppress && e.detail)) {
        if (!pending?.dragging) suppress = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    { capture: true, signal },
  );
  // A wheel or trackpad can move the destination under a stationary
  // pointer. Use the same hit test for scrolling, edge panning and release.
  function scheduleAim() {
    if (!latestPoint || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (latestPoint && pending?.source) aim(latestPoint, pending.source, true);
    });
  }
  view.addEventListener('scroll', scheduleAim, { signal });
  function aim(p: Point, link: Route, scroll: boolean) {
    const rect = view.getBoundingClientRect();
    const inside = p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom;
    if (scroll && inside) {
      const edge = (v: number, min: number, max: number) =>
        Math.round((Math.max(0, v - max + 36) - Math.max(0, min + 36 - v)) / 3);
      const x = view.scrollLeft,
        y = view.scrollTop;
      view.scrollBy(edge(p.x, rect.left, rect.right), edge(p.y, rect.top, rect.bottom));
      if (x !== view.scrollLeft || y !== view.scrollTop) scheduleAim();
    }
    const hit = inside && document.elementFromPoint(p.x, p.y)?.closest('article[data-accepts-link]');
    const next = hit ? hit.querySelector<HTMLButtonElement>('[data-flow-page]')! : undefined;
    if (next !== target) {
      target?.parentElement?.removeAttribute('data-landing');
      target = next;
      target?.parentElement?.setAttribute('data-landing', '');
    }
    const label = target?.querySelector('strong')?.textContent;
    const text = label
      ? link.name + ' → ' + label
      : map.querySelector('[data-accepts-link]')
        ? 'Drag ' + link.name + ' to a highlighted screen.'
        : 'No compatible screens for ' + link.name + '.';
    if (status.textContent !== text) status.textContent = text;
    const local = space();
    const a = ports.get(link)!.getBoundingClientRect();
    const start = local(a.right, center(a));
    if (target) {
      const b = target.getBoundingClientRect();
      const loop = target.dataset.flowPage === link.page.id;
      preview.setAttribute(
        'd',
        wire(start, local(loop ? b.right : b.left, center(b)), map.offsetHeight, 0, loop),
      );
    } else {
      // A wire dragged off the viewport must not extend the scrollable map.
      const end = local(Math.min(p.x, rect.right - 10), Math.min(p.y, rect.bottom - 10)),
        bend = Math.min(75, Math.abs(end.x - start.x) * 0.55);
      preview.setAttribute(
        'd',
        `M${start.x} ${start.y} C${start.x + bend} ${start.y} ${end.x - bend} ${end.y} ${end.x} ${end.y} m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0`,
      );
    }
  }
  view.addEventListener(
    'pointermove',
    (e) => {
      if (!pending || pending.pointer !== e.pointerId) return;
      const { start, source, scroll } = pending;
      const point = { x: e.clientX, y: e.clientY };
      const dx = point.x - start.x,
        dy = point.y - start.y;
      if (!pending.dragging) {
        if (Math.hypot(dx, dy) < 5) return;
        suppress = pending.dragging = true;
        if (source) {
          trace();
          message = status.textContent!;
          view.dataset.linking = '';
          ports.get(source)!.dataset.lifted = '';
          paths.get(source)?.setAttribute('data-original-wire', '');
          for (const id of choices(source)) cards.get(id)!.parentElement!.dataset.acceptsLink = '';
          svg.append(preview);
        } else view.dataset.panning = '';
      }
      if (!source) return view.scrollTo(scroll.x - dx, scroll.y - dy);
      latestPoint = point;
      scheduleAim();
    },
    { signal },
  );
  function finish(e?: PointerEvent) {
    if (!pending) return;
    const { source, pointer, dragging } = pending;
    pending = undefined;
    latestPoint = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    const owner = source ? ports.get(source)! : view;
    if (owner.hasPointerCapture(pointer)) owner.releasePointerCapture(pointer);
    if (!dragging) return;
    view.removeAttribute('data-panning');
    if (!source) return;
    if (e) aim({ x: e.clientX, y: e.clientY }, source, false);
    const id = target?.dataset.flowPage;
    target?.parentElement?.removeAttribute('data-landing');
    target = undefined;
    preview.remove();
    view.removeAttribute('data-linking');
    owner.removeAttribute('data-lifted');
    paths.get(source)?.removeAttribute('data-original-wire');
    for (const card of cards.values()) card.parentElement!.removeAttribute('data-accepts-link');
    status.textContent = message;
    trace(active);
    if (e && id) connect(source, id);
  }
  view.addEventListener(
    'pointerup',
    (e) => {
      if (pending?.pointer === e.pointerId) finish(e);
    },
    { signal },
  );
  for (const type of ['pointercancel', 'lostpointercapture'])
    view.addEventListener(type, () => finish(), { signal });
  dialog.addEventListener(
    'keydown',
    (e) => {
      if (!pending?.dragging) return;
      if (e.key === 'Tab') finish();
      if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
    },
    { signal },
  );
  window.addEventListener('blur', () => finish(), { signal });
  document.addEventListener('astro:before-swap', () => dialog.close(), { signal });
  function pannable() {
    scheduleAim();
    view.toggleAttribute(
      'data-pannable',
      view.scrollWidth > view.clientWidth + 1 || view.scrollHeight > view.clientHeight + 1,
    );
  }
  const resize = new ResizeObserver(pannable);
  resize.observe(view);
  dialog.addEventListener(
    'close',
    () => {
      finish();
      controller.abort();
      resize.disconnect();
      if (!dialog.open) svg.replaceChildren();
    },
    { once: true },
  );
  return {
    draw,
    cancel() {
      if (!pending) return false;
      finish();
      return true;
    },
  };
}
