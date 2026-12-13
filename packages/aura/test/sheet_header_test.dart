import 'support/aura_tester.dart';

const String _close = 'Close details';

/// The specimen's variants, in its order.
List<Widget> _variants({VoidCallback? onClose = noop}) => <Widget>[
  AuraSheetHeader(title: 'Shipping details', closeSemanticLabel: _close, onClose: onClose),
  AuraSheetHeader(
    title: 'Aug 17 – 21',
    subtitle: 'Time off',
    badgeLabel: 'Pending',
    closeSemanticLabel: _close,
    onClose: onClose,
  ),
  AuraSheetHeader(
    kicker: 'Trip to Lisbon',
    title: 'Boarding passes',
    closeSemanticLabel: _close,
    onClose: onClose,
  ),
  AuraSheetHeader(
    title: 'Receipt',
    subtitle: 'Harbour Cafe, 12 Oct',
    action: const AuraSheetHeaderAction(icon: AuraIconName.share, semanticLabel: 'Share', onPressed: noop),
    closeSemanticLabel: _close,
    onClose: onClose,
  ),
  AuraSheetHeader(
    kicker: 'Step 2 of 4',
    kickerAccessory: const AuraBadge(label: 'Draft', tone: AuraBadgeTone.info),
    title: 'Delivery address',
    closeSemanticLabel: _close,
    onClose: onClose,
  ),
  AuraSheetHeader(
    title: 'Quarterly neighbourhood garden planning committee notes',
    subtitle: 'Shared with 12 people',
    closeSemanticLabel: _close,
    onClose: onClose,
  ),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget header, {
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: 420, child: header),
    textScale: textScale,
    direction: direction,
  );
}

void main() {
  goldens(
    'sheet-header',
    () => sheet(<List<Widget>>[
      for (final Widget h in _variants()) <Widget>[SizedBox(width: 420, child: h)],
      <Widget>[SizedBox(width: 420, child: _variants(onClose: null).first)],
    ]),
    size: const Size(480, 800),
  );

  testWidgets('Close keeps a 48 tap area, gaps are 8 and 4', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(tester, _variants()[3]);
    expect(p['close'].size, const Size(48, 48));
    expect(p['close'].left - p['action'].right, 4);
    expect(p['action'].left - p['identity'].right, 8);
    // The action's place is Close's 44, level with it.
    expect(p['action'].size, const Size(48, 48));
    expect(p['action'].top, p['close'].top);
  });

  testWidgets('a title alone centres on Close; richer identity sits at the top', (WidgetTester tester) async {
    AuraPartRegistry p = await _pump(tester, _variants()[0]);
    expect(p['title'].center.dy, closeTo(p['close'].center.dy, 0.5));
    p = await _pump(tester, _variants()[1]);
    expect(p['close'].top + 2, closeTo(p['identity'].top, 0.5));
  });

  testWidgets('kicker, title and subtitle gaps are 4', (WidgetTester tester) async {
    AuraPartRegistry p = await _pump(tester, _variants()[1]);
    expect(p['subtitle'].top - p['title'].bottom, 4);
    p = await _pump(tester, _variants()[2]);
    expect(p['title'].top - p['kicker'].bottom, 4);
  });

  testWidgets('at 200% nothing runs under Close', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(tester, _variants()[5], textScale: 2);
    expect(p['identity'].right, lessThanOrEqualTo(p['close'].left));
  });

  testWidgets('right to left puts Close at the left edge', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(tester, _variants()[0], direction: TextDirection.rtl);
    expect(p['close'].left, lessThan(p['identity'].left));
  });

  testWidgets('identity is one heading with the joined text', (WidgetTester tester) async {
    final SemanticsHandle h = tester.ensureSemantics();
    await _pump(tester, _variants()[1]);
    expect(find.bySemanticsLabel('Aug 17 – 21, Time off, Pending'), findsOneWidget);
    expect(find.bySemanticsLabel(_close), findsOneWidget);
    h.dispose();
  });
}
