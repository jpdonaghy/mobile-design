// What each component's page still lacks, beyond what its builder writes: an exploded model, a
// place in a scene, usage pictures. The three live in the site, one small file per component, and
// nothing else lists which are missing.
//
//   node tools/pieces.mjs           the lists
//   node tools/pieces.mjs --check   exit 1 if a file is for a component there is none of, or a
//                                   usage picture names a component or a variant there is none of
//                                   (the page would quietly show the first variant instead)
//
// A missing piece is work to do, never a failure: a component with no scene pick stands alone in
// its phone, and one with no usage pictures shows its first variant.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lib = join(root, 'site/lib');
const specimens = JSON.parse(readFileSync(join(lib, 'specimens.g.json'), 'utf8'));
const ids = Object.keys(specimens).sort();
const variantsOf = (id) => new Set((specimens[id]?.variants ?? []).map((v) => v.id));

const filesOf = (folder, extension) =>
  existsSync(join(lib, folder))
    ? readdirSync(join(lib, folder)).filter((name) => name.endsWith(extension)).map((name) => name.slice(0, -extension.length))
    : [];
const models = new Set(filesOf('exploded-models', '.ts'));
const picks = new Set(filesOf('scene-picks', '.json'));
const pictures = new Set(filesOf('use-pictures', '.json'));

const wrong = [];
for (const [folder, set] of [['exploded-models', models], ['scene-picks', picks], ['use-pictures', pictures]]) {
  for (const id of set) if (!specimens[id]) wrong.push(`site/lib/${folder}/${id}: there is no specimen "${id}"`);
}
for (const id of pictures) {
  if (!specimens[id]) continue;
  const file = `site/lib/use-pictures/${id}.json`;
  let data;
  try {
    data = JSON.parse(readFileSync(join(root, file), 'utf8'));
  } catch (error) {
    wrong.push(`${file}: ${error.message}`);
    continue;
  }
  const own = variantsOf(id);
  for (const variant of [data.self, ...(data.use ?? [])]) {
    if (variant != null && !own.has(variant)) wrong.push(`${file}: "${id}" has no variant "${variant}"`);
  }
  for (const [other, variant] of Object.entries(data.instead ?? {})) {
    if (!specimens[other]) wrong.push(`${file}: there is no specimen "${other}"`);
    else if (variant != null && !variantsOf(other).has(variant)) wrong.push(`${file}: "${other}" has no variant "${variant}"`);
  }
}

if (process.argv.includes('--check')) {
  if (wrong.length > 0) {
    console.error(`pieces: ${wrong.length} wrong\n${wrong.map((line) => `  ${line}`).join('\n')}`);
    process.exit(1);
  }
} else {
  const say = (title, list) => console.log(`${title} (${list.length})\n  ${list.join(', ') || 'none'}\n`);
  // A specimen that names two or more parts can be taken apart; one that names none cannot.
  say('Names its parts and has no exploded model', ids.filter((id) => specimens[id].layers && !models.has(id)));
  say('Has no place in a scene: stands alone in its phone', ids.filter((id) => !picks.has(id)));
  if (wrong.length > 0) say('Wrong', wrong);
}
console.log(`pieces: ${ids.length} specimens, ${models.size} exploded models, ${picks.size} scene picks, ${pictures.size} with usage pictures${wrong.length > 0 ? '' : ', none wrong'}`);
