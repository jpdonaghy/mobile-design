import 'support/aura_tester.dart';

const AuraSemanticValue _span = AuraSemanticValue(
  visibleText: '14:00–22:30',
  spokenText: '2 PM to 10:30 PM',
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);
const AuraSemanticValue _status = AuraSemanticValue(
  visibleText: 'Approved',
  spokenText: 'Approved',
  direction: AuraSemanticValueDirection.contextual,
  kind: AuraSemanticValueKind.status,
);
const AuraSemanticValue _none = AuraSemanticValue(
  visibleText: '—',
  spokenText: 'No recorded hours',
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.absence,
);

void main() {
  goldens('big_value', () {
    return sheet(<List<Widget>>[
      <Widget>[const AuraBigValue(value: _span), const AuraBigValue(value: _status)],
      <Widget>[const AuraBigValue(value: _none)],
    ]);
  }, size: const Size(640, 240));

  testWidgets('one display line: 44 tall, no padding', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(tester, AuraPartScope(registry: parts, child: const AuraBigValue(value: _status)));
    expect(parts.rectOf('text')!.height, 44);
    expect(tester.getSize(find.byType(AuraBigValue)).height, 44);
  });

  testWidgets('absence takes the secondary ink, others the primary', (WidgetTester tester) async {
    Future<Color?> ink(AuraSemanticValue v) async {
      await pumpAura(tester, AuraBigValue(value: v));
      final RichText t = tester.widget<RichText>(find.descendant(of: find.byType(AuraBigValue), matching: find.byType(RichText)));
      final InlineSpan inner = (t.text as TextSpan).children!.single;
      return inner.style?.color;
    }

    final aura = AuraThemeData.compose(
      brightness: Brightness.light,
      palette: auraDefaultPalette,
      density: auraDefaultDensity,
      radius: auraDefaultRadius,
      card: auraDefaultCardStyle,
    );
    expect(await ink(_status), aura.colors.ink.primary);
    expect(await ink(_span), aura.colors.ink.primary);
    expect(await ink(_none), aura.colors.ink.secondary);
  });

  testWidgets('isolated text is wrapped in a bidi isolate', (WidgetTester tester) async {
    await pumpAura(tester, const AuraBigValue(value: _span));
    expect(_span.displayText, '\u2066' '14:00\u201322:30' '\u2069');
    expect(find.textContaining('14', findRichText: true), findsOneWidget);
  });

  testWidgets('speaks the spoken text as one node', (WidgetTester tester) async {
    final SemanticsHandle h = tester.ensureSemantics();
    await pumpAura(tester, const AuraBigValue(value: _span));
    expect(find.bySemanticsLabel('2 PM to 10:30 PM'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('14')), findsNothing);
    h.dispose();
  });

  testWidgets('wraps at 200% text and in RTL without overflow', (WidgetTester tester) async {
    await pumpAura(
      tester,
      const SizedBox(width: 120, child: AuraBigValue(value: _status)),
      textScale: 2,
      direction: TextDirection.rtl,
    );
    expect(tester.takeException(), isNull);
    expect(tester.getSize(find.byType(AuraBigValue)).height, greaterThan(88));
  });
}
