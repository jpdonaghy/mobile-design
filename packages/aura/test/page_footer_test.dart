import 'package:aura/src/components/toast/toast_obstruction.dart';

import 'support/aura_tester.dart';

Widget _footer(String label, {AuraIconName? icon}) => SizedBox(
  width: 390,
  child: AuraPageFooter(
    child: AuraButton(label: label, icon: icon, full: true, onPressed: noop),
  ),
);

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
  EdgeInsets inset = EdgeInsets.zero,
  Size size = sheetSize,
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    MediaQuery(
      data: MediaQueryData(size: size, padding: inset),
      child: AuraPartScope(registry: parts, child: child),
    ),
    density: density,
    direction: direction,
    size: size,
  );
  return parts;
}

void main() {
  goldens('page-footer', () {
    final List<List<Widget>> rows = <List<Widget>>[
      <Widget>[_footer('Approve')],
      <Widget>[_footer('Continue', icon: AuraIconName.arrowRight)],
    ];
    return sheet(rows);
  }, size: const Size(480, 360));

  for (final AuraDensity density in AuraDensity.values) {
    testWidgets('${density.name}: gutters, top 12, bottom 28, height', (WidgetTester tester) async {
      final AuraSpacing spacing = AuraSpacing.of(density);
      final AuraPartRegistry parts = await _pump(tester, _footer('Approve'), density: density);
      final Rect surface = parts['foot-surface'], child = parts['child'];
      expect(surface.width, 390);
      expect(child.left - surface.left, spacing.padScreen);
      expect(surface.right - child.right, spacing.padScreen);
      expect(child.top - surface.top, 12);
      expect(surface.bottom - child.bottom, 28);
      expect(surface.height, child.height + 12 + 28);
    });
  }

  testWidgets('a comfortable 48 button with no inset makes an 88 footer', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _footer('Approve'));
    expect(parts['foot-surface'].height, 88);
  });

  testWidgets('a larger bottom inset wins, a smaller one does not', (WidgetTester tester) async {
    AuraPartRegistry parts = await _pump(tester, _footer('Approve'), inset: const EdgeInsets.only(bottom: 34));
    expect(parts['foot-surface'].bottom - parts['child'].bottom, 34);
    parts = await _pump(tester, _footer('Approve'), inset: const EdgeInsets.only(bottom: 5));
    expect(parts['foot-surface'].bottom - parts['child'].bottom, 28);
  });

  testWidgets('the top inset is not applied', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      _footer('Approve'),
      inset: const EdgeInsets.only(top: 59),
    );
    expect(parts['child'].top - parts['foot-surface'].top, 12);
  });

  testWidgets('right to left keeps the gutters even', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _footer('Approve'), direction: TextDirection.rtl);
    expect(parts['child'].left - parts['foot-surface'].left, 20);
    expect(parts['foot-surface'].right - parts['child'].right, 20);
  });

  testWidgets('it registers as an obstruction the size of the footer', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _footer('Approve'));
    final List<RenderBox> boxes = ToastObstructions.instance.boxes.toList();
    expect(boxes, hasLength(1));
    expect(boxes.single.size.height, parts['foot-surface'].height);
  });
}
