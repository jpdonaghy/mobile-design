// Close-ups of lab cells, stacked into one image for comparison.
// node tools/crops.mjs <out.png> <path?query> <cells e.g. 0,1,5> [dpr] [region: top|panel|all]
import { open, goto } from './shot.mjs';
const [out, path, list = '0', dpr = '3', region = 'top', w = '1440'] = process.argv.slice(2);
const { instance, page } = await open({ w: Number(w), h: 900, dpr: Number(dpr) });
await goto(page, path);
const boxes = await page.evaluate(() => [...document.querySelectorAll('.demo-lab__cell')].map((c) => {
  const r = c.getBoundingClientRect();
  return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height };
}));
const picks = list.split(',').map(Number);
const shots = [];
for (const i of picks) {
  const b = boxes[i];
  const clip = region === 'top' ? { x: b.x, y: b.y, width: b.width, height: 78 } : region === 'panel' ? { x: b.x, y: b.y + 70, width: b.width, height: 120 } : b;
  shots.push({ w: clip.width, data: (await page.screenshot({ clip, fullPage: true })).toString('base64') });
}
await page.setContent(`<body style="margin:0;background:#888"><div id="sheet" style="display:grid;gap:6px;width:max-content">${shots.map((s) => `<img style="display:block" width="${s.w}" src="data:image/png;base64,${s.data}">`).join('')}</div></body>`);
await page.locator('#sheet').screenshot({ path: out });
await instance.close();
console.log(out);
