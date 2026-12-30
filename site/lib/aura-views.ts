/**
 * The design system's live renders: one Flutter engine for the visit, one view for each host.
 *
 * A host is an element with `data-aura-view` and `data-specimen`. It may also carry
 * `data-variant`, `data-state` and `data-mode` (stage, tile, loupe, inline); the view watches
 * the specimen and the first two, and watches the root for the theme and the axes. A host inside a phone card
 * carries `data-screen` (`360x720`, or `360x720 full` for a component that is the whole screen):
 * the component is laid out on a screen of that size and the screen is scaled to the card, so its
 * width is a phone's at any window size. A host may also name a scene and a slot in it
 * (`data-scene`, `data-slot`, and `data-wash` from 0 to 1 for how far the rest is washed back):
 * the view draws that whole screen of real components with the specimen in the slot
 * (lib/scenes.ts). With the overlay for a slot, `data-anchor` names the slot the overlay stands
 * against. A host with a scene and no specimen draws the scene, its slot lit with the scene's own
 * component. The view watches all four, and `data-screen`. With `data-scene-scroll` the scene's
 * page scrolls by hand, a drag or the wheel; a turn of the wheel the scene does not take is the
 * page's as ever (lib/wheel.ts). Every scene is drawn on a phone, under a status bar. Where the
 * lit component stands, the
 * view says with `aura:lit`, and this file keeps it on the host as `data-lit`: "<top> <bottom>
 * <left> <right>", shares of the host's box from its top and its left edge, four decimals, and
 * no attribute when nothing is lit. Read the attribute, so a late reader misses nothing. The
 * engine is fetched the first time a page has a host, from site/public/flutter (`npm run
 * gallery` builds it), and stays for the visit. Each page borrows the rendering surfaces it needs.
 * A host far down a page may carry `data-aura-lazy`: its view is added as the reader nears it, so a page
 * opens with only the views its top needs.
 */
import { asset } from './paths.ts';
import { watchScenes } from './scene-loading.ts';
import type { GalleryApp } from './gallery-boot.js';

async function boot(): Promise<GalleryApp> {
  if (!window.auraGalleryLoader) await import('./gallery-boot.js');
  return window.auraGalleryLoader!.start(asset('flutter/flutter_bootstrap.js'));
}

// Flutter Web retains every removed view through its hot-restart listeners.
// Keep the engine-owned elements, never the page's hosts. Pool size follows
// the largest number of simultaneously mounted specimens in this visit.
const views = new Map<HTMLElement, HTMLElement>();
const spare: HTMLElement[] = [];

function syncViews() {
  // A reused view can have exactly the same dimensions as its previous
  // host. Tell Flutter about the new parent even if no resize fires.
  document.dispatchEvent(new Event('aura:views-changed'));
}

let loading: AbortController | undefined;

function attach(app: GalleryApp, host: HTMLElement) {
  if (views.has(host) || !host.isConnected) return;
  const reused = spare.pop();
  const surface = reused ?? document.createElement('div');
  surface.dataset.auraSurface = '';
  host.removeAttribute('data-aura-paused');
  host.removeAttribute('data-aura-ready');
  host.removeAttribute('data-lit');
  host.append(surface);
  views.set(host, surface);
  if (!reused) app.addView({ hostElement: surface });
}

function release(host: HTMLElement) {
  const surface = views.get(host);
  if (!surface) return;
  views.delete(host);
  surface.remove();
  spare.push(surface);
}

/** A dialog can borrow live surfaces without restarting the page's lazy views. */
export async function borrowViews(hosts: HTMLElement[], signal: AbortSignal) {
  const app = await boot();
  if (signal.aborted) return;
  for (const host of hosts) attach(app, host);
  syncViews();
  signal.addEventListener('abort', () => {
    for (const host of hosts) release(host);
    syncViews();
  }, { once: true });
}

async function mount(): Promise<void> {
  const hosts = [...document.querySelectorAll<HTMLElement>('[data-aura-view]:is([data-specimen], [data-scene])')];
  if (!hosts.length) return;
  let app: GalleryApp;
  try {
    app = await boot();
  } catch (error) {
    console.warn(error);
    return;
  }
  // Navigation may have overtaken the engine startup.
  if (!hosts.some((host) => host.isConnected)) return;
  loading?.abort();
  loading = new AbortController();
  watchScenes(hosts, loading.signal, (batch) => {
    const before = views.size;
    for (const host of batch) attach(app, host);
    if (views.size !== before) syncViews();
  });
}

/** The engine keeps a few nodes of its own on the body and in the head. They go with it. */
function carry(incoming: Document, nodes: Set<Node>): void {
  for (const node of [...document.body.children]) {
    if (node.localName.startsWith('flt-') || node.textContent === 'flutter typography measurement') incoming.body.append(node);
  }
  // ClientRouter keeps a head node that has an equal in the incoming head.
  for (const node of nodes) {
    if (node.isConnected && node.parentNode === document.head) incoming.head.append(node.cloneNode(true));
    else nodes.delete(node);
  }
}

document.addEventListener('aura:ready', (event) => {
  if (event.target instanceof HTMLElement) event.target.dataset.auraReady = '';
});

/** The lit box, as the view tells it: shares of the view's box, or null when nothing is lit. */
interface LitBox {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

document.addEventListener('aura:lit', (event) => {
  const host = event.target;
  if (!(host instanceof HTMLElement)) return;
  const box = (event as CustomEvent<LitBox | null>).detail;
  if (box) host.dataset.lit = [box.top, box.bottom, box.left, box.right].map((share) => share.toFixed(4)).join(' ');
  else delete host.dataset.lit;
});

document.addEventListener('astro:before-swap', (event) => {
  const incoming = (event as Event & { newDocument?: Document }).newDocument;
  const loader = window.auraGalleryLoader;
  if (!loader?.started) return;
  loader.observer.disconnect();
  loading?.abort();
  loading = undefined;
  for (const host of views.keys()) {
    release(host);
    // A departing view may still have a frame callback pending. Keep
    // its outgoing host from retaining the entire document subtree.
    host.remove();
  }
  syncViews();
  if (incoming) carry(incoming, loader.nodes);
});

document.addEventListener('astro:page-load', () => {
  const loader = window.auraGalleryLoader;
  if (loader?.started) loader.observer.observe(document.head, { childList: true });
  void mount();
});
