import 'support/aura_tester.dart';

const List<AuraDateBlockSize> _sizes = AuraDateBlockSize.values;

/// The specimen's variants, in its order, at both sizes.
List<List<Widget>> _rows() => <List<Widget>>[
  for (final AuraDateBlockSize size in _sizes)
    <Widget>[
      AuraDateBlock(dow: 'Mon', date: 14, size: size),
      AuraDateBlock(dow: 'Wed', date: 17, time: AuraDateBlockTime.today, size: size),
      AuraDateBlock(dow: 'Tue', date: 23, time: AuraDateBlockTime.future, size: size),
      AuraDateBlock(dow: 'Fri', date: 12, time: AuraDateBlockTime.future, attention: true, size: size),
      AuraDateBlock(dow: 'Sat', date: 28, attention: true, size: size),
      AuraDateBlock(dow: 'Thu', date: 31, time: AuraDateBlockTime.today, attention: true, size: size),
    ],
];

void main() {
  goldens('date_block', () => sheet(_rows()), size: const Size(480, 220));

  testWidgets('md is 48 x 50 and sm is 42 x 44, in every density', (WidgetTester tester) async {
    for (final AuraDensity density in AuraDensity.values) {
      for (final (AuraDateBlockSize size, Size expected) in <(AuraDateBlockSize, Size)>[
        (AuraDateBlockSize.md, const Size(48, 50)),
        (AuraDateBlockSize.sm, const Size(42, 44)),
      ]) {
        await pumpAura(tester, AuraDateBlock(dow: 'Mon', date: 14, size: size), density: density);
        expect(tester.getSize(find.byType(AuraDateBlock)), expected);
      }
    }
  });

  testWidgets('the dot is 6 x 6 at the top end corner, and mirrors in right to left', (
    WidgetTester tester,
  ) async {
    for (final TextDirection dir in TextDirection.values) {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const AuraDateBlock(dow: 'Mon', date: 14, attention: true),
        direction: dir,
      );
      final Rect well = parts.rectOf('well')!, dot = parts.rectOf('attention-dot')!;
      expect(dot.size, const Size.square(6));
      expect(dot.top, well.top);
      expect(dir == TextDirection.ltr ? dot.right : dot.left, dir == TextDirection.ltr ? well.right : well.left);
    }
  });

  testWidgets('the outline is for the future alone, and the dot for attention alone', (
    WidgetTester tester,
  ) async {
    AuraPartRegistry parts = await pumpAuraParts(tester, const AuraDateBlock(dow: 'Mon', date: 14));
    expect(parts.rectOf('outline'), isNull);
    expect(parts.rectOf('attention-dot'), isNull);
    parts = await pumpAuraParts(tester, const AuraDateBlock(dow: 'Mon', date: 14, time: AuraDateBlockTime.future));
    expect(parts.rectOf('outline'), isNotNull);
  });

  testWidgets('it reads as one line and the text stays inside at 200%', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraDateBlock(dow: 'Mon', date: 14, attention: true),
      textScale: 2,
    );
    expect(find.bySemanticsLabel('Mon 14'), findsOneWidget);
    final Rect well = parts.rectOf('well')!;
    expect(well.size, const Size(48, 50));
    expect(well.contains(parts.rectOf('date')!.topLeft), isTrue);
    expect(well.contains(parts.rectOf('date')!.bottomRight - const Offset(1, 1)), isTrue);
    expect(parts.rectOf('dow')!.bottom, lessThanOrEqualTo(parts.rectOf('date')!.top + 0.01));
    expect(tester.takeException(), isNull);
    handle.dispose();
  });

  test('a date outside 1 to 31 is refused', () {
    expect(() => AuraDateBlock(dow: 'Mon', date: 0), throwsAssertionError);
    expect(() => AuraDateBlock(dow: 'Mon', date: 32), throwsAssertionError);
  });
}
