// Keep the review instrumentation and its web bundle out of the normal gallery.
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
await cp(resolve(here,'geometry.dart'),resolve(app,'lib/src/geometry.dart'));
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
await amend('lib/src/scene.dart',[
  ["import 'status_bar.dart';","import 'status_bar.dart';\npart 'geometry.dart';"],
  ['class _SpotLink {','class _SpotLink {\n  _Anatomy? anatomy;'],
  ['if (scope == null) return child;', 'if (scope == null) return child;\n    scope.link.anatomy?.slots[id] = context;'],
  ['    this.onLit,', '    this.onLit,\n    this.onAnatomy,'],
  ['  final ValueChanged<Rect?>? onLit;', '  final ValueChanged<Rect?>? onLit;\n  final ValueChanged<Map<String,List<double>>>? onAnatomy;'],
  ['  final _SpotLink _link = _SpotLink();', '  late final _SpotLink _link = _SpotLink()..anatomy = widget.onAnatomy == null ? null : _Anatomy(widget.onAnatomy!);'],
  ['    if (_shown) _tellLit();','    if (_shown) _tellLit();\n    if (_shown) _link.anatomy?.measure(_link.root);'],
]);
await amend('lib/src/gallery_app.dart',[
  ["import 'dart:js_interop';","import 'dart:convert' show jsonEncode;\nimport 'dart:js_interop';"],
  ['            onLit: _tellLit,', `            onLit: _tellLit,
            onAnatomy: _host?.hasAttribute('data-inspectable') != true ? null : (boxes) {
              if (mounted && _host?.getAttribute('data-scene') == shown.id) {
                _host?.setAttribute('data-part-boxes', jsonEncode({'scene':shown.id, 'boxes':boxes}));
              }
            },`],
]);
const flutter = resolve(root,'tools/flutter.sh');
for (const args of [['pub','get','--offline'],['build','web','--no-pub','--release','--no-web-resources-cdn','--no-wasm-dry-run']]) {
  execFileSync(flutter,args,{cwd:app,stdio:'inherit'});
}
