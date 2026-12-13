import 'support/aura_tester.dart';

Widget _body() => const Text('Spending this month');
Widget _footer() => const SizedBox(height: 48, child: Center(child: Text('Download statement')));
Widget _sized(Widget c) => SizedBox(width: 320, child: c);

List<Widget> _variants() => <Widget>[
  _sized(AuraSectionContainer(child: _body())),
  _sized(AuraSectionContainer(variant: AuraSectionContainerVariant.rows, child: _body())),
  _sized(AuraSectionContainer(footer: _footer(), child: _body())),
  _sized(AuraSectionContainer(variant: AuraSectionContainerVariant.rows, footer: _footer(), child: _body())),
];

void main() {
  goldens('section_container', () => sheet(<List<Widget>>[_variants()]), size: const Size(760, 460));

  for (final AuraDensity density in AuraDensity.values) {
    final AuraSpacing s = AuraSpacing.of(density);
    testWidgets('body padding, ${density.name}', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _sized(AuraSectionContainer(child: _body())),
        density: density,
      );
      final Rect surface = parts.rectOf('surface')!, body = parts.rectOf('body')!;
      expect(body.width, 320);
      expect(body.height, 2 * s.padCard + tester.getSize(find.text('Spending this month')).height);
      expect(
        tester.getTopLeft(find.text('Spending this month')) - surface.topLeft,
        Offset(s.padCard, s.padCard),
      );
    });

    testWidgets('rows with footer, ${density.name}', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _sized(
          AuraSectionContainer(variant: AuraSectionContainerVariant.rows, footer: _footer(), child: _body()),
        ),
        density: density,
      );
      final Rect body = parts.rectOf('body')!,
          rule = parts.rectOf('divider')!,
          footer = parts.rectOf('footer')!;
      final Rect surface = parts.rectOf('surface')!;
      final double text = tester.getSize(find.text('Spending this month')).height;
      expect(body.height, text + s.s1, reason: 'top 4, bottom 0 with a footer');
      expect(rule.top - body.bottom, 6);
      expect(rule.height, 1);
      expect(rule.left - surface.left, s.padCard);
      expect(surface.right - rule.right, s.padCard);
      expect(footer.top - rule.bottom, 8);
      expect(surface.bottom - footer.bottom, 4);
      expect(footer.height, 48);
    });
  }

  testWidgets('footer block after the body is 67 tall', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _sized(AuraSectionContainer(footer: _footer(), child: _body())),
    );
    final Rect body = parts.rectOf('body')!, surface = parts.rectOf('surface')!;
    expect(surface.bottom - body.bottom, 67);
  });

  testWidgets('right to left flips the gutters', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _sized(AuraSectionContainer(footer: _footer(), child: _body())),
      direction: TextDirection.rtl,
    );
    final Rect surface = parts.rectOf('surface')!;
    expect(surface.right - tester.getTopRight(find.text('Spending this month')).dx, 20);
  });
}
