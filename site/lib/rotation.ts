/**
 * Which scene a page has behind it. The home page has the word and its water, and the lab's
 * pages keep what they have, as does a page that shows the whole word (the layout sees to
 * that: the whole word becomes the water, so it keeps the water). The Decide page has the water
 * too. Every other page takes one of three scenes by its place in the
 * site's own order of pages, the list search is built from (lib/items.ts), in turn: the water,
 * the maple (lib/maple.ts), the black hole (lib/blackhole.ts). A spec's written page has its
 * spec's place. So going from one page to the next changes the scene, and a page always has
 * the same one. The layout writes it on the page's main element as `data-demo-backdrop`, and
 * lib/canvases.ts draws it; `?backdrop=water|maple|hole` tries another on any page.
 */
import { items } from './items.ts';
import { href } from './paths.ts';

export type Backdrop = 'water' | 'maple' | 'hole';

const TURN: readonly Backdrop[] = ['water', 'maple', 'hole'];

/** A page's path without its index.html or a last slash: the same page however it was asked for. */
const bare = (path: string): string => path.replace(/index\.html$/, '').replace(/\/+$/, '');

const order = new Map(items.map((item, at) => [bare(item.href ?? ''), at]));
const home = bare(href());
const lab = bare(href('lab'));

/** The scene the page at this path has, or none for a page that keeps what it has. */
export function backdropOf(pathname: string): Backdrop | undefined {
  const page = bare(pathname);
  if (page === home || page === lab || page.startsWith(`${lab}/`)) return undefined;
  if (page === bare(href('decide'))) return 'water';
  const at = order.get(page) ?? order.get(page.replace(/\/spec$/, ''));
  return at === undefined ? undefined : TURN[at % TURN.length];
}
