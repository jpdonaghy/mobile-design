// Standalone for the inline Stage entry in Demo.astro. Other pages import
// this module only when they first need a view. Both share one engine.
(() => {
  if (window.auraGalleryLoader) return;
  // Keep the engine's own styles through client navigation, including
  // any it adds before the page modules have finished loading.
  const nodes = new Set();
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      // CanvasKit loads main.dart.js here. Carrying it into another
      // document would let the router execute the entry point again.
      if (!(node instanceof HTMLScriptElement)) nodes.add(node);
    }
  });
  let app;
  async function load(src) {
    const root = document.documentElement;
    let fonts = [];
    try {
      if (root.dataset.face !== 'open') fonts = JSON.parse(root.dataset.faces ?? '[]');
    } catch {
      // Use the open face bundled with the app.
    }
    const url = new URL(src, document.baseURI);
    // An injected classic script would hold window.load and Astro's
    // navigation and slow-preview UI. A module needs an explicit base.
    window.auraGalleryConfig = {
      base: new URL('./', url).href,
      ...(fonts[0] ? { fonts, fontFamily: fonts[0].family } : {}),
    };
    observer.observe(document.head, { childList: true });
    await import(/* @vite-ignore */ url.href);
    if (!window.auraGallery) throw new Error('The gallery bundle loaded and did not start.');
    return window.auraGallery.app;
  }
  function start(src) {
    return app ??= load(src);
  }
  window.auraGalleryLoader = { start, nodes, observer, get started() { return !!app; } };
  // The view manager reports failures when it awaits the same promise.
  const early = document.currentScript?.getAttribute('data-bootstrap');
  if (early) start(early).catch(() => {});
})();
