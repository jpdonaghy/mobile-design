import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/scheduler.dart';

import 'support/aura_tester.dart';

/// The specimen's four forms, folded to [factor] (packages/aura_gallery/lib/specimens/pinned_host.dart).
class _Demo extends StatelessWidget {
  const _Demo(this.variant, this.factor);

  final String variant;
  final double factor;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final type = aura.typography;
    Widget cell(Widget child) => DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(color: colors.hairlines.lineStrong),
        borderRadius: BorderRadius.circular(aura.radii.md),
      ),
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: spacing.s3, vertical: spacing.s2),
        child: child,
      ),
    );
    final Widget day = Text('Tue 4', style: type.label(color: colors.ink.primary));
    return switch (variant) {
      'narrows' => cell(
        Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            day,
            AuraFold(
              factor: factor,
              foldsWidth: true,
              child: Text('9:00 to 17:30', style: type.bodySmall(color: colors.ink.secondary)),
            ),
          ],
        ),
      ),
      'across' => cell(
        Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            day,
            AuraFold(
              factor: factor,
              axis: Axis.horizontal,
              child: Padding(
                padding: EdgeInsetsDirectional.only(start: spacing.s2),
                child: Text('7.5 h', style: type.label(color: colors.ink.secondary)),
              ),
            ),
          ],
        ),
      ),
      _ => AuraFold(
        factor: factor,
        anchorEnd: variant == 'from-end',
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: colors.surfaces.surface,
            border: Border.all(color: colors.hairlines.line),
            borderRadius: BorderRadius.circular(aura.radii.lg),
          ),
          child: Padding(
            padding: EdgeInsets.all(spacing.padCard),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: spacing.s1,
              children: <Widget>[
                Text('This week', style: type.kicker(color: colors.ink.secondary)),
                Text('38 hours planned', style: type.title(color: colors.ink.primary)),
                Text('Two days off, Saturday and Sunday', style: type.bodySmall(color: colors.ink.secondary)),
              ],
            ),
          ),
        ),
      ),
    };
  }
}

Widget _rtl(Widget child) => Directionality(textDirection: TextDirection.rtl, child: child);

const Key _child = Key('child');

/// A 200 x 100 child, folded.
Widget _fold(double factor, {Axis axis = Axis.vertical, bool anchorEnd = false, bool foldsWidth = false}) =>
    AuraFold(
      factor: factor,
      axis: axis,
      anchorEnd: anchorEnd,
      foldsWidth: foldsWidth,
      child: const ColoredBox(
        key: _child,
        color: Color(0xFF3366FF),
        child: SizedBox(width: 200, height: 100),
      ),
    );

/// The fold's size and where its child sits relative to it.
(Size, Offset) _geometry(WidgetTester tester) {
  final Rect fold = tester.getRect(find.byType(AuraFold));
  return (fold.size, tester.getTopLeft(find.byKey(_child)) - fold.topLeft);
}

class _Host implements AuraPinnedHost {
  _Host(this.controller);

  @override
  final ScrollController controller;

  @override
  void reportExtents(double open, double compact) {}

  @override
  void attachStepper(AuraPinnedStepper stepper) {}

  @override
  void detachStepper(AuraPinnedStepper stepper) {}

  @override
  void selectionChanged() {}
}

