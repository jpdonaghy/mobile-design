// Before and after pictures of component pages, from a frozen build of the tree as it is.
// The dev server reloads when a file changes and ruins a run, so every picture is taken from a
// copy built once (`astro build`, into .pictures/<name>/site/sub/path) and served from this tool.
//
//   node tools/pictures.mjs take <name> [--query 'material=glass'] [id...]
//       Builds the frozen copy, then takes every variant of each component's stage phone, light
//       and dark, in two passes, into .pictures/<name>/ (git-ignored). No ids: every component.
//   node tools/pictures.mjs compare <a> <b>
//       Compares set a with set b by file name. A pixel counts as changed only when it differs
//       between a and b in both passes and does not differ between the two passes of one set
//       (anti-aliased corners and animated pulses move between runs of the same build); a
//       difference of 8 steps of 255 or less in a channel is not counted either. One line
//       per picture that changed; exit 1 if any changed or one side lacks it.
//   node tools/pictures.mjs press <name> <id> [--variant n] [--query ...] <x> <y> [key...]
//       On that page's stage phone: a picture at rest, one after a click at (x, y) in the
//       phone's own coordinates, and one after each key. For chosen and focused states, which a
//       golden cannot show. Uses the set's frozen copy, building it if there is none.
//
// Pages with no stage phone are reported, not fatal. A page that times out is tried once more.
// Pictures are decoded in the headless browser (canvas), so there is no image dependency.
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = '/sub/path';
const view = '.room-phone flutter-view';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json', '.ico': 'image/x-icon',
};

const die = (message) => { console.error(`pictures: ${message}`); process.exit(2); };
const setDir = (name) => join(root, '.pictures', name);
const siteDir = (name) => join(setDir(name), 'site');

function parse(args) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--query' || args[i] === '--variant') flags[args[i].slice(2)] = args[++i];
    else rest.push(args[i]);
  }
  return { flags, rest };
}

function build(name) {
  rmSync(siteDir(name), { recursive: true, force: true });
  mkdirSync(siteDir(name), { recursive: true });
  console.log(`building ${name}`);
  const r = spawnSync('npx', ['astro', 'build', '--outDir', join(siteDir(name), 'sub/path')], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) die(`the build failed\n${(r.stdout + r.stderr).split('\n').slice(-20).join('\n')}`);
}

