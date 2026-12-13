// Contact sheet: several URLs (or clips of them) tiled with labels into one PNG.
// node tools/sheet.mjs <out.png> <cols> <dpr> <w>x<h> "label|/path?query|scroll|clip|media|keys" ...
//   scroll: a pixel offset or a selector.  clip: "x,y,w,h" or "@selector~pad".  media: "feature:value,…"
//   keys: pressed in turn before the picture, "/,type:bu,ArrowRight"; "type:" types what follows it.
import { open, goto, scrollTo } from './shot.mjs';
const [out, cols = '2', dpr = '2', size = '1440x900', ...items] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const { instance, page } = await open({ w, h, dpr: Number(dpr) });
const tiles = [];
let cdp;
for (const item of items) {
  const [label, path, scroll, clipText, media, keys] = item.split('|');
  cdp ??= await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', { features: (media ? media.split(',') : []).map((m) => { const [name, value] = m.split(':'); return { name, value }; }) });
  await goto(page, path);
  await scrollTo(page, scroll || undefined);
  if (keys) {
    for (const key of keys.split(',')) {
      if (key.startsWith('type:')) await page.keyboard.type(key.slice(5), { delay: 40 });
      else await page.keyboard.press(key);
      await page.waitForTimeout(150);
    }
    // Long enough for anything the keys opened to finish opening.
    await page.waitForTimeout(1400);
  }
  // Clip is "x,y,w,h", or "@selector~pad" for an element's box plus padding.
  let clip;
  if (clipText?.startsWith('@')) {
    const [selector, pad = '0'] = clipText.slice(1).split('~');
    const box = await page.locator(selector).first().boundingBox();
    const p = Number(pad);
    clip = { x: Math.max(0, box.x - p), y: Math.max(0, box.y - p), width: box.width + p * 2, height: box.height + p * 2 };
  } else {
    const c = clipText ? clipText.split(',').map(Number) : [0, 0, w, h];
    clip = { x: c[0], y: c[1], width: c[2], height: c[3] };
  }
  tiles.push({ label, width: clip.width, data: (await page.screenshot({ clip })).toString('base64') });
}
const html = `<body style="margin:0;background:#77787c"><div id="sheet" style="display:grid;grid-template-columns:repeat(${cols},max-content);gap:10px;padding:10px;width:max-content;font:500 12px/1 ui-monospace,Menlo,monospace;color:#fff">${tiles
  .map((t) => `<figure style="margin:0;display:grid;gap:6px"><figcaption>${t.label}</figcaption><img style="display:block" width="${t.width}" src="data:image/png;base64,${t.data}"></figure>`)
  .join('')}</div></body>`;
await page.setViewportSize({ width: 2400, height: 1600 });
await page.setContent(html);
await page.locator('#sheet').screenshot({ path: out });
await instance.close();
console.log(out);
