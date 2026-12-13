import 'support/aura_tester.dart';

const List<String> _variants = <String>['rows', 'card-and-rows', 'two-groups', 'no-heading'];

Widget _rows() => const Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: <Widget>[
    AuraListRow(title: 'Groceries', right: '42.10'),
    AuraListRow(title: 'Bus pass', right: '25.00', last: true),
  ],
).fullBleed();

Widget _card(String text) => AuraCard(child: Text(text));

Widget _variant(String v) => Builder(
  builder: (BuildContext context) => SizedBox(
    width: 360,
    child: switch (v) {
      'card-and-rows' => AuraGroup(
        header: const AuraSectionHeader(label: 'Recent activity'),
        children: <Widget>[_card('Booked for Thursday at 9:00.'), _rows()],
      ),
      'two-groups' => Column(
        mainAxisSize: MainAxisSize.min,
        spacing: context.aura.spacing.sectioned,
        children: <Widget>[
          AuraGroup(
            header: const AuraSectionHeader(label: 'Recent activity'),
            children: <Widget>[_rows()],
          ),
          AuraGroup(
            header: const AuraSectionHeader(label: 'Recent activity'),
            children: <Widget>[_rows()],
          ),
        ],
      ),
      'no-heading' => AuraGroup(children: <Widget>[_card('Spending'), _card('Savings')]),
      _ => AuraGroup(
        header: const AuraSectionHeader(label: 'Recent activity'),
        children: <Widget>[_rows()],
      ),
    },
  ),
);

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
  double textScale = 1,
}) async {
  return pumpAuraParts(
    tester,
    child,
    density: density,
    direction: direction,
    textScale: textScale,
    size: const Size(800, 900),
  );
}

void main() {
  goldens(
    'group',
    () => sheet(<List<Widget>>[
      <Widget>[for (final String v in _variants) _variant(v)],
    ]),
    size: const Size(1600, 520),
  );

  group('vertical rhythm', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: blocks sit grouped apart, a card gets the gutter', (tester) async {
        final AuraSpacing s = AuraSpacing.of(density);
        final AuraPartRegistry p = await _pump(tester, _variant('no-heading'), density: density);
        final Finder cards = find.byType(AuraCard);
        expect(cards, findsNWidgets(2));
        final Rect a = tester.getRect(cards.at(0)), b = tester.getRect(cards.at(1));
        expect(b.top - a.bottom, s.grouped);
        expect(p.rectOf('gap')!.height, s.grouped);
        expect(a.left, tester.getTopLeft(find.byType(AuraGroup)).dx + s.padScreen);
        expect(a.width, 360 - 2 * s.padScreen);
      });
    }
  });

  testWidgets('a section header opener adds no gap and rows sit close to it', (tester) async {
    final AuraPartRegistry p = await _pump(tester, _variant('rows'));
    expect(p.rectOf('gap'), isNull, reason: 'the header owns its bottom gap');
    final Rect header = p.rectOf('header')!, body = p.rectOf('body-block')!;
    expect(header.width, 360, reason: 'a bare header takes no gutter');
    expect(body.width, 360, reason: 'full-bleed rows reach both edges');
    expect(body.top - header.bottom, 0, reason: 'related less the rows\' top inset');
  });

  testWidgets('a plain header is followed by a related gap', (tester) async {
    final AuraSpacing s = AuraSpacing.of(auraDefaultDensity);
    final AuraPartRegistry p = await _pump(
      tester,
      SizedBox(
        width: 360,
        child: AuraGroup(header: const Text('Plain'), children: <Widget>[_card('Body')]),
      ),
    );
    expect(p.rectOf('body-block')!.top - p.rectOf('header')!.bottom, s.related);
  });

  testWidgets('right to left: gutters are symmetric', (tester) async {
    final AuraPartRegistry p = await _pump(tester, _variant('no-heading'), direction: TextDirection.rtl);
    final Rect group = tester.getRect(find.byType(AuraGroup)), block = p.rectOf('body-block')!;
    expect(group.right - block.right, 20);
    expect(block.left - group.left, 20);
  });

  testWidgets('at 200% text nothing throws', (tester) async {
    for (final String v in _variants) {
      await _pump(tester, _variant(v), textScale: 2);
      expect(tester.takeException(), isNull, reason: v);
    }
  });
}
