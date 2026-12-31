// Build/dev only. Hash the working tree, including uncommitted edits and generated inputs.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { flutterInput, flutterVersion } from './flutter-state.mjs';
import { rendererFiles } from './renderer.ts';
import { buildCatalog } from './wiki-catalog.mjs';
import { lessonFor } from '../site/lib/foundation-lessons.ts';
import { designRoute } from '../site/lib/print-id.ts';

const roots = ['specs', 'chrome', 'site', 'features', 'packages/aura/test/goldens', 'tools/art', 'tokens'];
const extra = [...rendererFiles.map(file => 'site/public/flutter/' + file), 'tools/renderer.ts', 'site/public/flutter/flutter_bootstrap.js', 'tools/gallery-routes.mjs', 'tools/quality-scan.mjs', 'tools/quality-state.mjs', 'tools/quality-scripts.mjs', 'tools/flutter-state.mjs', 'tools/spec-header.mjs', 'package-lock.json', 'tools/package-lock.json', 'astro.config.mjs'];
export function affectsQuality(file) {
  return file === 'wiki/catalog.md' || /^packages\/aura\/test\/\w+_test\.dart$/.test(file) ||
    flutterInput(file) || extra.includes(file) || (roots.some(root => file.startsWith(root + '/')) &&
    !/^(site\/(public|optional\/quality)\/|site\/(styles\/quality\.css|lib\/quality-ui\.ts))|\.local\.json$|\.test\.ts$/.test(file) &&
    /\.(?:astro|[cm]?[jt]s|md|json|css|png|svg|dart|otf|ttf)$/.test(file));
}

export function sourceVersion() {
  const hash = createHash('sha256').update(flutterVersion());
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root, { recursive: true }).sort()) {
      const file = root + '/' + name;
      if (affectsQuality(file) && !extra.includes(file) && statSync(file).isFile()) hash.update(file).update(readFileSync(file));
    }
  }
  for (const file of extra) if (existsSync(file)) hash.update(file).update(readFileSync(file));
  return hash.digest('hex').slice(0, 20);
}

export function wikiCurrent() {
  return existsSync('wiki/catalog.md') && readFileSync('wiki/catalog.md', 'utf8') === buildCatalog();
}

// Return repository-relative names only. Do not expose local configuration or absolute paths.
export function sourceFiles(kind, id, file, scenes = []) {
  const files = [];
  const add = (label, path) => { if (existsSync(path)) files.push({ label, path }); };
  const dart = id.replaceAll('-', '_');
  if (file) add('Spec', file);
  if (kind === 'component') {
    add('Widget', 'packages/aura/lib/src/components/' + dart + '/' + dart + '.dart');
    add('Specimen', 'packages/aura_gallery/lib/specimens/' + dart + '.dart');
    add('Test', 'packages/aura/test/' + dart + '_test.dart');
    add('Anatomy', 'site/lib/exploded-models/' + id + '.ts');
    add('Scene', 'site/lib/scene-picks/' + id + '.json');
    add('Examples', 'site/lib/use-pictures/' + id + '.json');
  } else if (kind === 'foundation') {
    const page = 'site/pages/foundations/' + id + '/index.astro';
    add('Exhibit', existsSync(page) ? page : 'site/components/Foundation.astro');
    const lesson = lessonFor(id);
    if (lesson) add('Lesson', 'site/lib/foundation-lessons.ts');
    if (lesson?.exhibit) add('Interaction', 'site/components/foundations/' + lesson.exhibit + '.astro');
  } else {
    add('Definition', 'features/' + id + '/feature.json');
    add('Workspace', 'features/' + id.split('/')[0] + '/workspace.json');
    add('Preview', 'features/' + id + '/preview.js');
    add('Design', 'features/' + id + '/screens.ts');
    add('Playground', 'features/' + id + '/design.json');
    add('Domain', 'features/' + id.split('/')[0] + '/domain.ts');
    for (const scene of scenes) add('Scene', 'packages/aura_gallery/lib/scenes/' + scene.replaceAll('-', '_') + '.dart');
  }
  return files;
}

export function readReport(file = '.quality/latest.json', { recover = true } = {}) {
  try { return JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) {
    // A damaged scan can be repeated. Only an explicit reset should replace
    // an unreadable historical baseline.
    if (error.code === 'ENOENT' || (error instanceof SyntaxError && recover)) return {};
    throw error;
  }
}

// Transfer sizes and findings are recalculated on every scan. Reuse only the
// browser evidence and retry failed or incomplete measurements.
export function reusableMeasurement(old, key) {
  return old?.key === key && !old.error && Array.isArray(old.violations) &&
    Number.isFinite(old.costs?.nodes) && Number.isFinite(old.costs?.views);
}

// Gallery IDs stay stable across a move from the bench to Playground. Older design
// baselines don't record the destination. Leave those and all other IDs intact.
export function costKey({ id, href }) {
  const design = designRoute(href);
  if (design) return 'playground:' + design;
  const bench = href.match(/\/features\/([^/]+\/[^/]+)\/index\.html$/);
  return bench ? 'bench:' + bench[1] : id;
}

export function compareCosts(baseline, key, costs) {
  baseline[key] ??= costs;
  return regressions(costs, baseline[key]);
}

// Compare structural costs under identical conditions, independent of host CPU and network speed.
export function regressions(now, base) {
  if (!base) return [];
  const changes = [];
  for (const [field, label] of [['bytes', 'Compressed HTML'], ['scriptBytes', 'Static JavaScript'], ['designBytes', 'Design JSON']]) {
    if (!(field in now) || !(field in base)) continue;
    if (now[field] - base[field] > Math.max(2048, base[field] * .15))
      changes.push(label + ' grew from ' + (base[field] / 1024).toFixed(1) + ' to ' + (now[field] / 1024).toFixed(1) + ' KiB');
  }
  if (now.nodes - base.nodes > Math.max(50, base.nodes * .15))
    changes.push('Page elements grew from ' + base.nodes + ' to ' + now.nodes);
  if (now.views > base.views) changes.push('Eager Flutter views increased from ' + base.views + ' to ' + now.views);
  return changes;
}
