import 'support/aura_tester.dart';

/// The specimen's variants, in its order. Phase held by the test clock at rest.
List<Widget> _variants({bool animated = true}) => <Widget>[
  AuraSkeleton(width: 200, height: 16, animated: animated),
  AuraSkeleton(width: 280, height: 56, animated: animated),
  AuraSkeleton(width: 48, height: 48, radius: const BorderRadius.all(Radius.circular(24)), animated: animated),
  const AuraSkeleton(width: 280, height: 56, animated: false),
  const AuraSkeletonGroup(
    semanticLabel: 'Loading pay statement',
    child: AuraSkeleton(width: 120, height: 16),
  ),
];

void main() {
  // Animated: the clock starts at zero, so the highlight sits off the left edge. Flat: the fill.
  goldens('skeleton', () => sheet(<List<Widget>>[_variants(), _variants(animated: false)]), size: const Size(960, 280));

  testWidgets('fixed size, under loose room', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(
      tester,
      AuraPartScope(
        registry: parts,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 500, maxHeight: 400),
          child: const AuraSkeleton(width: 200, height: 16, animated: false),
        ),
      ),
    );
    expect(parts.rectOf('container')!.size, const Size(200, 16));
  });

  testWidgets('corner is radius.sm, or the override', (WidgetTester tester) async {
    for (final AuraRadiusScale scale in AuraRadiusScale.values) {
      await pumpAura(tester, const AuraSkeleton(width: 80, height: 40, animated: false), radius: scale);
      final DecoratedBox box = tester.widget(find.descendant(of: find.byType(AuraSkeleton), matching: find.byType(DecoratedBox)));
      final double sm = AuraRadii.of(scale).sm;
      expect((box.decoration as BoxDecoration).borderRadius, BorderRadius.circular(sm));
    }
    await pumpAura(tester, const AuraSkeleton(width: 80, height: 40, radius: BorderRadius.zero));
    final DecoratedBox box = tester.widget(find.descendant(of: find.byType(AuraSkeleton), matching: find.byType(DecoratedBox)));
    expect((box.decoration as BoxDecoration).borderRadius, BorderRadius.zero);
  });

  testWidgets('shimmer moves; reduced motion and animated:false stay flat', (WidgetTester tester) async {
    BoxDecoration deco() => (tester
            .widget<DecoratedBox>(find.descendant(of: find.byType(AuraSkeleton), matching: find.byType(DecoratedBox)))
            .decoration as BoxDecoration);
    await pumpAura(tester, const AuraSkeleton(width: 200, height: 16));
    final LinearGradient a = deco().gradient! as LinearGradient;
    await tester.pump(const Duration(milliseconds: 840));
    final LinearGradient b = deco().gradient! as LinearGradient;
    expect(b.begin, isNot(a.begin));
    // Halfway: phase 0.5, gradient from -0.5 to 1.5.
    expect((b.begin as AlignmentDirectional).start, closeTo(-0.5, 0.01));
    expect((b.end as AlignmentDirectional).start, closeTo(1.5, 0.01));

    await pumpAura(tester, const AuraSkeleton(width: 200, height: 16), reduceMotion: true);
    expect(deco().gradient, isNull);
    await pumpAura(tester, const AuraSkeleton(width: 200, height: 16, animated: false));
    expect(deco().gradient, isNull);
  });

  testWidgets('cycle is the token; the sweep mirrors in right-to-left', (WidgetTester tester) async {
    LinearGradient grad() => (tester
            .widget<DecoratedBox>(find.descendant(of: find.byType(AuraSkeleton), matching: find.byType(DecoratedBox)))
            .decoration as BoxDecoration)
        .gradient! as LinearGradient;
    final Duration cycle = AuraThemeData.compose(brightness: Brightness.light).motion.skeletonShimmer;
    await pumpAura(tester, const AuraSkeleton(width: 200, height: 16));
    await tester.pump(cycle ~/ 2);
    expect((grad().begin as AlignmentDirectional).start, closeTo(-0.5, 0.01));
    await pumpAura(tester, const SizedBox());
    await pumpAura(tester, const AuraSkeleton(width: 200, height: 16), direction: TextDirection.rtl);
    await tester.pump(cycle ~/ 2);
    final LinearGradient g = grad();
    final Alignment begin = (g.begin as AlignmentDirectional).resolve(TextDirection.rtl);
    expect(begin.x, closeTo(0.5, 0.01));
  });

  testWidgets('textScaled multiplies the height', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(
      tester,
      AuraPartScope(registry: parts, child: const AuraSkeleton(width: 100, height: 16, textScaled: true, animated: false)),
      textScale: 2,
    );
    expect(parts.rectOf('container')!.height, 32);
  });

  testWidgets('group is one labelled node, live only after the delay', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(
      tester,
      const AuraSkeletonGroup(semanticLabel: 'Loading pay statement', child: AuraSkeleton(width: 100, height: 16)),
    );
    final Finder node = find.bySemanticsLabel('Loading pay statement');
    expect(node, findsOneWidget);
    expect(tester.getSemantics(node).getSemanticsData().flagsCollection.isLiveRegion, isFalse);
    expect(tester.getSemantics(node).childrenCount, 0);
    await tester.pump(AuraThemeData.compose(brightness: Brightness.light).motion.waitDelay);
    expect(tester.getSemantics(node).getSemanticsData().flagsCollection.isLiveRegion, isTrue);
    handle.dispose();
  });
}
