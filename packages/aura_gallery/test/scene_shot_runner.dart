// Draws scenes to pictures, for `node tools/scene-shot.mjs`: the drawing, which the run's entry
// calls with the scenes and specimens it compiled. `scene_shot.dart` is the entry for scenes by
// id (every scene and specimen, from the indexes); for `--file` the tool writes an entry of its
// own that imports one scene file and at most one specimen file each, and nothing else.
//
// The scenes and specimens import the browser's APIs, so this runs in Chrome, where a test
// cannot write files. It prints each picture as base64 between markers, and the tool writes
// them where it was told. What to draw comes in `SCENE_SHOTS`, base64 of a JSON list of
// `{ name, scene, slot?, specimen?, variant?, state?, anchor?, text?, dir?, density?, theme,
// wash? }`.
//
// Each scene is drawn on a phone's 360 x 720 screen at 2x, in the faces package:aura's tests
// use (its bundled face and the icon font), with shadows drawn soft.
library;

import 'dart:convert';
import 'dart:js_interop';
import 'dart:ui' as ui;
import 'dart:ui_web' as ui_web;

import 'package:aura/aura.dart';
import 'package:aura_gallery/src/environment.dart';
import 'package:aura_gallery/src/registry.dart';
import 'package:aura_gallery/src/scene.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:web/web.dart' as web;

const String _request = String.fromEnvironment('SCENE_SHOTS');

/// Where the tool serves the faces from: a test in the browser has no asset bundle to load them
/// from.
const String _fonts = String.fromEnvironment('SCENE_FONTS');

/// `SCENE_SEMANTICS=1`: print each scene's semantics tree too.
const bool _semantics = String.fromEnvironment('SCENE_SEMANTICS') == '1';

/// The phone, as the site draws it (site/lib/screens.ts), and the pixels to a point.
const Size _phone = Size(360, 720);
const double _ratio = 2;

