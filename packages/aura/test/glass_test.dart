// The glass primitive's logic (specs/components/00-primitives/glass.md, Tests): a lens track's
// geometry, the swell rule, the springs, what AuraGlass.of answers for each row of What stands
// in (specs/foundations/glass.md), the height a pane's optics come from, and glass that moves
// without being painted. No golden of the shader.
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:aura/src/components/glass/lens.dart' show LensPictures, LiquidGlass;
import 'package:aura/src/components/glass/lens_scene.dart' show LensSceneCache;
import 'package:aura/src/components/glass/motion.dart';
import 'package:aura/src/components/glass/pane.dart' show glassPaneFrame;
import 'package:flutter/rendering.dart' show RenderRepaintBoundary;

import 'support/glass_shot.dart';

const double _inset = 4;
const double _slotInset = 2;
const double _trackHeight = 64;
const double _growAcross = 16;
const double _growUp = 10;

AuraLensTrackGeometry _track(int count, {bool rtl = false, double width = 320}) => AuraLensTrackGeometry(
  width: width,
  count: count,
  inset: _inset,
  edge: _inset - _slotInset,
  slotInset: _slotInset,
  trackHeight: _trackHeight,
  frameHeight: 80,
  trackRadius: _trackHeight / 2,
  thumbRadius: _trackHeight / 2 - _inset,
  rtl: rtl,
);

/// What AuraGlass.of says at the foot of a tree with these inputs.
Future<AuraGlassForm> _formOf(
  WidgetTester tester, {
  AuraMaterial material = AuraMaterial.glass,
  bool backdrop = true,
  bool reduceTransparency = false,
  bool highContrast = false,
  bool reduceMotion = false,
}) async {
  late AuraGlassForm form;
  Widget child = Builder(
    builder: (BuildContext context) {
      form = AuraGlass.of(context);
      return const SizedBox.shrink();
    },
  );
  if (backdrop) child = AuraGlassBackdrop(painter: (Canvas canvas, Size size) {}, child: child);
  await tester.pumpWidget(
    MediaQuery(
      data: MediaQueryData(highContrast: highContrast, disableAnimations: reduceMotion),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: AuraTheme(
          data: AuraThemeData.compose(material: material),
          child: AuraReduceTransparency(enabled: reduceTransparency, child: child),
        ),
      ),
    ),
  );
  return form;
}

