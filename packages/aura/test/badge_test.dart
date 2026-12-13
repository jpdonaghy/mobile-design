import 'package:aura/src/components/badge/badge_format.dart';

import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants() => const <Widget>[
  AuraBadge(label: 'Success', tone: AuraBadgeTone.success),
  AuraBadge(label: 'Overdue', tone: AuraBadgeTone.danger, variant: AuraBadgeVariant.solid),
  AuraBadge(label: 'Review', tone: AuraBadgeTone.info, variant: AuraBadgeVariant.outline),
  AuraBadge(
    label: '',
    semanticLabel: 'Online',
    tone: AuraBadgeTone.success,
    variant: AuraBadgeVariant.dot,
    size: AuraBadgeSize.xs,
  ),
  AuraBadge(label: 'Paid', tone: AuraBadgeTone.success, icon: AuraIconName.check, size: AuraBadgeSize.md),
  AuraBadge(label: 'Live', tone: AuraBadgeTone.danger, dot: true, pulse: true, size: AuraBadgeSize.md),
  AuraBadge.count(count: 12, tone: AuraBadgeTone.brand, variant: AuraBadgeVariant.solid),
  AuraBadge.impressions(count: 1234, mine: true, semanticLabel: '1,234 hearts, including yours'),
];

void main() {
  goldens('badge', () {
    const List<AuraBadgeTone> tones = AuraBadgeTone.values;
    return sheet(<List<Widget>>[
      _variants(),
      for (final AuraBadgeVariant v in <AuraBadgeVariant>[
        AuraBadgeVariant.soft,
        AuraBadgeVariant.solid,
        AuraBadgeVariant.outline,
      ])
        <Widget>[for (final AuraBadgeTone t in tones) AuraBadge(label: t.name, tone: t, variant: v)],
      <Widget>[
        for (final AuraBadgeSize s in AuraBadgeSize.values)
          AuraBadge(label: 'Size', size: s, dot: true, tone: AuraBadgeTone.accent),
      ],
    ]);
  }, size: const Size(1200, 360));

  group('pill height is 12 + 2 x padY', () {
    const Map<AuraBadgeSize, double> heights = <AuraBadgeSize, double>{
      AuraBadgeSize.xs: 18, // promoted to sm
      AuraBadgeSize.sm: 18,
      AuraBadgeSize.md: 22,
      AuraBadgeSize.lg: 26,
    };
    for (final MapEntry<AuraBadgeSize, double> e in heights.entries) {
      testWidgets(e.key.name, (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(
          tester,
          AuraBadge(label: 'Done', size: e.key, icon: AuraIconName.check, dot: true),
        );
        final Rect box = parts.rectOf('container')!;
        expect(box.height, e.value);
        expect(parts.rectOf('icon')!.size, const Size.square(15));
        expect(parts.rectOf('dot')!.size, Size.square(e.key == AuraBadgeSize.md ? 8 : 6));
        expect(parts.rectOf('dot')!.right + 5, parts.rectOf('icon')!.left, reason: 'dot to icon gap');
        expect(parts.rectOf('label')!.left - parts.rectOf('icon')!.right, 4, reason: 'icon to label');
        expect(box.right - parts.rectOf('label')!.right, switch (e.key) {
          AuraBadgeSize.md => 10,
          AuraBadgeSize.lg => 12,
          _ => 8,
        });
      });
    }
  });

  testWidgets('outline keeps the same height as soft', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraBadge(label: 'Review', variant: AuraBadgeVariant.outline),
    );
    expect(parts.rectOf('container')!.height, 18);
  });

  testWidgets('dot-only is the dot, or the pulse box while it pulses', (WidgetTester tester) async {
    AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraBadge(label: '', variant: AuraBadgeVariant.dot, semanticLabel: 'Online'),
    );
    expect(tester.getSize(find.byType(AuraBadge)), const Size.square(6));
    expect(parts.rectOf('container'), isNull);
    parts = await pumpAuraParts(
      tester,
      const AuraBadge(label: '', variant: AuraBadgeVariant.dot, pulse: true, size: AuraBadgeSize.md),
    );
    expect(tester.getSize(find.byType(AuraBadge)), const Size.square(16));
    expect(parts.rectOf('dot')!.size, const Size.square(8));
    await tester.pump(const Duration(milliseconds: 400));
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraBadge(label: 'Overdue', icon: AuraIconName.check, dot: true),
      textScale: 2,
    );
    final Rect box = parts.rectOf('container')!, label = parts.rectOf('label')!;
    expect(box.height, 24 + 6);
    expect(box.contains(label.topLeft) && box.contains(label.bottomRight - const Offset(1, 1)), isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a long label ellipsises on one line', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const SizedBox(width: 60, child: AuraBadge(label: 'A rather long status')),
    );
    expect(parts.rectOf('container')!.width, lessThanOrEqualTo(60));
    expect(parts.rectOf('container')!.height, 18);
    expect(tester.takeException(), isNull);
  });

  testWidgets('right to left puts the dot at the other end', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraBadge(label: 'Live', dot: true),
      direction: TextDirection.rtl,
    );
    expect(parts.rectOf('dot')!.left, greaterThan(parts.rectOf('label')!.left));
  });

  testWidgets('one semantics node, spoken label first', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, const AuraBadge(label: 'Overdue', semanticLabel: 'Warning: overdue'));
    expect(find.bySemanticsLabel('Warning: overdue'), findsOneWidget);
    expect(find.bySemanticsLabel('Overdue'), findsNothing);
    handle.dispose();
  });

  testWidgets('count reads 9+ above nine', (WidgetTester tester) async {
    await pumpAuraParts(tester, const AuraBadge.count(count: 9));
    expect(find.text('9'), findsOneWidget);
    await pumpAuraParts(tester, const AuraBadge.count(count: 10));
    expect(find.text('9+'), findsOneWidget);
  });

  group('compact count', () {
    test('exact below 1,000', () {
      expect(formatBadgeCount(0), '0');
      expect(formatBadgeCount(999), '999');
    });
    test('two significant digits above', () {
      expect(formatBadgeCount(1000), '1K');
      expect(formatBadgeCount(1234), '1.2K');
      expect(formatBadgeCount(12345), '12K');
      expect(formatBadgeCount(123456), '123K');
      expect(formatBadgeCount(1234567), '1.2M');
      expect(formatBadgeCount(12345678), '12M');
    });
    test('rounds up into the next unit', () {
      expect(formatBadgeCount(9950), '10K');
      expect(formatBadgeCount(999499), '999K');
      expect(formatBadgeCount(999500), '1M');
    });
    test('the decimal mark follows the locale', () {
      expect(formatBadgeCount(1234, locale: const Locale('de')), '1,2K');
    });
  });
}
