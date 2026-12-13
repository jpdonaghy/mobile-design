import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants() => <Widget>[
  const AuraDefinitionRow(term: 'Account owner', value: 'Maria Lopez'),
  const AuraDefinitionRow(
    term: 'Net year to date',
    value: r'$28,399.80',
    format: AuraDefinitionRowFormat.amount,
  ),
  const AuraDefinitionRow(
    term: 'Refund',
    value: r'+$120.00',
    format: AuraDefinitionRowFormat.amount,
    valueTone: AuraDefinitionRowValueTone.positive,
  ),
  const AuraDefinitionRow(
    term: 'Late fee',
    value: '−\$35.00',
    format: AuraDefinitionRowFormat.amount,
    valueTone: AuraDefinitionRowValueTone.negative,
  ),
  const AuraDefinitionRow(
    term: 'Total due',
    value: r'$1,284.50',
    format: AuraDefinitionRowFormat.amount,
    emphasized: true,
  ),
  const AuraDefinitionRow(
    term: 'Net year to date',
    value: r'$28,399.80',
    sub: 'through Jul 31',
    format: AuraDefinitionRowFormat.amount,
  ),
  const AuraDefinitionRow(term: 'Hours worked', value: '38.5', trailing: '+2.5'),
  AuraDefinitionRow(term: 'Payment method', value: 'Card ending 4417', onTap: noop),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget row, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  double width = 360,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: width, child: row),
    density: density,
    textScale: textScale,
    direction: direction,
  );
}

void main() {
  goldens(
    'definition-row',
    () => sheet(<List<Widget>>[
      for (final Widget r in _variants()) <Widget>[SizedBox(width: 360, child: r)],
    ]),
    size: const Size(440, 760),
  );

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing s = AuraSpacing.of(density);
      testWidgets('${density.name}: height, gutter, hairline, chevron', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraDefinitionRow(term: 'Payment method', value: 'Card', onTap: noop),
          density: density,
        );
        final Rect row = tester.getRect(find.byType(AuraDefinitionRow));
        expect(row.height, s.rowH);
        expect(parts['term'].left - row.left, s.padScreen);
        expect(parts['hairline'].height, 1);
        expect(parts['hairline'].width, row.width);
        expect(parts['hairline'].bottom, row.bottom);
        expect(parts['chevron'].size, const Size.square(26));
        expect(row.right - parts['chevron'].right, s.padScreen);
        expect(parts['chevron'].left - parts['value'].right, 8);
      });
    }
  });

  testWidgets('contained takes no gutter; inset divider pads the line; last has none', (tester) async {
    final AuraPartRegistry a = await _pump(
      tester,
      const AuraDefinitionRow(term: 'Owner', value: 'Maria', contained: true, insetDivider: true),
    );
    expect(a['term'].left, a['hairline'].left, reason: 'contained: no gutter, no inset');
    final AuraPartRegistry b = await _pump(
      tester,
      const AuraDefinitionRow(term: 'Owner', value: 'Maria', insetDivider: true),
    );
    expect(b['hairline'].left - tester.getRect(find.byType(AuraDefinitionRow)).left, 20);
    final AuraPartRegistry c = await _pump(
      tester,
      const AuraDefinitionRow(term: 'Owner', value: 'Maria', last: true),
    );
    expect(c.rectOf('hairline'), isNull);
  });

  testWidgets('a static row has no chevron and is not a button', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraDefinitionRow(term: 'Owner', value: 'Maria'),
    );
    expect(parts.rectOf('chevron'), isNull);
    expect(find.byType(AuraPressable), findsNothing);
  });

  testWidgets('long press alone is pressable with no chevron', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraDefinitionRow(term: 'Owner', value: 'Maria', onLongPress: noop),
    );
    expect(parts.rectOf('chevron'), isNull);
    expect(find.byType(AuraPressable), findsOneWidget);
  });

  testWidgets('the value is capped at 70% of the padded width', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraDefinitionRow(term: 'Owner', value: 'A very long value that keeps going and going and going'),
    );
    expect(parts['value'].width, lessThanOrEqualTo((360 - 40) * 0.7 + 0.01));
    expect(tester.takeException(), isNull);
  });

  testWidgets('value to trailing gap is 12, sub sits 1 below', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraDefinitionRow(term: 'Hours', value: '38.5', trailing: '+2.5', sub: 'this week'),
    );
    expect(parts['trailing'].left - parts['value'].right, 12);
    expect(parts['sub'].top - parts['value'].bottom, 1);
  });

  testWidgets('an amount never truncates', (tester) async {
    await _pump(
      tester,
      const AuraDefinitionRow(
        term: 'Net year to date',
        value: r'$1,234,567,890.12 across all accounts',
        format: AuraDefinitionRowFormat.amount,
      ),
    );
    expect(find.text(r'$1,234,567,890.12 across all accounts', findRichText: true), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('at 200% text the row stacks and nothing clips', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraDefinitionRow(term: 'Payment method', value: 'Card ending 4417', onTap: noop),
      textScale: 2,
    );
    expect(parts['value'].top, greaterThanOrEqualTo(parts['term'].bottom));
    expect(parts['value'].left, parts['term'].left);
    final Rect row = tester.getRect(find.byType(AuraDefinitionRow));
    expect(parts['chevron'].right, lessThanOrEqualTo(row.right));
    expect(tester.takeException(), isNull);
  });

  testWidgets('right to left: the term sits at the right, the chevron at the left', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraDefinitionRow(term: 'Owner', value: 'Maria', onTap: noop),
      direction: TextDirection.rtl,
    );
    final Rect row = tester.getRect(find.byType(AuraDefinitionRow));
    expect(row.right - parts['term'].right, 20);
    expect(parts['chevron'].left - row.left, 20);
  });

  testWidgets('the spoken label folds term, value, sub and trailing', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(
      tester,
      AuraDefinitionRow(
        term: 'Net',
        value: '3h',
        valueSemanticLabel: 'three hours',
        sub: 'this week',
        trailing: '+1',
        onTap: noop,
      ),
    );
    expect(find.bySemanticsLabel('Net, three hours, this week, +1'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('isolated direction wraps the text in isolate marks', (tester) async {
    await _pump(
      tester,
      const AuraDefinitionRow(
        term: 'Dates',
        value: '1 Jan - 3 Feb',
        valueDirection: AuraDefinitionRowDirection.isolated,
      ),
    );
    expect(
      find.text(
        '${String.fromCharCode(0x2068)}1 Jan - 3 Feb${String.fromCharCode(0x2069)}',
        findRichText: true,
      ),
      findsOneWidget,
    );
  });
}
