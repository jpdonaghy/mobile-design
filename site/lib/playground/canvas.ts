import { caption, components, composable, pinned } from './catalog.ts';
import { accepts, bounds, entries, isSlot, placementProblem, type Design, type Entry } from './model.ts';

type Box = { tree?: boolean; id: string; x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };
type Placement = { id: string; at: number; side: 'inside' | 'after' | 'before'; across: boolean };

// One placement rule for both the tree and the rendered device. Positions
// are relative to the original child list, just as they are in move().
function locate(
  from: Entry,
  over: Entry,
  index: Map<string, Entry>,
  x: number,
  y: number,
  tree = false,
): Placement | 'unchanged' | undefined {
  if (from === over || over.parents.includes(from.item)) return;
  const parent = over.parents.at(-1);
  const across = !tree && parent?.direction === 'row';
  const t = across ? x : y;
  const inside = (!parent || (t > 0.22 && t < 0.78)) && accepts(over, from.item);
  const dest = inside ? over : parent && index.get(parent.id);
  if (!dest || !accepts(dest, from.item)) return;
  const previous = from.parents.at(-1);
  if (
    !previous ||
    (previous !== dest.item && previous.type === 'page-footer' && previous.children!.length === 1)
  )
    return;
  const { first, end } = bounds(dest.item);
  const at = inside ? end : over.index + Number(t > 0.5);
  if (at < first || at > end) return;
  if (dest.item === previous && (at === from.index || at === from.index + 1)) return 'unchanged';
  return { id: dest.item.id, at, side: inside ? 'inside' : t > 0.5 ? 'after' : 'before', across };
}

export function placement(...args: Parameters<typeof locate>) {
  const result = locate(...args);
  return result === 'unchanged' ? undefined : result;
}

function position(node: HTMLElement, box: Box) {
  Object.assign(node.style, {
    left: box.x + 'px',
    top: box.y + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
  });
}

