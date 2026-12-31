let dismiss: (() => void) | undefined;

export function openOptions(select: HTMLSelectElement, keyboard: boolean) {
  dismiss?.();
  const panel = document.createElement('div');
  panel.className = 'gallery-options glass glass--panel';
  panel.id = 'gallery-options';
  panel.popover = 'auto';
  panel.tabIndex = -1;
  panel.setAttribute('role', 'listbox');
  const labelledBy = select.getAttribute('aria-labelledby');
  if (labelledBy) panel.setAttribute('aria-labelledby', labelledBy);
  else {
    const label = select.labels?.[0]?.cloneNode(true) as HTMLElement | undefined;
    label?.querySelector('select')?.remove();
    panel.setAttribute('aria-label', select.getAttribute('aria-label') || label?.textContent?.trim() || 'Options');
  }
  panel.toggleAttribute('data-keyboard', keyboard);
  panel.dataset.glassAdapt = 'off';
  panel.dir = getComputedStyle(select).direction === 'rtl' ? 'rtl' : 'ltr';

  const rows = new Map<HTMLElement, HTMLOptionElement>();
  let group: HTMLOptGroupElement | null = null;
  let container = panel;
  for (const option of select.options) {
    if (option.closest('[hidden]')) continue;
    const parent = option.closest('optgroup');
    if (parent && parent !== group) {
      container = document.createElement('div');
      container.setAttribute('role', 'group');
      container.setAttribute('aria-label', parent.label);
      const heading = document.createElement('div');
      heading.className = 'gallery-options__group';
      heading.setAttribute('aria-hidden', 'true');
      heading.textContent = parent.label;
      container.append(heading);
      panel.append(container);
    }
    group = parent;
    const row = document.createElement('div');
    row.setAttribute('role', 'option');
    row.id = panel.id + '-' + option.index;
    row.setAttribute('aria-selected', String(option.selected));
    if (option.matches(':disabled')) row.setAttribute('aria-disabled', 'true');
    const name = document.createElement('span');
    name.textContent = option.label;
    row.title = option.label;
    row.append(name);
    (parent ? container : panel).append(row);
    rows.set(row, option);
  }
  if (!rows.size) return;

  const dialog = select.closest('dialog[open]');
  // Interrupt an unfinished exit before reusing the listbox and row IDs.
  document.getElementById(panel.id)?.remove();
  (dialog ?? document.body).append(panel);
  const controller = new AbortController();
  function close() {
    if (controller.signal.aborted) return;
    controller.abort();
    dismiss = undefined;
    if (panel.matches(':popover-open')) panel.hidePopover();
    panel.inert = true;
    const leaving = panel.getAnimations().map(animation => animation.finished);
    void Promise.allSettled(leaving).then(() => panel.remove());
    select.removeAttribute('aria-controls');
    select.removeAttribute('aria-expanded');
  }
  dismiss = close;
  const listen = { signal: controller.signal };
  // Keep the panel in its modal's focus scope. The top layer escapes
  // clipping in the Inspector and the horizontally scrolling data grid.
  function position() {
    const rect = select.getBoundingClientRect();
    const edge = 8, gap = 6;
    const width = document.documentElement.clientWidth, height = window.innerHeight;
    // Let a narrow cell show options that start with the same words.
    panel.style.minWidth = Math.min(rect.width, width - edge * 2) + 'px';
    const start = panel.dir === 'rtl' ? rect.right - panel.offsetWidth : rect.left;
    panel.style.left = Math.max(edge, Math.min(start, width - panel.offsetWidth - edge)) + 'px';
    const below = height - rect.bottom - gap - edge, above = rect.top - gap - edge;
    const up = below < panel.scrollHeight && above > below;
    panel.style.maxHeight = Math.max(0, up ? above : below) + 'px';
    panel.style.removeProperty(up ? 'top' : 'bottom');
    panel.style.setProperty(up ? 'bottom' : 'top', (up ? height - rect.top : rect.bottom) + gap + 'px');
    panel.toggleAttribute('data-above', up);
  }
  panel.showPopover();
  position();
  select.setAttribute('aria-expanded', 'true');
  select.setAttribute('aria-controls', panel.id);

  const enabled = [...rows.keys()].filter(row => !row.hasAttribute('aria-disabled'));
  let active: HTMLElement | undefined;
  function highlight(row: HTMLElement | undefined) {
    if (!row) return;
    active?.removeAttribute('data-active');
    active = row;
    row.setAttribute('data-active', '');
    panel.setAttribute('aria-activedescendant', row.id);
    const top = row.offsetTop, bottom = top + row.offsetHeight;
    if (top < panel.scrollTop) panel.scrollTop = top;
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
  }
  function choose(row: HTMLElement | undefined) {
    const option = row && rows.get(row);
    if (!option || option.matches(':disabled') || !select.contains(option)) return;
    close();
    select.focus({preventScroll:true});
    if (select.selectedIndex === option.index) return;
    select.selectedIndex = option.index;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  panel.focus({ preventScroll: true });
  highlight(enabled.find(row => rows.get(row)?.selected) ?? enabled[0]);
  panel.addEventListener('click', event => {
    if (event.target instanceof Element) choose(event.target.closest<HTMLElement>('[role=option]') ?? undefined);
  });
  let typed = '', last = 0;
  panel.addEventListener('keydown', event => {
    if (event.isComposing || event.ctrlKey || event.metaKey) return;
    panel.toggleAttribute('data-keyboard', true);
    const at = active ? enabled.indexOf(active) : -1;
    const step = Math.max(1, Math.floor(panel.clientHeight / (active?.offsetHeight || 1)));
    const moves: Record<string, number> = {
      ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: enabled.length - 1,
      PageDown: at + step, PageUp: at - step,
    };
    if (event.key === 'Tab' || event.key === 'Escape' || event.key === 'F4' || (event.altKey && event.key === 'ArrowUp')) {
      close();
      select.focus({preventScroll:true});
      if (event.key === 'Tab') return;
    } else if (event.key === 'Enter' || event.key === ' ') choose(active);
    else if (Object.hasOwn(moves, event.key)) {
      highlight(enabled[Math.max(0, Math.min(enabled.length - 1, moves[event.key]!))]);
    } else if (event.key.length === 1 && !event.altKey) {
      const key = event.key.toLocaleLowerCase();
      typed = event.timeStamp - last < 600 && typed !== key ? typed + key : key;
      last = event.timeStamp;
      const start = typed.length === 1 ? at + 1 : at;
      highlight([...enabled.slice(start), ...enabled.slice(0, start)]
        .find(row => row.title.toLocaleLowerCase().startsWith(typed)));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });
  panel.addEventListener('toggle', () => { if (!panel.matches(':popover-open')) close(); }, listen);
  dialog?.addEventListener('close', close, listen);
  window.addEventListener('resize', close, listen);
  document.addEventListener('astro:before-swap', close, listen);
  // A scroll into view can finish after the field was pressed. Follow
  // that field until it leaves the visible part of its scroll container.
  const anchor = new IntersectionObserver(([entry]) => { if (!entry?.isIntersecting) close(); });
  anchor.observe(select);
  controller.signal.addEventListener('abort', () => anchor.disconnect());
  document.addEventListener('scroll', event => {
    if (event.target instanceof Node && event.target.contains(select)) position();
  }, { ...listen, capture: true });
}
