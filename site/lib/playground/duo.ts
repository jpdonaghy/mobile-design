import { profiles, fitDevice } from '../preview/profiles.js';
import { surface, turn } from '../preview/device-motion.js';
import { createPreview } from '../../../features/schedule/preview.js';
import { entries, selectedScreen, type Design } from './model.ts';
import { type Selection, splitData, navigate, paintSplit } from './split.ts';

export function duoStage(root: HTMLElement, signal: AbortSignal, choose: (id: string) => void) {
  const pane = root.querySelector<HTMLElement>('[data-duo]')!;
  const canvas = pane.querySelector<HTMLElement>('.device-canvas')!;
  const shell = pane.querySelector<HTMLElement>('.device-body')!;
  const host = shell.querySelector<HTMLElement>('.device-example')!;
  const pose = root.querySelector<HTMLButtonElement>('[data-fold]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let profile: 'duo' | 'cover' =
    new URLSearchParams(location.search).get('device') === 'cover' ? 'cover' : 'duo';
  let motion: ReturnType<typeof turn> | undefined;
  let data: ReturnType<typeof splitData>;
  let selection: Selection;
  let selected = '',
    mode = '',
    stamp = '',
    oldSelection = '';
  let reference: ReturnType<typeof createPreview> | undefined;
  let comparison: { id: string; offsets: [string, number][] } | undefined;
  function fit() {
    if (pane.hidden || motion) return;
    const { width, height } = profiles[profile];
    const scale = fitDevice(canvas, shell, profile);
    host.style.width = width + 'px';
    host.style.height = height + 'px';
    host.style.transform = 'scale(' + scale + ')';
  }
  function show() {
    pane.dataset.profile = shell.dataset.geometry = profile;
    shell.querySelector('.phone-width')!.textContent = String(profiles[profile].width);
    shell.querySelector('.phone-height')!.textContent = String(profiles[profile].height);
    pose.querySelector('span')!.textContent = profiles[profile].action;
    pose.ariaLabel = profiles[profile].action + ' iPhone Duo';
    if (reference) {
      const state = reference.save();
      reference.show(profile);
      reference.restore(state);
    } else paintSplit(host, data, selection, profile === 'cover', selected);
    fit();
  }
  function settle() {
    motion?.remove();
    motion = undefined;
    fit();
  }
  function publish() {
    const url = new URL(location.href);
    if (pane.hidden) url.searchParams.delete('device');
    else url.searchParams.set('device', profile);
    if (location.href !== url.href) window.history.replaceState(window.history.state, '', url);
  }
  function fold() {
    const from = profile;
    const before =
      !motion && !reduced.matches && document.documentElement.dataset.motion !== 'reduced'
        ? surface(shell, canvas)
        : undefined;
    profile = from === 'duo' ? 'cover' : 'duo';
    show();
    publish();
    if (motion) {
      motion.reverse();
      return;
    }
    if (before) {
      const after = surface(shell, canvas);
      motion = turn(canvas, shell, { [from]: before, [profile]: after }, profile === 'duo', settle);
    }
  }
  pose.addEventListener('click', fold, { signal });
  const resize = new ResizeObserver(fit);
  resize.observe(canvas);
  window.addEventListener('resize', settle, { signal });
  reduced.addEventListener('change', settle, { signal });
  signal.addEventListener('abort', () => {
    resize.disconnect();
    settle();
  });
  host.addEventListener(
    'click',
    (e) => {
      if (reference || motion) return;
      const target = e.target as Element;
      const button = target.closest<HTMLElement>('button');
      const id = target.closest<HTMLElement>('[data-layer]')?.dataset.layer;
      if (button) {
        selection = navigate(data, selection, button);
        show();
        const action = button.dataset.action;
        const selector =
          action === 'back'
            ? '[data-date][aria-pressed=true]'
            : button.dataset.date
              ? profile === 'cover'
                ? '[data-action=back]'
                : '[data-date][aria-pressed=true]'
              : '[data-action=' + action + ']:enabled';
        (
          host.querySelector<HTMLElement>(selector) ?? host.querySelector<HTMLElement>('[data-action=today]')
        )?.focus({ preventScroll: true });
      }
      if (id && selected && !button?.dataset.action && !(button && profile === 'cover')) choose(id);
    },
    { signal },
  );
  return function render(doc: Design | undefined, next: string, comparing = false) {
    if (motion) settle();
    const hidden = !doc;
    const changed = pane.hidden !== hidden;
    pane.hidden = pose.hidden = hidden;
    if (changed) publish();
    if (!doc) {
      comparison = undefined;
      if (mode) {
        mode = stamp = oldSelection = '';
        reference = undefined;
        host.onclick = null;
        host.replaceChildren();
        delete pane.dataset.document;
      }
      return;
    }
    const screen = selectedScreen(doc);
    doc = { ...doc, layers: [screen] };
    const id = screen.id;
    if (comparing && !comparison) {
      comparison = {
        id,
        offsets: ['.sc-week', '.sc-list', '.sc-detail'].map((key) => [
          key,
          host.querySelector(key)?.scrollTop ?? 0,
        ]),
      };
    }
    const wire = JSON.stringify({ layers: doc.layers, tables: doc.tables });
    const edited = stamp !== wire;
    if (next !== mode || edited) {
      const updated = splitData(doc);
      // Editing a label, condition or field on a different day should leave
      // that day in view. Respect explicit changes to the initial selection.
      const keepDay =
        next === mode &&
        updated.root.id === data.root.id &&
        Object.is(updated.home, data.home) &&
        updated.initial.row === data.initial.row &&
        updated.initial.detail === data.initial.detail &&
        updated.initial.range === data.initial.range &&
        updated.periods[selection.range]?.start === data.periods[selection.range]?.start &&
        updated.periods[selection.range]?.end === data.periods[selection.range]?.end;
      data = updated;
      stamp = wire;
      if (!keepDay) selection = data.initial;
      else if (selection.row && !data.byDate.get(selection.day)?.[selection.row])
        selection = { ...selection, row: 0 };
      reference = undefined;
      host.onclick = null;
      delete host.dataset.selectedDay;
      if (next === 'original') reference = createPreview(host);
    }
    mode = next;
    selected = mode === 'design' ? doc.selected : '';
    if (selected && profile === 'cover' && (selected !== oldSelection || (edited && !comparison))) {
      const parent = data.root.children?.find((p) => entries([p]).some(({ item }) => item.id === selected));
      if (parent) selection = { ...selection, detail: parent.type === 'detail-pane' };
    }
    oldSelection = selected;
    pane.dataset.document = JSON.stringify({
      layers: doc.layers,
      tables: doc.tables,
      selected: doc.selected,
    });
    show();
    if (comparison?.id === id && next === 'design') {
      for (const [key, y] of comparison.offsets) {
        const pane = host.querySelector(key);
        if (pane) pane.scrollTop = y;
      }
    }
    if (!comparing) comparison = undefined;
  };
}
