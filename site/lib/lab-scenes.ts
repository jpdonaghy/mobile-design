/**
 * The scenes study (optional/lab/scenes): a slot's chip lights that slot in its scene's phone, and
 * pressed again puts the scene back plain. One slot a phone at a time. `?wash=<0 to 1>` is how
 * far the rest of the scene washes back; without it, the view's own default.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */

let controller: AbortController | null = null;

function setup(): void {
  controller?.abort();
  const cards = [...document.querySelectorAll<HTMLElement>('[data-scene-card]')];
  if (!cards.length) return;
  controller = new AbortController();
  const { signal } = controller;

  const wash = Number(new URLSearchParams(location.search).get('wash'));
  const asked = new URLSearchParams(location.search).has('wash') && wash >= 0 && wash <= 1;

  for (const card of cards) {
    const view = card.querySelector<HTMLElement>('[data-aura-view]');
    if (!view) continue;
    if (asked) view.dataset.wash = String(wash);
    card.addEventListener(
      'click',
      (event) => {
        const chip = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-scene-slot]') : null;
        if (!chip) return;
        const slot = chip.dataset.sceneSlot ?? '';
        const on = view.dataset.slot !== slot;
        if (on) view.dataset.slot = slot;
        else delete view.dataset.slot;
        for (const other of card.querySelectorAll<HTMLElement>('[data-scene-slot]')) {
          other.setAttribute('aria-pressed', String(on && other === chip));
        }
      },
      { signal },
    );
  }
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});

export {};
