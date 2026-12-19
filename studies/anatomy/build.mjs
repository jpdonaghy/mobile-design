// Build an isolated copy of the gallery bundle for the Anatomy review server.
import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';

const here = import.meta.dirname;
const root = resolve(here, '../..');
const app = resolve(here,'.build/aura_gallery');
await mkdir(app,{recursive:true});
for (const name of ['lib','web','pubspec.yaml','pubspec.lock','fonts']) {
  await cp(resolve(root,'packages/aura_gallery',name),resolve(app,name),{recursive:true});
}
async function amend(name,replacements) {
  const file = resolve(app,name);
  let src = await readFile(file,'utf8');
  for (const [pattern,replacement] of replacements) {
    if (src.split(pattern).length !== 2) throw Error('Check the Anatomy hook in '+name+' at '+pattern);
    src = src.replace(pattern,replacement);
  }
  await writeFile(file,src);
}
await amend('pubspec.yaml', [['path: ../aura','path: '+resolve(root, 'packages/aura')]]);
const flutter = resolve(root,'tools/flutter.sh');
for (const args of [['pub','get','--offline'],['build','web','--no-pub','--release','--no-web-resources-cdn','--no-wasm-dry-run']]) {
  execFileSync(flutter,args,{cwd:app,stdio:'inherit'});
}
