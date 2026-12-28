// Build/dev only. Hash the working tree, including uncommitted edits and generated inputs.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { flutterInput, flutterVersion } from './flutter-state.mjs';
import { buildCatalog } from './wiki-catalog.mjs';
import { lessonFor } from '../site/lib/foundation-lessons.ts';

const roots = ['specs', 'chrome', 'site', 'features', 'packages/aura/test/goldens', 'tools/art', 'tokens'];
const extra = ['site/public/flutter/main.dart.js', 'site/public/flutter/flutter_bootstrap.js', 'tools/quality-scan.mjs', 'tools/quality-state.mjs', 'tools/flutter-state.mjs', 'tools/spec-header.mjs', 'package-lock.json', 'tools/package-lock.json', 'astro.config.mjs'];
export function affectsQuality(file) {
  return file === 'wiki/catalog.md' || /^packages\/aura\/test\/\w+_test\.dart$/.test(file) ||
    flutterInput(file) || extra.includes(file) || (roots.some(root => file.startsWith(root + '/')) &&
    !/^(site\/(public|pages\/quality)\/|site\/(styles\/quality\.css|lib\/quality-ui\.ts))|\.local\.json$|\.test\.ts$/.test(file) &&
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

export function readReport(file = '.quality/latest.json') {
  try { return JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return {};
    throw error;
  }
}

// Compare structural costs under identical conditions, independent of host CPU and network speed.
export function regressions(now, base) {
  if (!base) return [];
  const changes = [];
  if (now.bytes - base.bytes > Math.max(2048, base.bytes * .15))
    changes.push('Compressed HTML grew from ' + (base.bytes / 1024).toFixed(1) + ' to ' + (now.bytes / 1024).toFixed(1) + ' KiB');
  if (now.nodes - base.nodes > Math.max(50, base.nodes * .15))
    changes.push('Page elements grew from ' + base.nodes + ' to ' + now.nodes);
  if (now.views > base.views) changes.push('Eager Flutter views increased from ' + base.views + ' to ' + now.views);
  return changes;
}
