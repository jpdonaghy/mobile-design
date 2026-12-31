/**
 * The liquid glass study (optional/lab/glass): the Slow switch puts every view on the page in its
 * `slow` state, which plays each motion four times slower. `?slow=on` starts with it on.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */

let controller: AbortController | null = null;

function setup(): void {
  controller?.abort();
  const root = document.querySelector<HTMLElement>('[data-lg]');
  const button = root?.querySelector<HTMLButtonElement>('[data-lg-slow]');
  if (!root || !button) return;
  controller = new AbortController();
  const views = [...root.querySelectorAll<HTMLElement>('[data-aura-view]')];
  const set = (slow: boolean): void => {
    button.setAttribute('aria-pressed', String(slow));
    for (const view of views) {
      if (slow) view.dataset.state = 'slow';
      else delete view.dataset.state;
    }
  };
  const query = new URLSearchParams(location.search);
  set(query.get('slow') === 'on');
  button.addEventListener('click', () => set(button.getAttribute('aria-pressed') !== 'true'), { signal: controller.signal });
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});

export {};
