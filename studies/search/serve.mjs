// Local, read-only study. The built gallery is never written to.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { gzipSync } from 'node:zlib';
import { artwork } from '../../site/lib/artwork.ts';
import { collection, styles } from './collection.mjs';
import { lustre } from './lustre.mjs';
import { draft } from '../../tools/art/draft.mjs';
import { afterlight } from '../../tools/art/afterlight.mjs';
import { component, measuredSubjects } from '../../tools/art/geometry/subjects.mjs';
import { scenes, titles, sheet } from '../../tools/art/geometry/scenes.mjs';

const here = import.meta.dirname,
  gallery = resolve(here, '../../dist'),
  base = '/sub/path/';
const home = await readFile(resolve(gallery, 'index.html'), 'utf8').catch(() => {
  throw Error('Build Aura first with npm run build.');
});
const items = collection(home);
const mark = home.match(/data-head-fan="bloom">(<svg.*?<\/svg>)/s)[1];
const rank = stripTypeScriptTypes(await readFile(resolve(here, '../../chrome/scripts/rank.ts'), 'utf8'));
const pictures = new Map();
function print(style, id) {
  const item = items.find((it) => it.id === id);
  const key = style + '/' + id;
  if (!item || !styles.includes(style)) return;
  if (!pictures.has(key)) {
    const original = () =>
      artwork(item.name)
        .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" color="#f5f7ff" ')
        .replaceAll('var(--chrome-accent)', '#a9bfff');
    const create = { Lustre: lustre, Draft: draft, Afterlight: afterlight, Current: original }[style];
    pictures.set(key, Promise.resolve(create(id)));
  }
  return pictures.get(key);
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mjs': 'text/javascript',
};
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
function proof(style, params) {
  const measured = params.get('measured') === '1';
  const stage = params.get('stage') === '1';
  const scene = scenes.includes(params.get('backdrop')) ? params.get('backdrop') : 'signature';
  const art = (id) => (measured && measuredSubjects.some((i) => i.id === id) ? 'geometry' : 'art');
  // This isolated preview has its own theme controls and supplies its own images.
  let page = home.replace(/<div[^>]+data-draft[^>]*><\/div>/g, '')
    .replace('</head>', `<style>[data-presentation-trigger]{display:none!important}</style>
      <script>document.documentElement.dataset.presentation='afterlight'</script></head>`);
  if ((stage || measured) && style === 'Draft') {
    // There is no WebGL canvas hiding behind the drawing.
    const wide = ['shorebreak', 'northern-lights', 'passage', 'willow'].includes(scene);
    const pos = scene === 'signature' ? 'center 36%' : wide ? 'center center' : '76% center';
    page = page
      .replace(/<canvas[^>]+class="demo-dust"[^>]*><\/canvas>/g, '')
      .replace('<body>', `<body><div aria-hidden="true" class="demo-dust draft-paper" data-plate="${scene}"></div>`)
      .replace(
        '</head>',
        `<style>
        .draft-paper{background: url('/sheets/${scene}.svg') ${pos} / ${wide ? 'cover' : 'contain'} no-repeat;opacity:${scene === 'signature' ? '.95' : '.85'}}
        .draft-paper::before{content:"";position:absolute;inset:0;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36'%3E%3Ccircle cx='18' cy='18' r='.82' fill='%238ebef2' opacity='.25'/%3E%3C/svg%3E") center repeat}
        @media(max-aspect-ratio:1/1){
          .draft-paper{background-size:${scene === 'signature' ? '126% auto' : wide ? '164% auto' : '192% auto'};background-position:${scene === 'signature' ? 'center 27%' : scene === 'willow' ? '100% 45%' : wide ? '68% 45%' : '83% 50%'}}
        }
      </style></head>`,
      );
  }
  // Give the original search controller the same 20 subjects in the same order
  // in every direction. All links lead to the full, unaltered local gallery.
  const current = style === 'Current';
  const subjects = current ? items : items.map((i) => ({ ...i, name: i.title, size: '1x1' }));
  const cards = subjects
    .map(
      ({ name, title, href, note, summary, id, size }, i) =>
        `<a id="gc-field-${i}" href="${esc(href)}" data-tile role="option" aria-selected="false" tabindex="-1" data-index="${i}" class="gc-tile gc-tile--${size} glass glass--panel glass--layer">
      <div class="gc-tile__stage" data-tile-host data-item="${esc(name)}"><img alt="" src="/${art(id)}/${style}/${id}" width="300" height="180"/></div>
      <div class="gc-tile__text"><span class="gc-tile__label" data-tile-label>${esc(current ? name : title)}</span><span class="gc-tile__note">${esc(current ? summary : note)}</span></div>
    </a>`,
    )
    .join('');
  const start = page.indexOf('<a id="gc-field-0"');
  const last = page.indexOf('</a>', page.lastIndexOf('<a id="gc-field-')) + 4;
  if (start < 0 || last < start) throw Error('Missing search track');
  const trackScripts =
    page
      .slice(start, last)
      .match(/<script[^>]*>.*?<\/script>/gs)
      ?.join('') || '';
  return (page.slice(0, start) + cards + trackScripts + page.slice(last))
    .replace(
      /(data-search-items[^>]*>).*?(<\/script>)/s,
      (_, a, b) => a + JSON.stringify(subjects).replaceAll('<', '\\u003c') + b,
    )
    .replace(/<title>(?:Aura|Glass)<\/title>/, '<title>Aura · ' + style + ' preview</title>')
    .replace(
      '</head>',
      `<style>
      .gc-field .gc-tile__stage img{width:100%;height:100%;object-fit:contain;display:block}
      ${
        current
          ? ''
          : `
      .gc-field .gc-tile .gc-tile__stage{background:${style === 'Draft' ? '#131e32' : '#111524'}}
      .gc-field .gc-tile .gc-tile__label,.gc-field .gc-tile .gc-tile__note{white-space:normal;overflow:visible;text-wrap:pretty;overflow-wrap:anywhere}
      .gc-field .gc-tile .gc-tile__note{color:#b4bccf;line-height:1.24}
      /* Give the drawings and their captions enough room on a short display. */
      @media (max-height:915px){:root{--chrome-field-rows:3}}
      @media (max-height:709px){:root{--chrome-field-rows:2}}
      @media (max-height:506px){:root{--chrome-field-rows:1}}
      .gc-field .gc-tile .gc-tile__label{line-height:1.17}
      .gc-field .gc-tile{container-type:inline-size}
      @container (max-width:151px){.gc-field .gc-tile .gc-tile__note{display:none}.gc-field .gc-tile .gc-tile__label{font-size:13px}}
      `
      }
    </style></head>`,
    )
    .replace(
      '</body>',
      stage
        ? '</body>'
        : `<script type="module">
      // Astro rebinds the field at page load. Open it after that first mount.
      window.addEventListener('load', () => requestAnimationFrame(() => {
        const field = document.querySelector('[data-search-field]');
        if (!field || field.open) return;
        document.querySelector('[data-size="lg"][data-search-trigger]')?.click();
        const query = new URLSearchParams(location.search).get('q');
        if (query && field.open) {
          const input = field.querySelector('input');
          input.value = query;
          input.dispatchEvent(new Event('input', {bubbles:true}));
        }
      }), {once:true});
    </script></body>`,
    );
}
const server = createServer(async (req, res) => {
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    function send(type, value, cache = false) {
      res.setHeader('Content-Type', types[type]);
      res.setHeader('Cache-Control', cache ? 'private,max-age=1800' : 'no-store');
      if (typeof value === 'string' && value.length > 900 && req.headers['accept-encoding']?.includes('gzip')) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        value = gzipSync(value, { level: 4 });
      }
      res.end(value);
    }
    if (pathname === '/themes') {
      const subjects = measuredSubjects.map((s) => ({ ...items.find((item) => item.id === s.id), ...s }));
      return send(
        '.html',
        (await readFile(resolve(here, 'geometry/index.html'), 'utf8'))
          .replace('<!--fan-->', mark)
          .replace('/*catalog*/', JSON.stringify({ subjects, scenes, titles }).replaceAll('<', '\\u003c')),
      );
    }
    if (['/themes.js', '/themes.css'].includes(pathname))
      return send(extname(pathname), await readFile(resolve(here, 'geometry', pathname.slice(1)), 'utf8'));
    const scene = pathname.match(/^\/sheets\/([a-z-]+)\.svg$/)?.[1];
    if (scenes.includes(scene)) return send('.svg', sheet(scene), true);
    const measured = pathname.match(/^\/geometry\/(Flutter|Draft|Afterlight)\/([a-z-]+)$/);
    if (measured && measuredSubjects.some((item) => item.id === measured[2])) {
      const plate = await component(measured[2]);
      if (measured[1] === 'Flutter') return send('.png', plate.reference, true);
      if (measured[1] === 'Draft') return send('.svg', plate.draft, true);
      return send('.webp', plate.afterlight, true);
    }
    if (pathname === '/')
      return send(
        '.html',
        (await readFile(resolve(here, 'index.html'), 'utf8'))
          .replace('<!--fan-->', mark)
          .replace('/*catalog*/', JSON.stringify({ items, styles }).replaceAll('<', '\\u003c')),
      );
    if (pathname === '/rank.js') return send('.js', rank);
    if (pathname === '/font.ttf')
      return send('.ttf', await readFile(resolve(here, '../../site/fonts/open/figtree/figtree.ttf')), true);
    if (pathname === '/mark.svg')
      return send(
        '.svg',
        mark
          .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
          .replace(/var\(--logo-(\d)\)/g, (_, n) => ['', '#5e7aec', '#f2635d', '#e9a147', '#4ab77f', '#9aa1ad'][n]),
        true,
      );
    if (pathname === '/study.css' || pathname === '/study.js')
      return send(extname(pathname), await readFile(resolve(here, pathname.slice(1)), 'utf8'));
    const plate = pathname.match(/^\/art\/([A-Za-z]+)\/([a-z-]+)$/);
    if (plate) {
      const value = await print(plate[1], plate[2]);
      if (value) return send(plate[1] === 'Afterlight' ? '.webp' : '.svg', value, true);
    }
    if (pathname.startsWith(base)) {
      const style = searchParams.get('study');
      if (pathname === base + 'index.html' && styles.includes(style)) return send('.html', proof(style, searchParams));
      const file = resolve(gallery, decodeURIComponent(pathname.slice(base.length)));
      if (file.startsWith(gallery + sep) && (await stat(file)).isFile()) {
        res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
        createReadStream(file).pipe(res);
        return;
      }
    }
    res.writeHead(404).end();
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(e);
    res.writeHead(e.code === 'ENOENT' ? 404 : 500).end();
  }
});
server.listen(Number(process.argv[2] || 4593), '127.0.0.1', () =>
  console.log('Aura search study · http://127.0.0.1:' + server.address().port + '/'),
);
