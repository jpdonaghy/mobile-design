/** Stable names even where a gallery page and a specimen share a title (Field). */
export function printId(href: string) {
  const route = href.replace(/\/index\.html$/, '');
  const path = route.match(/\/(?:foundations|components|features)\/(.+)$/)?.[1];
  return path ? path.replaceAll('/', '-') : 'gallery-' + route.split('/').at(-1);
}
