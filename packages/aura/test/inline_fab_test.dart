
import 'support/aura_tester.dart';

Widget _dot(BuildContext context) => SizedBox.square(
  dimension: 20,
  child: Center(
    child: DecoratedBox(
      decoration: BoxDecoration(color: context.aura.colors.contrast.positive, shape: BoxShape.circle),
      child: const SizedBox.square(dimension: 10),
    ),
  ),
);

List<Widget> _variants({VoidCallback? onPressed = noop}) => <Widget>[
  AuraInlineFab(label: 'Clock in', onPressed: onPressed),
  Builder(
    builder: (BuildContext context) => AuraInlineFab(
      leading: AuraIcon(name: AuraIconName.clock, size: 20, color: AuraInlineFab.foregroundOf(context)),
      label: 'Clock in',
      onPressed: onPressed,
    ),
  ),
  Builder(
    builder: (BuildContext context) =>
        AuraInlineFab(leading: _dot(context), label: 'Clocked in', detail: '2:41:08', onPressed: onPressed),
  ),
];

void main() {
  goldens('inline_fab', () {
    Widget held(Widget child) => AuraShownState(pressed: true, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget f in _variants()) held(f)],
      _variants(onPressed: null),
    ];
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(760, 240));

  for (final (AuraDensity density, double height) in <(AuraDensity, double)>[
    (AuraDensity.comfortable, 48),
    (AuraDensity.compact, 40),
    (AuraDensity.spacious, 52),
  ]) {
    testWidgets('${density.name}: $height tall, 48 tap area, 20 glyph padding and 9 gaps', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        Builder(
          builder: (BuildContext context) =>
              AuraInlineFab(leading: _dot(context), label: 'Clocked in', detail: '2:41:08', onPressed: noop),
        ),
        density: density,
      );
      final Rect surface = parts['surface'];
      final double pad = (height - 20) / 2;
      expect(surface.height, height);
      expect(parts['hit-area'].height, height < 48 ? 48 : height);
      expect(parts['leading'].left - surface.left, pad);
      expect(parts['label'].left - parts['leading'].right, 9);
      expect(parts['detail'].left - parts['label'].right, 9);
      expect(surface.right - parts['detail'].right, pad);
    });
  }

  testWidgets('a short pill is at least as wide as it is tall', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraInlineFab(label: 'Go', onPressed: noop),
    );
    expect(parts['surface'].width, greaterThanOrEqualTo(parts['surface'].height));
    expect(parts['hit-area'].width, greaterThanOrEqualTo(48));
  });

  testWidgets('right to left: the leading widget sits at the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      Builder(
        builder: (BuildContext context) =>
            AuraInlineFab(leading: _dot(context), label: 'Clock in', onPressed: noop),
      ),
      direction: TextDirection.rtl,
    );
    expect(parts['surface'].right - parts['leading'].right, 14);
  });

  testWidgets('at 200% text the pill keeps its height', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraInlineFab(label: 'Clock in', detail: '2:41:08', onPressed: noop),
      textScale: 2,
    );
    expect(parts['surface'].height, 48);
    expect(tester.takeException(), isNull);
  });

  testWidgets('it needs no screen slot, taps once, and an inert one does nothing', (
    WidgetTester tester,
  ) async {
    int taps = 0;
    await pumpAuraParts(tester, AuraInlineFab(label: 'Go', onPressed: () => taps++));
    await tester.tap(find.byType(AuraInlineFab));
    expect(taps, 1);
    await pumpAuraParts(tester, const AuraInlineFab(label: 'Go', onPressed: null));
    await tester.tap(find.byType(AuraInlineFab));
    expect(taps, 1);
  });

  testWidgets('one button node named by its label and detail', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, const AuraInlineFab(label: 'Clocked in', detail: '2:41:08', onPressed: noop));
    expect(find.bySemanticsLabel('Clocked in 2:41:08'), findsOneWidget);
    handle.dispose();
  });
}
