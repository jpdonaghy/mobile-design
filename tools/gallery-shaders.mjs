// Opt-in probe for gallery-performance.mjs. WebGL wrappers have overhead.
// Keep them out of the regular interaction traces and the shipping Gallery.
export function watchGlass(followChanges = false) {
  const shaders = new WeakMap();
  const programs = new WeakMap();
  const active = new WeakMap();
  const painted = new WeakSet();
  const bitmaps = new WeakSet();
  const stats = window.glass = { variants: [] };
  const gl = WebGL2RenderingContext.prototype;
  function wrap(name, measure) {
    const original = gl[name];
    gl[name] = function (...args) {
      return measure(this, args, () => original.apply(this, args));
    };
  }
  wrap('shaderSource', (context, [shader, source], run) => {
    if (source.includes('uNearShape') && source.includes('uBackRect')) {
      const variant = { characters: source.length, compile: 0, link: 0 };
      shaders.set(shader, variant);
      stats.variants.push(variant);
    }
    return run();
  });
  wrap('attachShader', (context, [program, shader], run) => {
    if (shaders.has(shader)) programs.set(program, shaders.get(shader));
    return run();
  });
  // Drivers can defer compilation and linking until a status query. Only
  // count synchronous call time attributable to these handles.
  function time(handles, name) {
    return (context, [handle], run) => {
      const variant = handles.get(handle);
      if (!variant || variant.submitted) return run();
      const start = performance.now();
      const result = run();
      variant[name] += performance.now() - start;
      return result;
    };
  }
  for (const method of ['compileShader', 'getShaderParameter']) wrap(method, time(shaders, 'compile'));
  for (const method of ['linkProgram', 'getProgramParameter']) wrap(method, time(programs, 'link'));
  wrap('useProgram', (context, [program], run) => {
    active.set(context, programs.get(program));
    return run();
  });
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    wrap(name, (context, args, run) => {
      const result = run();
      const variant = active.get(context);
      if (variant) {
        variant.submitted ??= performance.now();
        painted.add(context.canvas);
      }
      return result;
    });
  }
  // Follow the exact bitmap containing a lens. Another view can transfer
  // a frame between the first lens draw and its arrival on the Stage.
  const snapshot = OffscreenCanvas.prototype.transferToImageBitmap;
  OffscreenCanvas.prototype.transferToImageBitmap = function () {
    const image = snapshot.call(this);
    if (painted.delete(this)) bitmaps.add(image);
    return image;
  };
  const bitmap = ImageBitmapRenderingContext.prototype;
  const transfer = bitmap.transferFromImageBitmap;
  bitmap.transferFromImageBitmap = function (image) {
    const result = transfer.call(this, image);
    const lens = bitmaps.has(image);
    if (stats.change || (!stats.transferred && lens)) {
      // Flutter nests the view canvas in a shadow root.
      let host = this.canvas;
      while (host && !host.closest('[data-room-view=stage]')) host = host.getRootNode().host;
      if (host) {
        const now = performance.now();
        if (lens) stats.transferred ??= now;
        if (stats.change) stats.change.frames.push({ lens, ms: Math.round(now - stats.change.press) });
      }
    }
    return result;
  };
  document.addEventListener('aura:ready', ({ target }) => {
    if (target.dataset.roomView === 'stage') stats.ready = performance.now();
  });
  document.addEventListener('pointerdown', ({ target }) => {
    if (target.closest('[data-demo-set="material:glass"]')) stats.press = performance.now();
    if (followChanges && target.closest('[data-demo-set^="material:"]')) {
      stats.change = { press: performance.now(), frames: [] };
    }
  }, true);
}

export async function measureGlass(page, url, material) {
  await page.addInitScript(watchGlass);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.glass.ready);
  if (material === 'flat') {
    await page.locator('[data-dock-dial=material] [data-dock-face]').first().click();
    await page.locator('[data-dock-moving]').waitFor({ state: 'detached' });
    await page.locator('[data-demo-set="material:glass"]').first().click();
  }
  await page.waitForFunction(() => window.glass.transferred, undefined, { timeout: 5000 });
  // A second coverage variant can be compiled during the next few frames.
  await page.waitForTimeout(400);
  return page.evaluate(flat => {
    const { ready, transferred, press, variants } = window.glass;
    const first = variants.filter(v => v.submitted <= transferred);
    if (!first.length) throw Error('No lens in the transferred frame');
    const submitted = Math.min(...first.map(v => v.submitted));
    if (flat && (!press || submitted < press)) throw Error('Expected the first lens on the material change');
    const resources = performance.getEntriesByType('resource');
    const engine = resources.some(e => e.name.endsWith('/main.dart.wasm')) ? 'wasm' : 'js';
    const tenths = ms => Math.round(10 * ms) / 10;
    const since = t => Math.round(t - (press ?? 0));
    const total = key => tenths(first.reduce((sum, v) => sum + v[key], 0));
    return {
      name: flat ? 'first change' : 'first load', engine,
      ready: Math.round(ready), submitted: since(submitted), transferred: since(transferred),
      compile: total('compile'), link: total('link'), characters: total('characters'), programs: first.length,
      variants: variants.map(v => ({ characters: v.characters, compile: tenths(v.compile), link: tenths(v.link),
        submitted: v.submitted ? since(v.submitted) : null, firstFrame: v.submitted <= transferred })),
    };
  }, material === 'flat');
}
