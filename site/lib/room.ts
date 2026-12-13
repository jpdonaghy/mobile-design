/**
 * A component's room (components/Room.astro): the stage's states, and the variants'
 * phones, whose names bring a variant to the stage.
 *
 * What the live views are told, on their hosts:
 *   data-variant="<id>"  the variant (site/stub.ts sets the stage's, from the pager)
 *   data-state="<id>"    a state; without it, at rest
 *   data-scene, data-slot, data-anchor, data-screen
 *                        where the variant stands: on a scene, or alone (lib/scenes.ts). The
 *                        stage's view carries every variant's place in data-scene-places and
 *                        follows the act here.
 * Every change is an attribute on the same element: no view is made again.
 *
 * The stage's phone gives off light round what its view has lit (lib/edge-aura.ts).
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */

import { startEdgeAura } from './edge-aura.ts';

const html = document.documentElement;

let controller: AbortController | null = null;

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || html.dataset.motion === 'reduced';

function setup(): void {
  controller?.abort();
  const room = document.querySelector<HTMLElement>('[data-room]');
  if (!room) return;
  controller = new AbortController();
  const { signal } = controller;

  const views = (): HTMLElement[] => [...room.querySelectorAll<HTMLElement>('[data-room-view]')];

  function setState(id: string): void {
    for (const view of views()) {
      if (id) view.dataset.state = id;
      else delete view.dataset.state;
    }
    for (const button of room!.querySelectorAll<HTMLElement>('[data-room-state-set]')) {
      button.setAttribute('aria-pressed', String((button.dataset.roomStateSet ?? '') === id));
    }
  }

  function markTile(id: string): void {
    for (const tile of room!.querySelectorAll<HTMLElement>('[data-room-tile]')) {
      const on = tile.dataset.roomTile === id;
      tile.toggleAttribute('data-on-stage', on);
      const go = tile.querySelector('[data-room-go]');
      if (on) go?.setAttribute('aria-current', 'true');
      else go?.removeAttribute('aria-current');
    }
  }

  room.addEventListener(
    'click',
    (event) => {
      const on = event.target instanceof Element ? event.target : null;
      if (!on) return;
      const stateButton = on.closest<HTMLElement>('[data-room-state-set]');
      if (stateButton) {
        setState(stateButton.dataset.roomStateSet ?? '');
        return;
      }
      const go = on.closest<HTMLElement>('[data-room-go]');
      if (go) {
        document.dispatchEvent(new CustomEvent('room:go', { detail: { id: go.dataset.roomGo } }));
        const top = (room.querySelector('.room-stage')?.getBoundingClientRect().top ?? 0) + scrollY;
        scrollTo({ top: Math.max(0, top), behavior: calm() ? 'instant' : 'smooth' });
      }
    },
    { signal },
  );

  /** The stage's view stands where the act's variant does: on a scene, or alone. */
  function placeStage(id: string): void {
    for (const view of room!.querySelectorAll<HTMLElement>('[data-scene-places]')) {
      let said: {
        screen?: string;
        scene?: string;
        places?: Record<string, { scene: string; slot: string; anchor?: string } | null>;
      };
      try {
        said = JSON.parse(view.dataset.scenePlaces ?? '{}');
      } catch {
        continue;
      }
      const place = said.places?.[id];
      if (place) {
        view.dataset.scene = place.scene;
        view.dataset.slot = place.slot;
        if (place.anchor) view.dataset.anchor = place.anchor;
        else delete view.dataset.anchor;
        if (said.scene) view.dataset.screen = said.scene;
      } else {
        delete view.dataset.scene;
        delete view.dataset.slot;
        delete view.dataset.anchor;
        if (said.screen) view.dataset.screen = said.screen;
      }
    }
  }

  document.addEventListener(
    'room:act',
    (event) => {
      const id = String((event as CustomEvent<{ id?: unknown }>).detail?.id ?? '');
      placeStage(id);
      markTile(id);
    },
    { signal },
  );

  const phone = room.querySelector<HTMLElement>('.room-phone');
  const aura = phone?.querySelector<HTMLCanvasElement>('[data-edge-aura]');
  const card = phone?.querySelector<HTMLElement>('.room-phone__card');
  const stage = phone?.querySelector<HTMLElement>('[data-room-view="stage"]');
  // It keeps out of the states beside the phone, so they read cleanly.
  if (aura && card && stage) startEdgeAura(aura, card, stage, signal, phone?.querySelector<HTMLElement>('.room-phone__side'));
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});

export {};
