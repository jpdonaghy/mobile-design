// Run with node studies/glass/perf.mjs while the study server is running.
// Trace Chrome's compositor separately from the browser's 60 Hz animation clock.
// Keep the same gallery document, particle worker and warmed search cache throughout.
import { open } from '../../tools/shot.mjs';
import assert from 'node:assert/strict';

const { instance, page, context } = await open({ w: 1440, h: 920, dpr: 2 });
const delay = (ms) => page.waitForTimeout(ms);
const samples = [];
const direct = process.argv.includes('--gallery');
const modes = direct ? ['original', 'prism'] : ['original', 'first', 'prism'];
const rate = Number(process.env.CPU_RATE || 1);
const url = direct
  ? (process.env.DEMO_ORIGIN ?? 'http://127.0.0.1:4586/sub/path') + '/index.html?backdrop=northern-lights'
  : 'http://127.0.0.1:' + (process.env.PORT ?? 4596) + '/?view=live&scene=northern-lights';
const percentile = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.ceil(xs.length * p) - 1] || 0;
const fixed = x => Math.round(x * 10) / 10;
try {
  const system = await instance.newBrowserCDPSession();
  console.log(instance.version(), (await system.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer);
  await page.goto(url, { waitUntil: 'networkidle' });
  const frame = direct ? page.mainFrame() : page.frames()[1];
  if (direct) assert.equal(await frame.locator('html[data-prism]').count(), 1);
  await frame.waitForSelector('[data-afterlight][data-scene="northern-lights"]:visible');
  const cdp = await context.newCDPSession(page);
  if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  console.log('CPU slowdown', rate);
  await cdp.send('Performance.enable');
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const events = [];
  cdp.on('Tracing.dataCollected', ({ value }) => {
    for (const e of value) if (['DrawFrame', 'DroppedFrame', 'Paint', 'RasterTask', 'RunTask'].includes(e.name)) events.push(e);
  });
  async function trace(action) {
    events.length = 0;
    await cdp.send('Tracing.start', {
      categories: 'devtools.timeline,disabled-by-default-devtools.timeline.frame,disabled-by-default-devtools.timeline',
      transferMode: 'ReportEvents',
    });
    const before = await metrics();
    await action();
    const after = await metrics();
    const complete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
    await cdp.send('Tracing.end');
    await complete;
    const list = name => events.filter(e => e.name === name);
    const frames = list('DrawFrame').map(e => e.ts).sort((a, b) => a - b);
    const gaps = frames.slice(1).map((t,i) => (t - frames[i]) / 1000);
    const elapsed = after.Timestamp - before.Timestamp;
    return {
      fps: (frames.length - 1) * 1000000 / (frames.at(-1) - frames[0]),
      gaps, drops: list('DroppedFrame').length, paints: list('Paint').length,
      longTasks: list('RunTask').filter(e => e.dur >= 50000).length,
      work: (after.TaskDuration - before.TaskDuration) * 1000,
      elapsed,
    };
  }
  const search = frame.locator('.gc-search-trigger--lg');
  const dialog = frame.locator('dialog[data-search-field]');
  async function exercise() {
    await search.click();
    await dialog.waitFor({ state: 'visible' });
    await delay(420);
    await page.keyboard.type('sw', { delay: 70 });
    await delay(300);
    await page.keyboard.press('Escape');
    if (await dialog.isVisible()) await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.mouse.move(10, 10);
    await delay(320);
  }
  await exercise();
  for (const mode of [...modes, ...modes.toReversed()]) {
    if (direct) {
      await frame.evaluate(enabled => document.documentElement.toggleAttribute('data-prism', enabled), mode === 'prism');
    } else if (mode === 'original') {
      if (!(await page.locator('html[data-original]').count())) await page.locator('.baseline').click();
    } else await page.locator('[data-material="' + mode + '"]').click();
    await delay(450);
    const style = await search.evaluate(el => [getComputedStyle(el).backgroundImage, getComputedStyle(el).backdropFilter]);
    assert.equal(style[0] === 'none', mode === 'original');
    assert.match(style[1], /glass-lens/);
    const idle = await trace(() => delay(2300));
    const active = await trace(exercise);
    samples.push({ mode, idle, active });
    console.log(mode, fixed(idle.fps), 'fps,', idle.paints, 'paints during artwork,', active.drops, 'interaction drops');
  }
  console.table(modes.map(mode => {
    const runs = samples.filter(s => s.mode === mode);
    const mean = fn => fixed(runs.reduce((sum, sample) => sum + fn(sample), 0) / runs.length);
    return {
      mode,
      'scene fps': mean(s => s.idle.fps),
      'scene p95 ms': fixed(percentile(runs.flatMap(s => s.idle.gaps), .95)),
      'scene task ms/s': mean(s => s.idle.work / s.idle.elapsed),
      'scene paints': mean(s => s.idle.paints),
      'scene drops': mean(s => s.idle.drops),
      'search work ms': mean(s => s.active.work),
      'search drops': mean(s => s.active.drops),
      'tasks >50ms': mean(s => s.active.longTasks + s.idle.longTasks),
    };
  }));
} finally {
  await instance.close();
}
