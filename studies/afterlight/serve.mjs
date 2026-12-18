// Private study server. All routes are read-only. The gallery is the existing
// static build, served unchanged except for the optional transparent proof.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { wordmark } from '../../site/lib/wordmark.ts';

const here = import.meta.dirname;
const gallery = resolve(here, '../../dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};
const port = Number(process.argv[2] || 4582);
const fourth = process.argv.includes('--fourth');
const third = fourth || process.argv.includes('--third');
const second = third || process.argv.includes('--second');
const server = createServer(async (req, res) => {
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end();
      return;
    }
    if (pathname === '/figtree.ttf') {
      res.setHeader('Content-Type', types['.ttf']);
      res.end(await readFile(resolve(here, '../../site/fonts/open/figtree/figtree.ttf')));
      return;
    }
    if (pathname === '/model.js') {
      const galleryReady = existsSync(resolve(gallery, 'components/button/index.html'));
      res.setHeader('Content-Type', types['.js']);
      res.end('window.model=' + JSON.stringify({ wordmark, galleryReady, second, third, fourth }) + ';');
      return;
    }
    const under = pathname.startsWith('/sub/path/');
    const path = under ? pathname.slice(10) : pathname === '/' ? 'index.html' : pathname.slice(1);
    const root = under ? gallery : here;
    const file = resolve(root, decodeURIComponent(path));
    if (
      !file.startsWith(root + sep) ||
      (!under &&
        !/^(index\.html|engine\.js|studio\.js|plates\.js|second\.js|third\.js|studio\.css|prints\/(?:[0-9]|1[0-9])\.webp)$/.test(
          path,
        ))
    )
      throw Error();
    if (!(await stat(file)).isFile()) throw Error();
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    if (third && !under && path === 'index.html') {
      const html = await readFile(file, 'utf8');
      res.end(html.replace('<script src="plates.js">', '<script src="third.js"></script><script src="plates.js">'));
      return;
    }
    if (under && path.endsWith('.html') && searchParams.has('proof')) {
      let html = await readFile(file, 'utf8');
      html = html
        .replace(/<canvas\b[^>]*class="demo-dust"[^>]*><\/canvas>/g, '')
        .replace(
          '</head>',
          '<style>html:root,body{background:transparent!important;color-scheme:dark!important}.demo-config{display:none!important}</style></head>',
        );
      res.end(html);
      return;
    }
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log('Afterlight • http://127.0.0.1:' + port + '/'));
