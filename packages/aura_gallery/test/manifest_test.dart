// The list of specimens the site reads, made from `allSpecimens`.
//
// The specimens import the browser's APIs, so this runs in Chrome, where a test cannot write
// files: it prints the list between markers, and `node tools/specimens.mjs` writes it to
// `site/lib/specimens.g.json` (or, with `--check`, fails when the file on disk differs).
@TestOn('browser')
library;

import 'dart:convert';

import 'package:aura/aura.dart';
import 'package:aura_gallery/specimens.g.dart';
import 'package:aura_gallery/src/environment.dart';
import 'package:aura_gallery/src/layers/frame.dart';
import 'package:aura_gallery/src/registry.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

/// Specimens that are a whole scene and take all of the stage on purpose.
const Set<String> _scenes = <String>{'pinned-host', 'probe', 'pulse'};

void main() {
  // The package's goldens lay a specimen out with no limit on its height. The stage offers it
  // the view's size, loosely, and that is where a room is certified: so every variant is stood
  // on a stage here, and none may throw or stretch to the stage's edge.
  testWidgets('every specimen stands on the stage', (WidgetTester tester) async {
    const Size stage = Size(706, 660);
    tester.view.physicalSize = stage;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final AuraThemeData theme = AuraThemeData.compose(brightness: Brightness.light);
    final List<String> wrong = <String>[];
    for (final Specimen s in allSpecimens) {
      for (final SpecimenVariant v in s.variantList) {
        final GlobalKey key = GlobalKey();
        await tester.pumpWidget(const SizedBox());
        await tester.pumpWidget(
          Directionality(
            textDirection: TextDirection.ltr,
            child: AuraTheme(
              data: theme,
              child: DefaultTextStyle(
                style: theme.typography.bodySmall.copyWith(color: theme.colors.ink.primary),
                child: SpecimenFrame(
                  margin: 0,
                  child: KeyedSubtree(
                    key: key,
                    child: Builder(
                      builder: (BuildContext context) => s.builder(
                        context,
                        SpecimenArgs(
                          variant: v.id,
                          state: null,
                          mode: SpecimenMode.stage,
                          environment: const AuraEnvironment(),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pump(const Duration(milliseconds: 50));
        final Object? error = tester.takeException();
        if (error != null) {
          wrong.add('${s.id}/${v.id} throws: ${error.toString().split('\n').first}');
          continue;
        }
        final Size size = (key.currentContext!.findRenderObject()! as RenderBox).size;
        // Exactly the stage's size is a stretch. A scene of a fixed size larger than the stage is
        // not: the frame scales it down whole.
        final bool fills = (size.height - stage.height).abs() < 0.5 || (size.width - stage.width).abs() < 0.5;
        if (fills && !_scenes.contains(s.id)) {
          wrong.add('${s.id}/${v.id} stretches to the stage: ${size.width.round()} x ${size.height.round()}');
        }
      }
    }
    // Let timers a specimen started run out before the test ends.
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 30));
    expect(wrong, isEmpty, reason: wrong.join('\n'));
  });

  test('specimen manifest', () {
    final Map<String, Object?> manifest = <String, Object?>{
      for (final Specimen s in allSpecimens)
        s.id: <String, Object?>{
          'variants': <Object?>[
            for (final SpecimenVariant v in s.variantList)
              <String, Object?>{'id': v.id, 'label': v.label, 'caption': v.caption},
          ],
          'states': <Object?>[
            for (final SpecimenState st in s.states) <String, Object?>{'id': st.id, 'label': st.label},
          ],
          // Parts are declared for the whole specimen; a variant draws the ones it has.
          'layers': s.parts.length >= 2,
          // Every part has its width and height measured, besides any declared measure.
          'measures': s.parts.isNotEmpty || s.measures.isNotEmpty,
        },
    };
    expect(manifest.length, allSpecimens.length, reason: 'two specimens share an id');
    // ignore: avoid_print
    print('<<<MANIFEST ${jsonEncode(_sorted(manifest))} MANIFEST>>>');
  });
}

/// [value] with every map's keys in order, so the file changes only when the list does.
Object? _sorted(Object? value) => switch (value) {
  final Map<String, Object?> map => <String, Object?>{
    for (final String key in map.keys.toList()..sort()) key: _sorted(map[key]),
  },
  final List<Object?> list => <Object?>[for (final Object? item in list) _sorted(item)],
  _ => value,
};
