/**
 * The host builds every URL. Production serves exact keys from a sub-path, with no
 * directory index, so each link names its index.html.
 */
const base = import.meta.env.BASE_URL.replace(/\/+$/, '');

export function href(route = ''): string {
  const clean = route.replace(/^\/+|\/+$/g, '');
  return clean ? `${base}/${clean}/index.html` : `${base}/index.html`;
}

/** A file from site/public, under the same sub-path. */
export function asset(path: string): string {
  return `${base}/${path.replace(/^\/+/, '')}`;
}
