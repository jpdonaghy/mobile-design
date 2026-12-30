// Boots the Aura gallery engine once per page visit, with multi-view on.
//
// As a classic script, it finds the bundle from document.currentScript:
//   <script src="…/aura_gallery/flutter_bootstrap.js" async></script>
// gallery-boot.js imports it asynchronously with an explicit auraGalleryConfig.base
// so a slow download cannot hold up page navigation or the loading indicator.
// The gallery pools engine surfaces across navigation (site/lib/aura-views.ts).
// A standalone page can also use a fixed host directly:
//   const app = await window.auraGallery.app;
//   app.addView({ hostElement, initialData: { specimen, variant, mode } });
//
// Every URL the engine fetches is derived from this script's own URL, so the bundle works from
// any sub-path, on hosts that serve exact keys only. Set window.auraGalleryConfig.base first to
// override it. Nothing is fetched from another origin.
//
// Debug builds (flutter run) only: a hot restart replaces the app. The page gets `aura:restart`
// on document, with the new app in `detail.app`, and adds its views again.
{{flutter_js}}
{{flutter_build_config}}
(() => {
  if (window.auraGallery) return;
  const page = window.auraGalleryConfig || {};
  const script = document.currentScript;
  const base = page.base
    ? new URL(page.base, document.baseURI).href
    : new URL('./', script && script.src ? script.src : document.baseURI).href;
  const config = {
    entrypointBaseUrl: base,
    assetBase: base,
    canvasKitBaseUrl: base + 'canvaskit/',
    // Missing glyphs would otherwise be fetched from fonts.gstatic.com. Here they 404 on our
    // own origin, and the glyph draws from the fonts already loaded.
    fontFallbackBaseUrl: base + 'assets/fallback-fonts/',
    multiViewEnabled: true,
    // Let Skwasm rasterize and compile shaders off the UI thread where the
    // host supports shared memory. Static storage can still serve this same
    // bundle without isolation headers or a service worker.
    forceSingleThreadedSkwasm: !globalThis.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined',
    // On WebKit, CanvasKit allocates a GL context for each phone. Long
    // reels can evict even the Stage context. Skwasm shares the renderer.
    // The loader still checks Wasm capabilities and WebGL before using it.
    wasmAllowList: { webkit: true },
    ...(page.renderer ? { renderer: page.renderer } : {}),
    // Any other engine option, e.g. { canvasKitForceMultiSurfaceRasterizer: true }.
    ...page.engine,
  };
  const boot = async (engineInitializer) => {
    const runner = await engineInitializer.initializeEngine(config);
    return runner.runApp();
  };
  const answerRestarts = () => {
    // The debug client fetches this relative to the page; point it at the bundle instead.
    if (typeof window.$reloadedSourcesPath === 'string') {
      window.$reloadedSourcesPath = new URL(window.$reloadedSourcesPath, base).href;
    }
    // A restarted main() asks the loader for a fresh start. Start it in multi-view mode again.
    _flutter.loader.didCreateEngineInitializer = async (engineInitializer) => {
      const app = await boot(engineInitializer);
      window.auraGallery.app = Promise.resolve(app);
      document.dispatchEvent(new CustomEvent('aura:restart', { detail: { app } }));
    };
  };
  let resolve, reject;
  const app = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  window.auraGallery = { base, config, app };
  _flutter.loader
    .load({
      config,
      onEntrypointLoaded: async (engineInitializer) => {
        try {
          resolve(await boot(engineInitializer));
          answerRestarts();
        } catch (error) {
          reject(error);
        }
      },
    })
    .catch(reject);
})();
