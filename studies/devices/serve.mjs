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
// The study uses the same phone finish as the component review, without its reel JS.
const assets = new Map([
  ['/phones.css', '../phones/phones.css'], ['/devices.css', 'devices.css'], ['/devices.js', 'devices.js'],
  ['/profiles.js', 'profiles.js'], ['/schedule.js', 'schedule.js'], ['/schedule.css', 'schedule.css'],
]);
const layer = '<link rel="stylesheet" href="/phones.css"><link rel="stylesheet" href="/devices.css">' +
  '<link rel="stylesheet" href="/schedule.css"><script type="module" src="/devices.js"></script>';

async function preview(html, id) {
  const pages = /<ul class="ft__screens">[\s\S]*?<\/ul>/;
  const list = html.match(pages)?.[0];
  if (!list) return html;
  const views = [...list.matchAll(/data-scene="([\w-]+)"[^>]*>[\s\S]*?<h2 class="gc-tile__label">([^<]+)<\/h2>/g)];
  if (!views.length) return html;
  const choices = views.map(([, scene, label]) =>
    '<button type="button" data-view="' + scene + '">' + label + '</button>').join('');
  const frame = (await readFile(resolve(here, 'stage.html'), 'utf8'))
    .replace('FEATURE', id).replace('INITIAL', views[0][1]).replace('<!-- choices -->', choices);
  return html.replace('<html ', '<html data-phones="study" data-devices="study" ')
    .replace('</head>', layer + '</head>').replace(pages, () => frame);
}

// Other studies can reuse the same device page and supply a separate
// Flutter build without replacing the gallery's release files.
export async function serveStudy({ port = 4600, title = 'Aura devices', files = {}, flutter, enhance = html => html } = {}) {
  const bundle = flutter && await realpath(flutter);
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
        for (const [key, value] of Object.entries({ theme: 'dark', presentation: 'afterlight', device: 'duo' })) {
          if (!q.has(key)) q.set(key, value);
        }
        res.writeHead(302, { Location: base + 'features/schedule/index.html?' + q });
        return res.end();
      }
      if (Object.hasOwn(files,path)) return send(extname(path), await readFile(files[path]));
      if (assets.has(path)) return send(extname(path), await readFile(resolve(here, assets.get(path))));
      if (!path.startsWith(base)) return send('', 'Not found', 404);
      const useBundle = bundle && path.startsWith(base+'flutter/');
      const root = useBundle ? bundle : dist;
      const file = await realpath(resolve(root, path.slice(useBundle ? (base+'flutter/').length : base.length)));
      if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) return send('', 'Not found', 404);
      const ext = extname(file);
      if (ext === '.html') {
        const html = await readFile(file, 'utf8');
        // The integrated gallery already provides the device and inspection controls.
        if (html.includes('data-phones="framed"')) return send(ext, html);
        const feature = path.match(/^\/sub\/path\/features\/([\w-]+)\/index\.html$/);
        return send(ext, enhance(feature ? await preview(html, feature[1]) : html, feature?.[1]));
      }
      res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream', 'Cache-Control': 'private, max-age=600' });
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (error) {
      if (error.code === 'ENOENT' || error instanceof URIError) return send('', 'Not found', 404);
      console.error(error);
      send('', 'Unable to render the device study', 500);
    }
  });
  await stat(resolve(dist, 'features/schedule/index.html'));
  server.listen(Number(process.env.PORT || port), '127.0.0.1', () => {
    console.log(title+' · http://127.0.0.1:' + server.address().port + '/');
  });
}

if (import.meta.main) await serveStudy();
