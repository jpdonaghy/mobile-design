// Draws scenes, by id, to pictures, for `node tools/scene-shot.mjs <scene id>…`: every scene
// and specimen, from the indexes. It is not named `_test.dart`, so a run of the package's tests
// leaves it out; the tool names it. The drawing is scene_shot_runner.dart's.
@TestOn('browser')
@Timeout(Duration(minutes: 15))
library;

import 'package:aura_gallery/scenes.g.dart';
import 'package:aura_gallery/specimens.g.dart';
import 'package:aura_gallery/src/registry.dart';
import 'package:aura_gallery/src/scene.dart';
import 'package:flutter_test/flutter_test.dart';

import 'scene_shot_runner.dart';

void main() => sceneShots(SceneRegistry(allScenes), SpecimenRegistry(allSpecimens));
