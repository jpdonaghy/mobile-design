/** Stable names even where a gallery page and a specimen share a title (Field). */
export function printId(href: string) {
  const design = designRoute(href);
  if (design) return design.replace('/', '-');
  // An explicit spec search still uses the specimen's print.
  const base = import.meta.env?.BASE_URL?.replace(/\/+$/, '');
  const local = base && href.startsWith(base + '/') ? href.slice(base.length) : href;
  const route = local.replace(/\/(?:spec\/)?index\.html$/, '');
  const path = route.match(/\/(?:foundations|components|features)\/(.+)$/)?.[1];
  return path ? path.replaceAll('/', '-') : 'gallery-' + route.split('/').at(-1);
}

export function designRoute(href: string) {
  if (!href.includes('/playground/index.html?')) return;
  const params = new URLSearchParams(href.split('?')[1]);
  const feature = params.get('feature'), design = params.get('design');
  if (feature && design && [feature, design].every(id => /^[a-z][a-z0-9-]*$/.test(id))) return feature + '/' + design;
}
