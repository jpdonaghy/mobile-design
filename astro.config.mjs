// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import playgroundLibrary from './tools/design-store.mjs';
import devEndpoints from './tools/dev-endpoints.mjs';
import qualityWatch from './tools/quality-watch.mjs';
import { galleryIsolation } from './tools/gallery-headers.mjs';
import { galleryRoutes } from './tools/gallery-routes.mjs';
import { hastSpecs, mdastSpecs } from './site/lib/spec-markdown.mjs';

// Keep the Node environment type local to this build configuration.
const { process } = /** @type {typeof globalThis & { process: { env: { SITE_BASE?: string, SITE_HIDE?: string } } }} */ (globalThis);
const base = process.env.SITE_BASE?.replace(/\/+$/, '') || '/sub/path';

// The site lives in ./site. The glass chrome kit (components, styles, scripts, tokens)
// sits in ./chrome and is imported by relative path, exactly as a host would.
//
// `base` imitates the production host: a sub-path on object storage that serves exact
// keys only. Every demo link is built in site/lib/paths.ts and ends in index.html.
// SITE_BASE builds for the sub-path a real host serves it from.
// SITE_HIDE omits selected review pages or the entire Lab from the build.
export default defineConfig({
  srcDir: './site',
  publicDir: './site/public',
  outDir: './dist',
  base,
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  // The spec documents are Markdown pages: see site/lib/spec-markdown.mjs.
  markdown: { syntaxHighlight: false, processor: satteri({ mdastPlugins: [mdastSpecs({ base })], hastPlugins: [hastSpecs()] }) },
  server: { port: 4321 },
  // Keep generated builds, including the dashboard's isolated preview, out of the watcher.
  vite: { server: { watch: { ignored: [
    '**/features/*/*/design.json*', '**/features/*/workspace.json*', '**/.quality/**', '**/.flutter/**', '**/.dart_tool/**', '**/packages/*/build/**', '**/harness/out/**',
  ] } } },
  integrations: [galleryRoutes(process.env.SITE_HIDE), galleryIsolation(), playgroundLibrary(), devEndpoints(), qualityWatch()],
});
