// Keep the owner's filter when returning from a component or sharing the Board.
document.addEventListener('astro:page-load', () => {
  const board = document.querySelector('[data-build-board]');
  if (!board) return;
  const filters = [...board.querySelectorAll<HTMLButtonElement>('[data-filter]:enabled')];
  const layers = board.querySelectorAll<HTMLElement>('.bd-layer');
  function filter(status: string) {
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === status));
    for (const layer of layers) {
      let count = 0;
      for (const link of layer.querySelectorAll<HTMLAnchorElement>('[data-status]')) {
        const visible = !status || link.dataset.status === status;
        link.parentElement!.hidden = !visible;
        if (visible) count++;
      }
      layer.hidden = !count;
      layer.querySelector('h3 span')!.textContent = String(count);
    }
  }
  for (const button of filters) button.onclick = () => {
    const status = button.dataset.filter!;
    const url = new URL(location.href);
    if (status) url.searchParams.set('status', status);
    else url.searchParams.delete('status');
    history.replaceState(history.state, '', url);
    filter(status);
  };
  const status = new URLSearchParams(location.search).get('status');
  if (status && filters.some(button => button.dataset.filter === status)) filter(status);
});
