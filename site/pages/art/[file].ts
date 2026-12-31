import type { APIRoute } from 'astro';
import { items } from '../../lib/items.ts';
import { printId } from '../../lib/print-id.ts';
import { print } from '../../../tools/art/prints.mjs';
import { scenes, sheet } from '../../../tools/art/geometry/scenes.mjs';

// Explicit file extensions keep these usable on the same static subpath as the gallery.
export function getStaticPaths() {
  const ids = new Set(items.flatMap((item) => (item.href ? [printId(item.href)] : [])));
  if (ids.size !== items.length) throw Error('Duplicate gallery artwork id. Check feature, design and spec slugs.');
  // Home uses the mark even when the Logo study is absent from search.
  ids.add('gallery-logo');
  return [
    ...scenes.map((scene) => ({ params: { file: 'scene-' + scene + '.svg' }, props: { scene } })),
    ...[...ids].flatMap((id) =>
      ['afterlight', 'draft'].map((style) => ({
        params: { file: style + '-' + id + '.webp' },
        props: { style, id },
      })),
    ),
  ];
}

export const GET: APIRoute = async ({ props: { scene, style, id } }) => {
  if (scene) return new Response(sheet(scene), { headers: { 'Content-Type': 'image/svg+xml' } });
  return new Response(new Uint8Array(await print(id, style)), { headers: { 'Content-Type': 'image/webp' } });
};
