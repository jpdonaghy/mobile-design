// After npm run gallery && npm run build, run node tools/playground-comparison.mjs.
// Compare the bench's own storyboard with independent interactions in Playground.
// The report is for review. Reaching a route does not prove visual parity.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'astro';
import { open } from './shot.mjs';
import { frames, inScope } from '../features/schedule/requests/screens.ts';
import { DRAFTS } from '../features/schedule/requests/model.ts';

const targets = frames.filter((f) => inScope.includes(f.seat));
const out = await mkdtemp(join(tmpdir(), 'aura-comparison-'));
console.log(out);
const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
const origin = 'http://127.0.0.1:' + server.port + '/sub/path/';
const { instance, page } = await open({ w: 1440, h: 884, dpr: 1, media: 'reduced-motion' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error' || m.text().includes('EXCEPTION CAUGHT')) errors.push(m.text());
});
page.setDefaultTimeout(6500);
const pairs = new Map();
const gaps = new Map();
const ref = (i) => join(out, 'reference-' + i + '.png');
const sample = (i) => join(out, 'preview-' + i + '.png');
try {
  await page.goto(origin + 'features/schedule/requests/index.html');
  await page.locator('input[data-callouts]').uncheck();
  // The bench lays out every screen at 360x720 behind a 60% thumbnail.
  // Restore native scale without changing anything inside the screen.
  await page.addStyleTag({
    content:
      '.bn-still{--bn-well-w:360px;--wire-scale:1}.bn-board__row{grid-template-columns:repeat(auto-fill,376px)}',
  });
  await page.evaluate(() => document.fonts.ready);
  const board = page.locator('.bn-still');
  assert.deepEqual(
    await board.locator('.bn-still__label').allTextContents(),
    targets.map((t) => t.label),
  );
  for (const [i, t] of targets.entries()) {
    const well = board.nth(i).locator('.bn-still__well');
    await well.scrollIntoViewIfNeeded();
    // Element screenshots round both edges outward. Round only the origin
    // so fractional grid positions don't add a pixel to the comparison.
    const box = await well.boundingBox();
    assert.deepEqual([box.width, box.height].map(Math.round), [360, 720], t.label);
    await page.screenshot({
      path: ref(i),
      clip: { x: Math.round(box.x), y: Math.round(box.y), width: 360, height: 720 },
    });
  }
  await page.goto(origin + 'playground/index.html?feature=schedule&design=cover&motion=reduced');
  const phone = page.locator('[data-playground][data-aura-ready]');
  await page.locator('[data-domain]').waitFor({ timeout: 15000 });
  await phone.evaluate((el) =>
    el.addEventListener('aura:preview-route', (e) => (el.dataset.testRoute = e.detail)),
  );
  await page.locator('[data-mode-set=preview]').click();
  const wait = (ms = 365) => page.waitForTimeout(ms);
  await wait(750);
  const { x, y, width, height } = await phone.boundingBox();
  assert.deepEqual([width, height], [360, 720]);
  const click = async (a, b) => {
    await page.mouse.click(x + a, y + b);
    await wait();
  };
  const scroll = async (dy) => {
    await page.mouse.move(x + 146, y + 460);
    await page.mouse.wheel(0, dy);
    await wait(470);
  };
  const route = async () => JSON.parse(await phone.getAttribute('data-test-route'));
  const doc = () => phone.evaluate((el) => JSON.parse(el.dataset.playground));
  const current = async () => (await doc()).tables[0].rows.find((r) => r.key === 'maya-18');
  const actor = async (name) => {
    await page.locator('[data-person=' + name + ']').click();
    await wait();
  };
  const decision = async (name) => {
    await page.getByRole('button', { name, exact: true }).click();
    await wait();
  };
  const take = async (label, screen, seat = 'requester', difference = '') => {
    const i = targets.findIndex((t) => t.label === label && t.seat === seat);
    assert.ok(i >= 0 && !pairs.has(i), label);
    const [, who, id] = await route();
    assert.equal(who, seat === 'requester' ? 'maya' : 'sam', label);
    assert.equal(id, screen, label);
    await page.mouse.move(4, 386);
    await wait(120);
    await page.screenshot({ path: sample(i), clip: { x, y, width, height } });
    pairs.set(i, difference);
    console.log('Captured', i, label);
  };
  const sam = (label, screen, diff) => take(label, screen, 'coworker', diff);
  let previous = {};
  const start = async (options = {}) => {
    if (Object.keys(previous).length || Object.keys(options).length) {
      await page.locator('[data-sim-details]').click();
      for (const key of new Set([...Object.keys(previous), ...Object.keys(options)])) {
        const condition = page.locator('[data-condition=' + key + ']');
        assert.ok(await condition.count(), 'Missing review condition ' + key);
        await condition.selectOption(options[key] ?? { index: 0 });
      }
      previous = options;
      await page.locator('[data-domain-close]').click();
    }
    if (await page.locator('[data-restart-sim]').isVisible())
      await page.locator('[data-restart-sim]').click();
    await wait(500);
  };
  const shift = async (top = false) => {
    // Restart can restore a previous schedule scroll offset. Return to the
    // top before choosing a row and verify its identity on every journey.
    await scroll(-900);
    await scroll(210);
    await click(120, 532);
    assert.equal((await route())[3], 4, 'Choose the Friday shift');
    if (top) await take('A shift', 'shift');
    await scroll(650);
    assert.equal((await route())[2], 'shift');
  };
  const choose = async (kind = 'swap') => {
    await shift();
    await click(145, kind === 'swap' ? 591 : 668);
    assert.equal((await route())[2], kind === 'swap' ? 'swap-choose' : 'choose');
  };
  const selectPair = async () => {
    await click(140, 575);
    await scroll(125);
    await click(133, 509);
    await scroll(-470);
  };
  const review = async (kind = 'swap', picks = [0, 1]) => {
    await click(165, 668);
    const routeNow = await route();
    assert.equal(routeNow[2], kind === 'swap' ? 'swap-review' : 'review');
    assert.deepEqual(routeNow[4], picks);
  };
  const send = async (kind = 'swap') => {
    if (kind === 'swap') await scroll(1100);
    await click(115, kind === 'swap' ? 494 : 560);
    await page.keyboard.type(DRAFTS[kind].note);
    await wait(200);
    await click(224, 668);
    assert.equal((await current()).note, DRAFTS[kind].note);
  };
  const ask = async () => {
    await choose();
    await selectPair();
    await review();
    await send();
  };
  const inbox = async (who = 'sam') => {
    await actor(who);
    await click(110, 265);
  };
  const accept = async () => {
    await click(160, 615);
    await click(245, 445);
  };
  const detail = async () => {
    await scroll(-950);
    await click(110, 265);
    await click(130, 665);
  };
  const exercise = async (title, fn) => {
    try {
      await fn();
    } catch (e) {
      console.error(title, e);
      errors.push(title + ' — ' + e.message);
      await page.screenshot({ path: join(out, 'failed-' + title + '.png') });
      if (await page.locator('[data-domain-close]').isVisible())
        await page.locator('[data-domain-close]').click();
    }
  };
  await exercise('picker', async () => {
    await take('The week', 'week');
    await shift(true);
    await click(149, 591);
    await take('Starting a swap', 'swap-choose');
    await click(318, 344);
    await take('One day of them', 'swap-choose');
    await click(318, 344);
    await selectPair();
    await take('Picking shifts', 'swap-choose');
    await review();
    await send();
    await take('Sent', 'week');
    await wait(5000);
    await scroll(-950);
    await take('The way back', 'week');
    await scroll(440);
    await click(138, 500);
    await scroll(650);
    await take('On the shift', 'shift');
  });
  await exercise('swap', async () => {
    await start();
    await choose();
    await click(140, 575);
    await review('swap', [0]);
    await scroll(1100);
    await click(115, 465);
    await page.keyboard.type('Family in town that weekend. Thank you.');
    await scroll(-1100);
    await take('Ready to send', 'swap-review');
    await start();
    await choose();
    await click(140, 575);
    await click(46, 406);
    await click(140, 596);
    await review('swap', [0, 2]);
    await take('One of two', 'swap-review');
  });
  await exercise('approval', async () => {
    await start();
    await ask();
    await detail();
    await take('Asked', 'request');
    await click(128, 668);
    await take('Cancelling', 'request');
    await actor('sam');
    await sam('The week', 'week');
    await click(110, 265);
    await sam('Asked to swap', 'incoming');
    await scroll(950);
    await click(115, 510);
    await page.keyboard.type('Happy to.');
    await scroll(-1150);
    await click(160, 615);
    await sam('Accepting', 'incoming');
    await click(245, 445);
    assert.equal((await current()).queue, 'You accepted');
    await sam('Accepted', 'week');
    await click(110, 265);
    await sam('Pending requests', 'pending');
    await click(135, 665);
    await sam('Accepted, read again', 'incoming');
    await click(315, 235);
    await click(315, 514);
    assert.equal((await route())[2], 'week');
    await actor('maya');
    await take('Accepted', 'request');
    await click(315, 90);
    await click(110, 265);
    await take('Pending requests', 'pending');
    await click(315, 514);
    await decision('Approve');
    assert.equal((await current()).notice, 'outgoing');
    await take('Swapped', 'week');
    await click(140, 280);
    await take('Swapped, read again', 'request');
    await actor('sam');
    await sam('Swapped', 'week');
  });
  await exercise('cover', async () => {
    await start();
    await choose('cover');
    await click(257, 239);
    await take('Another team', 'choose');
    await click(108, 239);
    await click(100, 432);
    await take('Picking coworkers', 'choose');
    await click(125, 368);
    await review('cover', [0, 1]);
    await take('Sending a cover', 'review');
    await send('cover');
    await scroll(-950);
    await scroll(440);
    await click(138, 500);
    await scroll(650);
    await click(148, 665);
    await take('A cover, asked', 'request');
    await inbox();
    await sam('Asked to cover', 'incoming');
  });
  await exercise('declines', async () => {
    await start();
    await ask();
    await inbox();
    await scroll(950);
    await click(105, 520);
    await page.keyboard.type('Sorry, I am away that day.');
    await click(170, 674);
    await sam('Declined', 'week');
    await inbox('priya');
    await click(170, 674);
    await actor('maya');
    await detail();
    await take('Everyone declined', 'request');
  });
  await exercise('cancel', async () => {
    await start();
    await ask();
    await inbox();
    await actor('maya');
    await detail();
    await click(128, 668);
    await click(164, 410);
    await actor('sam');
    await sam('Cancelled while it was open', 'incoming');
  });
  await exercise('cancellation-receipt', async () => {
    await start();
    await ask();
    await detail();
    await click(128, 668);
    await click(164, 410);
    await actor('sam');
    assert.ok((await doc()).tables[0].rows.some((row) => row.notice === 'incoming'));
    await sam('Cancelled by the asker', 'week');
  });
  await exercise('race', async () => {
    await start();
    await ask();
    await inbox();
    await inbox('priya');
    await accept();
    await actor('sam');
    await sam('No longer needed', 'incoming');
  });
  await exercise('rejected', async () => {
    await start({ reason: 'example' });
    await ask();
    await inbox();
    await accept();
    await actor('maya');
    await decision('Reject');
    await take('Rejected', 'week');
  });
  await exercise('expiry', async () => {
    await start();
    await ask();
    await decision('Let time run out');
    await take('Out of time', 'week');
    await click(142, 283);
    assert.equal((await route())[2], 'request');
    assert.equal((await current()).feedback, 'Swap ran out of time');
  });
  for (const receipt of ['silent', 'tells']) {
    await exercise(receipt, async () => {
      await start({ accept: 'refuses', receipt });
      await choose();
      await click(140, 575);
      await review('swap', [0]);
      await send();
      await inbox();
      await accept();
      if (receipt === 'silent') await sam('No longer eligible', 'incoming');
      await actor('maya');
      if (receipt === 'silent') await take('Gone without a word', 'week');
      else {
        await take('Ended, with a receipt', 'week');
        await click(140, 280);
        await take('Ended, read again', 'request');
      }
    });
  }
  for (const [label, settings, kind] of [
    ['One team only', { teams: 'own' }, 'cover'],
    ['No one eligible', { search: 'empty' }, 'cover'],
    ['No shifts to swap for', { search: 'empty' }, 'swap'],
    ['A search that failed', { search: 'fails' }, 'cover'],
    ['The most you can ask', { limit: 'one' }, 'cover'],
  ]) {
    await exercise(label, async () => {
      await start(settings);
      await choose(kind);
      if (settings.limit) await click(100, 432);
      await take(label, kind === 'swap' ? 'swap-choose' : 'choose');
    });
  }
  await exercise('permission', async () => {
    await start({ swap: 'off' });
    await shift();
    await take('May not swap', 'shift');
  });
  await exercise('read', async () => {
    await start({ linked: 'missing' });
    await ask();
    await inbox();
    await sam('Times not readable yet', 'incoming');
  });
  await exercise('refusal', async () => {
    await start({ submit: 'refuses' });
    await choose();
    await click(140, 575);
    await review('swap', [0]);
    await click(224, 668);
    await take('The server says no', 'swap-review');
  });
} finally {
  await instance.close();
  await server.stop();
}
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const title = (t, i) => [i + 1, t.seat === 'requester' ? 'Maya' : 'Sam', t.kind, escape(t.label)].join(' · ');
const picture = async (path, alt) =>
  '<img width="360" height="720" alt="' +
  alt +
  '" src="data:image/png;base64,' +
  (await readFile(path, 'base64')) +
  '">';
