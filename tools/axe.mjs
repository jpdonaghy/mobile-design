// Accessibility scan of the demo pages, with search shut, open, with results and with none, and the room with
// its loupe up and its pager at the last variant. Needs the dev server.
//   node tools/axe.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, goto } from './shot.mjs';

const source = readFileSync(fileURLToPath(new URL('./node_modules/axe-core/axe.min.js', import.meta.url)), 'utf8');
const pages = ['/index.html?t=3', '/index.html?t=3&theme=dark', '/room/index.html?t=3', '/room/index.html?t=3&theme=dark', '/field/index.html?t=3', '/field/index.html?t=3&theme=dark', '/logo/index.html?t=3', '/logo/index.html?t=3&theme=dark', '/parts/index.html?t=3', '/parts/index.html?t=3&theme=dark'];
let failed = 0;
const { instance, page } = await open({ dpr: 1 });
for (const path of pages) {
  // What is typed once search is open: nothing, a query with results, a query with none.
  for (const state of ['shut', 'search open', 'search open: bu', 'search open: zzqx', 'loupe up, last variant']) {
    const room = state.startsWith('loupe');
    if (room && !path.startsWith('/room/')) continue;
    await goto(page, path);
    if (room) {
      await page.click('[data-toggle="redlines"]');
      for (let i = 0; i < 3; i++) await page.click('[data-step="1"]');
      await page.waitForTimeout(1200);
    } else if (state !== 'shut') {
      await page.keyboard.press('/');
      await page.waitForTimeout(900);
      await page.keyboard.type(state.split(': ')[1] ?? '');
      await page.waitForTimeout(900);
      // With results, walk to one, so that the ring and the active option are scanned too.
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(300);
    }
    await page.addScriptTag({ content: source });
    // The demo's own furniture (the strip, the sample backdrops) is not the kit.
    const result = await page.evaluate(() => window.axe.run({ exclude: [[".demo-config"]] }, { resultTypes: ['violations'] }));
    const lines = result.violations.map((v) => `  ${v.id} (${v.impact}, ${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    failed += lines.length;
    console.log(`${path} · ${state}: ${lines.length ? '\n' + lines.join('\n') : 'no violations'}`);
  }
}
await instance.close();
console.log(failed ? `${failed} kinds of violation` : 'PASS');
process.exitCode = failed ? 1 : 0;
