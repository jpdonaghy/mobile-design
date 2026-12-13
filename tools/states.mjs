// Header control states over the busy band: rest, hover, pressed, focus, on.
// node tools/states.mjs <out.png> [query]
import { open, goto, scrollTo } from './shot.mjs';
const [out, query = ''] = process.argv.slice(2);
const { instance, page } = await open({ w: 1440, h: 900, dpr: 3 });
await goto(page, `/lab/backdrops/index.html?t=3&${query}`);
await scrollTo(page, '[data-band=busy]+118');
const tiles = [];
const clip = { x: 1060, y: 0, width: 380, height: 60 };
const snap = async (label) => { await page.waitForTimeout(350); tiles.push({ label, data: (await page.screenshot({ clip })).toString('base64') }); };
await page.mouse.move(700, 500);
await snap('rest');
// This page has no redlines, so its header does not show the toggle: show it for the sheet.
await page.evaluate(() => { document.querySelector('[data-toggle="redlines"]').hidden = false; });
await page.waitForTimeout(200);
const redlines = page.locator('[data-toggle="redlines"]');
const box = await redlines.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await snap('hover (Redlines)');
await page.mouse.down();
await snap('pressed (Redlines)');
await page.mouse.up();
await page.mouse.move(700, 500);
await snap('on (Redlines)');
await page.keyboard.press('Tab');
await snap('focus-visible (next control)');
await page.setViewportSize({ width: 900, height: 900 });
await page.setContent(`<body style="margin:0;background:#77787c"><div id="sheet" style="display:grid;grid-template-columns:repeat(2,max-content);gap:8px;padding:10px;width:max-content;font:500 12px/1 ui-monospace,Menlo,monospace;color:#fff">${tiles.map((t) => `<figure style="margin:0;display:grid;gap:5px"><figcaption>${t.label}</figcaption><img style="display:block" width="380" src="data:image/png;base64,${t.data}"></figure>`).join('')}</div></body>`);
await page.locator('#sheet').screenshot({ path: out });
await instance.close();
console.log(out);
