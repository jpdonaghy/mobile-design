// A static server that behaves like the object storage the gallery ships to: exact keys only,
// under one sub-path. No directory index, no rewrites, no fallbacks; anything else is a 404.
//
//   node harness/server.mjs [--port 4870] [--bundle build/web]
//
// Keys:
//   /sub/path/aura_gallery/<file>   the Flutter bundle (packages/aura_gallery/<bundle>)
//   /sub/path/harness/<file>        the harness pages (packages/aura_gallery/harness/pages)
//   /sub/path/fonts/<file>          the licensed test fonts, served from site/fonts where they live
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, '..');
const repo = resolve(app, '../..');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export function startServer({ port = 4870, bundle = 'build/web', log = [] } = {}) {
  const roots = {
    '/sub/path/aura_gallery/': resolve(app, bundle),
    '/sub/path/harness/': join(here, 'pages'),
    '/sub/path/fonts/': join(repo, 'site/fonts'),
  };
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let status = 404;
    let bytes = 0;
    try {
      const prefix = Object.keys(roots).find((p) => path.startsWith(p));
      const key = prefix && path.slice(prefix.length);
      // An exact key names a file: never a folder, never something outside its root.
      if (key && !key.endsWith('/') && normalize(key) === key && !key.startsWith('..')) {
        const file = join(roots[prefix], key);
        if ((await stat(file)).isFile()) {
          const body = await readFile(file);
          status = 200;
          bytes = body.length;
          res.writeHead(200, {
            'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
            'content-length': body.length,
            'cache-control': 'no-store',
          });
          res.end(body);
        }
      }
    } catch {
      // Missing file: fall through to 404.
    }
    if (status === 404) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
    log.push({ method: req.method, path, status, bytes });
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ server, log, origin: `http://127.0.0.1:${port}` })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((a) => a.trim().split(/\s+/)));
  const { origin } = await startServer({ port: Number(args.port ?? 4870), bundle: args.bundle ?? 'build/web' });
  console.log(`${origin}/sub/path/harness/views.html`);
}
