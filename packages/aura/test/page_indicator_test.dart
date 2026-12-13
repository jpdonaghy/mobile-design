import 'support/glass_shot.dart';

void _noop(int _) {}

String _label(int index, int total) => 'Go to update ${index + 1} of $total';

Widget _indicator({
  int current = 1,
  int count = 3,
  AuraPageIndicatorDensity density = AuraPageIndicatorDensity.standard,
  bool enabled = true,
  ValueChanged<int> onSelected = _noop,
}) => AuraPageIndicator(
  currentIndex: current,
  itemCount: count,
  density: density,
  enabled: enabled,
  semanticLabelBuilder: _label,
  onSelected: onSelected,
);

// Each target draws its own box and then its mark, both as animated containers.
List<Rect> _boxes(WidgetTester tester, int offset) {
  final List<Rect> all = tester
      .widgetList(
        find.descendant(of: find.byType(AuraPageIndicator), matching: find.byType(AnimatedContainer)),
      )
      .map((Widget w) => tester.getRect(find.byWidget(w)))
      .toList();
  return <Rect>[for (int i = offset; i < all.length; i += 2) all[i]];
}

List<Rect> _targets(WidgetTester tester) => _boxes(tester, 0);
List<Rect> _marks(WidgetTester tester) => _boxes(tester, 1);

void main() {
  goldens('page-indicator', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false, bool focused = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, focused: focused, child: child);
    const AuraPageIndicatorDensity compact = AuraPageIndicatorDensity.compact;
    final List<Widget> rows = <Widget>[
      _indicator(current: 0),
      _indicator(),
      _indicator(current: 2),
      _indicator(current: 2, count: 5),
      _indicator(density: compact),
      held(_indicator(), hovered: true),
      held(_indicator(), pressed: true),
      held(_indicator(), focused: true),
      _indicator(enabled: false),
    ];
    return sheet(<List<Widget>>[for (int r = 0; r < rows.length; r += 3) rows.sublist(r, r + 3)]);
  }, size: const Size(640, 340));

  testWidgets('standard: 48 targets, 9 dots, a 27 pill, 5 inside the edges', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _indicator());
    final List<Rect> targets = _targets(tester);
    expect(targets.map((Rect r) => r.size), everyElement(const Size(48, 48)));
    expect(targets[1].left - targets[0].left, 48, reason: 'the pitch');
    final List<Rect> marks = _marks(tester);
    expect(marks[0].size, const Size(9, 9));
    expect(marks[1].size, const Size(27, 9));
    expect(marks[1].left - targets[1].left, 10.5);
    expect(marks[1].center, targets[1].center);
    expect(parts.rectOf('row')!.width, 144);
  });

  testWidgets('compact: 44 targets and the same marks', (WidgetTester tester) async {
    await pumpAuraParts(tester, _indicator(density: AuraPageIndicatorDensity.compact));
    expect(_targets(tester).map((Rect r) => r.size), everyElement(const Size(44, 44)));
    expect(_marks(tester)[0].size, const Size(9, 9));
    expect(_marks(tester)[1].size, const Size(27, 9));
  });

  testWidgets('nothing for zero pages', (WidgetTester tester) async {
    await pumpAuraParts(tester, _indicator(count: 0));
    expect(find.byType(AnimatedContainer), findsNothing);
  });

  testWidgets('the shown mark is clamped, the source index is passed', (WidgetTester tester) async {
    final List<int> picked = <int>[];
    await pumpAuraParts(tester, _indicator(current: 7, onSelected: picked.add));
    expect(_marks(tester)[2].width, 27);
    await tester.tapAt(_targets(tester)[2].center);
    await tester.tapAt(_targets(tester)[0].center);
    expect(picked, <int>[2, 0], reason: 'the current mark is not deduped');
  });

  testWidgets('right to left reverses the order', (WidgetTester tester) async {
    await pumpAuraParts(tester, _indicator(current: 0), direction: TextDirection.rtl);
    expect(_marks(tester)[0].width, 27);
    expect(_marks(tester)[0].left, greaterThan(_marks(tester)[1].left));
  });

  testWidgets('semantics: one button per target, selected, enabled follows', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, _indicator());
    expect(
      tester.getSemantics(find.bySemanticsLabel('Go to update 2 of 3')),
      matchesSemantics(
        label: 'Go to update 2 of 3',
        isButton: true,
        isSelected: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
        hasSelectedState: true,
        isFocusable: true,
        hasFocusAction: true,
      ),
    );
    expect(
      tester.getSemantics(find.bySemanticsLabel('Go to update 1 of 3')),
      matchesSemantics(
        label: 'Go to update 1 of 3',
        isButton: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
        hasSelectedState: true,
        isFocusable: true,
        hasFocusAction: true,
      ),
    );
    handle.dispose();
  });

  testWidgets('disabled: no activation', (WidgetTester tester) async {
    final List<int> picked = <int>[];
    await pumpAuraParts(tester, _indicator(enabled: false, onSelected: picked.add));
    await tester.tapAt(_targets(tester)[0].center);
    expect(picked, isEmpty);
  });

  testWidgets('the current mark widens over 220 ms, and at once under reduced motion', (
    WidgetTester tester,
  ) async {
    await pumpAuraParts(tester, _indicator(current: 0));
    await pumpAuraParts(tester, _indicator(current: 1));
    await tester.pump(const Duration(milliseconds: 110));
    expect(_marks(tester)[1].width, inExclusiveRange(9, 27));
    await tester.pump(const Duration(milliseconds: 200));
    expect(_marks(tester)[1].width, 27);

    await pumpAuraParts(tester, _indicator(current: 0), reduceMotion: true);
    await pumpAuraParts(tester, _indicator(current: 1), reduceMotion: true);
    await tester.pump();
    expect(_marks(tester)[1].width, 27);
  });

  group('glass', () {
    Widget flat() => Center(child: _indicator());

    testWidgets('builds in light and dark, as wide and tall as the flat row', (WidgetTester tester) async {
      await pumpAuraParts(tester, flat());
      final Size flatSize = tester.getSize(find.byType(AuraPageIndicator));
      for (final Brightness b in Brightness.values) {
        await pumpGlass(tester, _indicator(), brightness: b);
        expect(tester.takeException(), isNull);
        expect(tester.getSize(find.byType(AuraPageIndicator)), flatSize);
      }
    });

    testWidgets('a tap on another page selects it once', (WidgetTester tester) async {
      final List<int> picked = <int>[];
      await pumpGlass(tester, _indicator(onSelected: picked.add));
      final Rect row = tester.getRect(find.byType(AuraPageIndicator));
      await tester.tapAt(Offset(row.left + 24, row.center.dy));
      for (int i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(picked, <int>[0]);
    });

    testWidgets('with transparency turned off it builds the flat form', (WidgetTester tester) async {
      await pumpGlass(tester, AuraReduceTransparency(enabled: true, child: _indicator()));
      expect(find.byType(AnimatedContainer), findsWidgets);
      expect(find.byType(AuraLensTrack), findsNothing);
    });
  });
}
