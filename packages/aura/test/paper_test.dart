import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'support/aura_tester.dart';

const AuraPaperGeometry _g = AuraPaperGeometry(
  copies: 3,
  copyX: 0.45,
  copyY: 0.75,
  spread: 0.9,
  rim: Offset(-0.5, -0.6),
  inactive: 0.55,
  lift: AuraPaperLift(card: 1, selected: 1.4, chip: 0.8, datum: 0.6, strip: 0.5, sleeve: 0.3, printed: 0.06),
);

AuraThemeData _theme(Brightness brightness, [AuraPalette palette = auraDefaultPalette]) =>
    AuraThemeData.compose(brightness: brightness, palette: palette);

/// A painter on a canvas that records every call.
(AuraPaperPainter, TestRecordingCanvas) _recording([Brightness brightness = Brightness.light]) {
  final TestRecordingCanvas canvas = TestRecordingCanvas();
  return (AuraPaperPainter.of(canvas, _theme(brightness)), canvas);
}

/// The paths drawn, with their paints, in order.
List<(Path, Paint)> _drawn(TestRecordingCanvas canvas) => <(Path, Paint)>[
  for (final RecordedInvocation call in canvas.invocations)
    if (call.invocation.memberName == #drawPath)
      (call.invocation.positionalArguments[0] as Path, call.invocation.positionalArguments[1] as Paint),
];

int _clips(TestRecordingCanvas canvas) =>
    canvas.invocations.where((RecordedInvocation call) => call.invocation.memberName == #clipPath).length;

// Paths and paints keep 32-bit floats.
Matcher _near(Offset o) => within<Offset>(distance: 1e-5, from: o);

const Color _blue = Color(0xFF334DC7);

void main() {
  goldens('paper', () => const _Sheet(), size: const Size(860, 680));

  group('the numbers the spec states', () {
    test('the token geometry is the spec\'s', () {
      final AuraPaperGeometry g = const AuraShadows().paper;
      expect(
        (g.copies, g.copyX, g.copyY, g.spread, g.rim, g.inactive),
        (3, 0.45, 0.75, 0.9, const Offset(-0.5, -0.6), 0.55),
      );
      final AuraPaperLift l = g.lift;
      expect(
        (l.card, l.datum, l.selected, l.chip, l.strip, l.sleeve, l.printed),
        (1.0, 0.6, 1.4, 0.8, 0.5, 0.3, 0.06),
      );
    });

    test('each copy shifts by (0.45 k i, 0.75 k i) and grows by 0.9 k i, as the ladder table states', () {
      // radii-elevation-surfaces.md > Lift ladder: copy 1 / 2 / 3, (dx, dy) + stroke growth.
      final Map<double, List<(double, double, double)>> table = <double, List<(double, double, double)>>{
        1: <(double, double, double)>[(0.45, 0.75, 0.9), (0.9, 1.5, 1.8), (1.35, 2.25, 2.7)],
        1.4: <(double, double, double)>[(0.63, 1.05, 1.26), (1.26, 2.1, 2.52), (1.89, 3.15, 3.78)],
        0.8: <(double, double, double)>[(0.36, 0.6, 0.72), (0.72, 1.2, 1.44), (1.08, 1.8, 2.16)],
        0.6: <(double, double, double)>[(0.27, 0.45, 0.54), (0.54, 0.9, 1.08), (0.81, 1.35, 1.62)],
        0.5: <(double, double, double)>[(0.225, 0.375, 0.45), (0.45, 0.75, 0.9), (0.675, 1.125, 1.35)],
        0.3: <(double, double, double)>[(0.135, 0.225, 0.27), (0.27, 0.45, 0.54), (0.405, 0.675, 0.81)],
        0.06: <(double, double, double)>[(0.027, 0.045, 0.054), (0.054, 0.09, 0.108), (0.081, 0.135, 0.162)],
      };
      for (final MapEntry<double, List<(double, double, double)>> row in table.entries) {
        final double k = row.key;
        for (int i = 1; i <= 3; i++) {
          final (double dx, double dy, double grow) = row.value[i - 1];
          expect(
            _g.offset(k, i),
            within<Offset>(distance: 1e-9, from: Offset(dx, dy)),
            reason: 'k $k, copy $i',
          );
          final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
          paper.shadowOf(Path()..addRect(const Rect.fromLTWH(0, 0, 10, 10)), k);
          final Paint ring = _drawn(canvas)[2 * i - 1].$2;
          expect(ring.strokeWidth, closeTo(grow, 1e-5), reason: 'k $k, copy $i growth');
        }
      }
    });

    test('reach: 0.5 at the start, 0.6 above, and at chip 2.16 and 2.88', () {
      final EdgeInsets chip = _g.reach(_g.lift.chip);
      expect(chip.left, 0.5);
      expect(chip.top, 0.6);
      expect(chip.right, closeTo(2.16, 1e-9));
      expect(chip.bottom, closeTo(2.88, 1e-9));
      final EdgeInsets card = _g.reach(_g.lift.card);
      expect(card.right, closeTo(2.7, 1e-9));
      expect(card.bottom, closeTo(3.6, 1e-9));
      expect(_g.reach(0), const EdgeInsets.fromLTRB(0.5, 0.6, 0, 0));
    });

    for (final Brightness brightness in Brightness.values) {
      testWidgets('a lifted sheet paints out to its reach and no further, ${brightness.name}', (
        WidgetTester tester,
      ) async {
        // Four times up, so a tenth of a pixel of reach is visible.
        const double scale = 4;
        final double k = _g.lift.selected;
        final AuraPartRegistry parts = AuraPartRegistry();
        addTearDown(parts.dispose);
        await pumpAura(
          tester,
          AuraPartScope(
            only: const <String>{'shadow', 'rim'},
            registry: parts,
            child: Transform.scale(
              scale: scale,
              child: const SizedBox.square(dimension: 40, child: AuraPaperSheet(color: _blue, k: 1.4)),
            ),
          ),
          brightness: brightness,
        );
        final Rect face = parts.rectOf('face')!;
        final Rect painted = (await _inkBounds(tester, _theme(brightness).colors.surfaces.paper))!;
        final EdgeInsets reach = _g.reach(k) * scale;
        final bool night = brightness == Brightness.dark;
        // Antialiasing may leave the faintest edge pixel at the ground's colour: one pixel of slack.
        expect(face.left - painted.left, closeTo(night ? reach.left : 0, 1));
        expect(face.top - painted.top, closeTo(night ? reach.top : -0.3 * k * scale, 1));
        expect(painted.right - face.right, closeTo(reach.right, 1));
        expect(painted.bottom - face.bottom, closeTo(reach.bottom, 1));
      });
    }
  });

  group('sheet', () {
    final Path square = Path()..addRect(const Rect.fromLTWH(10, 10, 20, 20));

    test('by day: three copies, each with its grown ring kept outside it, then the face', () {
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
      paper.sheet(square, _blue, 1);
      final List<(Path, Paint)> drawn = _drawn(canvas);
      expect(drawn, hasLength(7));
      expect(_clips(canvas), 3);
      final Color shadow = _theme(Brightness.light).colors.charts.paper.shadow;
      for (int i = 1; i <= 3; i++) {
        final (Path copy, Paint fill) = drawn[2 * i - 2];
        expect(copy.getBounds().topLeft, _near(const Offset(10, 10) + _g.offset(1, i)));
        expect(fill.color, isSameColorAs(shadow));
        expect(fill.style, PaintingStyle.fill);
        final Paint ring = drawn[2 * i - 1].$2;
        expect((ring.style, ring.strokeJoin), (PaintingStyle.stroke, StrokeJoin.round));
        expect(ring.color, isSameColorAs(shadow));
      }
      expect(drawn.last.$2.color, isSameColorAs(_blue));
      expect(drawn.last.$1.getBounds(), const Rect.fromLTWH(10, 10, 20, 20));
    });

    test('at night: the rim, shifted up and to the left, under the face', () {
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording(Brightness.dark);
      paper.sheet(square, _blue, 1);
      final List<(Path, Paint)> drawn = _drawn(canvas);
      expect(drawn, hasLength(8));
      final (Path rim, Paint light) = drawn[6];
      expect(light.color, isSameColorAs(_theme(Brightness.dark).colors.charts.paper.rim));
      expect(rim.getBounds().topLeft, _near(const Offset(9.5, 9.4)));
      expect(drawn.last.$2.color, isSameColorAs(_blue));
    });

    test('opacity fades the face and the shadow together; at 0 nothing is drawn', () {
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
      paper.sheet(square, _blue, 1, opacity: 0.55);
      final List<(Path, Paint)> drawn = _drawn(canvas);
      final Color shadow = _theme(Brightness.light).colors.charts.paper.shadow;
      expect(drawn.first.$2.color.a, closeTo(shadow.a * 0.55, 1e-6));
      expect(drawn.last.$2.color.a, closeTo(0.55, 1e-6));

      final (AuraPaperPainter none, TestRecordingCanvas empty) = _recording(Brightness.dark);
      none.sheet(square, _blue, 1, opacity: 0);
      none.strip(square, _blue, 4, 1, opacity: 0);
      none.liftOf(square, 1, opacity: 0);
      expect(empty.invocations, isEmpty);
    });

    test('no lift: the face alone', () {
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording(Brightness.dark);
      paper.sheet(square, _blue, 0);
      expect(_drawn(canvas), hasLength(1));
      expect(_clips(canvas), 0);
    });

    test('holes stay holes: the face fills even-odd, and the caller\'s path is left alone', () {
      final Path holed = Path()
        ..addRect(const Rect.fromLTWH(0, 0, 40, 40))
        ..addRect(const Rect.fromLTWH(10, 10, 20, 20));
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
      paper.sheet(holed, _blue, 0.6);
      expect(holed.fillType, PathFillType.nonZero);
      for (final (Path path, Paint paint) in _drawn(canvas)) {
        if (paint.style == PaintingStyle.fill) expect(path.fillType, PathFillType.evenOdd);
      }
      final Path face = _drawn(canvas).last.$1;
      expect(face.contains(const Offset(5, 5)), isTrue);
      expect(face.contains(const Offset(20, 20)), isFalse);
    });

    test('liftOf: shadow and rim, no face; shadowOf: no rim even at night', () {
      final (AuraPaperPainter lift, TestRecordingCanvas a) = _recording(Brightness.dark);
      lift.liftOf(square, 1);
      expect(_drawn(a), hasLength(7));
      expect(_drawn(a).last.$2.color, isSameColorAs(_theme(Brightness.dark).colors.charts.paper.rim));

      final (AuraPaperPainter shadow, TestRecordingCanvas b) = _recording(Brightness.dark);
      shadow.shadowOf(square, 1);
      expect(_drawn(b), hasLength(6));
    });
  });

  group('strip', () {
    final Path line = Path()
      ..moveTo(0, 0)
      ..lineTo(100, 0);

    test('three widened copies, round-capped, then the band', () {
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
      paper.strip(line, _blue, 4, 0.5);
      final List<(Path, Paint)> drawn = _drawn(canvas);
      expect(drawn, hasLength(4));
      expect(_clips(canvas), 0, reason: 'a strip never overlaps itself');
      for (int i = 1; i <= 3; i++) {
        final (Path copy, Paint paint) = drawn[i - 1];
        expect(paint.strokeWidth, closeTo(4 + 0.9 * 0.5 * i, 1e-5));
        expect((paint.strokeCap, paint.strokeJoin), (StrokeCap.round, StrokeJoin.round));
        expect(copy.getBounds().topLeft, _near(_g.offset(0.5, i)));
      }
      expect(drawn.last.$2.strokeWidth, 4.0);
      expect(drawn.last.$2.color, isSameColorAs(_blue));
    });

    test('at night a rim band under it; with no width, nothing', () {
      final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording(Brightness.dark);
      paper.strip(line, _blue, 4, 0.5);
      expect(_drawn(canvas), hasLength(5));
      expect(_drawn(canvas)[3].$2.strokeWidth, 4);
      paper.strip(line, _blue, 0, 0.5);
      expect(_drawn(canvas), hasLength(5));
    });
  });

  group('helpers', () {
    double perimeter(Path path) =>
        path.computeMetrics().fold(0, (double sum, ui.PathMetric contour) => sum + contour.length);

    // Curve lengths are measured in chords, so a shape is compared with one of known radius.
    double rounded(Rect rect, double radius) =>
        perimeter(Path()..addRRect(RRect.fromRectAndRadius(rect, Radius.circular(radius))));

    test('auraPaperRRect caps the radius at half the shorter side', () {
      const Rect bar = Rect.fromLTWH(0, 0, 40, 10);
      expect(perimeter(auraPaperRRect(bar, 999)), closeTo(rounded(bar, 5), 1e-3));
      expect(perimeter(auraPaperRRect(bar, 999)), isNot(closeTo(rounded(bar, 4.5), 1e-3)));
      const Rect tile = Rect.fromLTWH(0, 0, 40, 40);
      expect(perimeter(auraPaperRRect(tile, 6)), closeTo(rounded(tile, 6), 1e-3));
    });

    test('auraPaperRRectFrom keeps each corner and scales radii that do not fit', () {
      final Path corner = auraPaperRRectFrom(
        RRect.fromRectAndCorners(const Rect.fromLTWH(0, 0, 40, 40), topLeft: const Radius.circular(16)),
      );
      expect(corner.contains(const Offset(1, 1)), isFalse);
      expect(corner.contains(const Offset(39, 1)), isTrue);
      const Rect bar = Rect.fromLTWH(0, 0, 40, 10);
      final Path pill = auraPaperRRectFrom(RRect.fromRectAndRadius(bar, const Radius.circular(999)));
      expect(perimeter(pill), closeTo(rounded(bar, 5), 1e-3));
    });

    group('auraPaperArc', () {
      const Offset c = Offset(100, 100);
      Offset at(double r, double a) => c + Offset.fromDirection(a, r);
      Offset firstPoint(Path path) => path.computeMetrics().first.getTangentForOffset(0)!.position;

      test('no sweep: empty', () {
        expect(auraPaperArc(c, 50, 80, 0, 0, 6).computeMetrics(), isEmpty);
        expect(auraPaperArc(c, 50, 80, 0, -1, 6).computeMetrics(), isEmpty);
      });

      test('a full turn: a ring, filled even-odd', () {
        final Path ring = auraPaperArc(c, 50, 80, 0, 2 * math.pi, 6);
        expect(ring.fillType, PathFillType.evenOdd);
        expect(ring.contains(c), isFalse);
        expect(ring.contains(at(65, 1)), isTrue);
        expect(ring.contains(at(85, 1)), isFalse);
      });

      test('clockwise from three o\'clock', () {
        final Path quarter = auraPaperArc(c, 50, 80, 0, math.pi / 2, 0);
        expect(quarter.contains(at(65, math.pi / 4)), isTrue, reason: 'below and to the right');
        expect(quarter.contains(at(65, -math.pi / 4)), isFalse);
        expect(firstPoint(quarter), _near(at(80, 0)), reason: 'no fillet: sharp corners');
      });

      test('the fillet is capped by half the ring\'s width and by half the inner arc', () {
        // Half the width (15) is the smaller.
        expect(firstPoint(auraPaperArc(c, 50, 80, 0, math.pi / 2, 99)), _near(at(65, 0)));
        // Half the inner arc (0.2 x 50 / 2 = 5) is the smaller.
        expect(firstPoint(auraPaperArc(c, 50, 80, 0, 0.2, 99)), _near(at(75, 0)));
        // The fillet itself is the smaller.
        final Path soft = auraPaperArc(c, 50, 80, 0, math.pi / 2, 6);
        expect(firstPoint(soft), _near(at(74, 0)));
        expect(soft.contains(at(79.5, 0.002)), isFalse, reason: 'the outer corner is rounded off');
        expect(soft.contains(at(65, math.pi / 4)), isTrue);
      });

      test('no inner radius: a slice of a pie, with sharp corners', () {
        final Path slice = auraPaperArc(c, 0, 80, 0, math.pi / 2, 6);
        expect(firstPoint(slice), _near(at(80, 0)));
        expect(slice.contains(at(4, math.pi / 4)), isTrue);
      });
    });

    group('auraPaperDashes', () {
      final Path line = Path()
        ..moveTo(0, 0)
        ..lineTo(100, 0);

      test('one strip per dash, inset by half the width at each end', () {
        final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
        auraPaperDashes(paper, line, _blue, 4, 10, 10, 0);
        final List<(Path, Paint)> drawn = _drawn(canvas);
        expect(drawn, hasLength(5));
        for (int i = 0; i < 5; i++) {
          expect(drawn[i].$1.getBounds(), Rect.fromLTRB(i * 20 + 2.0, 0, i * 20 + 8.0, 0));
          expect((drawn[i].$2.strokeWidth, drawn[i].$2.strokeCap), (4.0, StrokeCap.round));
        }
      });

      test('each dash is a lifted strip of its own, and every contour starts with a dash', () {
        final Path two = Path()
          ..moveTo(0, 0)
          ..lineTo(30, 0)
          ..moveTo(0, 20)
          ..lineTo(30, 20);
        final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
        auraPaperDashes(paper, two, _blue, 4, 10, 10, 0.5);
        // Two dashes per contour, each three copies and a band.
        expect(_drawn(canvas), hasLength(2 * 2 * 4));
        expect(_drawn(canvas)[3].$1.getBounds().topLeft, const Offset(2, 0));
        expect(_drawn(canvas)[11].$1.getBounds().topLeft, const Offset(2, 20));
      });

      test('a dash no longer than its caps is a round dot at its middle', () {
        final (AuraPaperPainter paper, TestRecordingCanvas canvas) = _recording();
        auraPaperDashes(paper, line, _blue, 4, 3, 7, 0);
        final List<(Path, Paint)> drawn = _drawn(canvas);
        expect(drawn, hasLength(10));
        expect(drawn.first.$1.getBounds(), Rect.fromCircle(center: const Offset(1.5, 0), radius: 2));
        expect(drawn.first.$2.style, PaintingStyle.fill);
      });
    });
  });

  test('each card role is its paper card colour, the same by day and by night', () {
    const Map<PaperCardRole, (int, int)> table = <PaperCardRole, (int, int)>{
      PaperCardRole.white: (0xFFF8F9FB, 0xFFF7F7F7),
      PaperCardRole.pale: (0xFFF0F2F6, 0xFFF0F0F0),
      PaperCardRole.ink: (0xFF121524, 0xFF000000),
      PaperCardRole.slate: (0xFF494F60, 0xFF404040),
      PaperCardRole.accent: (0xFF334DC7, 0xFF334DC7),
      PaperCardRole.kraft: (0xFF92A0E0, 0xFF919FDE),
      PaperCardRole.positive: (0xFF026035, 0xFF026035),
      PaperCardRole.positiveSoft: (0xFFDFF6EB, 0xFFDFF6EB),
      PaperCardRole.negative: (0xFF820500, 0xFF820500),
      PaperCardRole.series3: (0xFF006E7C, 0xFF006E7C),
      PaperCardRole.series4: (0xFFA18558, 0xFFA18558),
      PaperCardRole.series5: (0xFF6848A8, 0xFF6848A8),
    };
    expect(table.keys, PaperCardRole.values);
    for (final Brightness brightness in Brightness.values) {
      for (final MapEntry<PaperCardRole, (int, int)> row in table.entries) {
        expect(row.key.resolve(_theme(brightness).colors.paperCards), Color(row.value.$1));
        expect(row.key.resolve(_theme(brightness, AuraPalette.black).colors.paperCards), Color(row.value.$2));
      }
    }
  });

  group('AuraPaperSheet', () {
    testWidgets('paints nothing when it has no size', (WidgetTester tester) async {
      await pumpAura(
        tester,
        const SizedBox(width: 0, height: 40, child: AuraPaperSheet(color: _blue, k: 1)),
        brightness: Brightness.dark,
      );
      expect(find.byType(AuraPaperSheet), paintsNothing);
    });

    testWidgets('its corners follow the reading direction', (WidgetTester tester) async {
      await pumpAura(
        tester,
        const SizedBox.square(
          dimension: 40,
          child: AuraPaperSheet(
            color: _blue,
            k: 0,
            borderRadius: BorderRadiusDirectional.only(topStart: Radius.circular(16)),
          ),
        ),
        direction: TextDirection.rtl,
      );
      expect(
        find.byType(AuraPaperSheet),
        paints..path(
          color: _blue,
          includes: <Offset>[const Offset(1, 1)],
          excludes: <Offset>[const Offset(39, 1)],
        ),
      );
    });

    testWidgets('shadow, night rim and face are its parts, back to front, the size of its box', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await pumpAura(
        tester,
        AuraPartScope(
          registry: parts,
          child: const SizedBox(width: 48, height: 24, child: AuraPaperSheet(color: _blue, k: 1)),
        ),
      );
      await tester.pump();
      expect(parts.ids, <String>['shadow', 'rim', 'face']);
      for (final String id in parts.ids) {
        expect(parts.rectOf(id)!.size, const Size(48, 24), reason: id);
      }
    });
  });
}

/// The box round every pixel of the surface that is not [ground].
Future<Rect?> _inkBounds(WidgetTester tester, Color ground) async {
  final ByteData bytes = (await tester.runAsync<ByteData?>(() async {
    final ui.Image image = await captureImage(tester.element(surface));
    final ByteData? data = await image.toByteData();
    image.dispose();
    return data;
  }))!;
  final int width = sheetSize.width.toInt(), height = sheetSize.height.toInt();
  final int r = (ground.r * 255).round(), g = (ground.g * 255).round(), b = (ground.b * 255).round();
  int? left, top, right, bottom;
  for (int y = 0; y < height; y++) {
    for (int x = 0; x < width; x++) {
      final int o = (y * width + x) * 4;
      if (bytes.getUint8(o) == r && bytes.getUint8(o + 1) == g && bytes.getUint8(o + 2) == b) continue;
      left = left == null ? x : math.min(left, x);
      right = right == null ? x + 1 : math.max(right, x + 1);
      top ??= y;
      bottom = y + 1;
    }
  }
  if (left == null) return null;
  return Rect.fromLTRB(left.toDouble(), top!.toDouble(), right!.toDouble(), bottom!.toDouble());
}

// ---------------------------------------------------------------------------------------------
// The golden sheet: every variant the specimen shows, at rest and chosen.

class _Sheet extends StatelessWidget {
  const _Sheet();

  @override
  Widget build(BuildContext context) => sheet(<List<Widget>>[
    <Widget>[const _Bars(), const _Bars(chosen: 3)],
    <Widget>[const _Ladder(), const _Cards()],
    <Widget>[const _Donut(), const _Line(), const _CutOut()],
    <Widget>[
      const _Callout(),
      const Directionality(textDirection: TextDirection.rtl, child: _Callout(start: true)),
      const _Dots(),
    ],
  ]);
}

class _Bars extends StatelessWidget {
  const _Bars({this.chosen});

  final int? chosen;

  static const List<double?> _week = <double?>[6, 8, 4.5, 9, 7, null, 3.5];

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperGeometry paper = aura.shadows.paper;
    final BorderRadius corners = BorderRadius.circular(aura.radii.xs);
    final Color series = aura.colors.charts.emphasis.primary;
    final Color empty = Color.lerp(
      aura.colors.surfaces.surface,
      series,
      aura.colors.charts.paper.emptyShade,
    )!;
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 12,
      children: <Widget>[
        for (int i = 0; i < _week.length; i++)
          SizedBox(
            width: 24,
            height: 100,
            child: Stack(
              alignment: Alignment.bottomCenter,
              children: <Widget>[
                Positioned.fill(
                  child: AuraPaperSheet(
                    color: aura.colors.surfaces.surface2,
                    k: paper.lift.printed,
                    borderRadius: corners,
                  ),
                ),
                SizedBox(
                  width: 24,
                  height: _week[i] == null ? 12 : _week[i]! * 10,
                  child: AuraPaperSheet(
                    color: _week[i] == null ? empty : series,
                    k: _week[i] == null
                        ? paper.lift.printed
                        : (i == chosen ? paper.lift.selected : paper.lift.datum),
                    opacity: chosen != null && i != chosen ? paper.inactive : 1,
                    borderRadius: corners,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _Ladder extends StatelessWidget {
  const _Ladder();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperLift l = aura.shadows.paper.lift;
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 20,
      children: <Widget>[
        for (final double k in <double>[l.printed, l.sleeve, l.strip, l.datum, l.chip, l.card, l.selected])
          SizedBox.square(
            dimension: 40,
            child: AuraPaperSheet(
              color: aura.colors.paperCards.kraft,
              k: k,
              borderRadius: BorderRadius.circular(aura.radii.sm),
            ),
          ),
      ],
    );
  }
}

class _Cards extends StatelessWidget {
  const _Cards();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    Widget card(PaperCardRole role) => SizedBox.square(
      dimension: 24,
      child: AuraPaperSheet(
        color: role.resolve(aura.colors.paperCards),
        k: aura.shadows.paper.lift.chip,
        borderRadius: BorderRadius.circular(aura.radii.xs),
      ),
    );
    return Column(
      mainAxisSize: MainAxisSize.min,
      spacing: 10,
      children: <Widget>[
        for (int row = 0; row < 2; row++)
          Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 10,
            children: <Widget>[for (int i = row * 6; i < row * 6 + 6; i++) card(PaperCardRole.values[i])],
          ),
      ],
    );
  }
}

/// Draws with the theme's paper painter on a box of [size].
class _Painted extends StatelessWidget {
  const _Painted(this.size, this.draw);

  final Size size;
  final void Function(AuraPaperPainter paper, AuraThemeData aura) draw;

  @override
  Widget build(BuildContext context) => CustomPaint(size: size, painter: _Draw(context.aura, draw));
}

class _Draw extends CustomPainter {
  const _Draw(this.aura, this.draw);

  final AuraThemeData aura;
  final void Function(AuraPaperPainter paper, AuraThemeData aura) draw;

  @override
  void paint(Canvas canvas, Size size) => draw(AuraPaperPainter.of(canvas, aura), aura);

  @override
  bool shouldRepaint(_Draw old) => true;
}

class _Donut extends StatelessWidget {
  const _Donut();

  @override
  Widget build(BuildContext context) =>
      _Painted(const Size(176, 176), (AuraPaperPainter paper, AuraThemeData aura) {
        const List<double> shares = <double>[34, 26, 18, 13, 9];
        const Offset c = Offset(86, 86);
        final AuraPaperGeometry g = aura.shadows.paper;
        double from = -math.pi / 2;
        const double seam = 4 / 69;
        for (int i = 0; i < shares.length; i++) {
          final double sweep = shares[i] / 100 * 2 * math.pi;
          paper.sheet(
            auraPaperArc(c, 54, 84, from + seam / 2, sweep - seam, aura.radii.xs),
            aura.colors.charts.categorical.values[i],
            i == 1 ? g.lift.selected : g.lift.datum,
            opacity: i == 1 ? 1 : g.inactive,
          );
          from += sweep;
        }
      });
}

class _Line extends StatelessWidget {
  const _Line();

  @override
  Widget build(BuildContext context) => _Painted(const Size(240, 120), (
    AuraPaperPainter paper,
    AuraThemeData aura,
  ) {
    final AuraPaperLift l = aura.shadows.paper.lift;
    final Color series = aura.colors.charts.emphasis.primary;
    final Path grid = Path();
    for (int row = 0; row < 4; row++) {
      grid
        ..moveTo(8, 8 + row * 34.0)
        ..lineTo(232, 8 + row * 34.0);
    }
    paper.strip(grid, aura.colors.hairlines.line, 2, l.printed);
    auraPaperDashes(
      paper,
      Path()
        ..moveTo(160, 40)
        ..lineTo(196, 30)
        ..lineTo(232, 14),
      series,
      3,
      9,
      6,
      l.strip,
    );
    paper.strip(
      Path()
        ..moveTo(8, 100)
        ..cubicTo(28, 100, 28, 80, 48, 80)
        ..cubicTo(68, 80, 68, 90, 88, 90)
        ..cubicTo(108, 90, 108, 60, 128, 60)
        ..cubicTo(144, 60, 144, 40, 160, 40),
      series,
      3,
      l.strip,
    );
    paper.sheet(Path()..addOval(Rect.fromCircle(center: const Offset(160, 40), radius: 6)), series, l.chip);
  });
}

class _CutOut extends StatelessWidget {
  const _CutOut();

  @override
  Widget build(BuildContext context) =>
      _Painted(const Size(192, 140), (AuraPaperPainter paper, AuraThemeData aura) {
        final AuraPaperLift l = aura.shadows.paper.lift;
        final AuraPaperCardsColors cards = aura.colors.paperCards;
        paper.sheet(auraPaperRRect(const Rect.fromLTWH(60, 36, 124, 96), aura.radii.md), cards.pale, l.datum);
        final Path front = auraPaperRRect(const Rect.fromLTWH(4, 4, 160, 104), aura.radii.md);
        final List<Offset> holes = <Offset>[
          for (int row = 0; row < 2; row++)
            for (int column = 0; column < 4; column++) Offset(32 + column * 34.0, 38 + row * 36.0),
        ];
        for (final Offset hole in holes) {
          front.addOval(Rect.fromCircle(center: hole, radius: 10));
        }
        paper.sheet(front, cards.accent, l.card);
        paper.sheet(Path()..addOval(Rect.fromCircle(center: holes[4], radius: 6)), cards.white, l.chip);
      });
}

class _Callout extends StatelessWidget {
  const _Callout({this.start = false});

  /// Only the top-start corner rounded, to show which corner that is.
  final bool start;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Radius r = Radius.circular(aura.radii.sm);
    return AuraPaperSheet(
      color: aura.colors.paperCards.ink,
      k: aura.shadows.paper.lift.card,
      borderRadius: start ? BorderRadiusDirectional.only(topStart: r * 2) : BorderRadius.all(r),
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 4),
        child: Text(
          start ? 'Down 3% on last week' : 'Up 12% on last week',
          style: aura.typography.labelSmall(color: aura.colors.onInverse.inkPrimary),
        ),
      ),
    );
  }
}

/// Dots: dashes shorter than their own caps, and a progress track with its fill.
class _Dots extends StatelessWidget {
  const _Dots();

  @override
  Widget build(BuildContext context) =>
      _Painted(const Size(200, 48), (AuraPaperPainter paper, AuraThemeData aura) {
        final AuraPaperLift l = aura.shadows.paper.lift;
        auraPaperDashes(
          paper,
          Path()
            ..moveTo(6, 8)
            ..lineTo(196, 8),
          aura.colors.charts.categorical.series2,
          6,
          4,
          8,
          l.chip,
        );
        paper.sheet(
          auraPaperRRect(const Rect.fromLTWH(4, 28, 192, 10), 999),
          aura.colors.surfaces.surface2,
          l.printed,
        );
        paper.strip(
          Path()
            ..moveTo(9, 33)
            ..lineTo(120, 33),
          aura.colors.charts.categorical.series1,
          10,
          l.strip,
        );
      });
}