/// Draws the shots asked for, from [scenes] and [specimens]: one test, every shot in turn.
void sceneShots(SceneRegistry scenes, SpecimenRegistry specimens) {
  testWidgets('scene shots', (WidgetTester tester) async {
    final List<Object?> shots = jsonDecode(utf8.decode(base64.decode(_request))) as List<Object?>;
    // A test in the browser draws every letter in the test font, whatever the style asks for.
    // The pictures are for eyes, so the faces asked for are drawn; the rest stays as the test
    // runner set it.
    ui_web.TestEnvironment.setUp(
      const ui_web.TestEnvironment(
        ignorePlatformMessages: true,
        disableFontFallbacks: true,
        keepSemanticsDisabledOnUpdate: true,
        defaultToTestUrlStrategy: true,
      ),
    );
    addTearDown(() => ui_web.TestEnvironment.setUp(const ui_web.TestEnvironment.flutterTester()));
    await tester.runAsync(_loadFonts);
    tester.view
      ..physicalSize = _phone * _ratio
      ..devicePixelRatio = _ratio;
    addTearDown(tester.view.reset);
    final SemanticsHandle? semantics = _semantics ? tester.ensureSemantics() : null;
    debugDisableShadows = false;
    addTearDown(() => debugDisableShadows = true);

    for (final Object? raw in shots) {
      final Map<String, Object?> shot = raw! as Map<String, Object?>;
      final String name = shot['name']! as String;
      final Scene? scene = scenes[shot['scene'] as String?];
      if (scene == null) {
        // ignore: avoid_print
        print(
          '<<<SHOT-ERROR $name: no scene "${shot['scene']}" (there is ${scenes.ids.join(', ')}) SHOT-ERROR>>>',
        );
        continue;
      }
      final String? slot = shot['slot'] as String?;
      final Specimen? specimen = specimens[shot['specimen'] as String?];
      if (shot['specimen'] != null && specimen == null) {
        // ignore: avoid_print
        print('<<<SHOT-ERROR $name: no specimen "${shot['specimen']}" SHOT-ERROR>>>');
        continue;
      }
      final String? state = shot['state'] as String?;
      final Brightness brightness = shot['theme'] == 'dark' ? Brightness.dark : Brightness.light;
      final double text = (shot['text'] as num?)?.toDouble() ?? 1;
      final TextDirection direction = shot['dir'] == 'rtl' ? TextDirection.rtl : TextDirection.ltr;
      final String density = shot['density'] as String? ?? AuraDensity.comfortable.name;
      final AuraThemeData theme = AuraThemeData.compose(
        brightness: brightness,
        density: AuraDensity.values.firstWhere(
          (AuraDensity d) => d.name == density,
          orElse: () => AuraDensity.comfortable,
        ),
      );
      final AuraEnvironment environment = AuraEnvironment(
        theme: brightness.name,
        direction: direction,
        density: density,
        textScale: text,
      );
      final String? asked = shot['variant'] as String?;
      final String? variant = specimen == null
          ? null
          : (asked != null && specimen.variants.contains(asked) ? asked : specimen.variants.first);
      final GlobalKey surface = GlobalKey();
      bool settled = false;

      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        MediaQuery(
          data: MediaQueryData(
            size: _phone,
            devicePixelRatio: _ratio,
            platformBrightness: brightness,
            textScaler: TextScaler.linear(text),
          ),
          child: Directionality(
            textDirection: direction,
            child: AuraTheme(
              data: theme,
              child: DefaultTextStyle(
                style: theme.typography.bodySmall.copyWith(color: theme.colors.ink.primary),
                child: RepaintBoundary(
                  key: surface,
                  child: SceneView(
                    scene: scene,
                    screen: _phone,
                    slot: slot,
                    anchor: shot['anchor'] as String?,
                    wash: (shot['wash'] as num?)?.toDouble() ?? SceneView.defaultWash,
                    onSettled: () => settled = true,
                    spotted: specimen == null || slot == null
                        ? null
                        : (BuildContext context) => AuraShownState(
                            pressed: state == 'pressed',
                            hovered: state == 'hovered',
                            focused: state == 'focused',
                            child: Builder(
                              builder: (BuildContext context) => specimen.builder(
                                context,
                                SpecimenArgs(
                                  variant: variant!,
                                  state: state,
                                  mode: SpecimenMode.tile,
                                  environment: environment,
                                  slot: slot,
                                ),
                              ),
                            ),
                          ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      // The scene settles in a few frames; whatever moves when it opens is given time to rest.
      for (var i = 0; i < 12 && !settled; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      await tester.pump(const Duration(seconds: 2));
      // A slot that moved in that frame under a repaint boundary of its own (a sheet's body
      // blocks rise into place in theirs) has the scene draw its wash again after the frame, in
      // one more: draw it before the picture is taken.
      for (var i = 0; i < 10 && tester.binding.hasScheduledFrame; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      final Object? error = tester.takeException();
      if (error != null) {
        // ignore: avoid_print
        print('<<<SHOT-ERROR $name: ${error.toString().split('\n').first} SHOT-ERROR>>>');
        continue;
      }
      if (semantics != null) {
        // ignore: avoid_print
        print('<<<SHOT-SEMANTICS $name\n${_semanticsOf(tester)} SHOT-SEMANTICS>>>');
      }
      final RenderRepaintBoundary boundary =
          surface.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final String? png = await tester.runAsync<String?>(() async {
        final ui.Image image = await boundary.toImage(pixelRatio: _ratio);
        final ByteData? bytes = await image.toByteData(format: ui.ImageByteFormat.png);
        image.dispose();
        return bytes == null ? null : base64.encode(bytes.buffer.asUint8List());
      });
      // ignore: avoid_print
      print('<<<SHOT $name $png SHOT>>>');
    }
    semantics?.dispose();
    // Let timers a specimen started run out before the test ends.
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 30));
  });
}

/// Every labelled node in the semantics tree, one a line, indented by depth.
String _semanticsOf(WidgetTester tester) {
  final List<String> lines = <String>[];
  void visit(SemanticsNode node, int depth) {
    final SemanticsData data = node.getSemanticsData();
    final String said = <String>[
      if (data.label.isNotEmpty) data.label,
      if (data.value.isNotEmpty) '= ${data.value}',
      if (data.hasAction(ui.SemanticsAction.tap)) '[tap]',
      if (data.hasAction(ui.SemanticsAction.focus)) '[focus]',
    ].join(' ');
    lines.add(
      '${'  ' * depth}#${node.id} ${node.rect.size.width.round()}x${node.rect.size.height.round()} $said',
    );
    node.visitChildren((SemanticsNode child) {
      visit(child, depth + 1);
      return true;
    });
  }

  final SemanticsNode? root =
      RendererBinding.instance.renderViews.first.owner?.semanticsOwner?.rootSemanticsNode;
  if (root != null) visit(root, 0);
  return lines.join('\n');
}

/// The face package:aura bundles, under the family name the theme draws in, and the icon font,
/// fetched from where the tool serves them.
Future<void> _loadFonts() => Future.wait(<Future<void>>[
  (FontLoader(AuraThemeData.bundledFontFamily)..addFont(_fetch('figtree.ttf'))).load(),
  (FontLoader('MaterialIcons')..addFont(_fetch('MaterialIcons-Regular.otf'))).load(),
]);

Future<ByteData> _fetch(String name) async {
  final web.Response response = await web.window.fetch('$_fonts$name'.toJS).toDart;
  if (!response.ok) throw StateError('${response.status} for $_fonts$name');
  final JSArrayBuffer buffer = await response.arrayBuffer().toDart;
  return ByteData.view(buffer.toDart);
}
