import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

void _noop(int _) {}

/// The specimen's variants, in its order.
List<Widget> _variants({ValueChanged<int>? onChanged = _noop}) {
  Widget row(int v) => SizedBox(
    width: 360,
    child: AuraRating(value: v, starSize: 40, onChanged: onChanged, groupLabel: 'Rating'),
  );
  return <Widget>[row(0), row(3), row(5)];
}

void main() {
  goldens('rating', () {
    Widget held(Widget child) => AuraShownState(pressed: true, child: child);
    final List<Widget> rest = _variants();
    return sheet(<List<Widget>>[
      <Widget>[...rest, ..._variants(onChanged: null).skip(1).take(1)],
      <Widget>[for (final Widget w in rest) held(w)],
    ]);
  }, size: const Size(1620, 200));

  testWidgets('default: 56 cells spread across 280 or more, hit area at least 48', (WidgetTester tester) async {
    final AuraPartRegistry p = await pumpAuraParts(
      tester,
      const SizedBox(width: 300, child: AuraRating(value: 2, onChanged: _noop)),
    );
    expect(p.rectOf('row')!.size, const Size(300, 56));
    final Size cell = tester.getSize(find.byType(AuraPressable).first);
    expect(cell, const Size(56, 56));
    expect(tester.getTopLeft(find.byType(AuraPressable).last).dx + 56, p.rectOf('row')!.right);
  });

  testWidgets('a tap reports the 1-based star; the current star is ignored', (WidgetTester tester) async {
    final List<int> got = <int>[];
    await pumpAuraParts(tester, SizedBox(width: 300, child: AuraRating(value: 3, onChanged: got.add)));
    await tester.tap(find.byType(AuraPressable).at(4));
    await tester.tap(find.byType(AuraPressable).at(2));
    expect(got, <int>[5]);
  });

  testWidgets('display mode has no tap targets', (WidgetTester tester) async {
    await pumpAuraParts(tester, const SizedBox(width: 300, child: AuraRating(value: 3)));
    expect(find.byType(AuraPressable), findsNothing);
  });

  testWidgets('right to left: the first star sits at the right', (WidgetTester tester) async {
    final List<int> got = <int>[];
    final AuraPartRegistry p = await pumpAuraParts(
      tester,
      SizedBox(width: 300, child: AuraRating(value: 0, onChanged: got.add)),
      direction: TextDirection.rtl,
    );
    expect(tester.getTopLeft(find.byType(AuraPressable).first).dx, p.rectOf('row')!.right - 56);
    await tester.tap(find.byType(AuraPressable).first);
    expect(got, <int>[1]);
  });

  group('semantics', () {
    testWidgets('input: adjustable, increase and decrease by one', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      final List<int> got = <int>[];
      await pumpAuraParts(
        tester,
        SizedBox(
          width: 300,
          child: AuraRating(value: 3, onChanged: got.add, groupLabel: 'Rating', requiredHint: 'Required'),
        ),
      );
      final SemanticsNode node = tester.getSemantics(find.byType(AuraRating));
      expect(node.label, 'Rating, Required');
      expect(node.hint, 'Required');
      expect(node.value, '3 of 5 stars');
      expect(node.increasedValue, '4 of 5 stars');
      expect(node.decreasedValue, '2 of 5 stars');
      final FinderBase<SemanticsNode> self = find.semantics.byLabel('Rating, Required');
      tester.semantics.performAction(self, SemanticsAction.increase);
      tester.semantics.performAction(self, SemanticsAction.decrease);
      expect(got, <int>[4, 2]);
      handle.dispose();
    });

    testWidgets('ends: no increase at count, no decrease at 0; display is not adjustable', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAuraParts(tester, const SizedBox(width: 300, child: AuraRating(value: 5, onChanged: _noop)));
      expect(tester.getSemantics(find.byType(AuraRating)).getSemanticsData().hasAction(SemanticsAction.increase), isFalse);
      await pumpAuraParts(tester, const SizedBox(width: 300, child: AuraRating(value: 3, groupLabel: 'Rating')));
      final SemanticsData d = tester.getSemantics(find.byType(AuraRating)).getSemanticsData();
      expect(d.hasAction(SemanticsAction.increase), isFalse);
      expect(d.hasAction(SemanticsAction.decrease), isFalse);
      expect(d.value, '3 of 5 stars');
      handle.dispose();
    });
  });

  testWidgets('keys: one Tab stop, one star a key, ends stop, display passed by', (WidgetTester tester) async {
    final List<int> got = <int>[];
    Future<void> pump(int value, {TextDirection direction = TextDirection.ltr, bool input = true}) =>
        pumpAura(
          tester,
          tabPage(
            Column(
              children: <Widget>[
                const SizedBox(width: 20, height: 20, child: Focus(child: SizedBox())),
                SizedBox(width: 300, child: AuraRating(value: value, onChanged: input ? got.add : null)),
                const SizedBox(width: 20, height: 20, child: Focus(child: SizedBox())),
              ],
            ),
          ),
          direction: direction,
        );
    Future<void> key(LogicalKeyboardKey k) => tester.sendKeyEvent(k);

    await pump(2);
    await key(LogicalKeyboardKey.tab); // the stop before
    await key(LogicalKeyboardKey.tab); // the rating, one stop
    await tester.pump();
    expect(tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible, isTrue);
    await key(LogicalKeyboardKey.arrowRight);
    await key(LogicalKeyboardKey.arrowUp);
    await key(LogicalKeyboardKey.arrowLeft);
    await key(LogicalKeyboardKey.arrowDown);
    await key(LogicalKeyboardKey.home);
    await key(LogicalKeyboardKey.end);
    expect(got, <int>[3, 3, 1, 1, 0, 5]);
    await key(LogicalKeyboardKey.tab); // leaves the rating
    await tester.pump();
    expect(tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible, isFalse);

    got.clear();
    await pump(5);
    await key(LogicalKeyboardKey.arrowRight);
    await key(LogicalKeyboardKey.end);
    await pump(0);
    await key(LogicalKeyboardKey.arrowLeft);
    await key(LogicalKeyboardKey.home);
    expect(got, isEmpty);

    await pump(2, direction: TextDirection.rtl);
    for (int i = 0; i < 3; i++) {
      await tester.pump();
      if (tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible) break;
      await key(LogicalKeyboardKey.tab);
    }
    await key(LogicalKeyboardKey.arrowLeft);
    expect(got, <int>[3]);

    await pump(2, input: false);
    expect(find.byType(AuraFocusRing), findsNothing);
  });

  testWidgets('at 200% text nothing changes or overflows', (WidgetTester tester) async {
    await pumpAuraParts(tester, const SizedBox(width: 300, child: AuraRating(value: 2, onChanged: _noop)), textScale: 2);
    expect(tester.takeException(), isNull);
  });
}