function serve(dir) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(dir, path));
    if (!file.startsWith(dir)) { res.writeHead(403).end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}${base}` })));
}

// The page helpers come from shot.mjs, which reads its origin when it is loaded.
async function browser(origin, dpr) {
  process.env.DEMO_ORIGIN = origin;
  const shot = await import('./shot.mjs');
  const opened = await shot.open({ w: 1440, h: 900, dpr, media: 'reduced-motion' });
  return { ...opened, goto: shot.goto };
}

const specimens = () => JSON.parse(readFileSync(join(root, 'site/lib/specimens.g.json'), 'utf8'));
const variantCount = (id) => specimens()[id]?.variants?.length ?? 1;

async function openPage(b, id, theme, query) {
  const page = await b.context.newPage();
  try {
    await b.goto(page, `/components/${id}/index.html?theme=${theme}&t=3${query ? `&${query}` : ''}`);
    await page.waitForSelector(view, { timeout: 25000 });
    await page.waitForTimeout(3000);
  } catch (e) { await page.close(); throw e; }
  return page;
}

async function take(name, ids, query) {
  if (ids.length === 0) ids = Object.keys(specimens()).sort();
  mkdirSync(setDir(name), { recursive: true });
  for (const f of readdirSync(setDir(name))) if (f.endsWith('.png')) rmSync(join(setDir(name), f));
  build(name);
  const { server, origin } = await serve(siteDir(name));
  const b = await browser(origin, 1);
  const problems = [];
  let count = 0;
  for (const pass of [1, 2]) {
    for (const id of ids) {
      const n = variantCount(id);
      for (const theme of ['light', 'dark']) {
        let done = false;
        for (let attempt = 0; attempt < 2 && !done; attempt++) {
          let page;
          try {
            page = await openPage(b, id, theme, query);
            const next = page.locator('button[aria-label*="Next"], button[aria-label*="next"]').first();
            for (let i = 0; i < n; i++) {
              const box = await page.locator(view).first().boundingBox();
              await page.screenshot({ path: join(setDir(name), `${id}-${theme}-${i}.p${pass}.png`), clip: box });
              count += 1;
              if (i < n - 1) { await next.click({ timeout: 3000 }); await page.waitForTimeout(1500); }
            }
            done = true;
          } catch (e) {
            if (attempt === 1) problems.push(`${id} ${theme} pass ${pass}: ${/waitForSelector/.test(String(e)) ? 'no stage phone' : String(e).split('\n')[0].slice(0, 140)}`);
          } finally { await page?.close(); }
        }
      }
    }
    console.log(`pass ${pass} of 2 done`);
  }
  await b.instance.close();
  server.close();
  console.log(`${count} pictures in .pictures/${name}`);
  for (const p of problems) console.log(`not taken: ${p}`);
}

async function press(name, id, flags, rest) {
  const [x, y, ...keys] = rest;
  if (!existsSync(join(siteDir(name), 'sub/path'))) build(name);
  const { server, origin } = await serve(siteDir(name));
  const b = await browser(origin, 2);
  const out = join(setDir(name), 'press');
  mkdirSync(out, { recursive: true });
  let page;
  try {
    page = await openPage(b, id, 'light', flags.query);
  } catch { await b.instance.close(); server.close(); die(`${id} has no stage phone, or did not load`); }
  const next = page.locator('button[aria-label*="Next"], button[aria-label*="next"]').first();
  for (let i = 0; i < Number(flags.variant ?? 0); i++) { await next.click({ timeout: 3000 }); await page.waitForTimeout(1500); }
  const box = await page.locator(view).first().boundingBox();
  const files = [];
  const snap = async (label) => {
    const file = join(out, `${id}-${label}.png`);
    await page.screenshot({ path: file, clip: box });
    files.push(file);
  };
  await snap('0-rest');
  if (x !== undefined && y !== undefined) {
    await page.mouse.click(box.x + Number(x), box.y + Number(y));
    await page.waitForTimeout(1500);
    await snap('1-clicked');
    let i = 2;
    for (const key of keys) { await page.keyboard.press(key); await page.waitForTimeout(1200); await snap(`${i++}-${key}`); }
  }
  await b.instance.close();
  server.close();
  console.log(files.join('\n'));
}

// The pixel work, run in the browser. Between the two passes of one set, any colour channel off at all is noise; between sets, a channel must be off by more than 8 of 255.
const IN_PAGE = async ({ a1, a2, b1, b2 }) => {
  const load = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
  const data = async (src) => {
    const i = await load(src);
    const c = document.createElement('canvas');
    c.width = i.width; c.height = i.height;
    const g = c.getContext('2d');
    g.drawImage(i, 0, 0);
    return { w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data };
  };
  const [A1, A2, B1, B2] = await Promise.all([a1, a2, b1, b2].map(data));
  if (![A2, B1, B2].every((p) => p.w === A1.w && p.h === A1.h)) return { size: [[A1.w, A1.h], [B1.w, B1.h]] };
  const off = (p, q, k, by = 0) => Math.abs(p.d[k] - q.d[k]) > by || Math.abs(p.d[k + 1] - q.d[k + 1]) > by || Math.abs(p.d[k + 2] - q.d[k + 2]) > by;
  const TOLERANCE = 8; // a set against the other: an animated pulse drifts a few steps between runs
  let count = 0, max = 0, x0 = A1.w, y0 = A1.h, x1 = -1, y1 = -1;
  for (let k = 0; k < A1.d.length; k += 4) {
    if (!off(A1, B1, k, TOLERANCE) || !off(A2, B2, k, TOLERANCE) || off(A1, A2, k) || off(B1, B2, k)) continue;
    count += 1;
    for (let c = 0; c < 3; c++) max = Math.max(max, Math.abs(A1.d[k + c] - B1.d[k + c]), Math.abs(A2.d[k + c] - B2.d[k + c]));
    const p = k / 4, x = p % A1.w, y = (p - x) / A1.w;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { count, max, box: count ? [x0, y0, x1 + 1, y1 + 1] : null };
};

async function compare(a, b) {
  for (const s of [a, b]) if (!existsSync(setDir(s))) die(`no set called ${s}`);
  const names = (s) => new Set(readdirSync(setDir(s)).filter((f) => /\.p1\.png$/.test(f)).map((f) => f.replace(/\.p1\.png$/, '')));
  const A = names(a), B = names(b);
  const all = [...new Set([...A, ...B])].sort();
  const { chromium } = await import('playwright-core');
  const instance = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await instance.newPage();
  const url = (s, n, p) => `data:image/png;base64,${readFileSync(join(setDir(s), `${n}.p${p}.png`)).toString('base64')}`;
  let changed = 0, missing = 0, pixels = 0;
  for (const n of all) {
    if (!A.has(n) || !B.has(n)) { missing += 1; console.log(`only in ${A.has(n) ? a : b}: ${n}`); continue; }
    if (![a, b].every((s) => existsSync(join(setDir(s), `${n}.p2.png`)))) { missing += 1; console.log(`second pass missing: ${n}`); continue; }
    const r = await page.evaluate(IN_PAGE, { a1: url(a, n, 1), a2: url(a, n, 2), b1: url(b, n, 1), b2: url(b, n, 2) });
    if (r.size) { changed += 1; console.log(`${n}: size ${r.size[0].join('x')} against ${r.size[1].join('x')}`); }
    else if (r.count > 0) { changed += 1; pixels += r.count; console.log(`${n}: ${r.count} pixels, box ${r.box.join(',')}, largest difference ${r.max}`); }
  }
  await instance.close();
  console.log(`${all.length} pictures: ${changed} changed (${pixels} pixels), ${missing} missing on one side`);
  process.exit(changed + missing > 0 ? 1 : 0);
}

const [command, ...args] = process.argv.slice(2);
const { flags, rest } = parse(args);
if (command === 'take') {
  const [name, ...ids] = rest;
  if (!name) die('take <name> [--query q] [id...]');
  await take(name, ids, flags.query);
} else if (command === 'compare') {
  if (rest.length !== 2) die('compare <a> <b>');
  await compare(rest[0], rest[1]);
} else if (command === 'press') {
  const [name, id, ...more] = rest;
  if (!name || !id) die('press <name> <id> [--variant n] [--query q] <x> <y> [key...]');
  await press(name, id, flags, more);
} else {
  die('commands: take, compare, press (see the header of tools/pictures.mjs)');
}
