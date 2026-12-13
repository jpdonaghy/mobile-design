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
 * gallery` builds it), and stays for the visit. Views are added when a page arrives and removed before it leaves. A host
 * far down a page may carry `data-aura-lazy`: its view is added as the reader nears it, so a page
 * opens with only the views its top needs.
 */
import { asset } from './paths.ts';

interface GalleryApp {
  addView(options: { hostElement: HTMLElement; initialData?: Record<string, string | undefined> }): number;
  removeView(id: number): unknown;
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

const views = new Map<HTMLElement, number>();
let engine: Promise<GalleryApp> | undefined;
/** The engine once it has started: what a leaving page needs at once, without waiting. */
let running: GalleryApp | undefined;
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
      if (window.auraGallery) {
        window.auraGallery.app.then((app) => {
          running = app;
          resolve(app);
        }, reject);
      }
      else reject(new Error('The gallery bundle loaded and did not start.'));
    });
    document.head.append(script);
  });
  return engine;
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
  const add = (host: HTMLElement): void => {
    // The page may have changed while the engine was starting.
    if (views.has(host) || !host.isConnected) return;
    const { specimen, variant, mode, screen, scene, slot, anchor, wash } = host.dataset;
    views.set(host, app.addView({ hostElement: host, initialData: { specimen, variant, mode, screen, scene, slot, anchor, wash } }));
  };
  nearby?.disconnect();
  // What is watched, and the views that wait on it.
  const waiting = new Map<Element, HTMLElement[]>();
  // Within a window's height of the screen, above or below.
  nearby = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        nearby?.unobserve(entry.target);
        for (const host of waiting.get(entry.target) ?? []) add(host);
        waiting.delete(entry.target);
      }
    },
    { rootMargin: '100% 0px' },
  );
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
      nearby.observe(watched);
    }
    waiting.get(watched)!.push(host);
  }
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
  // Before the body is swapped, not after: the views go while their hosts are still in the page.
  for (const [host, id] of views) {
    running?.removeView(id);
    // Out of the old page, so that the rest of it can be let go.
    host.remove();
  }
  views.clear();
  if (incoming) carry(incoming);
});

document.addEventListener('astro:page-load', () => {
  if (engine) headWatch?.observe(document.head, { childList: true });
  void mount();
});
