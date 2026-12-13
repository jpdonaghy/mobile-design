import 'support/aura_tester.dart';

const List<AuraTableColumn> _columns = <AuraTableColumn>[
  AuraTableColumn(key: 'date', label: 'Date'),
  AuraTableColumn(key: 'desc', label: 'Description'),
  AuraTableColumn(key: 'amt', label: 'Amount', align: AuraTableAlign.end, mono: true),
];

const List<Map<String, String>> _rows = <Map<String, String>>[
  {'date': 'May 12', 'desc': 'Direct deposit', 'amt': r'$3,737.00'},
  {'date': 'May 14', 'desc': 'Groceries', 'amt': r'$84.15'},
  {'date': 'May 28', 'desc': 'Refund', 'amt': r'$1,016.40'},
];

const Map<String, String> _total = {'desc': 'Total', 'amt': r'$4,837.55'};

Widget _table({bool dense = false, Map<String, String>? total}) => SizedBox(
  width: 390,
  child: AuraTable(columns: _columns, rows: _rows, dense: dense, total: total),
);

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget table, {
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    table,
    density: density,
    direction: direction,
    size: const Size(480, 720),
  );
}

void main() {
  goldens('table', () => sheet(<List<Widget>>[
    <Widget>[_table()],
    <Widget>[_table(dense: true)],
    <Widget>[_table(total: _total)],
  ]), size: const Size(480, 760));

  for (final AuraDensity density in AuraDensity.values) {
    final AuraSpacing spacing = AuraSpacing.of(density);
    testWidgets('rows, ${density.name}: height, padding, rules', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _table(total: _total), density: density);
      expect(parts.rectOf('body-row')!.height, spacing.rowH, reason: 'minimum row height');
      expect(parts.rectOf('header-row')!.height, 12 + 20 + 12, reason: 'header has no minimum');
      expect(parts.rectOf('header-hairline')!.height, 1);
      expect(parts.rectOf('row-hairline')!.height, 1);
      expect(parts.rectOf('total-rule')!.height, 1.5);
      expect(parts.rectOf('closing-hairline')!.height, 1);
      expect(parts.rectOf('header-hairline')!.width, 390, reason: 'rules cross the full width');
      final Rect first = tester.getRect(find.text('Date'));
      expect(first.left - parts.rectOf('header-row')!.left, spacing.padScreen, reason: 'side margin');
    });
  }

  testWidgets('dense: no minimum height, 8 above and below', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _table(dense: true));
    expect(parts.rectOf('body-row')!.height, 8 + 20 + 8);
    expect(parts.rectOf('header-row')!.height, 8 + 20 + 8);
  });

  testWidgets('no total: no closing line after the last row', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _table());
    expect(parts.rectOf('closing-hairline'), isNull);
    expect(parts.rectOf('total-rule'), isNull);
    final Rect last = tester.getRect(find.text('Refund'));
    final Rect hairline = parts.rectOf('row-hairline')!;
    expect(hairline.bottom, lessThan(last.top), reason: 'lines fall between rows only');
  });

  testWidgets('end columns mirror in right to left', (WidgetTester tester) async {
    await _pump(tester, _table(), direction: TextDirection.rtl);
    final double start = tester.getRect(find.text('Date')).right;
    final double end = tester.getRect(find.text('Amount')).left;
    expect(start, greaterThan(end));
  });
}
