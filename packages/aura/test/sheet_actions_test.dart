import 'support/aura_tester.dart' hide AuraPartRects;

const Key _box = ValueKey<String>('footer');

const AuraSheetAction _withdraw = AuraSheetAction(label: 'Withdraw', onPressed: noop);
const AuraSheetAction _edit = AuraSheetAction(label: 'Edit dates', onPressed: noop);

/// A caller's row for the detail slot.
class _Fact extends StatelessWidget {
  const _Fact();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return Row(
      children: <Widget>[
        Expanded(child: Text('Balance after', style: aura.typography.labelSmall(color: aura.colors.ink.secondary))),
        Text('7 days', style: aura.typography.label(color: aura.colors.ink.primary)),
      ],
    );
  }
}

/// The specimen's variants, and a lone quiet one and an empty reserved line, each in a 360 wide
/// footer. Loading, the main one is busy and the quiet one waits.
List<Widget> _variants({bool loading = false}) {
  AuraSheetAction main(String label) => AuraSheetAction(label: label, onPressed: noop, loading: loading);
  final AuraSheetAction quiet = AuraSheetAction(label: 'Withdraw', onPressed: loading ? null : noop);
  return <Widget>[
    for (final Widget w in <Widget>[
      AuraSheetActions(primary: main('Edit dates'), secondary: quiet),
      AuraSheetActions(primary: main('Add to report')),
      AuraSheetActions(status: 'Requires 7 days notice', primary: main('Send request'), secondary: quiet),
      AuraSheetActions(
        status: 'Choose a reason first, then save the change to the whole team',
        statusTone: AuraSheetStatusTone.negative,
        reserveStatus: true,
        primary: main('Apply'),
      ),
      AuraSheetActions(status: 'Open through 30 November', detail: const _Fact(), primary: main('Request 5 days')),
      AuraSheetActions(reserveStatus: true, statusTone: AuraSheetStatusTone.negative, primary: main('Apply')),
      AuraSheetActions(secondary: quiet),
    ])
      SizedBox(width: 360, child: w),
  ];
}

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    SizedBox(key: _box, width: 360, child: child),
    density: density,
    textScale: textScale,
  );
  _origin = tester.getTopLeft(find.byKey(_box));
  return parts;
}

/// Parts' rectangles relative to the footer's own top-left corner.
extension on AuraPartRegistry {
  Rect operator [](String id) => rectOf(id)!.shift(-_origin);
}

Offset _origin = Offset.zero;

void main() {
  goldens('sheet-actions', () {
    Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget b in _variants()) held(b, pressed: true)],
      <Widget>[for (final Widget b in _variants()) held(b, focused: true)],
      _variants(loading: true),
    ];
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(1700, 860));

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      // The part is the button's tap area: at least 48, whatever the visible control.
      final double tap = spacing.controlH < 48 ? 48 : spacing.controlH;

      testWidgets('${density.name}: status, detail, the primary, then the secondary', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          const AuraSheetActions(status: '3 selected', detail: _Fact(), primary: _edit, secondary: _withdraw),
          density: density,
        );
        final Rect status = parts['status-line'], detail = parts['detail'];
        final Rect primary = parts['primary'], secondary = parts['secondary'];
        expect(status.top, 0);
        expect(detail.top - status.bottom, 8, reason: 'status to detail, s2');
        expect(primary.top - detail.bottom, 8, reason: 'detail to the buttons, s2');
        expect(secondary.top - primary.bottom, 8, reason: 'primary to secondary, s2');
        expect(secondary.bottom, tester.getSize(find.byKey(_box)).height, reason: 'the secondary is last');
        for (final Rect r in <Rect>[status, primary, secondary]) {
          expect(r.left, 0);
          expect(r.width, 360, reason: 'full width');
        }
        expect(primary.height, tap);
        expect(secondary.height, tap);
      });

      testWidgets('${density.name}: a lone action fills the width', (WidgetTester tester) async {
        for (final AuraSheetActions actions in <AuraSheetActions>[
          const AuraSheetActions(primary: _edit),
          const AuraSheetActions(secondary: _withdraw),
        ]) {
          final AuraPartRegistry parts = await _pump(tester, actions, density: density);
          final Rect only = parts[actions.primary != null ? 'primary' : 'secondary'];
          expect(only, Rect.fromLTWH(0, 0, 360, tap));
        }
      });
    }
  });

  testWidgets('a reserved status keeps its line, so the buttons stay when a message comes', (
    WidgetTester tester,
  ) async {
    AuraSheetActions apply(String? message) => AuraSheetActions(
      status: message,
      statusTone: AuraSheetStatusTone.negative,
      reserveStatus: true,
      primary: _edit,
    );
    final Rect before = (await _pump(tester, apply(null)))['primary'];
    final AuraPartRegistry parts = await _pump(tester, apply('Choose a reason first ' * 6));
    expect(parts['primary'], before);
    expect(parts['status-line'].height, 20, reason: 'one line of bodySmall 14/20');
    expect(before.top, 28, reason: 'the line and s2');
  });

  testWidgets('at 200% text nothing overflows', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraSheetActions(status: '3 selected', detail: _Fact(), primary: _edit, secondary: _withdraw),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    expect(parts['primary'].top, greaterThanOrEqualTo(parts['detail'].bottom));
    expect(parts['secondary'].top, greaterThanOrEqualTo(parts['primary'].bottom));
  });

  testWidgets('needs a primary or a secondary; the primary is never disabled', (WidgetTester tester) async {
    expect(() => AuraSheetActions(), throwsAssertionError);
    await pumpAura(
      tester,
      const AuraSheetActions(primary: AuraSheetAction(label: 'Apply', onPressed: null)),
    );
    expect(tester.takeException(), isAssertionError);
  });
}
