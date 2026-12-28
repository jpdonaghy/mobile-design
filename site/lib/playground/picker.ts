import { components } from './catalog.ts';

// Search only the layers allowed by the current insertion point. A disabled
// result remains discoverable, but Enter never inserts it.
export function componentPicker(
  root: HTMLElement,
  signal: AbortSignal,
  close: () => void,
  alternative: (type: string) => HTMLButtonElement | undefined,
) {
  const input = root.querySelector<HTMLInputElement>('[data-find]')!;
  const list = root.querySelector<HTMLElement>('[data-library]')!;
  const empty = list.querySelector<HTMLElement>('[data-no-matches]')!;
  let results: HTMLButtonElement[] = [];
  let unavailable: { text: string; reason: string; type: string }[] = [];
  let available: { button: HTMLButtonElement; text: string }[] = [];
  const normalize = (s: string) => s.toLowerCase().replace(/[-_]/g, ' ');
  let restoreOrder: (() => void) | undefined;
  function resetOrder() {
    restoreOrder?.();
    restoreOrder = undefined;
  }
  function filter() {
    resetOrder();
    const query = normalize(input.value).trim();
    const words = query.split(/\s+/);
    results = [];
    let total = 0;
    for (const { button, text } of available) {
      button.hidden = !words.every((word) => text.includes(word));
      if (button.hidden) continue;
      total++;
      if (!button.disabled) results.push(button);
    }
    // Put the literal component name first both visually and for Enter.
    // Keep the original nodes, categories and tab order when search clears.
    const exact = results.find((b) => b.dataset.add && normalize(components[b.dataset.add]!.name) === query);
    if (exact && exact !== results[0]) {
      const group = exact.parentElement!;
      const next = exact.nextSibling;
      const after = group.nextSibling;
      group.insertBefore(exact, group.querySelector('button'));
      list.insertBefore(group, results[0]!.parentElement!);
      restoreOrder = () => {
        group.insertBefore(exact, next);
        list.insertBefore(group, after);
      };
      results = [...list.querySelectorAll<HTMLButtonElement>('button:not([hidden]):enabled')]
        .filter((b) => results.includes(b));
    }
    empty.hidden = total > 0;
    if (!total) {
      const normalized = normalize(input.value.trim());
      const blocked = unavailable.find((o) => o.text === normalized);
      empty.textContent = blocked?.reason || 'No matching components here.';
      const nested = blocked && alternative(blocked.type);
      if (nested) empty.append(nested);
    }
    list.scrollTop = 0;
  }
  input.addEventListener('input', filter, { signal });
  function keys(event: KeyboardEvent) {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    const i = results.indexOf(event.target as HTMLButtonElement);
    if (event.key === 'Escape') {
      if (input.value) {
        input.value = '';
        filter();
        input.focus();
      } else close();
    } else if (event.key === 'Enter' && event.target === input) {
      results[0]?.click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const next = i + (event.key === 'ArrowDown' ? 1 : -1);
      (next < 0 ? input : results[next])?.focus();
    } else return;
    event.stopPropagation();
    event.preventDefault();
  }
  input.addEventListener('keydown', keys, { signal });
  list.addEventListener('keydown', keys, { signal });
  return (open: boolean) => {
    resetOrder();
    input.parentElement!.hidden = !open;
    input.value = '';
    if (!open) {
      empty.replaceChildren();
      available = [];
      unavailable = [];
      results = [];
      return;
    }
    // A split panel and an ordinary card both display as "Card". Prefer a
    // matching component ID before falling back to the shared display name.
    const blocked = [...list.querySelectorAll<HTMLButtonElement>('[data-add][hidden]')];
    unavailable = [
      ...blocked.map((b) => ({ text: normalize(b.dataset.add!), reason: b.title, type: b.dataset.add! })),
      ...blocked.flatMap((b) => {
        const component = components[b.dataset.add!]!;
        return [component.name, ...(component.tasks ?? [])].map((task) => ({
          text: normalize(task),
          reason: b.title,
          type: b.dataset.add!,
        }));
      }),
    ];
    available = [...list.querySelectorAll<HTMLButtonElement>('button:not([hidden])')]
      .filter((b) => !b.parentElement!.hidden)
      .map((button) => ({
        button,
        text: normalize(
          [
            button.textContent,
            button.dataset.add,
            button.parentElement!.querySelector('.pg-library-label')?.textContent,
          ].join(' '),
        ),
      }));
    filter();
    input.focus({ preventScroll: true });
  };
}
