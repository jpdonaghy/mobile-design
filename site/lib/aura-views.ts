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

interface GalleryApp {
  addView(options: { hostElement: HTMLElement }): number;
}

interface GalleryFont {
  family: string;
  weight: number;
  url: string;
}

declare global {
  interface Window {
    auraGallery?: { app: Promise<GalleryApp> };
    auraGalleryConfig?: { fonts?: GalleryFont[]; fontFamily?: string; semantics?: boolean };
  }
}

// Flutter Web retains every removed view through its hot-restart listeners.
// Keep the engine-owned elements, never the page's hosts. Pool size follows
// the largest number of simultaneously mounted specimens in this visit.
const views = new Map<HTMLElement, HTMLElement>();
const spare: HTMLElement[] = [];
let engine: Promise<GalleryApp> | undefined;

function syncViews() {
  // A reused view can have exactly the same dimensions as its previous
  // host. Tell Flutter about the new parent even if no resize fires.
  document.dispatchEvent(new Event('aura:views-changed'));
}

/** What the engine has put in the head. A navigation must not sweep these out. */
const inHead = new Set<Node>();
let headWatch: MutationObserver | undefined;
/** Watches the lazy hosts of the page for the reader coming near. */
let nearby: IntersectionObserver | undefined;

function boot(): Promise<GalleryApp> {
  engine ??= new Promise<GalleryApp>((resolve, reject) => {
    // The system's face. Where the licensed files are, the layout lists them on the root and the
    // renders are handed them; `?face=open`, or no files, and the renders keep the open face they
    // carry. Read once, as the engine starts once.
    const root = document.documentElement;
    let fonts: GalleryFont[] = [];
    try {
      if (root.dataset.face !== 'open') fonts = JSON.parse(root.dataset.faces ?? '[]') as GalleryFont[];
    } catch {
      // A list that does not read: the open face.
    }
    window.auraGalleryConfig = fonts[0] ? { fonts, fontFamily: fonts[0].family } : {};
    headWatch = new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) inHead.add(node);
    });
    headWatch.observe(document.head, { childList: true });
    const script = document.createElement('script');
    script.src = asset('flutter/flutter_bootstrap.js');
    script.async = true;
    script.addEventListener('error', () => reject(new Error('The gallery bundle is missing. Build it with `npm run gallery`.')));
    script.addEventListener('load', () => {
      if (window.auraGallery) window.auraGallery.app.then(resolve, reject);
      else reject(new Error('The gallery bundle loaded and did not start.'));
    });
    document.head.append(script);
  });
  return engine;
}

function attach(app: GalleryApp, host: HTMLElement) {
  if (views.has(host) || !host.isConnected) return;
  const reused = spare.pop();
  const surface = reused ?? document.createElement('div');
  surface.dataset.auraSurface = '';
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
  const add = (host: HTMLElement) => attach(app, host);
  nearby?.disconnect();
  const waiting = new Map<Element, HTMLElement[]>();
  const chapters = document.querySelector('.phone-view');
  function load(target: Element) {
    if (!waiting.has(target)) return;
    watch.unobserve(target);
    visible?.unobserve(target);
    target.removeEventListener('aura:prepare', prepare);
    for (const host of waiting.get(target)!) add(host);
    waiting.delete(target);
  }
  function prepare(event: Event) {
    if (nearby !== watch) return;
    load(event.currentTarget as Element);
    syncViews();
  }
  // A direct jump can put a whole neighbouring reel inside the usual warm-up
  // margin. Leave it asleep until it is actually visible or explicitly chosen.
  let visible: IntersectionObserver | undefined;
  const observe: IntersectionObserverCallback = (entries, observer) => {
    if (nearby !== watch) return;
    const before = views.size;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const box = entry.boundingClientRect;
      if (observer === visible && !entry.intersectionRatio) continue;
      if (observer === watch && chapters?.hasAttribute('data-travel') && (box.bottom <= 1 || box.top >= innerHeight - 1)) {
        watch.unobserve(entry.target);
        visible ??= new IntersectionObserver(observe, {threshold:0.001});
        visible.observe(entry.target);
        continue;
      }
      load(entry.target);
    }
    if (views.size !== before) syncViews();
  };
  const watch = nearby = new IntersectionObserver(observe, { rootMargin: '300px 0px' });
  document.addEventListener('astro:before-swap', () => {
    visible?.disconnect();
    for (const target of waiting.keys()) target.removeEventListener('aura:prepare', prepare);
  }, {once:true});
  for (const host of hosts) {
    if (!host.hasAttribute('data-aura-lazy')) {
      add(host);
      continue;
    }
    // A view in a row that moves sideways is off the window until its turn comes. It waits on
    // the row's stage (data-aura-near), so the whole row is ready when the reader gets there.
    const watched = host.closest('[data-aura-near]') ?? host;
    if (!waiting.has(watched)) {
      waiting.set(watched, []);
      watch.observe(watched);
      watched.addEventListener('aura:prepare', prepare);
    }
    waiting.get(watched)!.push(host);
  }
  if (views.size) syncViews();
}

/** The engine keeps a few nodes of its own on the body and in the head. They go with it. */
function carry(incoming: Document): void {
  for (const node of [...document.body.children]) {
    if (node.localName.startsWith('flt-') || node.textContent === 'flutter typography measurement') incoming.body.append(node);
  }
  // ClientRouter keeps a head node that has an equal in the incoming head.
  for (const node of inHead) {
    if (node.isConnected && node.parentNode === document.head) incoming.head.append(node.cloneNode(true));
    else inHead.delete(node);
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
  if (!engine) return;
  headWatch?.disconnect();
  nearby?.disconnect();
  nearby = undefined;
  for (const host of views.keys()) {
    release(host);
    // A departing view may still have a frame callback pending. Keep
    // its outgoing host from retaining the entire document subtree.
    host.remove();
  }
  syncViews();
  if (incoming) carry(incoming);
});

document.addEventListener('astro:page-load', () => {
  if (engine) headWatch?.observe(document.head, { childList: true });
  void mount();
});
