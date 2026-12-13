
import 'support/aura_tester.dart';

Widget _readout(AuraThemeData aura) => Column(
  mainAxisSize: MainAxisSize.min,
  children: <Widget>[
    Text('73%', style: aura.typography.title(color: aura.colors.ink.primary)),
    Text('on track', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
  ],
);

const String _name = 'Savings goal';

void main() {
  goldens(
    'progress-ring',
    () => Builder(
      builder: (BuildContext context) {
        final AuraThemeData aura = context.aura;
        return sheet(<List<Widget>>[
          <Widget>[
            AuraProgressRing(value: 73, semanticLabel: _name, child: _readout(aura)),
            AuraProgressRing(value: 73, size: 120, semanticLabel: _name, child: _readout(aura)),
            const AuraProgressRing(value: 73, size: 80, thickness: 8, semanticLabel: _name),
          ],
          <Widget>[
            const AuraProgressRing(value: 0, size: 80, thickness: 8, semanticLabel: _name),
            const AuraProgressRing(value: 100, size: 80, thickness: 8, semanticLabel: _name),
          ],
          <Widget>[
            for (final AuraProgressTone t in AuraProgressTone.values)
              AuraProgressRing(value: 62, size: 80, thickness: 8, tone: t, semanticLabel: _name),
          ],
        ]);
      },
    ),
    size: const Size(640, 560),
  );

  testWidgets('the box is size by size, 160 by default', (WidgetTester tester) async {
    await pumpAura(tester, const AuraProgressRing(value: 50, semanticLabel: _name));
    expect(tester.getSize(find.byType(AuraProgressRing)), const Size(160, 160));
    await pumpAura(tester, const AuraProgressRing(value: 50, size: 80, thickness: 8, semanticLabel: _name));
    expect(tester.getSize(find.byType(AuraProgressRing)), const Size(80, 80));
  });

  testWidgets('the child is centred in the ring', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(
      tester,
      AuraPartScope(
        registry: parts,
        child: const AuraProgressRing(value: 50, semanticLabel: _name, child: SizedBox(width: 40, height: 20)),
      ),
    );
    final Rect ring = tester.getRect(find.byType(AuraProgressRing));
    expect(tester.getCenter(find.byType(SizedBox).last), ring.center);
    expect(parts.rectOf('track')!.size, const Size(160, 160));
  });

  testWidgets('no arc at zero, and value is clamped', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    Future<void> show(double v) => pumpAura(
      tester,
      AuraPartScope(registry: parts, child: AuraProgressRing(value: v, semanticLabel: _name)),
    );
    await show(0);
    expect(parts.rectOf('progress-arc'), isNull);
    await show(-20);
    expect(parts.rectOf('progress-arc'), isNull);
    await show(250);
    await tester.pumpAndSettle();
    expect(parts.rectOf('progress-arc'), isNotNull);
  });

  testWidgets('the default tone is brand, and a tone sets arc and track together', (WidgetTester tester) async {
    Future<void> show(Widget ring) => pumpAura(tester, ring);
    await show(const AuraProgressRing(value: 40, semanticLabel: _name));
    final AuraThemeData aura = AuraThemeData.compose(
      brightness: Brightness.light,
      palette: auraDefaultPalette,
      density: auraDefaultDensity,
      radius: auraDefaultRadius,
      card: auraDefaultCardStyle,
    );
    AuraProgressToneColors painted() {
      final List<CustomPaint> p = tester.widgetList<CustomPaint>(find.descendant(
        of: find.byType(AuraProgressRing),
        matching: find.byType(CustomPaint),
      )).toList();
      expect(p, hasLength(2));
      return (
        track: (p[0].painter! as dynamic).color as Color,
        fill: (p[1].painter! as dynamic).color as Color,
      );
    }

    expect(painted(), AuraProgressTone.brand.of(aura.colors));
    await show(const AuraProgressRing(value: 40, tone: AuraProgressTone.negative, semanticLabel: _name));
    expect(painted(), AuraProgressTone.negative.of(aura.colors));
  });

  testWidgets('says its name, with the percent truncated or the given words', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, const AuraProgressRing(value: 73.9, semanticLabel: _name));
    expect(
      tester.getSemantics(find.byType(AuraProgressRing)),
      matchesSemantics(label: _name, value: '73%'),
    );
    await pumpAura(
      tester,
      const AuraProgressRing(value: 62, semanticLabel: _name, semanticValue: '62%, \$1,240 of \$2,000'),
    );
    expect(
      tester.getSemantics(find.byType(AuraProgressRing)),
      matchesSemantics(label: _name, value: '62%, \$1,240 of \$2,000'),
    );
    handle.dispose();
  });

  group('motion', () {
    Rect? arc(AuraPartRegistry parts) => parts.rectOf('progress-arc');

    Future<void> show(WidgetTester tester, AuraPartRegistry parts, double v, {bool reduce = false}) =>
        pumpAura(
          tester,
          AuraPartScope(registry: parts, child: AuraProgressRing(value: v, semanticLabel: _name)),
          reduceMotion: reduce,
        );

    double sweepOf(WidgetTester tester) {
      final CustomPaint p = tester.widgetList<CustomPaint>(find.descendant(
        of: find.byType(AuraProgressRing),
        matching: find.byType(CustomPaint),
      )).last;
      return (p.painter! as dynamic).sweep as double;
    }

    testWidgets('the first value is drawn at once, a new one travels', (WidgetTester tester) async {
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await show(tester, parts, 50);
      expect(arc(parts), isNotNull);
      final double first = sweepOf(tester);
      expect(first, closeTo(3.14159, 0.001));
      await show(tester, parts, 100);
      await tester.pump(const Duration(milliseconds: 100));
      final double mid = sweepOf(tester);
      expect(mid, greaterThan(first));
      expect(mid, lessThan(6.2831));
      await tester.pumpAndSettle();
    });

    testWidgets('reduced motion jumps', (WidgetTester tester) async {
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await show(tester, parts, 25, reduce: true);
      await show(tester, parts, 75, reduce: true);
      await tester.pump();
      expect(sweepOf(tester), closeTo(1.5 * 3.14159, 0.001));
    });
  });
}
