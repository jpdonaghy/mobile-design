// Search only the layers allowed by the current insertion point. A disabled
// result remains discoverable, but Enter never inserts it.
export function componentPicker(root: HTMLElement, signal: AbortSignal, close: () => void) {
  const input = root.querySelector<HTMLInputElement>('[data-find]')!;
  const list = root.querySelector<HTMLElement>('[data-library]')!;
  const empty = list.querySelector<HTMLElement>('[data-no-matches]')!;
  let results: HTMLButtonElement[] = [];
  let unavailable: { text: string; reason: string }[] = [];
  let available: { button: HTMLButtonElement; text: string }[] = [];
  const normalize = (s: string) => s.toLowerCase().replace(/[-_]/g, ' ');
  function filter() {
    const words = normalize(input.value).trim().split(/\s+/);
    results = [];
    let total = 0;
    for (const { button, text } of available) {
      button.hidden = !words.every((word) => text.includes(word));
      if (button.hidden) continue;
      total++;
      if (!button.disabled) results.push(button);
    }
    empty.hidden = total > 0;
    if (!total) {
      const normalized = normalize(input.value.trim());
      const blocked = unavailable.find((o) => o.text === normalized);
      empty.textContent = blocked?.reason || 'No matching components here.';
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
    input.parentElement!.hidden = !open;
    input.value = '';
    if (!open) {
      available = [];
      unavailable = [];
      results = [];
      return;
    }
    // A split panel and an ordinary card both display as "Card". Prefer a
    // matching component ID before falling back to the shared display name.
    const blocked = [...list.querySelectorAll<HTMLButtonElement>('[data-add][hidden]')];
    unavailable = [
      ...blocked.map((b) => ({ text: normalize(b.dataset.add!), reason: b.title })),
      ...blocked.map((b) => ({ text: normalize(b.textContent!.trim()), reason: b.title })),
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
