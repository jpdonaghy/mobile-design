import 'support/aura_tester.dart';

/// The specimen's variants, in its order. They are drawn still so the golden is the same on
/// every run; the two on their own skip their wait.
List<List<Widget>> _sheet(AuraColors colors) => <List<Widget>>[
  <Widget>[
    AuraSpinner(size: 18, stroke: 2, color: colors.ink.primary),
    AuraSpinner(size: 32, stroke: 3, color: colors.ink.primary),
    AuraSpinner(size: 56, stroke: 3, color: colors.ink.primary),
    AuraSpinner(size: 56, stroke: 4, color: colors.ink.primary),
    AuraSpinner(size: 32, stroke: 3, color: colors.wayfinding.active),
  ],
  <Widget>[
    const AuraSpinner.status(label: 'Loading more', delay: Duration.zero),
    const AuraSpinner.status(label: 'Loading your schedule', size: AuraSpinnerSize.md, delay: Duration.zero),
  ],
];

/// The spinner on its own, with its parts reporting to [parts].
Widget _status(AuraPartRegistry parts, {AuraSpinnerSize size = AuraSpinnerSize.sm, Duration? delay, bool live = true}) =>
    AuraPartScope(
      registry: parts,
      child: AuraSpinner.status(label: 'Loading more', size: size, delay: delay, liveRegion: live),
    );

void main() {
  for (final Brightness brightness in Brightness.values) {
    testWidgets('spinner golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        await pumpAura(
          tester,
          Builder(builder: (BuildContext context) => sheet(_sheet(context.aura.colors))),
          brightness: brightness,
          reduceMotion: true,
          size: const Size(400, 200),
        );
        await expectGolden('spinner', brightness);
      });
    });
  }

  testWidgets('the box is size by size', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(
      tester,
      AuraPartScope(
        registry: parts,
        child: const AuraSpinner(size: 18, stroke: 2, color: Color(0xFF000000)),
      ),
    );
    expect(tester.getSize(find.byType(AuraSpinner)), const Size(18, 18));
    expect(parts.rectOf('arc')!.size, const Size(18, 18));
    // Turning for a moment does not change the box.
    await tester.pump(const Duration(milliseconds: 400));
    expect(tester.getSize(find.byType(AuraSpinner)), const Size(18, 18));
    // Remove the ticker before the test ends.
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('it turns, and holds still under reduced motion', (WidgetTester tester) async {
    Future<void> show({required bool reduce}) => pumpAura(
      tester,
      const RepaintBoundary(child: AuraSpinner(size: 40, stroke: 4, color: Color(0xFF000000))),
      reduceMotion: reduce,
    );

    await show(reduce: false);
    expect(tester.binding.transientCallbackCount, greaterThan(0));
    await tester.pumpWidget(const SizedBox.shrink());

    await show(reduce: true);
    expect(tester.binding.transientCallbackCount, 0);
  });

  testWidgets('the bare arc says nothing', (WidgetTester tester) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    await pumpAura(tester, const AuraSpinner(size: 18, stroke: 2, color: Color(0xFF000000)), reduceMotion: true);
    expect(find.semantics.byPredicate((n) => n.label.isNotEmpty), findsNothing);
    semantics.dispose();
  });

  testWidgets('on its own: arc 20 or 32, stroke 2.5 or 3, brand.primary, 8 from its words', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    final AuraThemeData theme = AuraThemeData.compose(brightness: Brightness.light);
    final Finder painted = find.descendant(of: find.byType(AuraSpinner), matching: find.byType(CustomPaint));

    for (final (AuraSpinnerSize size, double side, double stroke, Axis axis) in <(AuraSpinnerSize, double, double, Axis)>[
      (AuraSpinnerSize.sm, 20, 2.5, Axis.horizontal),
      (AuraSpinnerSize.md, 32, 3, Axis.vertical),
    ]) {
      // The arc keeps its size at double text; the words grow.
      for (final double scale in <double>[1, 2]) {
        await pumpAura(tester, _status(parts, size: size, delay: Duration.zero), reduceMotion: true, textScale: scale);
        await tester.pump();
        final Rect arc = parts.rectOf('arc')!, label = parts.rectOf('label')!;
        expect(arc.size, Size.square(side), reason: '$size at $scale');
        expect(axis == Axis.horizontal ? label.left - arc.right : label.top - arc.bottom, 8, reason: '$size at $scale');
        expect(tester.renderObject(painted.first), paints..arc(color: theme.colors.brand.primary, strokeWidth: stroke));
      }
    }
  });

  testWidgets('it waits unseen and unheard, keeping its room, then shows and speaks once', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    final Finder spinner = find.byType(AuraSpinner);

    await pumpAura(tester, _status(parts));
    await tester.pump();
    final Size room = tester.getSize(spinner);
    expect(parts.rectOf('arc')!.size, const Size.square(20));
    expect(tester.renderObject(spinner), paintsNothing);
    expect(find.semantics.byLabel('Loading more'), findsNothing);
    expect(tester.binding.transientCallbackCount, 0);

    // `motion.waitDelay`: one second.
    await tester.pump(const Duration(milliseconds: 999));
    expect(find.semantics.byLabel('Loading more'), findsNothing);
    await tester.pump(const Duration(milliseconds: 1));
    expect(tester.getSize(spinner), room);
    expect(find.semantics.byLabel('Loading more'), findsOne);
    expect(tester.getSemantics(spinner), matchesSemantics(label: 'Loading more', isLiveRegion: true));
    // It fades in over `durBase`, then stands at full strength.
    await tester.pump(const Duration(milliseconds: 180));
    expect(tester.widget<FadeTransition>(find.byType(FadeTransition)).opacity.value, 1);

    // Unannounced: still one labelled node, not a live region.
    await pumpAura(tester, _status(parts, delay: Duration.zero, live: false));
    await tester.pump();
    expect(tester.getSemantics(spinner), matchesSemantics(label: 'Loading more'));

    await tester.pumpWidget(const SizedBox.shrink());
    semantics.dispose();
  });

  testWidgets('under reduced motion it appears at once when the wait is over, and holds still', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);

    await pumpAura(tester, _status(parts), reduceMotion: true);
    await tester.pump(const Duration(seconds: 1));
    expect(tester.widget<FadeTransition>(find.byType(FadeTransition)).opacity.value, 1);
    expect(tester.binding.transientCallbackCount, 0);
  });
}
