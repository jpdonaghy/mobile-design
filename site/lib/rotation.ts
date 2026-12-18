/**
 * Give each gallery page a stable subject in search order. The written spec
 * shares its component's subject. Lab pages supply their own experiments.
 */
import { items } from './items.ts';
import { href } from './paths.ts';
import { rotation, type Backdrop } from './afterlight/catalog.ts';

/** A page's path without its index.html or a last slash: the same page however it was asked for. */
const bare = (path: string): string => path.replace(/index\.html$/, '').replace(/\/+$/, '');

const order = new Map(items.map((item, at) => [bare(item.href ?? ''), at]));
const home = bare(href());
const lab = bare(href('lab'));

/** The scene the page at this path has, or none for a page that keeps what it has. */
export function backdropOf(pathname: string): Backdrop | undefined {
  const page = bare(pathname);
  if (page === home) return 'signature';
  if (page === lab || page.startsWith(`${lab}/`)) return undefined;
  if (page === bare(href('decide'))) return 'shorebreak';
  const at = order.get(page) ?? order.get(page.replace(/\/spec$/, ''));
  return rotation[(at ?? 0) % rotation.length];
}
