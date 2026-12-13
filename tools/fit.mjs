// Proves nothing runs out of its box: no page scrolls sideways, and no card's text leaves
// its card, at six window widths, reading left to right and right to left.
//   node tools/fit.mjs
import { open, goto } from './shot.mjs';

const SIZES = [[1098, 611], [1440, 900], [1728, 1000], [820, 900], [390, 844], [320, 640]];
/** A page, and what to do on it before looking: keys to press, or a toggle to click. */
const STATES = [
  { name: 'home', path: '/index.html?t=2' },
  { name: 'search, open', path: '/field/index.html?t=2', keys: ['/'] },
  { name: 'search, "bu"', path: '/field/index.html?t=2', keys: ['/', 'type:bu'] },
  { name: 'room', path: '/room/index.html?t=2' },
  { name: 'room, loupe up', path: '/room/index.html?t=2', click: '[data-toggle="redlines"]' },
  { name: 'parts', path: '/parts/index.html?t=2' },
];

const problems = [];
for (const [w, h] of SIZES) {
  const { instance, page } = await open({ w, h, dpr: 1 });
  for (const state of STATES) {
    for (const dir of ['ltr', 'rtl']) {
      await goto(page, `${state.path}&dir=${dir}`);
      for (const key of state.keys ?? []) {
        if (key.startsWith('type:')) await page.keyboard.type(key.slice(5), { delay: 40 });
        else await page.keyboard.press(key);
      }
      if (state.click) await page.click(state.click);
      await page.waitForTimeout(900);
      const found = await page.evaluate(() => {
        const out = [];
        const spill = document.documentElement.scrollWidth - innerWidth;
        if (spill > 0) out.push(`the page scrolls sideways by ${spill}px`);
        // A card's words stay inside the card. (Cards may leave the window: search's drift.)
        for (const tile of document.querySelectorAll('.gc-tile')) {
          const card = tile.getBoundingClientRect();
          if (!card.width || tile.closest('[hidden]')) continue;
          for (const part of tile.querySelectorAll('.gc-tile__text, .gc-tile__label, .gc-tile__note')) {
            const box = part.getBoundingClientRect();
            const over = Math.max(box.right - card.right, card.left - box.left);
            if (box.width && over > 0.5) out.push(`"${tile.querySelector('.gc-tile__label')?.textContent.trim()}": ${part.className.split(' ')[0]} is ${Math.round(over)}px outside its card`);
          }
        }
        // These are never cut and never leave the window.
        for (const el of document.querySelectorAll('.gc-spec__token, .gc-spec__value, .gc-callout, .gc-pager, .gc-loupe, .gc-kicker, .gc-colophon')) {
          const box = el.getBoundingClientRect();
          if (!box.width || el.closest('[hidden], [data-demo-off]') || getComputedStyle(el).visibility === 'hidden') continue;
          if (box.left < -0.5 || box.right > innerWidth + 0.5) out.push(`${el.className.split(' ')[0]} leaves the window`);
          else if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`${el.className.split(' ')[0]} is cut`);
        }
        return [...new Set(out)];
      });
      for (const line of found) problems.push(`${w}px · ${state.name} · ${dir}: ${line}`);
    }
  }
  await instance.close();
}

console.log(problems.length ? problems.join('\n') : `PASS: ${STATES.length} states × ${SIZES.length} widths × 2 directions, nothing out of its box`);
process.exit(problems.length ? 1 : 0);
