// Proves the header survives client-side navigation with nothing bound twice.
//   node tools/persist.mjs
import { open, goto } from './shot.mjs';
const { instance, page } = await open({ w: 1440, h: 900, dpr: 1 });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => problems.push(`[failed] ${r.url()}`));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`[${r.status()}] ${r.url()}`); });
let loads = 0;
const filtersOnPage = [];
page.on('load', () => loads++);
await goto(page, '/index.html');
await page.evaluate(() => { window.__mark = document.querySelector('.gc-masthead'); });
// The Redlines toggle shows on a page that has redlines (the Type page is one) and nowhere
// else, though the header is kept.
const redlinesShown = [];
const shown = () => page.evaluate(() => { const b = document.querySelector('[data-toggle="redlines"]'); const r = b.getBoundingClientRect(); return { shown: r.width > 0, lens: r.width === 0 || b.hasAttribute('data-glass-lens') }; });
redlinesShown.push(['index', await shown()]);
for (let i = 0; i < 3; i++) {
  // The home page has no link to that page: one is made for the click and taken away again.
  await page.evaluate(() => {
    const link = document.createElement('a');
    link.href = new URL('foundations/typography/index.html', document.querySelector('#gallery-menu a').href).href;
    document.body.append(link);
    link.click();
    link.remove();
  });
  await page.waitForURL(/foundations\/typography/);
  await page.waitForTimeout(500);
  filtersOnPage.push(await page.evaluate(() => document.querySelectorAll('[data-glass-defs] filter').length));
  if (i === 0) redlinesShown.push(['type', await shown()]);
  if (i === 2) await page.click('[data-toggle="redlines"]');
  await page.click('[popovertarget=gallery-menu]');
  await page.click('#gallery-menu [data-destination=""]');
  await page.waitForURL(/sub\/path\/index\.html$/);
  await page.waitForTimeout(500);
  if (i === 0) redlinesShown.push(['index again', await shown()]);
}
await page.click('[data-toggle="theme"]');
await page.waitForTimeout(900);
const state = await page.evaluate(() => ({
  sameHeaderNode: window.__mark === document.querySelector('.gc-masthead'),
  headers: document.querySelectorAll('.gc-masthead').length,
  handlerCalls: window.__demoCalls,
  theme: document.documentElement.dataset.theme,
  redlines: document.documentElement.dataset.redlines,
  redlinesPressed: document.querySelector('[data-toggle="redlines"]').getAttribute('aria-pressed'),
  themeLabel: document.querySelector('[data-theme-label]').textContent,
  lensDefs: document.querySelectorAll('[data-glass-defs]').length,
  lensFilters: document.querySelectorAll('[data-glass-defs] filter').length,
  lensed: document.querySelectorAll('[data-glass-lens]').length,
  glass: document.querySelectorAll('.glass').length,
}));
console.log(JSON.stringify({ fullPageLoads: loads, lensFiltersOnTypePage: filtersOnPage, redlinesToggle: Object.fromEntries(redlinesShown), ...state }, null, 1));
const wanted = { index: false, type: true, 'index again': false };
for (const [where, v] of redlinesShown) {
  if (v.shown !== wanted[where]) problems.push(`[redlines] on ${where} the toggle is ${v.shown ? 'shown' : 'not shown'}`);
  if (!v.lens) problems.push(`[redlines] on ${where} the toggle has no lens`);
}
console.log(problems.length ? problems.join('\n') : 'no console errors, warnings or failed requests');
await instance.close();
