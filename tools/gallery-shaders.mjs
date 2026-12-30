// Opt-in probe for gallery-performance.mjs. WebGL wrappers have overhead.
// Keep them out of the regular interaction traces and the shipping Gallery.
function watchGlass() {
  const shaders = new WeakSet();
  const programs = new WeakSet();
  const active = new WeakSet();
  const stats = window.glass = { compile: 0, link: 0 };
  const gl = WebGL2RenderingContext.prototype;
  function wrap(name, measure) {
    const original = gl[name];
    gl[name] = function (...args) {
      return measure(this, args, () => original.apply(this, args));
    };
  }
  wrap('shaderSource', (context, [shader, source], run) => {
    if (!stats.characters && source.includes('uNearShape') && source.includes('uBackRect')) {
      shaders.add(shader);
      stats.characters = source.length;
    }
    return run();
  });
  wrap('attachShader', (context, [program, shader], run) => {
    if (shaders.has(shader)) programs.add(program);
    return run();
  });
  // Drivers can defer compilation and linking until a status query. Only
  // count synchronous call time attributable to these handles.
  function time(handles, name) {
    return (context, [handle], run) => {
      if (stats.submitted || !handles.has(handle)) return run();
      const start = performance.now();
      const result = run();
      stats[name] += performance.now() - start;
      return result;
    };
  }
  for (const method of ['compileShader', 'getShaderParameter']) wrap(method, time(shaders, 'compile'));
  for (const method of ['linkProgram', 'getProgramParameter']) wrap(method, time(programs, 'link'));
  wrap('useProgram', (context, [program], run) => {
    if (programs.has(program)) active.add(context);
    else active.delete(context);
    return run();
  });
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    wrap(name, (context, args, run) => {
      const result = run();
      if (!stats.submitted && active.has(context)) stats.submitted = performance.now();
      return result;
    });
  }
  // Skwasm transfers the frame bitmap to the view canvas. Follow the
  // transfer after the first lens submission rather than a fallback frame.
  const bitmap = ImageBitmapRenderingContext.prototype;
  const transfer = bitmap.transferFromImageBitmap;
  bitmap.transferFromImageBitmap = function (image) {
    const result = transfer.call(this, image);
    if (stats.submitted && !stats.transferred) stats.transferred = performance.now();
    return result;
  };
  document.addEventListener('aura:ready', ({ target }) => {
    if (target.dataset.roomView === 'stage') stats.ready = performance.now();
  });
  document.addEventListener('pointerdown', ({ target }) => {
    if (target.closest('[data-demo-set="material:glass"]')) stats.press = performance.now();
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
  return page.evaluate(flat => {
    const { ready, submitted, transferred, press, compile, link, characters } = window.glass;
    if (flat && (!press || submitted < press)) throw Error('Expected the first lens on the material change');
    const resources = performance.getEntriesByType('resource');
    const engine = resources.some(e => e.name.endsWith('/main.dart.wasm')) ? 'wasm' : 'js';
    const tenths = ms => Math.round(10 * ms) / 10;
    return {
      name: flat ? 'first change' : 'first load', engine,
      ready: Math.round(ready), submitted: Math.round(submitted - (press ?? 0)),
      transferred: Math.round(transferred - (press ?? 0)),
      compile: tenths(compile), link: tenths(link), characters,
    };
  }, material === 'flat');
}
