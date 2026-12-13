// What a host page does with the bundle, written plainly so the gallery can copy it.
// Loaded as a module by the harness pages; exposes window.harness for the test runner.

const params = new URLSearchParams(location.search);
const bundle = new URL(params.get('bundle') ?? '../aura_gallery/', location.href);

// 1. Configure before the bundle boots: the licensed fonts come from the page, by URL.
const fonts = new URL('../fonts/', location.href);
window.auraGalleryConfig = {
  fonts:
    params.get('fonts') === '0'
      ? []
      : [
          { family: 'Circular', weight: 400, url: new URL('Circular20-Book.otf', fonts).href },
          { family: 'Circular', weight: 500, url: new URL('Circular20-Medium.otf', fonts).href },
          { family: 'Circular', weight: 700, url: new URL('Circular20-Bold.otf', fonts).href },
        ],
  semantics: params.get('semantics') === '1',
  ...(params.get('renderer') ? { renderer: params.get('renderer') } : {}),
  engine: params.get('multisurface') === '1' ? { canvasKitForceMultiSurfaceRasterizer: true } : {},
};

// Log what Flutter tells the page.
const readyLog = [];
const tapLog = [];
document.addEventListener('aura:ready', (e) => readyLog.push({ t: performance.now(), ...e.detail }));
document.addEventListener('aura:probe-tap', (e) => tapLog.push({ host: e.target.id, ...e.detail }));

// 2. Boot once per page visit. A classic script, so it can find its own URL.
function loadBundle() {
  if (!window.auraGallery) {
    const script = document.createElement('script');
    script.src = new URL('flutter_bootstrap.js', bundle).href;
    script.async = true;
    document.head.append(script);
  }
  return new Promise((resolve, reject) => {
    const wait = () => (window.auraGallery ? window.auraGallery.app.then(resolve, reject) : setTimeout(wait, 5));
    wait();
  });
}

// 3. One view per host. The page keeps the id to remove the view later.
const views = new Map();
let app;

function mount(host, constraints) {
  if (views.has(host)) return views.get(host);
  const { specimen, variant, mode } = host.dataset;
  const id = app.addView({
    hostElement: host,
    initialData: { specimen, variant, mode },
    ...(constraints ? { viewConstraints: constraints } : {}),
  });
  views.set(host, id);
  return id;
}

function unmount(host) {
  const id = views.get(host);
  if (id === undefined) return;
  app.removeView(id);
  views.delete(host);
}

const limit = Number(params.get('n') ?? Infinity);
const hosts = () => [...document.querySelectorAll('[data-specimen]')].slice(0, limit);
const mountAll = () => hosts().map((h) => mount(h, h.dataset.fit === 'content' ? { minHeight: 0, maxHeight: Infinity } : undefined));
const unmountAll = () => [...views.keys()].forEach(unmount);

// 4. What Astro's ClientRouter does on navigation, minus the fetch: astro:before-swap (the page
// removes its views), swapRootAttributes, swapBodyElement (a new <body> replaces the old one),
// then astro:page-load (the page mounts views into the new hosts).
const pristine = document.body.innerHTML;
function swap({ keepEngineNodes = false, detachHosts = false } = {}) {
  const leaving = [...views.keys()];
  unmountAll();
  // Mitigation for the engine keeping removed views (and so their hosts) alive: take each
  // host out of the old body so the rest of the old page can be collected.
  if (detachHosts) leaving.forEach((host) => host.remove());
  const doc = new DOMParser().parseFromString(
    `<!doctype html><html ${[...document.documentElement.attributes].map((a) => `${a.name}="${a.value}"`).join(' ')}><body>${pristine}</body></html>`,
    'text/html',
  );
  const root = document.documentElement;
  [...root.attributes].forEach((a) => root.removeAttribute(a.name));
  [...doc.documentElement.attributes].forEach((a) => root.setAttribute(a.name, a.value));
  if (keepEngineNodes) {
    // The engine parks a few nodes on <body> at boot. Carry them into the new body.
    for (const node of [...document.body.children]) {
      if (node.localName.startsWith('flt-') || node.textContent === 'flutter typography measurement') {
        doc.body.append(node);
      }
    }
  }
  document.body.replaceWith(doc.body);
  mountAll();
}

// Debug builds only: after a hot restart the old view ids are gone. Add the views again.
document.addEventListener('aura:restart', (e) => {
  app = e.detail.app;
  window.harness.app = app;
  views.clear();
  mountAll();
});

const t0 = performance.now();
app = await loadBundle();
const tApp = performance.now();
mountAll();
window.harness = { app, mount, unmount, mountAll, unmountAll, swap, views, readyLog, tapLog, t0, tApp };
document.dispatchEvent(new Event('harness:ready'));
