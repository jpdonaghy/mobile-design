import { choiceKeydown } from '../../chrome/scripts/segments.ts';

// Keep the owner's filter when returning from a component or sharing the Board.
document.addEventListener('astro:page-load', () => {
  const board = document.querySelector('[data-build-board]');
  if (!board) return;
  const filters = [...board.querySelectorAll<HTMLButtonElement>('[data-filter]:enabled')];
  const layers = board.querySelectorAll<HTMLElement>('.bd-layer');
  const clear = board.querySelector<HTMLButtonElement>('[data-clear]')!;
  const results = board.querySelector<HTMLElement>('[data-results]')!;
  board.querySelector<HTMLElement>('.bd-filters')!.onkeydown = choiceKeydown;
  function filter(status: string) {
    let total = 0;
    for (const button of filters) {
      const active = button.dataset.filter === status;
      button.setAttribute('aria-pressed', String(active));
      button.tabIndex = active ? 0 : -1;
    }
    for (const layer of layers) {
      let count = 0;
      for (const link of layer.querySelectorAll<HTMLAnchorElement>('[data-status]')) {
        const visible = !status || link.dataset.status === status;
        link.parentElement!.hidden = !visible;
        if (visible) count++;
      }
      total += count;
      layer.hidden = !count;
      layer.querySelector('h3 span')!.textContent = String(count);
    }
    results.textContent = total + (total === 1 ? ' result' : ' results');
    clear.hidden = !status;
  }
  clear.onclick = () => {
    filters[0]!.click();
    filters[0]!.focus();
  };
  for (const button of filters) button.onclick = () => {
    const status = button.dataset.filter!;
    const url = new URL(location.href);
    if (status) url.searchParams.set('status', status);
    else url.searchParams.delete('status');
    history.replaceState(history.state, '', url);
    filter(status);
  };
  const status = new URLSearchParams(location.search).get('status');
  filter(status && filters.some(button => button.dataset.filter === status) ? status : '');
});
