// Production Chrome, native motion, no simulated hosts. Pass an earlier dist
// to interleave samples. Keep measurements out of the timed interaction.
import { preview } from 'astro';
import sharp from 'sharp';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { open } from './shot.mjs';
import { measureGlass, watchGlass } from './gallery-shaders.mjs';
import { isolateGallery } from './gallery-headers.mjs';

const { values, positionals } = parseArgs({
  options: {
    runs: { type: 'string', default: '3' }, check: { type: 'boolean' },
    shaders: { type: 'boolean' }, materials: { type: 'boolean' },
    isolated: { type: 'boolean' }, fresh: { type: 'boolean' },
    cpu: { type: 'string', default: '1' }, current: { type: 'string', default: 'dist' },
  },
  allowPositionals: true,
});
const runs = Number(values.runs);
if (values.shaders && values.check) throw Error('Run --shaders separately from --check');
if (values.shaders && values.isolated) throw Error('WebGL instrumentation requires the single-threaded renderer');
if (!Number.isInteger(runs) || runs < 1 || positionals.length > 1) throw Error('Expected [prior-dist] [--runs N] [--check]');
const builds = [...positionals, values.current];
const cpu = Number(values.cpu);
if (!Number.isFinite(cpu) || cpu < 1) throw Error('CPU slowdown must be at least 1');
const viewport = { width: 1440, height: 900 };
const deviceScaleFactor = 2;

// Attribute wall time inside one renderer task by the callback's script.
// Sweep clipped intervals so nested calls count once. Give explicit Skwasm
// callbacks precedence over the Dart wrapper. These include synchronous waits
// and exclude work on other threads, including the optional raster worker.
function callbackTimes(events, task) {
  const boundaries = [];
  for (const e of events) {
    if (e.name !== 'FunctionCall' || e.pid !== task.pid || e.tid !== task.tid || !e.dur) continue;
    const start = Math.max(e.ts, task.ts);
    const end = Math.min(e.ts + e.dur, task.ts + task.dur);
    if (end <= start) continue;
    const script = e.args?.data?.url?.split(/[?#]/, 1)[0] ?? '';
    const skwasm = /\/flutter\/canvaskit\/skwasm(?:_heavy)?\.js$/.test(script);
    if (!skwasm && !/\/flutter\/main\.dart\.m?js$/.test(script)) continue;
    boundaries.push({ at: start, skwasm, delta: 1 }, { at: end, skwasm, delta: -1 });
  }
  let last = task.ts, dartDepth = 0, skwasmDepth = 0, dart = 0, raster = 0;
  for (const { at, skwasm, delta } of boundaries.sort((a, b) => a.at - b.at)) {
    if (skwasmDepth) raster += at - last;
    else if (dartDepth) dart += at - last;
    if (skwasm) skwasmDepth += delta;
    else dartDepth += delta;
    last = at;
  }
  return { flutterCallback: Math.round(dart / 100) / 10, skwasmCallback: Math.round(raster / 100) / 10 };
}

// Run in the page. Mark the first frame with a Flutter update or a ready
// destination. A DOM attribute change alone does not prove a new frame.
function observe() {
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      if (window.sample && e.startTime >= window.sample.input && ['click', 'pointerdown', 'pointerup'].includes(e.name)) {
        window.sample.paint = Math.max(window.sample.paint, e.duration);
      }
    }
  }).observe({ type: 'event', durationThreshold: 16 });
  document.addEventListener('aura:ready', ({ target }) => {
    if (target.dataset.roomView === 'stage') {
      window.stageReady = performance.now();
      window.initialViews = document.querySelectorAll('[data-aura-surface]').length;
    }
  });
  document.addEventListener('pointerup', () => {
    if (window.sample?.tap) window.sample.releasedAt = window.auraGallery.stats().frames;
  }, true);
  document.addEventListener('pointerdown', e => {
    const { builds } = window.auraGallery.stats();
    const action = e.target.closest('[data-look]')?.dataset.look;
    const tap = !!e.target.closest('[data-room-view=stage]');
    const start = performance.now();
    performance.mark('press');
    const sample = window.sample = { delay: start - e.timeStamp, input: e.timeStamp, paint: 0, tap, action };
    const after = () => {
      const now = performance.now();
      const stats = window.auraGallery.stats();
      const centre = action === 'stage' ? '[data-room-view=stage]' :
        action === 'variants' ? '#variants [data-centre] [data-aura-view]' :
        '.use-reel [data-centre] [data-aura-view]';
      const host = action && document.querySelector(centre);
      const ready = action ? document.querySelector('[data-look][aria-current]')?.dataset.look === action &&
        host?.hasAttribute('data-aura-ready') && !host.hasAttribute('data-aura-paused') :
        tap ? stats.frames > sample.releasedAt : stats.builds > builds;
      if (ready && !sample.updated) {
        sample.updated = now - start;
        performance.mark('updated');
      }
      const moving = document.querySelector('.is-theming, [data-dock-moving], [data-travel]');
      if (ready && !moving && (!action || Math.abs(document.getElementById(action).getBoundingClientRect().top) < 1)) {
        sample.settled = now - start;
        return;
      }
      if (window.sample === sample && now < start + 2400) requestAnimationFrame(after);
    };
    requestAnimationFrame(after);
  }, true);
}

