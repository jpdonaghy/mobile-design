// Preview only. Keep the built gallery, router, artwork and Flutter bundle read-only.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import sharp from 'sharp';
import { draw } from '../../site/lib/afterlight/drawings.js';
import { still } from '../../site/lib/afterlight/renderer.ts';

const here = import.meta.dirname;
const dist = resolve(here, '../../dist');
const base = '/sub/path/';
const home = base + 'index.html';
const type = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
};

// The field pauses the ambient drawing. Bake that one frame once on the server,
// so the destination can use the gallery's single live renderer during the handoff.
let sky;
async function skyImage() {
  const canvas = { width: 2160, height: 1350 };
  let pixels;
  const renderer = still({
    canvas,
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (image) => { pixels = image.data; },
  });
  renderer.upload(draw('northern-lights'));
  renderer.paint({ width: 1440, height: 900, ratio: 1.5, time: 0, progress: 1, ramp: null });
  return sharp(pixels, { raw: { ...canvas, channels: 4 } }).removeAlpha().webp({ quality: 94 }).toBuffer();
}

async function study(html, landing) {
  const shell = await readFile(resolve(here, 'study.html'), 'utf8');
  // The review opens at a six-piece edit of the field. Keep the real masthead,
  // theme chooser, view pool and component routes on both sides of the journey.
  if (landing) {
    html = html.replace('data-demo-cycle', 'data-study-home')
      .replace('data-demo-word="full"', 'data-demo-word="quiet"')
      .replace('<title>Aura</title>', '<title>Continuity · Aura</title>')
      .replace(/<div class="demo-hero__actions">.*?<\/div>/s, '');
  }
  return html.replace('<html ', '<html data-continuity="' + (landing ? 'field' : 'room') + '" ')
    .replace('</head>', '<link rel="stylesheet" href="/study.css"><script type="module" src="/study.js"></script></head>')
    .replace('</body>', shell + '</body>');
}

const server = createServer(async (req, res) => {
  function send(ext, content, status = 200, cache = false) {
    res.writeHead(status, { 'Content-Type': type[ext] || 'text/plain', 'Cache-Control': cache ? 'private, max-age=3600' : 'no-store' });
    res.end(content);
  }
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    if (path === '/') {
      res.writeHead(302, { Location: home + url.search });
      return res.end();
    }
    if (path === '/flight.js') return send('.js', await readFile(resolve(here, '../../site/lib/flight.js')));
    if (['/study.js', '/study.css'].includes(path)) {
      return send(extname(path), await readFile(resolve(here, path.slice(1))));
    }
    if (path === '/sky.webp') return send('.webp', await (sky ??= skyImage()), 200, true);
    if (!path.startsWith(base)) return send('', 'Not found', 404);
    const file = resolve(dist, path.slice(base.length));
    if (!file.startsWith(dist + sep) || !(await stat(file)).isFile()) return send('', 'Not found', 404);
    const ext = extname(file);
    if (ext === '.html') {
      const html = await readFile(file, 'utf8');
      return send(ext, await study(html, path === home));
    }
    res.writeHead(200, { 'Content-Type': type[ext] || 'application/octet-stream', 'Cache-Control': 'private, max-age=600' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    if (error.code === 'ENOENT') return send('', 'Not found', 404);
    console.error(error);
    send('', 'Could not open the study', 500);
  }
});
await stat(resolve(dist, 'index.html')).catch(() => { throw Error('Run npm run build first.'); });
server.listen(Number(process.env.PORT || 4598), '127.0.0.1', () => {
  console.log('Aura · Continuity   http://127.0.0.1:' + server.address().port + '/');
});
