
import 'support/glass_shot.dart';

Widget _dot(BuildContext context) => SizedBox.square(
  dimension: 24,
  child: Center(
    child: DecoratedBox(
      decoration: BoxDecoration(color: context.aura.colors.contrast.positive, shape: BoxShape.circle),
      child: const SizedBox.square(dimension: 12),
    ),
  ),
);

/// The specimen's variants, in its order.
List<Widget> _variants({VoidCallback? onPressed = noop}) => <Widget>[
  AuraFab.circle(icon: AuraIconName.plus, semanticLabel: 'New request', onPressed: onPressed),
  AuraFab.pill(label: 'New request', onPressed: onPressed),
  Builder(
    builder: (BuildContext context) => AuraFab.pill(
      leading: AuraIcon(name: AuraIconName.plus, size: 24, color: AuraFab.foregroundOf(context)),
      label: 'Add note',
      onPressed: onPressed,
    ),
  ),
  AuraFab.pill(label: 'Break', detail: '0:45', onPressed: onPressed),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget fab, {
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
}) async {
  return pumpAuraParts(
    tester,
    AuraFabRegistry.specimen(child: fab),
    textScale: textScale,
    direction: direction,
    reduceMotion: reduceMotion,
  );
}

void main() {
  goldens('fab', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget f in _variants()) held(f, hovered: true)],
      <Widget>[for (final Widget f in _variants()) held(f, pressed: true)],
      _variants(onPressed: null),
    ];
    return AuraFabRegistry.specimen(
      child: sheet(<List<Widget>>[
        for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
      ]),
    );
  }, size: const Size(1040, 400));

  testWidgets('the circle is 56 with a 60 tap area and a centred 24 glyph', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraFab.circle(icon: AuraIconName.plus, semanticLabel: 'New request', onPressed: noop),
    );
    expect(parts['surface'].size, const Size.square(56));
    expect(parts['hit-area'].size, const Size.square(60));
    expect(parts['icon'].size, const Size.square(24));
    expect(parts['icon'].center, parts['surface'].center);
  });

  testWidgets('the pill is 56 tall with 16 of padding and 9 gaps', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      Builder(
        builder: (BuildContext context) =>
            AuraFab.pill(leading: _dot(context), label: 'On', detail: '3:12', onPressed: noop),
      ),
    );
    final Rect surface = parts['surface'];
    expect(surface.height, 56);
    expect(parts['hit-area'].height, 60);
    expect(parts['leading'].left - surface.left, 16);
    expect(parts['label'].left - parts['leading'].right, 9);
    expect(parts['detail'].left - parts['label'].right, 9);
    expect(surface.right - parts['detail'].right, 16);
  });

  testWidgets('the pill is at most 2.5 circles wide: the label shortens, the detail stays whole', (
    WidgetTester tester,
  ) async {
    AuraPartRegistry parts = await _pump(
      tester,
      const AuraFab.pill(label: 'On', detail: '2:41:08', onPressed: noop),
    );
    final double detail = parts['detail'].width;
    final double label = parts['label'].width;
    parts = await _pump(
      tester,
      Builder(
        builder: (BuildContext context) => AuraFab.pill(
          leading: _dot(context),
          label: 'Clocked in for the day',
          detail: '2:41:08',
          onPressed: noop,
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(parts['surface'].width, 140);
    expect(parts['detail'].width, detail);
    expect(parts['surface'].right - parts['detail'].right, 16);
    // Enlarged text raises the cap with it, so what fitted still fits.
    parts = await _pump(
      tester,
      const AuraFab.pill(label: 'On', detail: '2:41:08', onPressed: noop),
      textScale: 2,
    );
    expect(parts['surface'].width, greaterThan(140));
    expect(parts['label'].width, closeTo(label * 2, 1));
  });

  testWidgets('a short pill is at least 56 wide', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, const AuraFab.pill(label: 'Go', onPressed: noop));
    expect(parts['surface'].width, greaterThanOrEqualTo(56));
  });

  testWidgets('right to left: the leading widget sits at the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      Builder(
        builder: (BuildContext context) =>
            AuraFab.pill(leading: _dot(context), label: 'Clocked in', onPressed: noop),
      ),
      direction: TextDirection.rtl,
    );
    expect(parts['surface'].right - parts['leading'].right, 16);
  });

  testWidgets('at 200% text the pill keeps its height and nothing overflows', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraFab.pill(label: 'New request', detail: '2:41:08', onPressed: noop),
      textScale: 2,
    );
    expect(parts['surface'].height, 56);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a tap fires on release and an inert button does nothing', (WidgetTester tester) async {
    int taps = 0;
    await _pump(tester, AuraFab.pill(label: 'Go', onPressed: () => taps++));
    await tester.tap(find.byType(AuraFab));
    expect(taps, 1);
    await _pump(tester, const AuraFab.pill(label: 'Go', onPressed: null));
    await tester.tap(find.byType(AuraFab));
    expect(taps, 1);
  });

  testWidgets('it is one button node named by its label and detail', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(tester, const AuraFab.pill(label: 'Clocked in', detail: '2:41:08', onPressed: noop));
    expect(find.bySemanticsLabel('Clocked in 2:41:08'), findsOneWidget);
    expect(find.bySemanticsLabel('2:41:08'), findsNothing, reason: 'the text inside is not read again');
    handle.dispose();
  });

  group('in glass', () {
    Widget screen({VoidCallback? onPressed = noop}) => SizedBox(
      width: 360,
      height: 640,
      child: AuraScreen(
        fab: AuraFab.pill(label: 'New request', detail: '2:41', onPressed: onPressed),
        children: const <Widget>[],
      ),
    );

    testWidgets('built through a screen it is the size of the flat button, light and dark', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, screen(), size: const Size(360, 640));
      final Size flat = tester.getSize(find.byType(AuraFab));
      for (final Brightness b in Brightness.values) {
        await pumpGlass(tester, screen(), brightness: b, size: const Size(360, 640));
        expect(find.byType(AuraGlassPane), findsOneWidget);
        expect(tester.getSize(find.byType(AuraFab)), flat);
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('a tap fires once', (WidgetTester tester) async {
      int taps = 0;
      await pumpGlass(tester, screen(onPressed: () => taps++), size: const Size(360, 640));
      await tester.tap(find.byType(AuraFab));
      await tester.pump(const Duration(milliseconds: 400));
      expect(taps, 1);
    });

    testWidgets('disabled, or in flat, it is the flat form', (WidgetTester tester) async {
      await pumpGlass(tester, screen(onPressed: null), size: const Size(360, 640));
      expect(find.byType(AuraGlassPane), findsNothing);
      await pumpAura(tester, screen(), size: const Size(360, 640));
      expect(find.byType(AuraGlassPane), findsNothing);
    });
  });
}
