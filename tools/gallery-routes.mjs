import { globSync } from 'node:fs';
import { navigation } from '../site/lib/navigation.ts';

// Keep optional pages outside Astro's automatic routing. A published root owns
// its whole subtree, including unlisted studies and the quality JSON endpoints.
export function galleryRoutes(hide = '') {
  const { optional, lab } = navigation(hide);
  return {
    name: 'aura-gallery-routes',
    hooks: {
      'astro:config:setup'({ injectRoute, updateConfig }) {
        updateConfig({ vite: { define: {
          'import.meta.env.SITE_HIDE': JSON.stringify(hide),
          // Let Vite drop the Lab-only dynamic import from the shared layout.
          'import.meta.env.GALLERY_HAS_LAB': Boolean(lab),
        } } });
        for (const { route } of optional) {
          if (route.includes('/')) continue;
          const root = new URL(`../site/optional/${route}/`, import.meta.url);
          for (const file of globSync(['**/index.astro', '**/*.json.ts'], { cwd: root })) {
            const path = file.replaceAll('\\', '/');
            const pattern = `/${route}/${path}`.replace(/\/index\.astro$|\.ts$/, '');
            injectRoute({ pattern, entrypoint: new URL(path, root) });
          }
        }
      },
    },
  };
}