const cards = await Promise.all(
  targets.map(async (t, i) => {
    if (!pairs.has(i)) gaps.set(i, t.label);
    return `<article id="scene-${i + 1}">
    <h2>${title(t, i)}</h2>
    <div>${await picture(ref(i), 'Reference')}${pairs.has(i) ? await picture(sample(i), 'Playground') : '<strong>Missing capture</strong>'}</div>
    <p>${escape(pairs.get(i) || '')}</p>
  </article>`;
  }),
);
await writeFile(
  join(out, 'index.html'),
  `<!doctype html><html lang="en">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Swap and Cover comparison</title>
<style>
  html{background:#11131d;color:#f7f8fb;font:16px/1.45 system-ui;color-scheme:dark}
  body{margin:0 auto;padding:0 16px;max-width:744px}
  header{padding:32px 0 10px}
  h1{font-size:clamp(26px,5vw,40px);margin:0;letter-spacing:-.04em}
  p{color:#bfc7da;max-width:67ch}
  nav{position:sticky;top:0;background:#11131dfa;padding:12px 0;border-bottom:1px solid #383e55}
  select{max-width:100%;font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #434960;background:#202335}
  article{padding:16px 0 42px;scroll-margin-top:100px}
  h2{font-size:clamp(16px,3vw,20px);letter-spacing:-.02em}
  div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
  nav div{margin-top:14px;color:#a9cfff;font-size:14px;font-weight:600}
  img{width:100%;height:auto}
  @media (max-width:660px){div{gap:8px}}
  @media print{nav{position:static}article{break-inside:avoid}}
</style>
<header>
<h1>Swap and Cover</h1>
<p>${pairs.size} of ${targets.length} employee scenes captured at 360 × 720. Compare the original storyboard with the same journey played through the editor. The pictures show where the two still differ.</p>
</header>
<nav>
<select aria-label="Jump to a scene" onchange="location.hash=this.value">
<option value="">Jump to a scene</option>
${targets.map((t, i) => '<option value="scene-' + (i + 1) + '">' + title(t, i) + '</option>').join('')}
</select>
<div><span>Original design</span><span>Playground</span></div>
</nav>
<main>${cards.join('')}</main>
</html>`,
);
console.log(join(out, 'index.html'));
assert.deepEqual([...gaps.values()], []);
assert.deepEqual(errors, []);
