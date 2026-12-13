// Draws glass in a widget test and writes what it drew to a PNG, so a builder can look at it.
// It is for looking, not comparing: no golden of the shader is kept.
//
//   import 'support/glass_shot.dart';   // also brings in aura_tester.dart
//
//   testWidgets('bar in glass, a look', (tester) async {
//     await glassShot(tester, 'bar', const SizedBox(width: 390, child: MyBar()));  // light
//     await glassShot(tester, 'bar', const SizedBox(width: 390, child: MyBar()), brightness: Brightness.dark);
//   });
//
// writes build/shots/bar_light.png and build/shots/bar_dark.png under packages/aura (git-ignored).
// The child is drawn in `material: glass`, centred over a painted backdrop of colour and fine
// lines (or [behind]), at device pixel ratio 2. The shader is loaded first, outside the fake
// clock, where it would never arrive.
//
// To see a moment of motion, pump the scene yourself and drive it, then write each frame:
//
//   await pumpGlass(tester, AuraShownState(pressed: true, child: myTrack));  // lens held open
//   for (var i = 0; i < 60; i++) { await tester.pump(const Duration(milliseconds: 16)); }
//   await writeGlassShot(tester, 'track_open');
//
// Glass moves on frames, not on the clock: pump many short frames (16 ms), not one long one.
library;

import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';

import 'aura_tester.dart';

export 'aura_tester.dart';

const Key _shotKey = ValueKey<String>('aura-glass-shot');

/// Pumps [child] over a backdrop in `material: glass` and writes the result to
/// `build/shots/<name>_<brightness>.png`. [behind] paints what lies behind the glass (a field of
/// colour and lines unless given); [ratio] is the device pixel ratio glass is drawn at.
/// Returns the file written.
Future<File> glassShot(
  WidgetTester tester,
  String name,
  Widget child, {
  Brightness brightness = Brightness.light,
  Size size = const Size(480, 240),
  double ratio = 2,
  AuraBackdropPainter? behind,
  bool reduceMotion = false,
  bool highContrast = false,
  TextDirection direction = TextDirection.ltr,
}) async {
  await pumpGlass(
    tester,
    child,
    brightness: brightness,
    size: size,
    ratio: ratio,
    behind: behind,
    reduceMotion: reduceMotion,
    highContrast: highContrast,
    direction: direction,
  );
  return writeGlassShot(tester, '${name}_${brightness.name}', ratio: ratio);
}

/// Pumps [child] over a backdrop in `material: glass`, with the shader loaded and the pieces'
/// first pictures taken. A test that drives a press calls this, then [writeGlassShot].
Future<void> pumpGlass(
  WidgetTester tester,
  Widget child, {
  Brightness brightness = Brightness.light,
  Size size = const Size(480, 240),
  double ratio = 2,
  AuraBackdropPainter? behind,
  bool reduceMotion = false,
  bool highContrast = false,
  TextDirection direction = TextDirection.ltr,
}) async {
  await tester.runAsync(loadAuraFonts);
  final bool loaded = (await tester.runAsync(AuraGlass.load)) ?? false;
  expect(loaded, isTrue, reason: 'the glass shader did not load under flutter test');
  tester.view
    ..physicalSize = size * ratio
    ..devicePixelRatio = ratio;
  addTearDown(tester.view.reset);
  final AuraThemeData theme = AuraThemeData.compose(brightness: brightness, material: AuraMaterial.glass);
  await tester.pumpWidget(
    MediaQuery(
      data: MediaQueryData(
        size: size,
        devicePixelRatio: ratio,
        disableAnimations: reduceMotion,
        highContrast: highContrast,
        platformBrightness: brightness,
      ),
      child: Directionality(
        textDirection: direction,
        child: AuraTheme(
          data: theme,
          child: DefaultTextStyle(
            style: theme.typography.body.copyWith(color: theme.colors.ink.primary),
            child: RepaintBoundary(
              key: _shotKey,
              // Keyed and tokened by what is behind: a second shot in one test over a different
              // picture is taken of that picture, not the first.
              child: AuraGlassBackdrop(
                key: ObjectKey(behind),
                token: Object.hash(brightness, behind),
                painter: behind ?? (Canvas canvas, Size size) => paintGlassField(canvas, size, theme),
                child: Center(child: child),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  // The shader was loaded outside the fake clock, so the pieces hear of it there: give that loop
  // a turn, then build and draw what they heard.
  await tester.runAsync(() => Future<void>.delayed(Duration.zero));
  await tester.pump();
  await tester.pump();
}

/// Writes what is on the surface now to `build/shots/<name>.png`, at [ratio].
Future<File> writeGlassShot(WidgetTester tester, String name, {double ratio = 2}) async {
  final RenderRepaintBoundary boundary = tester.renderObject<RenderRepaintBoundary>(find.byKey(_shotKey));
  final File file = File('build/shots/$name.png');
  await tester.runAsync(() async {
    final ui.Image image = await boundary.toImage(pixelRatio: ratio);
    final ByteData? bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    await file.parent.create(recursive: true);
    await file.writeAsBytes(bytes!.buffer.asUint8List());
  });
  return file;
}

/// What is on the surface now, as rows of RGBA bytes at [ratio], for a test that reads pixels.
Future<({ByteData bytes, int width})> readGlassShot(WidgetTester tester, {double ratio = 2}) async {
  final RenderRepaintBoundary boundary = tester.renderObject<RenderRepaintBoundary>(find.byKey(_shotKey));
  final (ByteData, int)? read = await tester.runAsync(() async {
    final ui.Image image = await boundary.toImage(pixelRatio: ratio);
    final ByteData? bytes = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
    final int width = image.width;
    image.dispose();
    return (bytes!, width);
  });
  return (bytes: read!.$1, width: read.$2);
}

/// Flat colour and straight lines for glass to bend: discs in the palette's 400 steps on the
/// page's ground, and fine leaning lines across the middle.
void paintGlassField(Canvas canvas, Size size, AuraThemeData theme) {
  final bool dark = theme.brightness == Brightness.dark;
  canvas.drawRect(Offset.zero & size, Paint()..color = theme.colors.surfaces.paper);
  final double w = size.width;
  final double h = size.height;
  final double u = math.min(w, h);
  void disc(double x, double y, double r, Color color) =>
      canvas.drawCircle(Offset(w * x, h * y), u * r, Paint()..color = color);
  disc(0.22, 0.44, 0.30, AuraRamp.blue400);
  disc(0.47, 0.68, 0.20, AuraRamp.red400);
  disc(0.64, 0.36, 0.23, AuraRamp.amber400);
  disc(0.86, 0.62, 0.26, AuraRamp.green400);
  final Paint line = Paint()
    ..color = (dark ? AuraRamp.coolNeutral100 : AuraRamp.coolNeutral950).withValues(alpha: 0.5)
    ..strokeWidth = 1.5;
  for (double x = 12; x < w - 8; x += 16) {
    final double lean = 10 * math.sin(x / 70);
    canvas.drawLine(Offset(x, h * 0.2), Offset(x + lean, h * 0.8), line);
  }
}