export function canvasTools(
  root: HTMLElement,
  signal: AbortSignal,
  context: () => { design: Design; focus: string; active: boolean },
  rows: Map<string, HTMLElement>,
  drop: (id: string, to: string, at: number) => void,
  isolate: (id: string) => void,
) {
  const host = root.querySelector<HTMLElement>('[data-playground]')!;
  const duo = root.querySelector<HTMLElement>('[data-duo] .device-example')!;
  const outline = root.querySelector<HTMLElement>('[data-canvas-guide]')!;
  const tag = outline.querySelector('span')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const stack = root.querySelector<HTMLElement>('[data-stack]')!;
  const origin = root.querySelector<HTMLElement>('[data-origin]')!;
  const card = root.querySelector<HTMLElement>('[data-drag-card]')!;
  const hint = card.querySelector('small')!;
  let landing: HTMLElement | undefined;
  let marked: HTMLElement | undefined;
  let last: Point | undefined;
  let pending:
    (Point & { source: Entry; box: Box; pointer: number; target: Element; dragging: boolean }) | undefined;
  let frame = 0,
    suppress = false;
  let layers: Design['layers'] | undefined;
  let index = new Map<string, Entry>();
  let boxes: [string, number, number, number, number][] = [];
  host.addEventListener(
    'aura:hit',
    (event) => {
      boxes = JSON.parse((event as CustomEvent<string>).detail);
    },
    { signal },
  );
  function hit(p: Point, tree = false): Box[] {
    const { design, active } = context();
    if (!active || root.querySelector('dialog[open]')) return [];
    if (design.layers !== layers) {
      layers = design.layers;
      index = new Map(entries(layers).map((e) => [e.item.id, e]));
    }
    const target = document.elementFromPoint(p.x, p.y);
    if (!target) return [];
    if (tree && stack.contains(target)) {
      // Include the narrow space between rows so the line stays put
      // while crossing an insertion point.
      const branch =
        target.closest<HTMLElement>('[data-node]') ??
        document.elementFromPoint(p.x, p.y + 2)?.closest<HTMLElement>('[data-node]');
      if (!branch) return [];
      const { x, y, width, height } = branch.getBoundingClientRect();
      return [{ id: branch.dataset.node!, tree: true, x, y, width, height }];
    }
    if (duo.contains(target)) {
      const path: Box[] = [];
      for (
        let node = target.closest<HTMLElement>('[data-layer]');
        node && duo.contains(node);
        node = node.parentElement?.closest<HTMLElement>('[data-layer]') ?? null
      ) {
        const b = node.getBoundingClientRect();
        path.push({ id: node.dataset.layer!, x: b.x, y: b.y, width: b.width, height: b.height });
      }
      return path;
    }
    if (!host.contains(target)) return [];
    const rect = host.getBoundingClientRect();
    boxes = [];
    host.dispatchEvent(
      new CustomEvent('aura:probe', {
        detail: JSON.stringify([(p.x - rect.x) / rect.width, (p.y - rect.y) / rect.height]),
      }),
    );
    return boxes.map(([id, x, y, w, h]) => ({
      id,
      x: rect.x + x * rect.width,
      y: rect.y + y * rect.height,
      width: w * rect.width,
      height: h * rect.height,
    }));
  }
  function mark(row?: HTMLElement, side?: Placement['side'] | 'blocked') {
    if (row === marked && row?.dataset.drop === side) return;
    marked?.removeAttribute('data-hover');
    marked?.removeAttribute('data-drop');
    landing?.removeAttribute('data-line');
    landing?.style.removeProperty('--line-depth');
    landing = undefined;
    marked = row;
    if (!row) return;
    if (!side) {
      row.dataset.hover = '';
      return;
    }
    row.dataset.drop = side;
    if (side === 'inside' || side === 'blocked') return;
    // An expanded group ends below its final visible descendant. The
    // insertion line still uses the group's indentation.
    landing = row;
    const depth = row.style.getPropertyValue('--depth');
    if (side === 'after') {
      while (
        landing.nextElementSibling instanceof HTMLElement &&
        Number(landing.nextElementSibling.style.getPropertyValue('--depth')) > Number(depth)
      )
        landing = landing.nextElementSibling;
    }
    landing.style.setProperty('--line-depth', depth);
    landing.dataset.line = side;
  }
  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    mark();
    last = undefined;
    outline.hidden = true;
  }
  function reset() {
    clear();
    if (pending) {
      if (pending.dragging) suppress = true;
      rows.get(pending.source.item.id)?.removeAttribute('data-moving');
      if (root.hasPointerCapture(pending.pointer)) root.releasePointerCapture(pending.pointer);
    }
    pending = undefined;
    card.hidden = origin.hidden = true;
    root.removeAttribute('data-dragging');
  }
  const title = (e: Entry) =>
    rows.get(e.item.id)?.querySelector<HTMLButtonElement>('[data-select]')?.title || caption(e.item);
  function lift(from: Entry, box: Box) {
    root.dataset.dragging = '';
    rows.get(box.id)?.setAttribute('data-moving', '');
    if (!box.tree) {
      position(origin, box);
      origin.hidden = false;
    }
    card.querySelector('path')!.setAttribute('d', components[from.item.type]!.icon);
    card.querySelector('strong')!.textContent = title(from);
  }
  // Stay close to the pointer without covering a nearby insertion edge.
  function follow(p: Point, box?: Box, dest?: Placement) {
    const left = p.x + 310 > innerWidth,
      above = p.y + 134 > innerHeight || (!!box?.tree && !!pending && p.y > 140 && p.y < pending.y - 8);
    let x = p.x,
      y = p.y;
    if (box && dest?.side === 'inside') {
      const edge = box.y + (above ? 0 : box.height);
      if (Math.abs(edge - y) < 54) y = edge;
    } else if (box && dest) {
      const after = dest.side === 'after';
      if (dest.across && left !== after) {
        const edge = box.x + (after ? box.width : 0);
        if (Math.abs(edge - x) < 48) x = edge;
      } else if (!dest.across && above !== after) {
        const edge = box.y + (after ? box.height : 0);
        if (Math.abs(edge - y) < 54) y = edge;
      }
    }
    const offset = (v: number, flip: boolean) => (flip ? `calc(${v - 16}px - 100%)` : `${v + 16}px`);
    // Translate before the lift animation scales the card around its corner.
    card.style.translate = `${offset(x, left)} ${offset(y, above)}`;
    card.hidden = false;
  }
  function drag(p: Point, from: Entry) {
    let path = hit(p, true);
    // Forgive small gaps between painted layers. Probe only while over
    // otherwise empty space on the device, never between panels.
    if (!path.length && host.contains(document.elementFromPoint(p.x, p.y))) {
      path = hit({ x: p.x, y: p.y - 8 });
      if (!path.length) path = hit({ x: p.x, y: p.y + 8 });
    }
    let box = path[0];
    let dest: Placement | undefined;
    let sameSlot = false;
    let outside = false;
    const { focus } = context();
    for (const b of path) {
      const over = index.get(b.id);
      if (!over || over.item === from.item || over.parents.includes(from.item)) break;
      const result = locate(from, over, index, (p.x - b.x) / b.width, (p.y - b.y) / b.height, b.tree);
      // Releasing in the current slot must not fall through to an
      // enclosing group and silently change the level of the layer.
      if (result === 'unchanged') {
        sameSlot = true;
        break;
      }
      if (result) {
        // The isolated root still has a parent in the complete document.
        // Its outer edges must never insert into that invisible parent.
        if (focus && result.id !== focus && !index.get(result.id)!.parents.some((n) => n.id === focus)) {
          outside = true;
          break;
        }
        dest = result;
        box = b;
        break;
      }
    }
    const over = box && index.get(box.id);
    const own = over && (over.item === from.item || over.parents.includes(from.item));
    const side = dest?.side;
    const tip =
      dest && over
        ? (side === 'inside' ? 'Into ' : side === 'before' ? 'Before ' : 'After ') + title(over)
        : !over || own
          ? 'Drag to a new position'
          : sameSlot
            ? 'Already in this position'
            : outside
              ? 'Exit isolation to move outside this group.'
              : (placementProblem(over, from.item) ?? 'Choose another position');
    if (hint.textContent !== tip) hint.textContent = tip;
    const state = side ?? (over && !own && !sameSlot ? 'blocked' : 'moving');
    if (card.dataset.dragCard !== state) card.dataset.dragCard = state;
    follow(p, box, dest);
    if (!box || state === 'moving') mark();
    else mark(rows.get(box.id), state);
    outline.hidden = !box || !!box.tree || state === 'moving';
    if (!outline.hidden && box) {
      outline.removeAttribute('data-measure');
      outline.dataset.canvasGuide = side ?? 'blocked';
      outline.dataset.layerId = box.id;
      outline.toggleAttribute('data-across', !!dest?.across);
      position(outline, box);
    }
    return dest;
  }
  function display(p: Point, measure: boolean) {
    if (pending?.dragging) return drag(p, pending.source);
    const path = hit(p);
    const box = path[0];
    const over = box && index.get(box.id);
    if (!box || !over) {
      clear();
      return;
    }
    const item = over.item;
    last = { x: p.x, y: p.y };
    outline.removeAttribute('data-measure');
    let label = caption(item);
    if (measure) {
      const hostWidth = root.hasAttribute('data-split')
        ? duo.offsetWidth
        : Number(host.dataset.screen!.split('x')[0]);
      const ratio = hostWidth / (root.hasAttribute('data-split') ? duo : host).getBoundingClientRect().width;
      const parent = path[1];
      label = Math.round(box.width * ratio) + ' × ' + Math.round(box.height * ratio);
      if (parent) {
        const gaps = [
          box.y - parent.y,
          parent.x + parent.width - box.x - box.width,
          parent.y + parent.height - box.y - box.height,
          box.x - parent.x,
        ];
        outline.dataset.measure = '';
        for (const [i, side] of ['top', 'right', 'bottom', 'left'].entries())
          outline.style.setProperty('--gap-' + side, Math.max(0, gaps[i]!) + 'px');
        label += '  ·  Insets ' + gaps.map((n) => Math.round(n * ratio)).join(' / ');
      }
    }
    mark(rows.get(box.id));
    outline.hidden = false;
    outline.dataset.canvasGuide = 'hover';
    outline.dataset.layerId = box.id;
    outline.removeAttribute('data-across');
    outline.toggleAttribute('data-movable', !measure && movable(over));
    outline.toggleAttribute('data-below', box.y < 91);
    if (tag.textContent !== label) tag.textContent = label;
    position(outline, box);
  }
  function movable(source: Entry) {
    const { focus } = context();
    return (
      source.parents.length > 0 &&
      !isSlot(source.item) &&
      !pinned(source.item) &&
      (!focus || source.parents.some((n) => n.id === focus))
    );
  }
  // Pointer capture keeps the move alive between panels. Also support a
  // long Layers list without depending on native HTML drag autoscroll.
  function track(p: Point, measure: boolean) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (pending?.dragging) {
        last = { x: p.x, y: p.y };
        const rect = stack.getBoundingClientRect();
        if (p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom) {
          const edge = 24;
          const step = Math.max(0, p.y - rect.bottom + edge) - Math.max(0, rect.top + edge - p.y);
          if (
            step &&
            (step < 0 ? stack.scrollTop > 0 : stack.scrollTop + stack.clientHeight < stack.scrollHeight)
          ) {
            stack.scrollTop += Math.sign(step) * Math.ceil(Math.abs(step) / 3);
            track(p, false);
          }
        }
      }
      display(p, measure);
    });
  }
  stack.addEventListener(
    'scroll',
    () => {
      if (pending?.dragging && last && !frame) track(last, false);
    },
    { signal },
  );
  const capture = { signal, capture: true };
  const device = (e: Event) =>
    e.target instanceof Node && (host.contains(e.target) || duo.contains(e.target));
  window.addEventListener(
    'pointerdown',
    (e) => {
      suppress = false;
      if (e.button !== 0 || e.pointerType !== 'mouse' || !e.isPrimary) return;
      if (!device(e) && !(e.target instanceof Element && e.target.closest('[data-select][data-movable]')))
        return;
      const box = hit(e, true)[0],
        source = box && index.get(box.id);
      if (!box || !source || !movable(source)) return;
      pending = {
        box,
        x: e.x,
        y: e.y,
        pointer: e.pointerId,
        target: e.target as Element,
        source,
        dragging: false,
      };
    },
    capture,
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || !e.isPrimary) return;
      if (pending && !(e.buttons & 1)) reset();
      if (
        pending &&
        pending.pointer === e.pointerId &&
        !pending.dragging &&
        Math.hypot(e.x - pending.x, e.y - pending.y) > 5
      ) {
        pending.dragging = true;
        lift(pending.source, pending.box);
        root.setPointerCapture(e.pointerId);
        // Stop the original Flutter tap or scroll recognizer only once a move
        // crosses the drag threshold. Touch scrolling and action taps stay native.
        if (!pending.box.tree)
          pending.target.dispatchEvent(
            new PointerEvent('pointercancel', {
              pointerId: e.pointerId,
              pointerType: 'mouse',
              bubbles: true,
              isPrimary: true,
            }),
          );
      }
      if (!pending && (!device(e) || e.buttons)) {
        if (!outline.hidden || frame) clear();
        return;
      }
      if (pending?.dragging) {
        e.stopPropagation();
        e.preventDefault();
      }
      track(e, e.altKey);
    },
    capture,
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      if (!pending || pending.pointer !== e.pointerId) return;
      if (!pending.dragging) {
        pending = undefined;
        return;
      }
      e.stopPropagation();
      const from = pending.source.item;
      const dest = display(e, false);
      reset();
      if (dest) {
        status.textContent = caption(from) + ' · ' + hint.textContent;
        drop(from.id, dest.id, dest.at);
      } else status.textContent = 'Move cancelled. Choose a compatible container or an insertion line.';
    },
    capture,
  );
  window.addEventListener(
    'click',
    (e) => {
      if (!pending?.dragging && (!suppress || e.detail === 0)) return;
      suppress = false;
      if (e.target instanceof Node && root.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    capture,
  );
  root.addEventListener(
    'dblclick',
    (e) => {
      if (!device(e)) return;
      const box = hit(e)[0],
        entry = box && index.get(box.id);
      if (!entry) return;
      const item = [...entry.parents, entry.item].reverse().find(composable);
      if (item && !root.hasAttribute('data-split')) isolate(item.id);
    },
    { signal },
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (last && !pending && e.key === 'Alt' && !e.repeat) display(last, true);
      if (!pending?.dragging) return;
      if (e.key === 'Tab') return reset();
      if (['Escape', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape') reset();
      }
    },
    capture,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (last && !pending && e.key === 'Alt') display(last, false);
    },
    capture,
  );
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (e.isTrusted) reset();
    },
    capture,
  );
  root.addEventListener(
    'lostpointercapture',
    (e) => {
      // Flutter can release its own capture as the editor takes over.
      if (e.target === root && pending?.pointer === e.pointerId) reset();
    },
    { signal },
  );
  window.addEventListener('blur', reset, { signal });
  root.addEventListener(
    'pointerleave',
    () => {
      if (!pending?.dragging) clear();
    },
    { signal },
  );
  root.addEventListener(
    'wheel',
    (e) => {
      if (!pending?.dragging) clear();
      else if (!(e.target instanceof Node && stack.contains(e.target))) e.preventDefault();
    },
    { signal, passive: false },
  );
  window.addEventListener('resize', reset, { signal });
  signal.addEventListener('abort', reset);
  return reset;
}
