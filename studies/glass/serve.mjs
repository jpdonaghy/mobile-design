// Local design review. The built Aura gallery is read-only, including in the live view.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import sharp from 'sharp';
import { draw } from '../../site/lib/afterlight/drawings.js';
import { still } from '../../site/lib/afterlight/renderer.ts';
import { names } from '../../site/lib/afterlight/catalog.ts';

const here = import.meta.dirname;
const dist = resolve(here, '../../dist');
const base = '/sub/path/';
const files = new Set(['/study.js', '/study.css', '/material.css']);
const type = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
};

// One deterministic frame per subject, shared by both panes. Only encoded
// images stay in memory. Draft uses the existing vector prints directly.
const cache = new Map();
async function plate(name) {
  if (!cache.has(name)) {
    const ratio = 1.5, width = 1440, height = 900;
    const canvas = { width: width * ratio, height: height * ratio };
    let pixels;
    const renderer = still({
      canvas,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (image) => { pixels = image.data; },
    });
    renderer.upload(draw(name));
    renderer.paint({ width, height, ratio, time: 0, progress: 1, ramp: null });
    cache.set(name, sharp(pixels, { raw: { ...canvas, channels: 4 } }).removeAlpha()
      .webp({ quality: 94, effort: 2 }).toBuffer().catch(error => { cache.delete(name); throw error; }));
  }
  return cache.get(name);
}

const server = createServer(async (req, res) => {
  const send = (ext, body, status = 200) => {
    res.writeHead(status, { 'Content-Type': type[ext] || 'text/plain', 'Cache-Control': ext === '.webp' ? 'private, max-age=3600' : 'no-store' });
    res.end(body);
  };
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/') {
      // A rebuild changes the hashed CSS path while this server stays open.
      const home = await readFile(resolve(dist, 'index.html'), 'utf8').catch(() => {
        throw Error('Run npm run build before starting the glass study.');
      });
      const kit = home.match(/<link rel="stylesheet" href="[^"]*\/Demo\.[^"]+">/)[0] +
        home.match(/<style>.*?<\/style>/gs).slice(0, 3).join('');
      const mark = home.match(/data-head-fan="bloom">(<svg.*?<\/svg>)/s)[1];
      const search = home.match(/<a class="gc-search-trigger glass glass--capsule gc-search-trigger--lg".*?>(.*?)<\/a>/s)[1];
      const html = await readFile(resolve(here, 'index.html'), 'utf8');
      return send('.html', html.replace('<!--kit-->', kit).replaceAll('<!--mark-->', mark).replace('<!--search-->', search));
    }
    if (files.has(path)) return send(extname(path), await readFile(resolve(here, path.slice(1))));
    if (path === '/lens.ts' || path === '/lens-field.ts') {
      const source = await readFile(resolve(here, '../../chrome/scripts', path.slice(1)), 'utf8');
      return send('.js', stripTypeScriptTypes(source));
    }
    const subject = path.match(/^\/plate\/([a-z-]+)\.webp$/)?.[1];
    if (names.includes(subject)) return send('.webp', await plate(subject));
    if (!path.startsWith(base)) return send('', 'Not found', 404);
    const file = resolve(dist, path.slice(base.length));
    if (!file.startsWith(dist + sep) || !(await stat(file)).isFile()) return send('', 'Not found', 404);
    const ext = extname(file);
    if (ext === '.html') {
      // Let the live frame keep the gallery's actual navigation and rendering.
      const html = await readFile(file, 'utf8');
      return send(ext, html.replace('</head>', '<link rel="stylesheet" href="/material.css"></head>'));
    }
    res.writeHead(200, { 'Content-Type': type[ext] || 'application/octet-stream', 'Cache-Control': 'private, max-age=600' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    if (error.code === 'ENOENT') return send('', 'Not found', 404);
    console.error(error);
    send('', 'Unable to render the study', 500);
  }
});
server.listen(Number(process.env.PORT ?? 4596), '127.0.0.1', () => {
  console.log('Aura glass study · http://127.0.0.1:' + server.address().port + '/');
});
