/** Static HTML declares the kind of background. The browser picks the subject per visit. */
import { href } from './paths.ts';
import { lab } from './navigation.ts';

/** A page's path without its index.html or a last slash: the same page however it was asked for. */
const bare = (path: string): string => path.replace(/index\.html$/, '').replace(/\/+$/, '');

const home = bare(href());
const labPath = lab && bare(href(lab.route));

/** The scene the page at this path has, or none for a page that keeps what it has. */
export function backdropOf(pathname: string): 'signature' | 'random' | undefined {
  const page = bare(pathname);
  if (page === home) return 'signature';
  if (labPath && (page === labPath || page.startsWith(`${labPath}/`))) return undefined;
  return 'random';
}
