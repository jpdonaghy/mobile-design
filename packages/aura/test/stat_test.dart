import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants() => <Widget>[
  const AuraStat(label: 'Customers', value: '3,906'),
  Builder(
    builder: (BuildContext context) => AuraStat(
      label: 'Gross',
      value: r'$5,210',
      sub: '+11.7% vs last',
      tint: context.aura.colors.positive.color,
    ),
  ),
  const AuraStat(label: 'Orders', value: '1,284', sub: '38 new today', onTap: noop),
  const AuraStat(label: 'Refunds'),
  const AuraStat(label: 'Visits', value: '18,402', variant: AuraStatVariant.flat),
  const AuraStat(label: 'Visits', value: '18,402', variant: AuraStatVariant.flat, divider: true),
  const AuraStat(
    label: 'Returning',
    value: '42%',
    sub: 'of all buyers',
    variant: AuraStatVariant.flat,
    alignment: AuraStatAlignment.center,
  ),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget stat, {
  AuraDensity density = auraDefaultDensity,
  AuraRadiusScale radius = auraDefaultRadius,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: 176, child: stat),
    density: density,
    radius: radius,
    textScale: textScale,
    direction: direction,
    reduceMotion: reduceMotion,
  );
}

void main() {
  goldens('stat', () {
    Widget sized(Widget w) => SizedBox(width: 176, child: w);
    return sheet(<List<Widget>>[
      <Widget>[for (final Widget v in _variants().take(4)) sized(v)],
      <Widget>[for (final Widget v in _variants().skip(4)) sized(v)],
    ]);
  }, size: const Size(840, 340));

  testWidgets('tile: paddings, gaps, radius', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraStat(label: 'Gross', value: r'$5,210', sub: '+11.7% vs last'),
    );
    final Rect c = p['container'], label = p['label'], value = p['value'], sub = p['sub'];
    expect(c.width, 176);
    expect(label.left - c.left, 12);
    expect(c.right - label.right, 12);
    expect(label.top - c.top, 14);
    expect(c.bottom - sub.bottom, 14);
    expect(value.top - label.bottom, 4);
    expect(sub.top - value.bottom, 4);
    expect(label.height, 20);
    expect(value.height, 28);
  });

  for (final AuraRadiusScale radius in AuraRadiusScale.values) {
    testWidgets('tile corner follows radius ${radius.name}', (WidgetTester tester) async {
      await _pump(
        tester,
        const AuraStat(label: 'Gross', value: '1'),
        radius: radius,
      );
      final BoxDecoration d =
          tester
                  .widget<DecoratedBox>(
                    find.descendant(of: find.byType(AuraStat), matching: find.byType(DecoratedBox)).first,
                  )
                  .decoration
              as BoxDecoration;
      expect(d.borderRadius, BorderRadius.circular(AuraRadii.of(radius).md));
    });
  }

  testWidgets('tappable: chevron 22 at the end, gap 8, 48 tap area', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraStat(label: 'Orders', value: '12', onTap: noop),
    );
    final Rect c = p['container'], label = p['label'], chevron = p['chevron'];
    expect(chevron.size, const Size.square(22));
    expect(c.right - chevron.right, 12);
    expect(chevron.center.dy, c.center.dy);
    expect(label.right, lessThanOrEqualTo(chevron.left - 8));
    expect(c.height, greaterThanOrEqualTo(48));
  });

  testWidgets('flat ignores onTap and shows no chevron', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraStat(label: 'Visits', value: '9', variant: AuraStatVariant.flat, onTap: noop),
    );
    expect(p.rectOf('chevron'), isNull);
    expect(find.byType(AuraPressable), findsNothing);
  });

  testWidgets('flat padding: end only, or both sides with a divider or centred', (WidgetTester tester) async {
    var p = await _pump(tester, const AuraStat(label: 'Visits', value: '9', variant: AuraStatVariant.flat));
    expect(p['label'].left, p['container'].left);
    expect(p['container'].right - p['label'].right, 8, reason: 'end only');
    p = await _pump(
      tester,
      const AuraStat(label: 'Visits', value: '9', variant: AuraStatVariant.flat, divider: true),
    );
    expect(p['label'].left - p['container'].left, 8);
    p = await _pump(
      tester,
      const AuraStat(
        label: 'Visits',
        value: '9',
        variant: AuraStatVariant.flat,
        alignment: AuraStatAlignment.center,
      ),
    );
    expect(p['label'].center.dx, closeTo(p['container'].center.dx, 0.5));
  });

  testWidgets('empty value shows an em dash, and numericValue formats', (WidgetTester tester) async {
    await _pump(tester, const AuraStat(label: 'Refunds'));
    expect(find.textContaining('—', findRichText: true), findsOneWidget);
    await _pump(tester, AuraStat(label: 'Gross', numericValue: 5210, valueFormatter: (num v) => '\$$v'));
    expect(find.textContaining(r'$5210', findRichText: true), findsOneWidget);
  });

  testWidgets('semantics: one button reads "label, value"; a plain stat reads three texts', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(tester, const AuraStat(label: 'Orders', value: '1,284', sub: 'new', onTap: noop));
    expect(find.bySemanticsLabel('Orders, 1,284'), findsOneWidget);
    expect(find.bySemanticsLabel('1,284'), findsNothing);
    await _pump(tester, const AuraStat(label: 'Orders', value: '1,284', sub: 'new'));
    expect(find.bySemanticsLabel('Orders'), findsOneWidget);
    expect(find.bySemanticsLabel('new'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('right to left: the chevron is at the left', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraStat(label: 'Orders', value: '12', onTap: noop),
      direction: TextDirection.rtl,
    );
    expect(p['chevron'].left - p['container'].left, 12);
    expect(p['container'].right - p['label'].right, 12);
  });

  testWidgets('at 200% text nothing overflows and the tile grows', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraStat(
        label: 'Average order value',
        value: r'$1,234,567',
        sub: '+11.7% vs last month',
        onTap: noop,
      ),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    expect(p['sub'].bottom, lessThanOrEqualTo(p['container'].bottom));
    expect(p['label'].bottom, lessThanOrEqualTo(p['value'].top));
  });
}