async function trial(instance, server, component, material) {
  const context = await instance.newContext({ viewport, deviceScaleFactor });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const path = '/sub/path/components/' + component + '/index.html?theme=light&backdrop=moon-jelly&material=' + material;
    const url = 'http://127.0.0.1:' + server.port + path;
    if (values.shaders && !values.materials) {
      const result = await measureGlass(page, url, material);
      if (errors.length) throw Error(errors.join('\n'));
      return [{ component, material, ...result }];
    }
    if (values.shaders) await page.addInitScript(watchGlass, true);
    const events = [];
    const keep = new Set(['RunTask', 'FunctionCall', 'DrawFrame', 'DroppedFrame', 'press', 'updated']);
    cdp.on('Tracing.dataCollected', ({ value }) => {
      for (const event of value) if (keep.has(event.name)) events.push(event);
    });
    const samples = [];
    async function measure(name, input, targetMaterial) {
      events.length = 0;
      await cdp.send('Tracing.start', {
        categories: 'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.frame,disabled-by-default-devtools.timeline',
        transferMode: 'ReportEvents',
      });
      await input();
      await page.waitForFunction(() => window.sample?.settled, null, { timeout: 3500 })
        .catch(() => { throw Error('No settled response to ' + component + ' ' + name + ': ' + errors.join(', ')); });
      await page.waitForTimeout(150);
      const end = new Promise(done => cdp.once('Tracing.tracingComplete', done));
      await cdp.send('Tracing.end');
      await end;
      const state = await page.evaluate(() => ({
        ...window.sample, ready: window.stageReady, initial: window.initialViews,
        views: document.querySelectorAll('[data-aura-surface]').length,
        engine: performance.getEntriesByType('resource').some(e => e.name.endsWith('/main.dart.wasm')) ? 'wasm' : 'js',
        theme: document.documentElement.dataset.theme, material: document.documentElement.dataset.material,
      }));
      const start = events.find(e => e.name === 'press');
      const update = events.find(e => e.name === 'updated');
      if (!start || !update) throw Error('Missing input or render event for ' + name);
      const draws = events.filter(e => e.name === 'DrawFrame' && e.pid === start.pid && e.ts >= start.ts)
        .map(e => e.ts).sort((a, b) => a - b);
      const drawn = draws.find(ts => ts >= update.ts);
      if (!drawn) throw Error('No compositor frame for ' + name);
      // Follow the beginning of the actual tap animation. A fast first
      // frame can otherwise hide a stall in the next few spring ticks.
      const until = Math.max(drawn, start.ts + state.settled * 1000, state.tap ? start.ts + 150000 : 0);
      const tasks = events.filter(e => e.name === 'RunTask' && e.tid === start.tid && e.pid === start.pid &&
        e.ts + e.dur >= start.ts && e.ts <= until);
      const gaps = draws.filter(ts => ts <= until).map((ts, i) => ts - (draws[i - 1] ?? start.ts));
      // Chrome can emit multiple signals for one frame, including a
      // partially updated frame. Keep the raw count alongside unique IDs.
      const signals = events.filter(e => e.name === 'DroppedFrame' && e.pid === start.pid &&
        e.ts >= start.ts && e.ts <= until);
      const drops = new Set(signals.map(e => [e.args.layerTreeId, e.args.frameSeqId ?? e.ts].join('/'))).size;
      if (!tasks.length) throw Error('Missing renderer trace for ' + name);
      // The dispatch task may have started before the press mark. Keep its
      // full duration for the budget and expose the signed offset separately.
      const longest = tasks.reduce((a, b) => b.dur > a.dur ? b : a);
      // Diagnostic only. The dock and a fallback Flutter frame may both
      // precede the first Stage bitmap containing a lens.
      let delivery;
      if (values.shaders && targetMaterial) {
        const frames = await page.evaluate(() => window.glass.change.frames);
        const glass = targetMaterial === 'glass';
        if (frames.at(-1)?.lens !== glass) throw Error('Unexpected Stage bitmap for ' + name);
        delivery = {
          stageTransfer: frames[0].ms,
          transferred: frames.find(frame => frame.lens === glass).ms,
          stageFrames: frames,
        };
      }
      samples.push({
        component, material, name, engine: state.engine, initial: state.initial, views: state.views,
        ready: Math.round(state.ready), sinceReady: Math.round(state.input - state.ready),
        delay: Math.round(state.delay), paint: state.paint,
        task: Math.round(longest.dur / 1000), taskStart: Math.round((longest.ts - start.ts) / 1000),
        ...callbackTimes(events, longest), ...delivery,
        gap: Math.round(Math.max(...gaps) / 1000), firstGap: Math.round(gaps[0] / 1000),
        laterGap: Math.round(Math.max(0, ...gaps.slice(1)) / 1000),
        drops, dropSignals: signals.length, drawn: Math.round((drawn - start.ts) / 1000),
        settled: Math.round(Math.max((drawn - start.ts) / 1000, state.settled)),
      });
      return state;
    }
    await page.addInitScript(observe);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const box = await page.waitForFunction(() => window.stageReady &&
      document.querySelector('[data-room-view=stage]').getBoundingClientRect().toJSON());
    const { x, y, width, height } = await box.jsonValue();
    const environment = await page.evaluate(() => ({
      isolated: crossOriginIsolated, single: window.auraGallery.config.forceSingleThreadedSkwasm,
    }));
    if (environment.isolated !== !!values.isolated) throw Error('Unexpected preview isolation policy');
    const toggle = component === 'switch';
    const press = (fraction) => page.mouse.click(x + width * (toggle ? .882 : fraction), y + height * (toggle ? .309 : .595));
    const click = selector => () => page.locator(selector).first().click();
    const chapter = id => click('[data-look=' + id + ']');
    // Check the control after the trace has stopped. The switch thumb or the
    // selected day must move, even if a surrounding animation also drew a frame.
    async function selection(first) {
      await page.waitForTimeout(400);
      const clip = {
        x: x + width * (toggle ? .8 : .42), y: y + height * (toggle ? .27 : .55),
        width: width * (toggle ? .16 : .29), height: height * .08,
      };
      const { data, info } = await sharp(await page.screenshot({ clip, scale: 'css' }))
        .removeAlpha().raw().toBuffer({ resolveWithObject: true });
      // Sample the fill beside the printed day or thumb at the locked
      // light-theme scale. A missing first tap must fail on its own.
      const red = (u, v) => {
        const cx = Math.round(x + width * u - clip.x);
        const cy = Math.round(y + height * v - clip.y);
        let total = 0;
        for (let j = cy - 1; j <= cy + 1; j++)
          for (let i = cx - 1; i <= cx + 1; i++) total += data[(j * info.width + i) * info.channels];
        return total / 9;
      };
      const fill = toggle ? red(.852, .308) : red(.659, .595);
      const selected = toggle ? first : !first;
      if (!(selected ? fill < 120 : fill > 180) || (!toggle && !(red(.465, .595) < 120)))
        throw Error('Unexpected ' + component + ' selection after ' + (first ? 'first' : 'repeat') + ' tap');
      return data;
    }
    await measure('first tap', () => press(.499));
    const first = await selection(true);
    await measure('repeat tap', () => press(.627));
    const second = await selection(false);
    if (first.reduce((sum, v, i) => sum + Number(Math.abs(v - second[i]) > 50), 0) < 100)
      throw Error('No visible selection change on ' + component);
    if (material === 'flat') {
      const change = async (next, name = next) => {
        await click('[data-dock-dial=material] [data-dock-face]')();
        await page.locator('[data-dock-moving]').waitFor({ state: 'detached' });
        const result = await measure(name, click('[data-demo-set="material:' + next + '"]'), next);
        if (result.material !== next) throw Error('Material unchanged');
      };
      await change('glass');
      if (values.materials) {
        await change('flat');
        await change('glass', 'repeat glass');
      } else {
        for (const theme of ['dark', 'light']) {
          if ((await measure(theme, click('[data-dock] [data-toggle=theme]'))).theme !== theme) throw Error('Theme unchanged');
        }
        await measure('variants', chapter('variants'));
        await measure('use', chapter('use'));
        await measure('back', chapter('variants'));
        await measure('repeat use', chapter('use'));
      }
    }
    if (errors.length) throw Error(errors.join('\n'));
    return samples.map(sample => ({ ...sample, threaded: Number(sample.engine === 'wasm' && !environment.single) }));
  } finally {
    await context.close();
  }
}

