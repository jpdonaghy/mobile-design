// Measures what the acceptance checklist asks for, from real rendered pixels.
//   node tools/measure.mjs contrast   worst-case contrast of ink on each glass variant
//   node tools/measure.mjs contrast theme=dark   the same, with any demo setting applied
//   node tools/measure.mjs fps        frame pacing while the canvas animates under the header
//   node tools/measure.mjs idle       proves nothing runs per frame when nothing moves
import { open, goto, scrollTo } from './shot.mjs';

const mode = process.argv[2] ?? 'contrast';
const extra = process.argv[3] ? `&${process.argv[3]}` : '';

const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => { const [hi, lo] = a > b ? [a, b] : [b, a]; return (hi + 0.05) / (lo + 0.05); };

async function contrast() {
  const backdrops = ['white', 'black', '%23ff2d2d', '%23ffd400', '%2300c853', '%230040ff', '%23ff00a8', 'busy'];
  const { instance, page } = await open({ w: 1440, h: 900, dpr: 1 });
  const reader = await page.context().newPage();
  const rows = [];
  let worst = Infinity;
  // The hint in an empty search box is dimmer than text, and is reported on its own line.
  let hint = Infinity;
  for (const theme of ['light', 'dark']) {
    for (const bg of backdrops) {
      await goto(page, `/lab/index.html?t=3&theme=${theme}&bg=${bg}${extra}`);
      const targets = await page.evaluate(() => {
        const cell = document.querySelector('.demo-lab__cell');
        const rgb = (c) => { const probe = document.createElement('i'); probe.style.color = c; document.body.append(probe); const text = getComputedStyle(probe).color; probe.remove(); /* a mixed colour comes back as color(srgb 0.84 0.84 0.85): 0 to 1, not 0 to 255 */ const unit = text.startsWith('color(') ? 255 : 1; const v = text.match(/[\d.]+(?:e-?\d+)?/g).map(Number); /* the fourth number is how much of the ink there is: a mixed ink lets the glass through */ return [v[0] * unit, v[1] * unit, v[2] * unit, v[3] ?? 1]; };
        const pick = (sel, name, inks, pad) => {
          const el = cell.querySelector(sel);
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { name, inks: inks.map((v) => [v, rgb(cs.getPropertyValue(v))]), clip: { x: r.x + pad[0], y: r.y + pad[1], width: r.width - pad[0] * 2, height: r.height - pad[1] * 2 } };
        };
        return [
          pick('.demo-lab__capsule', 'capsule', ['--glass-ink', '--glass-ink-faint'], [12, 9]),
          pick('.demo-lab__round', 'round', ['--glass-ink'], [12, 12]),
          pick('.demo-lab__chip', 'chip', ['--glass-ink'], [5, 4]),
          pick('.demo-lab__panel', 'panel', ['--glass-ink', '--glass-ink-quiet'], [16, 14]),
        ];
      });
      // Hide the ink so only the glass is measured.
      await page.addStyleTag({ content: '.glass, .glass * { color: transparent !important; fill: transparent !important; stroke: transparent !important }' });
      await page.waitForTimeout(250);
      for (const t of targets) {
        const png = (await page.screenshot({ clip: t.clip })).toString('base64');
        const range = await reader.evaluate(async (src) => {
          const img = new Image(); img.src = src; await img.decode();
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const g = c.getContext('2d'); g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data;
          const px = [];
          for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
          return px;
        }, `data:image/png;base64,${png}`);
        for (const [name, ink] of t.inks) {
          // The ink as it lands on each pixel: a mixed ink is part glass.
          const a = ink[3];
          let min = Infinity;
          for (const p of range) min = Math.min(min, ratio(lum([0, 1, 2].map((k) => ink[k] * a + p[k] * (1 - a))), lum(p)));
          if (name === '--glass-ink-faint') hint = Math.min(hint, min);
          else worst = Math.min(worst, min);
          rows.push({ theme, backdrop: decodeURIComponent(bg), glass: t.name, ink: name.replace('--glass-', ''), min: min.toFixed(2), pass: min >= 4.5 ? 'yes' : 'NO' });
        }
      }
    }
  }
  console.table(rows);
  console.log(`worst case ${worst.toFixed(2)}:1 — ${worst >= 4.5 ? 'PASS' : 'FAIL'} (AA needs 4.5:1)`);
  console.log(`the search hint, over the same backdrops: worst ${hint.toFixed(2)}:1${hint >= 4.5 ? '' : ' (under 4.5:1; see wiki/chrome/decisions.md, section 2)'}`);
  await instance.close();
}

async function fps() {
  const { instance, page } = await open({ w: 1440, h: 900, dpr: 2 });
  for (const query of ['', 'glass=solid']) {
    await goto(page, `/lab/backdrops/index.html?${query}`);
    await scrollTo(page, '[data-band=busy]+118');
    const result = await page.evaluate(() => new Promise((resolve) => {
      const gaps = []; let last = performance.now(); const start = last;
      const tick = (now) => { gaps.push(now - last); last = now; if (now - start < 5000) requestAnimationFrame(tick); else { gaps.shift(); gaps.sort((a, b) => a - b); resolve({ frames: gaps.length, fps: +(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)).toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: +gaps[gaps.length - 1].toFixed(1), over25ms: gaps.filter((g) => g > 25).length }); } };
      requestAnimationFrame(tick);
    }));
    console.log(query || 'sheer, lens on', JSON.stringify(result));
  }
  await instance.close();
}

async function idle() {
  const { instance, context, page } = await open({ w: 1440, h: 900, dpr: 2 });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.__raf = 0;
    window.requestAnimationFrame = (cb) => { window.__raf++; return raf(cb); };
  });
  await goto(page, '/lab/backdrops/index.html?t=3');
  await scrollTo(page, '[data-band=busy]+118');
  await page.waitForTimeout(1000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const metric = async (name) => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === name).value;
  const before = { raf: await page.evaluate(() => window.__raf), task: await metric('TaskDuration'), script: await metric('ScriptDuration') };
  await page.waitForTimeout(5000);
  const after = { raf: await page.evaluate(() => window.__raf), task: await metric('TaskDuration'), script: await metric('ScriptDuration') };
  console.log(`5 s idle: ${after.raf - before.raf} animation-frame callbacks, ${((after.task - before.task) * 1000).toFixed(1)} ms main-thread work, ${((after.script - before.script) * 1000).toFixed(1)} ms script`);
  await instance.close();
}

await { contrast, fps, idle }[mode]();
