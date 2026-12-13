// Slows every animation down and photographs the header through (1) the theme reveal
// and (2) a client-side navigation, to see what the glass does while a view transition
// is running.
//   node tools/transitions.mjs <out.png> [query] [--clip x,y,w,h] [--dpr n] [--rate r]
import { open, goto, scrollTo } from './shot.mjs';
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args.splice(i, 2)[1]; };
const clipArg = flag('clip', '0,0,1440,84').split(',').map(Number);
const dpr = Number(flag('dpr', 2));
const rate = Number(flag('rate', 0.04));
const themeFrames = flag('theme', '60,160,300,460').split(',').map(Number);
const navFrames = flag('nav', '40,90,140,200,280').split(',').map(Number);
const css = flag('css', '');
const only = flag('only', '');
const [out, query = ''] = args;
const clip = { x: clipArg[0], y: clipArg[1], width: clipArg[2], height: clipArg[3] };
const { instance, context, page } = await open({ w: 1440, h: 900, dpr });
const cdp = await context.newCDPSession(page);
await cdp.send('Animation.enable');
const tiles = [];
const snap = async (label) => tiles.push({ label, data: (await page.screenshot({ clip })).toString('base64') });
const slow = (on) => cdp.send('Animation.setPlaybackRate', { playbackRate: on ? rate : 1 });
// Wait until `ms` of animation time has passed, at the slowed rate.
const at = (ms) => page.waitForTimeout(ms / rate);

await goto(page, `/lab/backdrops/index.html?${query}`);
await scrollTo(page, '[data-band=busy]+118');
if (css) await page.addStyleTag({ content: css });
await page.waitForTimeout(300);
await snap('at rest');
await slow(true);
await page.click('[data-toggle="theme"]');
let clock = 0;
for (const ms of themeFrames) { await at(ms - clock); clock = ms; await snap(`theme reveal · ${ms} ms`); }
await slow(false);
await page.waitForTimeout(1500);
await snap('theme reveal · done');

if (only !== 'theme') {
await slow(true);
await page.evaluate(() => document.querySelector('.demo-hero a.glass').click());
clock = 0;
for (const ms of navFrames) { await at(ms - clock); clock = ms; await snap(`navigation · ${ms} ms`); }
await slow(false);
await page.waitForTimeout(1500);
await snap('navigation · done');
}
const state = await page.evaluate(() => ({ url: location.pathname, theme: document.documentElement.dataset.theme, lens: document.querySelectorAll('[data-glass-lens]').length, defs: document.querySelectorAll('[data-glass-defs]').length, mastheads: document.querySelectorAll('.gc-masthead').length }));
console.log(JSON.stringify(state));

const cols = clip.width > 900 ? 1 : 2;
await page.setViewportSize({ width: 1500, height: 900 });
await page.setContent(`<body style="margin:0;background:#77787c"><div id="sheet" style="display:grid;grid-template-columns:repeat(${cols},max-content);gap:8px;padding:10px;width:max-content;font:500 12px/1 ui-monospace,Menlo,monospace;color:#fff">${tiles.map((t) => `<figure style="margin:0;display:grid;gap:5px"><figcaption>${t.label}</figcaption><img style="display:block" width="${clip.width}" src="data:image/png;base64,${t.data}"></figure>`).join('')}</div></body>`);
await page.locator('#sheet').screenshot({ path: out });
await instance.close();
console.log(out);
