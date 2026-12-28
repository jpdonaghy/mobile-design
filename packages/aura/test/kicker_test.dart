import 'support/aura_tester.dart';

void main() {
  goldens('kicker', () {
    return sheet(<List<Widget>>[
      <Widget>[const AuraKicker(text: 'Try asking'), const AuraKicker(text: 'Net pay', color: AuraKickerColor.brand)],
      <Widget>[const AuraKicker(text: 'TODAY', color: AuraKickerColor.primary), const AuraKicker(text: 'Recommended')],
    ]);
  }, size: const Size(480, 160));

  testWidgets('one line of the kicker role: 20 tall, no padding', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(tester, AuraPartScope(registry: parts, child: const AuraKicker(text: 'Today')));
    expect(parts.rectOf('text')!.height, 20);
    expect(tester.getSize(find.byType(AuraKicker)).height, 20);
  });

  testWidgets('text is shown as written', (WidgetTester tester) async {
    await pumpAura(tester, const AuraKicker(text: 'Try asking'));
    expect(find.text('Try asking'), findsOneWidget);
  });

  testWidgets('muted and primary use secondary ink, brand uses the action colour', (WidgetTester tester) async {
    for (final brightness in Brightness.values) {
      final colors = AuraThemeData.compose(brightness: brightness).colors;
      Future<Color?> ink(AuraKickerColor c) async {
        await pumpAura(tester, AuraKicker(text: 'x', color: c), brightness: brightness);
        return tester.widget<Text>(find.text('x')).style!.color;
      }

      expect(await ink(AuraKickerColor.muted), colors.ink.secondary);
      expect(await ink(AuraKickerColor.primary), colors.ink.secondary);
      expect(await ink(AuraKickerColor.brand), colors.brand.primary);
    }
  });

  testWidgets('wraps at 200% text without overflow', (WidgetTester tester) async {
    await pumpAura(
      tester,
      const SizedBox(width: 80, child: AuraKicker(text: 'Try asking')),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
  });
}
