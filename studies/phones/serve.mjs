// Serve integrated builds directly and add the review layer to older builds.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';

const here = import.meta.dirname;
const dist = await realpath(resolve(here, '../../dist'));
const base = '/sub/path/';
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
};
const layer = '<link rel="stylesheet" href="/phones.css"><script type="module" src="/phones.js"></script>';
const server = createServer(async (req, res) => {
  const send = (type, data, status = 200) => {
    res.writeHead(status, { 'Content-Type': mime[type] || 'text/plain', 'Cache-Control': 'no-store' });
    res.end(data);
  };
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    if (path === '/') {
      const q = url.searchParams;
      for (const [key, value] of Object.entries({ theme: 'dark', presentation: 'afterlight', view: 'variants', phone: '2' })) {
        if (!q.has(key)) q.set(key, value);
      }
      res.writeHead(302, { Location: base + 'components/date-picker/index.html?' + q });
      return res.end();
    }
    if (path === '/phones.css' || path === '/phones.js') return send(extname(path), await readFile(resolve(here, path.slice(1))));
    if (!path.startsWith(base)) return send('', 'Not found', 404);
    const file = await realpath(resolve(dist, path.slice(base.length)));
    if (!file.startsWith(dist + sep) || !(await stat(file)).isFile()) return send('', 'Not found', 404);
    const ext = extname(file);
    if (ext === '.html') {
      const html = await readFile(file, 'utf8');
      if (html.includes('data-phones="framed"')) return send(ext, html);
      const tools = await readFile(resolve(here, 'controls.html'), 'utf8');
      return send(ext, html.replace('<html ', '<html data-phones="study" ')
        .replace('</head>', layer + '</head>').replace('</header>', tools + '</header>'));
    }
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream', 'Cache-Control': 'private, max-age=600' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof URIError) return send('', 'Not found', 404);
    console.error(error);
    send('', 'Unable to render the phone study', 500);
  }
});
await stat(resolve(dist, 'components/date-picker/index.html'));
server.listen(Number(process.env.PORT || 4599), '127.0.0.1', () => {
  console.log('Aura phones · http://127.0.0.1:' + server.address().port + '/');
});
