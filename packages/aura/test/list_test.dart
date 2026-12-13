import 'support/aura_tester.dart';

Widget _row(String title) => Padding(
  padding: const EdgeInsetsDirectional.only(top: 12, bottom: 12, end: 16),
  child: Align(alignment: AlignmentDirectional.centerStart, child: Text(title)),
);

Widget _well() => const SizedBox(width: 48, height: 50, child: ColoredBox(color: Color(0xFF8899AA)));

List<AuraListGroup> _groups({bool tappable = false}) => <AuraListGroup>[
  AuraListGroup(
    leading: _well(),
    onTap: tappable ? noop : null,
    semanticLabel: 'Monday 14',
    entries: <Widget>[_row('Morning run'), _row('Call the plumber')],
  ),
  AuraListGroup(leading: _well(), entries: <Widget>[_row('Book club')]),
  AuraListGroup(entries: <Widget>[_row('Bread'), _row('Milk')]),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget list, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    SizedBox(
      width: 360,
      child: AuraPartScope(registry: parts, child: list),
    ),
    density: density,
    textScale: textScale,
    direction: direction,
  );
  return parts;
}

void main() {
  goldens('list', () {
    return SizedBox(
      width: 560,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 24,
        children: <Widget>[
          AuraList(groups: _groups()),
          AuraList(groups: _groups(tappable: true)),
          const AuraList(groups: <AuraListGroup>[]),
        ],
      ),
    );
  }, size: const Size(640, 760));

  for (final AuraDensity density in AuraDensity.values) {
    final AuraSpacing spacing = AuraSpacing.of(density);
    testWidgets('${density.name}: paddings, gap and lines', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, AuraList(groups: _groups()), density: density);
      final Rect group = parts.rectOf('group')!;
      final Rect leading = parts.rectOf('leading')!;
      final Rect entries = parts.rectOf('entries')!;
      expect(group.width, 360);
      expect(leading.left - group.left, spacing.padScreen, reason: 'start padding');
      expect(leading.top - group.top, 12, reason: 'leading top');
      expect(entries.left - leading.right, 12, reason: 'gap to entries');
      expect(entries.right, group.right, reason: 'entries run to the trailing edge');
      final Rect between = parts.rectOf('group-line')!;
      expect(between.left, group.left, reason: 'between groups starts at the edge');
      expect(between.width, 360, reason: 'between groups spans the full width');
      expect(between.height, 1);
      final Rect inner = parts.rectOf('entry-line')!;
      expect(inner.height, 1);
      expect(inner.left, entries.left, reason: 'inside a group the line starts at the entries');
      expect(inner.right, group.right);
    });
  }

  testWidgets('a group without a well puts entries at the gutter', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraList(groups: <AuraListGroup>[AuraListGroup(entries: <Widget>[_row('Bread')])]),
    );
    expect(parts.rectOf('leading'), isNull);
    expect(parts.rectOf('entries')!.left - parts.rectOf('group')!.left, 20);
  });

  testWidgets('empty: label centred with 16 above and below, and no top inset', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, const AuraList(groups: <AuraListGroup>[]));
    final Rect label = parts.rectOf('empty-label')!;
    expect(find.text('Nothing to show'), findsOneWidget);
    expect(label.center.dx, tester.getCenter(find.byType(AuraList)).dx);
    expect(tester.getSize(find.byType(AuraList)).height, label.height + 32);
    expect(
      const AuraList(groups: <AuraListGroup>[]).topInset(AuraThemeData.compose(
        brightness: Brightness.light,
        palette: auraDefaultPalette,
        density: auraDefaultDensity,
        radius: auraDefaultRadius,
        card: auraDefaultCardStyle,
      )),
      0,
    );
  });

  testWidgets('a tappable group is one target with the given label', (WidgetTester tester) async {
    int taps = 0;
    await pumpAura(
      tester,
      SizedBox(
        width: 360,
        child: AuraList(
          groups: <AuraListGroup>[
            AuraListGroup(
              leading: _well(),
              semanticLabel: 'Monday 14',
              onTap: () => taps++,
              entries: <Widget>[_row('Morning run')],
            ),
          ],
        ),
      ),
    );
    expect(find.bySemanticsLabel('Monday 14'), findsOneWidget);
    await tester.tap(find.text('Morning run'));
    expect(taps, 1);
  });

  testWidgets('right to left: the well sits at the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraList(groups: _groups()),
      direction: TextDirection.rtl,
    );
    final Rect group = parts.rectOf('group')!;
    expect(group.right - parts.rectOf('leading')!.right, 20);
    expect(parts.rectOf('entries')!.left, group.left);
  });

  testWidgets('at 200% text nothing overflows', (WidgetTester tester) async {
    await _pump(tester, AuraList(groups: _groups()), textScale: 2);
    expect(tester.takeException(), isNull);
  });
}