const servers = [];
const shared = values.fresh ? null : (await open()).instance;
let chrome;
try {
  for (const dir of builds) {
    const app = await preview({ outDir: resolve(dir), server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
    if (values.isolated) app.server.prependListener('request', isolateGallery);
    servers.push(app);
  }
  const samples = [];
  for (let pass = 0; pass < runs; pass++) {
    for (const component of ['switch', 'date-picker']) {
      for (const material of values.materials ? ['flat'] : ['glass', 'flat']) {
        for (const index of pass % 2 ? [...servers.keys()].reverse() : servers.keys()) {
          const build = index === servers.length - 1 ? 'current' : 'before';
          const instance = shared ?? (await open()).instance;
          chrome = instance.version();
          const rows = await trial(instance, servers[index], component, material)
            .finally(() => shared ? undefined : instance.close());
          for (const row of rows) samples.push({ pass, build, ...row });
          const timing = r => r.compile != null ? r.compile + '/' + r.link + '/' + r.transferred :
            r.task + '/' + r.gap + (r.transferred != null ? ' transfer ' + r.transferred : '');
          console.error(pass + 1, build, component, material, rows.map(r => r.name + ' ' + timing(r)).join(', '));
        }
      }
    }
  }
  const medians = Object.values(Object.groupBy(samples, r => [r.component, r.material, r.name, r.build].join('/')))
    .map(group => {
      const { pass, component, material, name, build, engine, ...metrics } = group[0];
      const median = key => group.map(r => r[key]).sort((a,b) => a-b)[Math.floor(group.length / 2)];
      const numeric = Object.keys(metrics).filter(k => typeof metrics[k] === 'number');
      return { component, material, name, build, engine, ...Object.fromEntries(numeric.map(k => [k, median(k)])) };
    });
  console.log(JSON.stringify({ chrome, viewport, deviceScaleFactor, cpu, isolated: !!values.isolated,
    fresh: !!values.fresh, shaders: !!values.shaders, materials: !!values.materials, medians, samples }, null, 2));
  if (values.check && medians.some(row => row.build === 'current' && (row.task > 50 || row.gap > 33))) process.exitCode = 1;
} finally {
  await shared?.close();
  for (const server of servers) await server.stop();
}
