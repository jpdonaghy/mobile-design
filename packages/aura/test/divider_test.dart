import 'support/aura_tester.dart';

Widget _row(Widget d) => SizedBox(width: 280, child: d);

void main() {
  goldens('divider', () {
    return sheet(<List<Widget>>[
      <Widget>[_row(const AuraDivider())],
      <Widget>[_row(const AuraDivider(dashed: true))],
      <Widget>[_row(const AuraDivider(y: 0))],
      <Widget>[_row(const AuraDivider(dashed: true, y: 0))],
    ]);
  }, size: const Size(360, 240));

  testWidgets('17 tall by default, 1 with no margin, full width', (WidgetTester tester) async {
    await pumpAura(tester, _row(const AuraDivider()));
    expect(tester.getSize(find.byType(AuraDivider)), const Size(280, 17));
    await pumpAura(tester, _row(const AuraDivider(y: 0, dashed: true)));
    expect(tester.getSize(find.byType(AuraDivider)), const Size(280, 1));
    await pumpAura(tester, _row(const AuraDivider(y: 12)));
    expect(tester.getSize(find.byType(AuraDivider)).height, 25);
  });

  testWidgets('the line is 1 thick and has no semantics', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(tester, AuraPartScope(registry: parts, child: _row(const AuraDivider())));
    expect(parts.rectOf('line')!.height, 1);
    expect(parts.rectOf('line')!.width, 280);
    expect(find.descendant(of: find.byType(AuraDivider), matching: find.byType(Semantics)).evaluate().where((e) => (e.widget as Semantics).properties.label != null), isEmpty);
  });
}
