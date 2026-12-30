import { backdrop, type Backdrop } from './catalog.ts';
import { SearchCycle } from './cycle.ts';
import { lightPrism, revealPrism } from '../prism.ts';
import { webgl, still, type Drawing, type Renderer } from './renderer.ts';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const galleryOpacity = 0.5;
const searchOpacity = 0.65;
const root = document.documentElement;
// The Color wheel can lend the backdrop five steps of its selected ramp.
// The event can precede the gallery's page-load handler on a direct visit.
let ramp: Float32Array | null = null;
document.addEventListener('backdrop:palette', (event) => {
  const colors = (event as CustomEvent<readonly (readonly number[])[]>).detail;
  ramp = colors.length
    ? Float32Array.from({ length: 15 }, (_, i) => colors[Math.floor(i / 3) % colors.length]![i % 3]! / 255)
    : null;
  gallery?.refresh();
});
type Request = { name: Backdrop; transition: boolean };
type Gallery = ReturnType<typeof createGallery>;
let gallery: Gallery | undefined;

// Astro persists the surface across visits. Keep one context and at most one
// worker, even when a fast sequence of links overtakes an unfinished drawing.
function createGallery(canvas: HTMLCanvasElement, fallback: HTMLCanvasElement) {
  let surface = canvas;
  let renderer: Renderer | undefined;
  let active: Drawing | undefined;
  let wanted: Request | undefined;
  let worker: Worker | undefined;
  let building = false;
  let stopped = false;
  let lost = false;
  let current = 0,
    target = 0,
    time = 0,
    start = 0;
  let frozen: number | undefined;
  let holding = false;
  let simple = false,
    field = false,
    full = false;
  let hero: HTMLElement | null = null;
  let cycle: SearchCycle | undefined;
  let opacity = galleryOpacity;
  let search: HTMLDialogElement | null = null;
  let frame = 0,
    timer = 0,
    last = 0;
  let width = 0,
    height = 0,
    ratio = 1;
  let dirty = true;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let gl: WebGL2RenderingContext | null | undefined;
  let gpu: Renderer | undefined;
  let bitmap: Renderer | undefined;
  function init() {
    gpu = undefined;
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (gl) {
      try {
        gpu = webgl(gl);
      } catch (error) {
        console.warn('Using a still backdrop.', error);
      }
    }
  }

  function cancel() {
    cycle?.pause(performance.now());
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    timer = frame = last = 0;
  }

  function request() {
    if (stopped || lost || document.hidden || frame || !active || !renderer) return;
    // Back can restore the modal before the new page's drawing is ready.
    // Allow that first still behind the results, then stay asleep.
    if (search?.open && surface.style.opacity !== '0') return;
    // A resize or fresh drawing can interrupt a long Signature hold.
    clearTimeout(timer);
    timer = 0;
    frame = requestAnimationFrame(tick);
  }

  // The scroll drives a reversible transition. There is no autonomous
  // animation over a resting hero, on a frozen page or in a hidden tab.
  function scroll() {
    if (!hero) return;
    const box = hero.getBoundingClientRect();
    const span = Math.min(box.height, innerHeight);
    const gone = span > 0 ? clamp(1 - box.bottom / span) : 0;
    // The Field page ends exactly at 80vh. Round the final CSS pixel
    // so the renderer can release the Signature attributes at the bottom.
    const next = field
      ? clamp((gone - 0.12) / 0.58)
      : span > 0 && box.bottom <= span * 0.2 + 1
        ? 1
        : clamp((gone - 0.04) / 0.76);
    const progress = simple ? Number(next >= 0.48) : next;
    if (progress === target) return;
    target = progress;
    request();
  }

  function resize() {
    const w = surface.clientWidth,
      h = surface.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt((renderer === gpu ? 4400000 : 2100000) / (w * h)));
    if (w === width && h === height && ratio === dpr) return;
    width = w;
    height = h;
    ratio = dpr;
    surface.width = Math.round(width * ratio);
    surface.height = Math.round(height * ratio);
    dirty = true;
    scroll();
    request();
  }

  function tick(now: number) {
    frame = 0;
    if (document.hidden || !active || !renderer || lost || !width || !height) return;
    const interval = 1000 / (width < 650 ? 20 : 30);
    if (last && now - last < interval - 2 && !dirty) {
      request();
      return;
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : interval / 1000;
    last = now;
    const fade = search?.open || frozen !== undefined || !start ? 1 : clamp((now - start) / 420);
    if (cycle) current = fade < 1 ? 0 : cycle.advance(now);
    else if (frozen !== undefined || simple) current = target;
    else {
      const ease = (target - current) * (1 - Math.exp(-10 * dt));
      current += Math.max(-1.7 * dt, Math.min(1.7 * dt, ease));
      if (Math.abs(target - current) < 0.0005) current = target;
    }
    const progress = active.from ? current : 1;
    if (cycle || hero) revealPrism(current);
    const level = field
      ? current * current * (3 - 2 * current) * opacity
      : active.name === 'signature'
        ? holding && !full
          ? 0.105
          : 1
        : (full ? 1 : 0.105) * (1 - progress) + opacity * progress;
    const alpha = String(level * fade * fade * (3 - 2 * fade));
    if (surface.style.opacity !== alpha) surface.style.opacity = alpha;
    if (cycle) time = cycle.sceneTime;
    else if (frozen === undefined) time += dt;
    if (level > 0) {
      renderer.paint({ width, height, ratio, time: frozen ?? time, progress, ramp: field ? ramp : null });
      dirty = false;
    }
    if (fade === 1) start = 0;
    if (search?.open) {
      cycle?.pause(now);
      last = 0;
      return;
    }
    // Only replace the drawing after all its particles have returned home.
    // The completed Signature stays on screen while the worker builds the next subject.
    if (cycle && cycle.subject !== active.name) {
      wanted = { name: cycle.subject, transition: true };
      build();
    }
    if (cycle && !start && cycle.rest > 0) {
      last = 0;
      timer = window.setTimeout(request, cycle.rest);
    } else if (frozen === undefined && (cycle || current !== target || current > 0 || (start && level > 0))) {
      timer = window.setTimeout(request, Math.max(0, interval - 14 - (performance.now() - now)));
    } else last = 0;
  }

  function visibility() {
    cancel();
    dirty = true;
    request();
  }

  function upload(result: Drawing): boolean {
    if (lost || !renderer || renderer.upload(result)) return true;
    // A lost context is rebuilt on restoration. Only a link failure needs
    // the same still fallback as a browser without WebGL.
    if (gl?.isContextLost()) {
      // A link query can see the loss before the event reaches the canvas.
      lost = true;
      cancel();
      return true;
    }
    gpu?.dispose();
    gpu = undefined;
    show();
    return false;
  }

  function accept(result: Drawing) {
    building = false;
    if (stopped || !wanted) return;
    if (result.name !== wanted.name || Boolean(result.from) !== wanted.transition) {
      build();
      return;
    }
    const betweenScenes = !!cycle && !!active;
    active = result;
    if (betweenScenes) lightPrism(result.name, 0);
    if (!upload(result)) return;
    surface.dataset.scene = result.name;
    surface.dataset.dots = String(result.points.length / 12);
    start = betweenScenes ? 0 : performance.now();
    dirty = true;
    // Do not repaint the same resting word from a different set of points.
    if (!betweenScenes || !timer) request();
  }
  async function build() {
    if (!wanted || building || stopped) return;
    building = true;
    if (worker) {
      worker.postMessage(wanted);
      return;
    }
    // Browsers that forbid workers can still build the selected drawing once.
    const { draw } = await import('./drawings.js');
    if (!stopped && wanted) accept(draw(wanted.name, wanted.transition));
  }
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<Drawing>) => accept(event.data);
    worker.onerror = () => {
      worker?.terminate();
      worker = undefined;
      building = false;
      build();
    };
  } catch {
    /* No workers available. */
  }

  const observer = new ResizeObserver(() => {
    resize();
    scroll();
  });
  const searchState = new MutationObserver(visibility);
  function show() {
    cancel();
    observer.disconnect();
    searchState.disconnect();
    cycle = undefined;
    search = null;
    const main = document.querySelector<HTMLElement>('[data-demo-backdrop]');
    const query = new URLSearchParams(location.search);
    const override = backdrop(query.get('backdrop') ?? '');
    const name = override ?? backdrop(main?.dataset.demoBackdrop);
    if (!name) return;
    if (gl === undefined && root.dataset.fxDots !== 'canvas') init();
    const useGPU = gpu && root.dataset.fxDots !== 'canvas';
    if (!useGPU) bitmap ??= still(fallback.getContext('2d', { alpha: false })!);
    const next = useGPU ? gpu : bitmap;
    if (renderer !== next) {
      width = height = 0;
      active = undefined;
    }
    renderer = next;
    canvas.hidden = !useGPU;
    fallback.hidden = !!useGPU;
    surface = useGPU ? canvas : fallback;
    const t = Number(root.dataset.demoTime);
    // A video page needs a single still behind the player, even during playback.
    simple = reduced.matches || root.dataset.motion === 'reduced' || renderer !== gpu || !!main?.querySelector('[data-still-backdrop]');
    frozen = Number.isFinite(t) ? t : simple ? 0 : undefined;
    const mainSearch = !!main?.querySelector('[data-demo-cycle]');
    opacity = mainSearch ? searchOpacity : galleryOpacity;
    if (mainSearch && !override && frozen === undefined && root.dataset.fxRelease !== 'off') {
      cycle = new SearchCycle(query.get('startScene'));
    }
    search = document.querySelector<HTMLDialogElement>('dialog[data-search-field]');
    if (search) searchState.observe(search, { attributes: true, attributeFilter: ['open'] });
    field = main?.dataset.demoWord === 'field';
    full = main?.dataset.demoWord === 'full';
    hero = name === 'signature' ? null : (main?.querySelector<HTMLElement>('[data-demo-hero]') ?? null);
    const hold = !!hero && !field && root.dataset.fxRelease === 'off';
    holding = hold;
    if (hold) hero = null;
    wanted = cycle
      ? { name: cycle.subject, transition: true }
      : { name: hold ? 'signature' : name, transition: !!hero && !field };
    target = hero || cycle ? 0 : 1;
    time = 0;
    scroll();
    current = target;
    lightPrism(wanted.name, cycle || hero ? current : undefined);
    resize();
    observer.observe(surface);
    if (hero) observer.observe(hero);
    if (active?.name === wanted.name && Boolean(active.from) === wanted.transition) {
      dirty = true;
      request();
    } else {
      active = undefined;
      surface.style.opacity = '0';
      delete surface.dataset.scene;
      build();
    }
  }
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      if (gpu && renderer === gpu) {
        lost = true;
        cancel();
      }
    },
    options,
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      const wasGPU = gpu && renderer === gpu;
      init();
      lost = false;
      if (wasGPU) {
        renderer = gpu;
        if (!gpu) {
          show();
          return;
        }
        if (active && !upload(active)) return;
        dirty = true;
        request();
      }
    },
    options,
  );
  const motion = new MutationObserver(show);
  motion.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-demo-time'] });
  reduced.addEventListener('change', show, options);
  window.addEventListener('scroll', scroll, { passive: true, ...options });
  window.addEventListener('resize', resize, options);
  document.addEventListener('visibilitychange', visibility, options);
  return {
    canvas,
    show,
    refresh: request,
    cancel,
    dispose() {
      stopped = true;
      controller.abort();
      observer.disconnect();
      searchState.disconnect();
      motion.disconnect();
      cancel();
      worker?.terminate();
      gpu?.dispose();
      // A theme change keeps the two DOM nodes, but not their full-size drawing buffers.
      canvas.width = fallback.width = 1;
      canvas.height = fallback.height = 1;
      delete surface.dataset.scene;
      delete surface.dataset.dots;
    },
  };
}

document.addEventListener('astro:before-swap', () => {
  ramp = null;
  gallery?.cancel();
});
export function mountAfterlight(enabled: boolean) {
  const canvas = enabled && document.querySelector<HTMLCanvasElement>('[data-afterlight]');
  const fallback = document.querySelector<HTMLCanvasElement>('[data-afterlight-still]');
  if (gallery && canvas !== gallery.canvas) {
    gallery.dispose();
    gallery = undefined;
  }
  if (!canvas || !fallback) return;
  gallery ??= createGallery(canvas, fallback);
  gallery.show();
}