void main() {
  goldens('pinned_host', () {
    // One row per form: open, half, a quarter or folded away, and half in right to left.
    return sheet(<List<Widget>>[
      for (final String v in <String>['fold', 'from-end'])
        <Widget>[
          for (final double f in <double>[1, 0.5, 0.25]) _Demo(v, f),
        ],
      for (final String v in <String>['narrows', 'across'])
        <Widget>[
          for (final double f in <double>[1, 0.5, 0]) _Demo(v, f),
          _rtl(_Demo(v, 0.5)),
        ],
    ]);
  }, size: const Size(980, 520));

  group('AuraFold geometry', () {
    testWidgets('vertical keeps the top: full width, factor of the height', (WidgetTester tester) async {
      await pumpAura(tester, _fold(0.25));
      expect(_geometry(tester), (const Size(200, 25), Offset.zero));
    });

    testWidgets('anchorEnd keeps the bottom', (WidgetTester tester) async {
      await pumpAura(tester, _fold(0.25, anchorEnd: true));
      expect(_geometry(tester), (const Size(200, 25), const Offset(0, -75)));
    });

    testWidgets('foldsWidth also narrows, keeping the reading start', (WidgetTester tester) async {
      await pumpAura(tester, _fold(0.25, foldsWidth: true));
      expect(_geometry(tester), (const Size(50, 25), Offset.zero));
      await pumpAura(tester, _fold(0.25, foldsWidth: true), direction: TextDirection.rtl);
      expect(_geometry(tester), (const Size(50, 25), const Offset(-150, 0)));
    });

    testWidgets('horizontal keeps the start, or the end with anchorEnd, in both directions', (
      WidgetTester tester,
    ) async {
      for (final (TextDirection direction, bool anchorEnd, double dx) in <(TextDirection, bool, double)>[
        (TextDirection.ltr, false, 0),
        (TextDirection.ltr, true, -150),
        (TextDirection.rtl, false, -150),
        (TextDirection.rtl, true, 0),
      ]) {
        await pumpAura(
          tester,
          _fold(0.25, axis: Axis.horizontal, anchorEnd: anchorEnd),
          direction: direction,
        );
        expect(_geometry(tester), (
          const Size(50, 100),
          Offset(dx, 0),
        ), reason: '$direction, anchorEnd $anchorEnd');
      }
    });

    testWidgets('the factor is clamped to 0..1', (WidgetTester tester) async {
      await pumpAura(tester, _fold(-0.5));
      expect(_geometry(tester).$1, const Size(200, 0));
      await pumpAura(tester, _fold(1.5));
      expect(_geometry(tester).$1, const Size(200, 100));
    });

    testWidgets('dry layout agrees with layout', (WidgetTester tester) async {
      for (final Widget fold in <Widget>[
        _fold(0.4),
        _fold(0.4, foldsWidth: true),
        _fold(0.4, axis: Axis.horizontal),
      ]) {
        await pumpAura(tester, fold);
        final RenderBox box = tester.renderObject(find.byType(AuraFold));
        expect(box.getDryLayout(box.constraints), box.size);
      }
    });

    testWidgets('the child never re-wraps while it folds', (WidgetTester tester) async {
      const String text = 'Nine to half past five';
      Future<Size> line(Widget Function(Widget text) place, double factor) async {
        await pumpAura(tester, place(AuraFold(factor: factor, foldsWidth: true, child: const Text(text))));
        return tester.renderObject<RenderParagraph>(find.text(text)).size;
      }

      Widget column(Widget fold) => Column(mainAxisSize: MainAxisSize.min, children: <Widget>[fold]);
      final Size natural = await line(column, 1);
      expect(await line(column, 0.3), natural, reason: 'a narrowing fold keeps the line whole');
      // A cell sized by its folded lines gives the fold its own folded width.
      Widget fitted(Widget fold) => column(SizedBox(width: natural.width * 0.3, child: fold));
      expect(await line(fitted, 0.3), natural, reason: 'in a parent as wide as the fold, too');

      await pumpAura(
        tester,
        const SizedBox(
          width: 40,
          child: AuraFold(factor: 0.2, axis: Axis.horizontal, child: Text(text)),
        ),
      );
      expect(
        tester.renderObject<RenderParagraph>(find.text(text)).size,
        natural,
        reason: 'one line, at any width',
      );
    });
  });

  group('AuraFold intrinsics scale with the factor', () {
    testWidgets('a fold in an equal-height row shrinks the row', (WidgetTester tester) async {
      const Key neighbour = Key('neighbour');
      await pumpAura(
        tester,
        IntrinsicHeight(
          child: Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              _fold(0.5),
              const SizedBox(key: neighbour, width: 20),
            ],
          ),
        ),
      );
      expect(tester.getSize(find.byKey(neighbour)).height, 50);
    });

    testWidgets('widths by the width factor; a narrowed text is asked at its unfolded width', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, _fold(0.5, foldsWidth: true));
      RenderBox box = tester.renderObject(find.byType(AuraFold));
      expect(box.getMaxIntrinsicWidth(double.infinity), 100);
      expect(box.getMinIntrinsicHeight(100), 50);

      await pumpAura(tester, _fold(0.5));
      box = tester.renderObject(find.byType(AuraFold));
      expect(box.getMaxIntrinsicWidth(double.infinity), 200, reason: 'a plain vertical fold keeps its width');

      await pumpAura(tester, _fold(0.5, axis: Axis.horizontal));
      box = tester.renderObject(find.byType(AuraFold));
      expect(box.getMinIntrinsicWidth(double.infinity), 100);
      expect(box.getMaxIntrinsicHeight(100), 100);

      const String text = 'Nine to half past five';
      await pumpAura(
        tester,
        const Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[AuraFold(factor: 0.5, foldsWidth: true, child: Text(text))],
        ),
      );
      box = tester.renderObject(find.byType(AuraFold));
      expect(box.getMaxIntrinsicHeight(box.size.width), box.size.height, reason: 'never two lines');
    });
  });

  group('AuraFold paint and hits', () {
    testWidgets('folded: clipped to its size; open: unclipped; closed: nothing', (WidgetTester tester) async {
      await pumpAura(tester, _fold(0.5, anchorEnd: true));
      final RenderObject fold = tester.renderObject(find.byType(AuraFold));
      expect(
        fold,
        paints
          ..clipRect(rect: const Rect.fromLTWH(0, 0, 200, 50))
          ..rect(rect: const Rect.fromLTWH(0, -50, 200, 100)),
      );

      await pumpAura(tester, _fold(1));
      expect(tester.renderObject(find.byType(AuraFold)), isNot(paints..clipRect()));

      // A parent that forces a height still gets nothing drawn at 0.
      await pumpAura(tester, SizedBox(height: 40, child: _fold(0)));
      expect(tester.renderObject(find.byType(AuraFold)), paintsNothing);
    });

    testWidgets('hits land only inside the folded size, and never when closed', (WidgetTester tester) async {
      var downs = 0;
      Widget target(double factor) => SizedBox(
        height: 40,
        child: AuraFold(
          factor: factor,
          child: Listener(
            behavior: HitTestBehavior.opaque,
            onPointerDown: (_) => downs++,
            child: const SizedBox(width: 200, height: 100),
          ),
        ),
      );

      await pumpAura(tester, target(0.25));
      final Offset origin = tester.getTopLeft(find.byType(AuraFold));
      await tester.tapAt(origin + const Offset(100, 20));
      expect(downs, 1);
      await tester.tapAt(origin + const Offset(100, 60));
      expect(downs, 1, reason: 'outside the kept part, though the child is there');

      await pumpAura(tester, target(0));
      await tester.tapAt(tester.getTopLeft(find.byType(AuraFold)) + const Offset(100, 20));
      expect(downs, 1, reason: 'a closed fold takes no hits even when its parent gives it room');
    });
  });

  testWidgets('AuraMeasureSize reports after the frame, and only when the size changes', (
    WidgetTester tester,
  ) async {
    final List<(Size, SchedulerPhase)> reports = <(Size, SchedulerPhase)>[];
    Widget measured({required double room, required double width}) => SizedBox(
      width: room,
      child: Center(
        child: AuraMeasureSize(
          onSize: (Size size) => reports.add((size, SchedulerBinding.instance.schedulerPhase)),
          child: SizedBox(width: width, height: 40),
        ),
      ),
    );

    await pumpAura(tester, measured(room: 300, width: 100));
    expect(reports, <(Size, SchedulerPhase)>[(const Size(100, 40), SchedulerPhase.postFrameCallbacks)]);

    await pumpAura(tester, measured(room: 320, width: 100));
    expect(reports, hasLength(1), reason: 'laid out again at the same size');

    await pumpAura(tester, measured(room: 320, width: 120));
    expect(reports.last, (const Size(120, 40), SchedulerPhase.postFrameCallbacks));
    expect(reports, hasLength(2));
  });

  group('scopes', () {
    testWidgets('AuraPinnedScope gives the host, and tells dependants of a new controller', (
      WidgetTester tester,
    ) async {
      final ScrollController first = ScrollController(), second = ScrollController();
      addTearDown(first.dispose);
      addTearDown(second.dispose);
      final _Host host = _Host(first);
      final List<AuraPinnedHost?> seen = <AuraPinnedHost?>[];
      final Widget reader = Builder(
        builder: (BuildContext context) {
          seen.add(AuraPinnedScope.maybeOf(context));
          return const SizedBox();
        },
      );

      await pumpAura(tester, reader);
      expect(seen, <AuraPinnedHost?>[null]);

      await pumpAura(tester, AuraPinnedScope(host: host, controller: first, child: reader));
      await pumpAura(tester, AuraPinnedScope(host: host, controller: second, child: reader));
      expect(seen.skip(1), <AuraPinnedHost?>[host, host], reason: 'built again for the new controller');
    });

    testWidgets('AuraStandaloneActionsScope is there or not', (WidgetTester tester) async {
      final List<bool> seen = <bool>[];
      final Widget reader = Builder(
        builder: (BuildContext context) {
          seen.add(AuraStandaloneActionsScope.of(context));
          return const SizedBox();
        },
      );
      await pumpAura(tester, reader);
      await pumpAura(tester, AuraStandaloneActionsScope(child: reader));
      expect(seen, <bool>[false, true]);
    });
  });

  group('thresholds and formulas', () {
    test('the step constants', () {
      expect(auraPinnedCommitDistance, 30);
      expect(auraPinnedFlickVelocity, 400);
      expect(auraPinnedSignalQuietGap, const Duration(milliseconds: 150));
    });

    test('a step toward the start edge is the next item, in both directions', () {
      expect(auraPinnedStepFor(0, TextDirection.ltr), 0);
      expect(auraPinnedStepFor(-12, TextDirection.ltr), 1);
      expect(auraPinnedStepFor(12, TextDirection.ltr), -1);
      expect(auraPinnedStepFor(0, TextDirection.rtl), 0);
      expect(auraPinnedStepFor(12, TextDirection.rtl), 1);
      expect(auraPinnedStepFor(-12, TextDirection.rtl), -1);
    });

    test('the rubber band approaches its limit and never reaches it', () {
      expect(auraPinnedRubberBand(0, 44), 0);
      expect(auraPinnedRubberBand(-10, 44), 0);
      expect(auraPinnedRubberBand(44, 44), 22);
      expect(auraPinnedRubberBand(132, 44), 33);
      final double far = auraPinnedRubberBand(1e9, 44);
      expect(far, lessThan(44));
      expect(far, greaterThan(43.99));
    });

    test('collapse progress and underlap', () {
      // Open 120, compact 64: a range of 56.
      expect(auraPinnedProgress(0, 120, 64), 0);
      expect(auraPinnedProgress(-20, 120, 64), 0, reason: 'overscroll at the top stays open');
      expect(auraPinnedProgress(28, 120, 64), 0.5);
      expect(auraPinnedProgress(56, 120, 64), 1);
      expect(auraPinnedProgress(300, 120, 64), 1);
      expect(auraPinnedProgress(0, 64, 64), 0, reason: 'no range: open at the top');
      expect(auraPinnedProgress(1, 64, 64), 1, reason: 'no range: compact once moved');

      expect(auraPinnedUnderlap(56, 120, 64), isFalse);
      expect(auraPinnedUnderlap(56.5, 120, 64), isFalse);
      expect(auraPinnedUnderlap(56.6, 120, 64), isTrue);
    });
  });
}