void main() {
  // The shader is loaded once, outside the fake clock, before any test builds glass: a load begun
  // inside one test's fake clock is never heard of in the next, and glass that moves needs it.
  setUpAll(AuraGlass.load);

  test('one backdrop draw gives the same sharp, soft and far pixels as painting each panel', () async {
    const Size size = Size(65, 33);
    const double ratio = 1.75;
    final AuraThemeData theme = AuraThemeData.compose(material: AuraMaterial.glass);
    int paints = 0;
    final LensPictures pictures = LensPictures.record(size, ratio, theme.glass, (Canvas canvas) {
      paints++;
      paintGlassField(canvas, size, theme);
    });
    addTearDown(pictures.dispose);
    expect(paints, 1);
    final double width = (size.width * ratio).ceilToDouble();
    final double height = (size.height * ratio).ceilToDouble();
    final List<double> blurs = <double>[0, theme.glass.paneBlur, theme.glass.paneFarBlur];
    final ui.Image direct = LensPictures.picture(Size(width, height * blurs.length), 1, (Canvas canvas) {
      for (final (int panel, double blur) in blurs.indexed) {
        canvas.save();
        canvas.translate(0, panel * height);
        final Rect rect = Rect.fromLTWH(0, 0, width, height);
        canvas.clipRect(rect);
        if (blur > 0) {
          final double sigma = blur * ratio;
          canvas.saveLayer(
            rect,
            Paint()
              ..imageFilter = ui.ImageFilter.blur(sigmaX: sigma, sigmaY: sigma, tileMode: ui.TileMode.clamp),
          );
        }
        canvas.scale(ratio);
        paintGlassField(canvas, size, theme);
        if (blur > 0) canvas.restore();
        canvas.restore();
      }
    });
    addTearDown(direct.dispose);
    final ByteData actual = (await pictures.back.toByteData())!;
    final ByteData expected = (await direct.toByteData())!;
    expect(actual.buffer.asUint8List(), orderedEquals(expected.buffer.asUint8List()));
  });

  test('an opening lens reuses the rail backdrop until the page or sampling geometry changes', () {
    final LensSceneCache cache = LensSceneCache();
    final LiquidGlass lens = LiquidGlass.loaded!;
    final ui.FragmentShader shader = lens.newShader();
    addTearDown(shader.dispose);
    addTearDown(cache.dispose);
    final colors = AuraThemeData.compose().colors;
    int reads = 0;
    void take({int page = 0, double step = 0, double left = 0, double ratio = 1, bool glassRail = true}) {
      cache.ensure(
        behindKey: page,
        beneathKey: step,
        quad: Rect.fromLTWH(left, 0, 100, 60),
        devicePixelRatio: ratio,
        glass: AuraGlassTokens.light,
        lens: lens,
        railShader: shader,
        rail: const Rect.fromLTWH(8, 8, 84, 44),
        railRadius: 22,
        glassRail: glassRail,
        railDrawn: true,
        swell: Offset(step, step),
        look: AuraLensTrackLook(
          surface: colors.surfaces.paper,
          track: colors.surfaces.surface,
          thumb: colors.brand.primary,
          line: colors.ink.primary,
          lineWidth: 1,
          contentKey: 0,
        ),
        behind: (Canvas canvas) => reads++,
        beneath: (Canvas canvas) {},
      );
    }

    take();
    expect(reads, 2); // page under the rail, page and rail under the lens
    take(step: 1);
    expect(reads, 3);
    take(step: 1);
    expect(reads, 3);
    take(step: 1, page: 1);
    expect(reads, 5);
    take(step: 1, page: 1, left: -2);
    expect(reads, 7);
    take(step: 1, page: 1, left: -2, ratio: 2);
    expect(reads, 9);
    take(glassRail: false);
    expect(cache.railPictures, isNull);
    take();
    expect(reads, 12);
  });

  testWidgets('a field captures current content as soon as any lens can see it', (tester) async {
    final theme = AuraThemeData.compose(material: AuraMaterial.glass);
    final captures = <int>[];
    Future<void> show(int content, {double open = 0, double frost = 1, double strength = 0}) =>
        tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(devicePixelRatio: 1.5),
            child: Directionality(
              textDirection: TextDirection.ltr,
              child: AuraTheme(
                data: theme,
                child: Center(
                  child: SizedBox(
                    width: 130,
                    height: 48,
                    child: AuraLensField(
                      restFrost: frost,
                      restStrength: strength,
                      lenses: [
                        const AuraFieldLens(box: Rect.fromLTWH(8, 8, 32, 32), openness: 0, grow: Offset.zero),
                        AuraFieldLens(
                          box: const Rect.fromLTWH(90, 8, 32, 32),
                          openness: open,
                          grow: Offset.zero,
                        ),
                      ],
                      look: AuraLensTrackLook(
                        track: theme.colors.surfaces.surface2,
                        thumb: theme.colors.surfaces.paper,
                        line: theme.colors.hairlines.line,
                        lineWidth: 1,
                        contentKey: content,
                      ),
                      paintBeneath: (canvas, size, layer) {
                        if (layer == AuraLensLayer.through) captures.add(content);
                      },
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
    await show(1);
    await show(2);
    expect(captures, isEmpty);
    await show(2, open: 0.001); // Smaller than the first rail swell step.
    await show(3);
    expect(captures, [2]);
    await show(3, open: 0.001);
    await show(4, frost: 0.9);
    await show(5, strength: 0.1);
    expect(captures, [2, 3, 4, 5]);
  });

  group('lens track geometry', () {
    for (final bool rtl in <bool>[false, true]) {
      for (int count = 1; count <= 5; count++) {
        test('$count slots${rtl ? ', right to left' : ''}: the lens fits the rail\'s ends', () {
          final AuraLensTrackGeometry g = _track(count, rtl: rtl);
          final Rect start = g.segment(rtl ? count - 1 : 0);
          final Rect end = g.segment(rtl ? 0 : count - 1);
          // At rest: one gap at the ends, at the top and at the bottom, and concentric with the
          // rail's round ends.
          expect(start.left, moreOrLessEquals(_inset));
          expect(g.width - end.right, moreOrLessEquals(_inset));
          expect(start.top, _inset);
          expect(_trackHeight - start.bottom, _inset);
          expect(g.trackRadius - g.box(0).h / 2, moreOrLessEquals(_inset));
          // Open: the lens grows by its own amounts, the rail by the swell rule; the lens stands
          // proud of the swollen rail by the same amount all round, concentric with its ends.
          final Offset swell = g.fullSwell(
            swell: AuraGlassTokens.light.trackSwell,
            swellWidth: 2 * _growAcross / start.width,
            swellHeight: 2 * _growUp / start.height,
          );
          final Rect rail = Rect.fromLTRB(-swell.dx, -swell.dy, g.width + swell.dx, _trackHeight + swell.dy);
          final Rect first = Rect.fromLTRB(
            start.left - _growAcross,
            start.top - _growUp,
            start.right + _growAcross,
            start.bottom + _growUp,
          );
          final Rect last = Rect.fromLTRB(
            end.left - _growAcross,
            end.top - _growUp,
            end.right + _growAcross,
            end.bottom + _growUp,
          );
          final double off = rail.top - first.top;
          expect(off, greaterThan(0));
          expect(first.bottom - rail.bottom, moreOrLessEquals(off));
          expect(rail.left - first.left, moreOrLessEquals(off));
          expect(last.right - rail.right, moreOrLessEquals(off));
          expect(first.height / 2 - rail.height / 2, moreOrLessEquals(off));
        });
      }
    }

    test('slots run with the reading direction', () {
      final AuraLensTrackGeometry ltr = _track(4);
      final AuraLensTrackGeometry rtl = _track(4, rtl: true);
      expect(ltr.at(ltr.segment(0).center.dx), 0);
      expect(rtl.segment(0).center.dx, moreOrLessEquals(ltr.segment(3).center.dx));
      expect(rtl.at(rtl.segment(0).center.dx), 0);
    });
  });

  group('the swell rule', () {
    final AuraLensTrackGeometry g = _track(3);
    final double swell = AuraGlassTokens.light.trackSwell;

    test('the rail grows by trackSwell of its height, about its centre', () {
      final Offset s = g.fullSwell(swell: swell, swellWidth: 0, swellHeight: 0);
      expect(2 * s.dy, moreOrLessEquals(_trackHeight * swell));
      expect(s.dx, moreOrLessEquals(s.dy));
    });

    test('the ends grow more where the lens grows more across than up', () {
      final Rect r = g.segment(0);
      final Offset s = g.fullSwell(
        swell: swell,
        swellWidth: 2 * 16 / r.width,
        swellHeight: 2 * 10 / r.height,
      );
      expect(s.dx - s.dy, moreOrLessEquals(16 - 10));
      // Never less than all round, however the lens grows.
      final Offset tall = g.fullSwell(
        swell: swell,
        swellWidth: 2 * 4 / r.width,
        swellHeight: 2 * 10 / r.height,
      );
      expect(tall.dx, moreOrLessEquals(tall.dy));
    });

    test('a rail that does not swell does not grow', () {
      expect(g.fullSwell(swell: 0, swellWidth: 0.5, swellHeight: 0.5), Offset.zero);
    });
  });

  group('springs', () {
    final AuraLensMotion motion = AuraLensMotion.of(AuraGlassTokens.light);

    for (final (String name, AuraGlassSpring tune) in <(String, AuraGlassSpring)>[
      ('press', motion.press),
      ('slide', motion.slide),
      ('drag', motion.drag),
      ('calm slide', motion.calm.slide),
    ]) {
      test('$name reaches its target and comes to rest there', () {
        final Spring s = Spring();
        double t = 0;
        while (stepSpring(s, 120, tune, 1 / 60)) {
          t += 1 / 60;
          expect(t, lessThan(3), reason: 'still moving after three seconds');
        }
        expect(s.x, 120);
        expect(s.v, 0);
      });
    }

    test('the step is exact: one long step lands where many short ones do', () {
      final Spring a = Spring();
      final Spring b = Spring();
      for (int i = 0; i < 12; i++) {
        stepSpring(a, 1, motion.press, 1 / 120);
      }
      stepSpring(b, 1, motion.press, 0.1);
      expect(a.x, moreOrLessEquals(b.x, epsilon: 1e-9));
      expect(a.v, moreOrLessEquals(b.v, epsilon: 1e-9));
    });

    test('under 1 it overshoots, at 1 it does not', () {
      double peak(AuraGlassSpring tune) {
        final Spring s = Spring();
        double most = 0;
        while (stepSpring(s, 1, tune, 1 / 240)) {
          if (s.x > most) most = s.x;
        }
        return most;
      }

      expect(peak(motion.press), greaterThan(1.05));
      expect(peak(motion.calm.press), lessThanOrEqualTo(1));
    });
  });

  group('AuraGlass.of, for each row of What stands in', () {
    setUp(() => AuraGlass.debugShaderLoads = true);
    tearDown(() => AuraGlass.debugShaderLoads = null);

    testWidgets('flat material: none', (WidgetTester tester) async {
      expect(await _formOf(tester, material: AuraMaterial.flat), AuraGlassForm.none);
    });

    testWidgets('glass over what is declared behind: panes and lenses', (WidgetTester tester) async {
      final AuraGlassForm form = await _formOf(tester);
      expect(form, AuraGlassForm.full);
      expect(<bool>[form.pane, form.lenses], <bool>[true, true]);
    });

    testWidgets('nothing declared behind: lenses only', (WidgetTester tester) async {
      final AuraGlassForm form = await _formOf(tester, backdrop: false);
      expect(form, AuraGlassForm.lens);
      expect(<bool>[form.pane, form.lenses], <bool>[false, true]);
    });

    testWidgets('transparency off: opaque, and no lens', (WidgetTester tester) async {
      final AuraGlassForm form = await _formOf(tester, reduceTransparency: true);
      expect(form, AuraGlassForm.opaque);
      expect(<bool>[form.pane, form.lenses], <bool>[true, false]);
      expect(await _formOf(tester, reduceTransparency: true, backdrop: false), AuraGlassForm.none);
    });

    testWidgets('more contrast: opaque with an outline, and no lens', (WidgetTester tester) async {
      final AuraGlassForm form = await _formOf(tester, highContrast: true);
      expect(form, AuraGlassForm.outlined);
      expect(<bool>[form.pane, form.lenses], <bool>[true, false]);
      expect(await _formOf(tester, highContrast: true, reduceTransparency: true), AuraGlassForm.outlined);
      expect(await _formOf(tester, highContrast: true, backdrop: false), AuraGlassForm.none);
    });

    testWidgets('motion reduced: still glass; the pieces keep the lens closed', (WidgetTester tester) async {
      expect(await _formOf(tester, reduceMotion: true), AuraGlassForm.full);
    });

    testWidgets('the shader cannot load: none', (WidgetTester tester) async {
      AuraGlass.debugShaderLoads = false;
      expect(await _formOf(tester), AuraGlassForm.none);
      expect(await _formOf(tester, backdrop: false), AuraGlassForm.none);
    });
  });

  group('glass is not laid on glass', () {
    setUp(() => AuraGlass.debugShaderLoads = true);
    tearDown(() => AuraGlass.debugShaderLoads = null);

    /// What AuraGlass.of says on a pane, on a lens field, and beside them, all under one backdrop.
    Future<Map<String, AuraGlassForm>> forms(WidgetTester tester, {bool reduceTransparency = false}) async {
      final Map<String, AuraGlassForm> seen = <String, AuraGlassForm>{};
      Widget ask(String where) => Builder(
        builder: (BuildContext context) {
          seen[where] = AuraGlass.of(context);
          seen['$where declared'] = AuraGlassBackdrop.isDeclared(context)
              ? AuraGlassForm.full
              : AuraGlassForm.none;
          return const SizedBox(width: 40, height: 40);
        },
      );
      final AuraThemeData theme = AuraThemeData.compose(material: AuraMaterial.glass);
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(),
          child: Directionality(
            textDirection: TextDirection.ltr,
            child: AuraTheme(
              data: theme,
              child: AuraReduceTransparency(
                enabled: reduceTransparency,
                child: AuraGlassBackdrop(
                  painter: (Canvas canvas, Size size) {},
                  child: Column(
                    children: <Widget>[
                      SizedBox(
                        width: 80,
                        height: 40,
                        child: AuraGlassPane(
                          radius: 20,
                          tint: theme.colors.surfaces.surface2,
                          surface: theme.colors.surfaces.paper,
                          child: ask('pane'),
                        ),
                      ),
                      SizedBox(
                        width: 80,
                        height: 40,
                        child: AuraLensField(
                          lenses: const <AuraFieldLens>[],
                          look: AuraLensTrackLook(
                            surface: theme.colors.surfaces.paper,
                            track: theme.colors.surfaces.surface2,
                            thumb: theme.colors.surfaces.paper,
                            line: theme.colors.hairlines.line,
                            lineWidth: 0,
                            contentKey: 0,
                          ),
                          child: ask('field'),
                        ),
                      ),
                      ask('beside'),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      return seen;
    }

    testWidgets('on a pane or a lens field nothing is declared behind: lenses only', (
      WidgetTester tester,
    ) async {
      final Map<String, AuraGlassForm> seen = await forms(tester);
      expect(seen['pane'], AuraGlassForm.lens);
      expect(seen['field'], AuraGlassForm.lens);
      expect(seen['pane declared'], AuraGlassForm.none);
      // Beside the pane, under the same backdrop, glass is still glass.
      expect(seen['beside'], AuraGlassForm.full);
      expect(seen['beside declared'], AuraGlassForm.full);
    });

    testWidgets('with transparency off: nothing on the pane, the pane opaque', (WidgetTester tester) async {
      final Map<String, AuraGlassForm> seen = await forms(tester, reduceTransparency: true);
      expect(seen['pane'], AuraGlassForm.none);
      expect(seen['field'], AuraGlassForm.none);
      expect(seen['beside'], AuraGlassForm.opaque);
    });
  });

  group('a pane taller than a bar keeps a bar\'s optics', () {
    final AuraGlassTokens glass = AuraGlassTokens.light;
    double unitOf(double height) => glassPaneFrame(
      quad: Size(200, height),
      pane: Rect.fromLTWH(0, 0, 200, height),
      radius: 16,
      tint: const Color(0x00000000),
      surface: const Color(0x00000000),
      glass: glass,
    ).unit;

    test('up to paneOpticsHeight a pane\'s optics follow its height; past it they stop', () {
      expect(unitOf(60), unitOf(120) * 60 / glass.paneOpticsHeight);
      expect(unitOf(glass.paneOpticsHeight), unitOf(400));
      expect(unitOf(400), glass.paneOpticsHeight / 120);
    });
  });

  testWidgets('an open lens of a field with no ground, over a red box, shows red outside the rail', (
    WidgetTester tester,
  ) async {
    const Key shot = ValueKey<String>('no-ground');
    final AuraThemeData theme = AuraThemeData.compose(material: AuraMaterial.glass);
    await tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(devicePixelRatio: 3),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: AuraTheme(
            data: theme,
            child: Center(
              child: RepaintBoundary(
                key: shot,
                child: SizedBox(
                  width: 160,
                  height: 60,
                  child: Stack(
                    children: <Widget>[
                      const Positioned.fill(child: ColoredBox(color: AuraRamp.red400)),
                      // No backdrop, and no ground: the lens does not know it stands on red.
                      AuraLensField(
                        rail: const Rect.fromLTWH(0, 20, 160, 20),
                        railRadius: 10,
                        lenses: const <AuraFieldLens>[
                          AuraFieldLens(box: Rect.fromLTWH(26, 16, 28, 28), openness: 1, grow: Offset(8, 10)),
                        ],
                        look: AuraLensTrackLook(
                          track: theme.colors.surfaces.surface2,
                          thumb: theme.colors.surfaces.paper,
                          line: theme.colors.hairlines.line,
                          lineWidth: 0,
                          contentKey: 0,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    // Open, the lens runs from 6 to 54 down the middle of its box; the rail from 20 to 40.
    final ByteData pixels = (await tester.runAsync<ByteData?>(() async {
      final RenderRepaintBoundary boundary = tester.renderObject<RenderRepaintBoundary>(find.byKey(shot));
      final ui.Image image = await boundary.toImage();
      final ByteData? bytes = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
      image.dispose();
      return bytes;
    }))!;
    for (final double y in <double>[11, 49]) {
      final int at = ((y.toInt() * 160) + 40) * 4;
      final int r = pixels.getUint8(at);
      final int g = pixels.getUint8(at + 1);
      final int b = pixels.getUint8(at + 2);
      expect(r - math.max(g, b), greaterThan(80), reason: 'the lens at y $y is ($r, $g, $b)');
    }
  });

  testWidgets('a cut pane over a coloured page has no step along a corner\'s diagonal', (
    WidgetTester tester,
  ) async {
    const double ratio = 3;
    // A bar cut at its top and sides over a sheet cut at its sides and foot, as a top nav and a
    // sheet are. Each edge of theirs lies where the page changes colour, so the rims have colour
    // to mirror.
    await pumpGlass(
      tester,
      SizedBox(
        width: 200,
        height: 200,
        child: Builder(
          builder: (BuildContext context) => Stack(
            children: <Widget>[
              Positioned(
                left: 0,
                right: 0,
                top: 0,
                height: 40,
                child: AuraGlassPane(
                  radius: 0,
                  tint: context.aura.colors.surfaces.paper,
                  surface: context.aura.colors.surfaces.paper,
                  cut: const AuraGlassCut(left: true, top: true, right: true),
                ),
              ),
              Positioned(
                left: 0,
                right: 0,
                top: 60,
                bottom: 0,
                child: AuraGlassPane(
                  radius: 20,
                  tint: context.aura.colors.surfaces.surface,
                  surface: context.aura.colors.surfaces.paper,
                  cut: const AuraGlassCut(left: true, right: true, bottom: true),
                ),
              ),
            ],
          ),
        ),
      ),
      brightness: Brightness.dark,
      size: const Size(200, 200),
      ratio: ratio,
      behind: (Canvas canvas, Size size) {
        canvas.drawRect(Offset.zero & size, Paint()..color = AuraRamp.blue400);
        canvas.drawRect(Rect.fromLTRB(0, 40, size.width, 60), Paint()..color = AuraRamp.amber400);
      },
    );
    final ({ByteData bytes, int width}) shot = await readGlassShot(tester, ratio: ratio);
    int at(int x, int y, int c) => shot.bytes.getUint8((y * shot.width + x) * 4 + c);
    // The largest change between two neighbouring pixels along the rows from [top] to [bottom],
    // from the screen's left edge to [right] (logical pixels). A step along a diagonal crosses
    // every row.
    int along(double top, double bottom, double right) {
      int most = 0;
      for (int y = (top * ratio).round(); y <= (bottom * ratio).round(); y++) {
        for (int x = 0; x < (right * ratio).round(); x++) {
          for (int c = 0; c < 3; c++) {
            most = math.max(most, (at(x + 1, y, c) - at(x, y, c)).abs());
          }
        }
      }
      return most;
    }

    // The sheet's round top left corner, below the round and within the band its rim mirrors.
    final int sheet = along(60 + 22, 60 + 38, 60);
    expect(sheet, lessThan(10), reason: 'the sheet\'s corner steps by $sheet');
    // The bar's square foot corner on the left, inside its rim.
    final int bar = along(40 - 10, 40 - 2.5, 30);
    expect(bar, lessThan(10), reason: 'the bar\'s corner steps by $bar');
  });

  testWidgets('a pane may raise its blur and may not lower it', (WidgetTester tester) async {
    const double ratio = 2;
    // Three panes over fine upright lines: the theme's blur, more, and less.
    await pumpGlass(
      tester,
      SizedBox(
        width: 300,
        height: 60,
        child: Builder(
          builder: (BuildContext context) => Row(
            children: <Widget>[
              for (final double? blur in const <double?>[null, 6, 0.5])
                Expanded(
                  child: AuraGlassPane(
                    radius: 0,
                    tint: context.aura.colors.surfaces.paper,
                    surface: context.aura.colors.surfaces.paper,
                    blur: blur,
                  ),
                ),
            ],
          ),
        ),
      ),
      size: const Size(300, 60),
      ratio: ratio,
      behind: (Canvas canvas, Size size) {
        canvas.drawRect(Offset.zero & size, Paint()..color = AuraRamp.blue400);
        for (double x = 0; x < size.width; x += 8) {
          canvas.drawRect(Rect.fromLTWH(x, 0, 4, size.height), Paint()..color = AuraRamp.amber400);
        }
      },
    );
    final ({ByteData bytes, int width}) shot = await readGlassShot(tester, ratio: ratio);
    // How far the red of the middle row swings across the middle of the pane from [left].
    int swing(double left) {
      int least = 255;
      int most = 0;
      final int y = (30 * ratio).round();
      for (int x = ((left + 30) * ratio).round(); x < ((left + 70) * ratio).round(); x++) {
        final int red = shot.bytes.getUint8((y * shot.width + x) * 4);
        least = math.min(least, red);
        most = math.max(most, red);
      }
      return most - least;
    }

    final int theme = swing(0);
    expect(theme, greaterThan(8), reason: 'the lines show through the theme\'s light blur');
    expect(swing(100), lessThan(theme ~/ 2), reason: 'more blur softens the lines');
    expect(swing(200), theme, reason: 'less than the theme\'s is the theme\'s');
  });

  group('a backdrop takes no hits', () {
    testWidgets(
      'a tap on an AuraGlassBackdrop.over\'s painted area where no child stands reaches what is behind it',
      (WidgetTester tester) async {
        int behind = 0;
        int dock = 0;
        await tester.pumpWidget(
          Directionality(
            textDirection: TextDirection.ltr,
            child: AuraTheme(
              data: AuraThemeData.compose(material: AuraMaterial.glass),
              child: Stack(
                children: <Widget>[
                  Positioned.fill(
                    child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => behind++),
                  ),
                  Positioned.fill(
                    child: AuraGlassBackdrop(
                      painter: (Canvas canvas, Size size) {},
                      // A fade round a dock, as a bar lays over the page it floats on.
                      child: AuraGlassBackdrop.over(
                        painter: (Canvas canvas, Size size) =>
                            canvas.drawRect(Offset.zero & size, Paint()..color = const Color(0x80000000)),
                        child: Align(
                          alignment: Alignment.bottomCenter,
                          child: GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: () => dock++,
                            child: const SizedBox(width: 100, height: 40),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.tapAt(const Offset(20, 20));
        expect(behind, 1);
        await tester.tapAt(tester.getCenter(find.byType(SizedBox).last));
        expect((behind, dock), (1, 1));
      },
    );
  });

  testWidgets('a pane built after the shader has loaded is glass on its first frame', (
    WidgetTester tester,
  ) async {
    int read = 0;
    final AuraThemeData theme = AuraThemeData.compose(material: AuraMaterial.glass);
    await tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: AuraTheme(
            data: theme,
            child: AuraGlassBackdrop(
              // Glass reads [painter] for its picture; the screen shows [onScreen].
              painter: (Canvas canvas, Size size) => read++,
              onScreen: (Canvas canvas, Size size) {},
              child: Center(
                child: SizedBox(
                  width: 120,
                  height: 48,
                  child: AuraGlassPane(
                    radius: 24,
                    tint: theme.colors.surfaces.surface,
                    surface: theme.colors.surfaces.paper,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    expect(read, greaterThan(0));
  });

  group('glass that moves', () {
    const double ratio = 2;

    /// Pumps a pane behind its own repaint boundary inside [around], as a route's page is: moving
    /// it moves only its layer. Returns where the backdrop's origin falls, and its scale, in the
    /// last picture the pane took of it (device pixels).
    Future<({double x, double scale}) Function()> pumpMoving(
      WidgetTester tester,
      Widget Function(Widget pane) around,
      void Function(StateSetter setState) keep,
    ) async {
      double x = double.nan;
      double scale = double.nan;
      await pumpGlass(
        tester,
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) {
            keep(setState);
            final AuraThemeData aura = context.aura;
            return around(
              RepaintBoundary(
                child: SizedBox(
                  width: 160,
                  height: 48,
                  child: AuraGlassPane(
                    radius: 24,
                    tint: aura.colors.surfaces.surface2,
                    surface: aura.colors.surfaces.paper,
                  ),
                ),
              ),
            );
          },
        ),
        ratio: ratio,
        behind: (Canvas canvas, Size size) {
          final Float64List m = canvas.getTransform();
          // The screen paints the backdrop at 1; the glass takes its pictures at the ratio.
          if (m[0] == 1) return;
          x = m[12];
          scale = m[0];
        },
      );
      return () => (x: x, scale: scale);
    }

    testWidgets('a pane moved without being painted is painted again, reading where it stands', (
      WidgetTester tester,
    ) async {
      Offset offset = Offset.zero;
      late StateSetter move;
      final taken = await pumpMoving(
        tester,
        (Widget pane) => Transform.translate(offset: offset, child: pane),
        (StateSetter setState) => move = setState,
      );
      final double before = taken().x;
      expect(before.isFinite, isTrue, reason: 'the pane did not read its backdrop');

      move(() => offset = const Offset(30, 12));
      await tester.pump(); // the layer moves; the pane is not painted
      await tester.pump(); // painted where it stands
      await tester.pump(); // still: its picture is taken again exactly there
      expect(taken().x, before - 30 * ratio);
      // Still, it asks for no more frames.
      expect(tester.binding.hasScheduledFrame, isFalse);
    });

    testWidgets('a pane drawn smaller reads what is behind it at that scale', (WidgetTester tester) async {
      double scale = 1;
      late StateSetter grow;
      final taken = await pumpMoving(
        tester,
        (Widget pane) => Transform.scale(scale: scale, child: pane),
        (StateSetter setState) => grow = setState,
      );
      expect(taken().scale, ratio);

      grow(() => scale = 0.8);
      await tester.pump();
      await tester.pump();
      await tester.pump();
      expect(taken().scale, closeTo(ratio / 0.8, 1e-6));
      expect(tester.binding.hasScheduledFrame, isFalse);
    });
  });
}
