import 'dart:ui' show Tristate;

import 'package:aura/src/components/tabs/tabs_layout.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const List<AuraTabsItem> _two = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'activity', label: 'Activity'),
];

const List<AuraTabsItem> _four = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'activity', label: 'Activity'),
  AuraTabsItem(id: 'files', label: 'Files'),
  AuraTabsItem(id: 'team', label: 'Team'),
];

const List<AuraTabsItem> _six = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'activity', label: 'Activity'),
  AuraTabsItem(id: 'documents', label: 'Documents'),
  AuraTabsItem(id: 'team', label: 'Team members'),
  AuraTabsItem(id: 'billing', label: 'Billing history'),
  AuraTabsItem(id: 'settings', label: 'Settings'),
];

const List<AuraTabsItem> _counts = <AuraTabsItem>[
  AuraTabsItem(id: 'requests', label: 'Requests', count: 3),
  AuraTabsItem(id: 'messages', label: 'Messages', count: 12),
  AuraTabsItem(id: 'files', label: 'Files', count: 0),
];

void _noop(String _) {}

Widget _nav(
  List<AuraTabsItem> items,
  String value, {
  ValueChanged<String> onChange = _noop,
  double width = 390,
}) => SizedBox(
  width: width,
  child: AuraTabs(items: items, value: value, onChange: onChange, semanticLabel: 'Workspace sections'),
);

/// Pumps [nav] under a part scope and returns where its parts landed.
/// The rectangles of every tab, in tab order: the boxes the rail places, the bar's room included.
List<Rect> _items(WidgetTester tester) => <Rect>[
  for (final Element e
      in find
          .ancestor(of: find.byType(AuraPressable), matching: find.byType(PositionedDirectional))
          .evaluate())
    tester.getRect(find.byWidget(e.widget)),
];

ScrollPosition _position(WidgetTester tester) =>
    tester.state<ScrollableState>(find.byType(Scrollable)).position;

/// [nav] between two other focusable things, the first focused, under the app's default key
/// bindings (which a bare test tree lacks): Tab moves focus, arrows try to.
Widget _keys(Widget nav) => Shortcuts(
  shortcuts: WidgetsApp.defaultShortcuts,
  child: Actions(
    actions: WidgetsApp.defaultActions,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Focus(autofocus: true, debugLabel: 'before', child: const SizedBox.square(dimension: 10)),
        nav,
        Focus(debugLabel: 'after', child: const SizedBox.square(dimension: 10)),
      ],
    ),
  ),
);

const TabsMetrics _metrics = TabsMetrics(
  gutter: 20,
  padding: 16,
  gap: 4,
  countGap: 8,
  clearance: 4,
  tapTarget: 48,
  bar: 3,
);

void main() {
  goldens('tabs', () {
    Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    Widget row(List<Widget> children) => Row(mainAxisSize: MainAxisSize.min, spacing: 24, children: children);
    return Column(
      mainAxisSize: MainAxisSize.min,
      spacing: 24,
      children: <Widget>[
        row(<Widget>[_nav(_two, 'overview'), _nav(_four, 'files')]),
        row(<Widget>[_nav(_six, 'overview'), _nav(_six, 'billing')]),
        row(<Widget>[_nav(_counts, 'requests'), _nav(_counts, 'messages')]),
        row(<Widget>[
          held(_nav(_four, 'activity'), pressed: true),
          held(_nav(_four, 'activity'), focused: true),
        ]),
      ],
    );
  }, size: const Size(880, 312));

  group('dimensions', () {
    for (final AuraDensity density in AuraDensity.values) {
      final double gutter = AuraSpacing.of(density).padScreen;

      testWidgets(
        '${density.name}: rail 48, gutter $gutter, tab padding 16, gap 4, bar 3 as wide as the tab',
        (tester) async {
          final AuraPartRegistry parts = await pumpAuraParts(tester, _nav(_four, 'overview'), density: density);
          final Rect rail = parts['rail-surface'], label = parts['label'], bar = parts['bar'];
          final List<Rect> items = _items(tester);
          expect(rail.size, const Size(390, 48));
          expect(items.first.left - rail.left, gutter, reason: 'the first tab starts at the gutter');
          expect(
            items.last.right,
            lessThan(rail.right - gutter),
            reason: 'four fit, the rest of the rail is empty',
          );
          for (final Rect item in items) {
            expect(item.height, 48);
            expect(item.width, greaterThanOrEqualTo(48));
          }
          for (int i = 1; i < items.length; i++) {
            expect(items[i].left - items[i - 1].right, 4, reason: 'gap between tabs');
          }
          expect(label.left - items.first.left, 16, reason: 'tab padding');
          expect(items.first.right - label.right, 16);
          expect(bar.height, 3);
          expect(bar.left, items.first.left, reason: 'the bar spans the whole chosen tab');
          expect(bar.width, items.first.width);
          expect(bar.bottom, rail.bottom, reason: 'on the rail bottom edge, over the hairline');
          expect(
            label.center.dy - rail.top,
            closeTo((48 - 3) / 2, 0.5),
            reason: 'centred above the bar room',
          );
        },
      );
    }
  });

  testWidgets('the press wash and the focus ring stop at the bar top; the whole tab takes the touch', (
    tester,
  ) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      AuraShownState(pressed: true, focused: true, child: _nav(_four, 'overview')),
    );
    final Rect tab = _items(tester).first, bar = parts['bar'];
    expect(bar.top, tab.top + 45);
    expect(parts['press-layer'], Rect.fromLTRB(tab.left, tab.top, tab.right, bar.top));
    expect(parts['focus-ring'], parts['press-layer'], reason: 'the ring is drawn inside the same box');

    // At 200% text the rail is 51 and the pressable 48: a touch on the bar's room still counts.
    final List<String> asked = <String>[];
    await pumpAuraParts(tester, _nav(_two, 'overview', onChange: asked.add), textScale: 2);
    final Rect other = _items(tester).last;
    await tester.tapAt(Offset(other.center.dx, other.bottom - 1));
    expect(asked, <String>[_two.last.id]);
  });

  testWidgets('the chosen label is bold, and choosing moves nothing', (tester) async {
    await pumpAura(tester, _nav(_four, 'overview'));
    final List<Rect> before = _items(tester);
    FontWeight? weight(String text) =>
        tester.renderObject<RenderParagraph>(find.text(text)).text.style?.fontWeight;
    expect(weight('Overview'), FontWeight.w700);
    expect(weight('Files'), FontWeight.w500);
    await pumpAura(tester, _nav(_four, 'files'));
    expect(weight('Overview'), FontWeight.w500);
    expect(weight('Files'), FontWeight.w700);
    expect(_items(tester), before, reason: 'every label is measured at its bold width');
  });

  testWidgets('a short label still has a 48 wide tab, its label centred', (tester) async {
    await pumpAuraParts(
      tester,
      _nav(const <AuraTabsItem>[AuraTabsItem(id: 'a', label: 'A'), AuraTabsItem(id: 'b', label: 'B')], 'a'),
    );
    final Rect item = _items(tester).first;
    expect(item.width, 48);
    expect(tester.getCenter(find.text('A')).dx, closeTo(item.center.dx, 0.5));
  });

  testWidgets('counts: a badge 8 after the label, centred on its line, 9+ above nine, none at 0', (
    tester,
  ) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    final AuraPartRegistry parts = await pumpAuraParts(tester, _nav(_counts, 'requests'));
    final Rect label = parts['label'], count = parts['count'], item = _items(tester).first;
    expect(count.height, 18);
    expect(count.left - label.right, 8);
    expect(count.center.dy, closeTo(label.center.dy, 0.5));
    expect(item.right - count.right, inInclusiveRange(16, 17), reason: 'tab padding, the count rounded up');
    expect(find.byType(AuraBadge), findsNWidgets(2), reason: 'a zero count shows nothing');
    expect(find.text('3'), findsOneWidget);
    expect(find.text('9+'), findsOneWidget);
    expect(tester.getSemantics(find.text('Requests')).getSemanticsData().label, 'Requests, 3');
    expect(tester.getSemantics(find.text('Messages')).getSemanticsData().label, 'Messages, 12');
    expect(tester.getSemantics(find.text('Files')).getSemanticsData().label, 'Files');
    handle.dispose();
  });

  testWidgets('at 200% text a label wraps and the whole rail grows; nothing clips', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _nav(const <AuraTabsItem>[
        AuraTabsItem(id: 'statements', label: 'Statements and tax forms for this year'),
        AuraTabsItem(id: 'activity', label: 'Activity', count: 3),
      ], 'statements'),
      textScale: 2,
    );
    final Rect rail = parts['rail-surface'], label = parts['label'], count = parts['count'];
    expect(label.height, 80, reason: 'two lines of 40');
    expect(
      label.width,
      lessThanOrEqualTo(390 - 2 * 20 - 2 * 16),
      reason: 'never wider than the reading width',
    );
    expect(rail.height, 80 + 11);
    for (final Rect item in _items(tester)) {
      expect(item.height, rail.height, reason: 'every tab shares the rail height');
    }
    expect(count.height, 2 * 12 + 6, reason: 'the badge grows with the text');
    final RenderParagraph text = tester.renderObject(find.text('Statements and tax forms for this year'));
    expect(text.didExceedMaxLines, isFalse);
    expect(text.size.width, lessThanOrEqualTo(label.width));
    expect(text.size.height, lessThanOrEqualTo(label.height));
    expect(tester.takeException(), isNull);
  });

  testWidgets('right to left: the first tab sits at the right gutter, its count to its left', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _nav(_counts, 'requests'),
      direction: TextDirection.rtl,
    );
    final Rect rail = parts['rail-surface'];
    final List<Rect> items = _items(tester);
    expect(rail.right - items.first.right, 20);
    expect(items.first.left - items[1].right, 4);
    expect(parts['bar'].right, items.first.right);
    expect(parts['label'].left - parts['count'].right, 8);
  });

  group('geometry', () {
    final TabsGeometry g = TabsGeometry.place(
      viewportWidth: 390,
      metrics: _metrics,
      labels: const <Size>[Size(10, 20), Size(100, 20), Size(200, 40), Size(60, 20)],
      counts: const <Size?>[null, Size(24, 18), null, null],
    );

    test('tabs take their content + 32, at least 48; starts add widths and gaps', () {
      expect(g.widths, <double>[48, 164, 232, 92]);
      expect(g.starts, <double>[0, 52, 220, 456]);
      expect(g.railHeight, 51, reason: 'max(48, 40 + 11)');
      expect(g.readingWidth, 350);
      expect(g.extent, 548);
      expect(g.maxOffset, 198);
      expect(g.labelStart(0), 19, reason: 'a 10 label centred in 48');
      expect(g.labelStart(1), 68, reason: 'the label and its count centred together');
      expect(TabsGeometry.maxLabelWidthFor(390, _metrics), 318);
      expect(TabsGeometry.maxLabelWidthFor(390, _metrics, count: const Size(24, 18)), 286);
    });

    test('the reveal centres a tab, clamped to the row', () {
      expect(g.revealOffset(0), 0);
      expect(g.revealOffset(2), 220 + 116 - 175);
      expect(g.revealOffset(3), 198);
    });

    test('each gutter fades by the distance left to scroll in its direction', () {
      expect(g.fades(0), (start: 0.0, end: 1.0));
      expect(g.fades(10), (start: 0.5, end: 1.0));
      expect(g.fades(188), (start: 1.0, end: 0.5));
      expect(g.fades(198), (start: 1.0, end: 0.0));
    });

    test('tall content grows the rail; when all fit nothing scrolls', () {
      final TabsGeometry fit = TabsGeometry.place(
        viewportWidth: 390,
        metrics: _metrics,
        labels: const <Size>[Size(40, 40), Size(40, 20)],
      );
      expect(fit.railHeight, 51);
      expect(fit.contentWidth, 350);
      expect(fit.overflows, isFalse);
      expect(fit.fades(0), (start: 0.0, end: 0.0));
    });
  });

  group('rejects what the spec forbids', () {
    Future<Object?> build(
      WidgetTester tester,
      List<AuraTabsItem> items,
      String value, {
      String label = 'Sections',
    }) async {
      await pumpAura(
        tester,
        SizedBox(
          width: 390,
          child: AuraTabs(items: items, value: value, onChange: _noop, semanticLabel: label),
        ),
      );
      return tester.takeException();
    }

    testWidgets('fewer than two items, blank or repeated ids, blank labels, negative counts, unknown value', (
      tester,
    ) async {
      const AuraTabsItem a = AuraTabsItem(id: 'a', label: 'A');
      expect(await build(tester, const <AuraTabsItem>[a], 'a'), isArgumentError);
      expect(
        await build(tester, const <AuraTabsItem>[a, AuraTabsItem(id: ' ', label: 'B')], 'a'),
        isArgumentError,
      );
      expect(
        await build(tester, const <AuraTabsItem>[a, AuraTabsItem(id: 'a', label: 'B')], 'a'),
        isArgumentError,
      );
      expect(
        await build(tester, const <AuraTabsItem>[a, AuraTabsItem(id: 'b', label: '  ')], 'a'),
        isArgumentError,
      );
      expect(
        await build(tester, const <AuraTabsItem>[a, AuraTabsItem(id: 'b', label: 'B', count: -1)], 'a'),
        isArgumentError,
      );
      expect(await build(tester, _four, 'missing'), isArgumentError);
      expect(await build(tester, _four, 'overview', label: ' '), isArgumentError);
    });

    test('the item list is a copy', () {
      final List<AuraTabsItem> items = <AuraTabsItem>[..._four];
      final AuraTabs nav = AuraTabs(items: items, value: 'overview', onChange: _noop, semanticLabel: 'S');
      items.removeLast();
      expect(nav.items, hasLength(4));
      expect(() => nav.items.add(_four.first), throwsUnsupportedError);
    });
  });

  group('choosing', () {
    testWidgets('a tap on another section asks once; on the chosen one, never', (tester) async {
      final List<String> asked = <String>[];
      await pumpAura(tester, _nav(_four, 'overview', onChange: asked.add));
      await tester.tap(find.text('Files'));
      await tester.tap(find.text('Overview'));
      await tester.pumpAndSettle();
      expect(asked, <String>['files']);
    });

    testWidgets('a drag that ends on a section is not a tap', (tester) async {
      final List<String> asked = <String>[];
      await pumpAura(tester, _nav(_six, 'overview', onChange: asked.add));
      final Offset from = tester.getCenter(find.text('Documents'));
      await tester.dragFrom(from, const Offset(-80, 0));
      await tester.pumpAndSettle();
      expect(asked, isEmpty);
      expect(_position(tester).pixels, greaterThan(0), reason: 'the row scrolled instead');
    });

    testWidgets('the chosen section starts centred, and a new choice scrolls to it', (tester) async {
      String value = 'billing';
      late StateSetter set;
      await pumpAura(
        tester,
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) {
            set = setState;
            return _nav(_six, value, onChange: (String id) => setState(() => value = id));
          },
        ),
      );
      final ScrollPosition position = _position(tester);
      final double atMount = position.pixels;
      expect(
        atMount,
        position.maxScrollExtent,
        reason: 'billing is near the end, so the row is scrolled fully',
      );
      final Rect rail = tester.getRect(find.byType(AuraTabs)), billing = _items(tester)[4];
      expect(billing.left, greaterThanOrEqualTo(rail.left + 20), reason: 'inside the reading width');
      expect(billing.right, lessThanOrEqualTo(rail.right - 20));

      set(() => value = 'overview');
      await tester.pump(); // builds, then starts the reveal after the frame
      await tester.pump(); // the reveal's first tick
      await tester.pump(const Duration(milliseconds: 110));
      expect(position.pixels, inExclusiveRange(0, atMount), reason: 'the reveal scroll is under way');
      await tester.pumpAndSettle();
      expect(position.pixels, 0);
    });

    testWidgets('under reduced motion the reveal jumps and the bar snaps', (tester) async {
      String value = 'overview';
      late StateSetter set;
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) {
            set = setState;
            return _nav(_six, value);
          },
        ),
        reduceMotion: true,
      );
      set(() => value = 'settings');
      await tester.pump();
      await tester.pump();
      expect(_position(tester).pixels, _position(tester).maxScrollExtent);
      final Rect settings = _items(tester).last;
      expect(parts['bar'].left, closeTo(settings.left, 0.5));
      expect(parts['bar'].width, settings.width);
    });
  });

  group('keyboard', () {
    Future<List<String>> focusIn(WidgetTester tester, {TextDirection direction = TextDirection.ltr}) async {
      final List<String> asked = <String>[];
      await pumpAura(tester, _keys(_nav(_six, 'documents', onChange: asked.add)), direction: direction);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      return asked;
    }

    String? focused(WidgetTester tester) => FocusManager.instance.primaryFocus?.debugLabel?.split(' ').last;

    testWidgets('arrows, Home and End choose the tab they land on and go round', (tester) async {
      final List<String> asked = await focusIn(tester);
      Future<void> press(LogicalKeyboardKey key) async {
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
      }

      expect(focused(tester), 'documents');
      await press(LogicalKeyboardKey.arrowRight);
      expect(focused(tester), 'team');
      expect(asked, <String>['team']);
      // The caller declined (the value is still documents): focus stays on the tab asked for
      // and the keys go on from there.
      await press(LogicalKeyboardKey.arrowRight);
      expect(focused(tester), 'billing');
      await press(LogicalKeyboardKey.end);
      expect(focused(tester), 'settings');
      expect(_position(tester).pixels, _position(tester).maxScrollExtent, reason: 'focus reveals the tab');
      await press(LogicalKeyboardKey.arrowRight);
      expect(focused(tester), 'overview', reason: 'past the last goes round');
      await press(LogicalKeyboardKey.arrowLeft);
      expect(focused(tester), 'settings');
      await press(LogicalKeyboardKey.home);
      expect(focused(tester), 'overview');
      expect(asked, <String>['team', 'billing', 'settings', 'overview', 'settings', 'overview']);

      // A key that lands on the chosen tab calls nothing.
      asked.clear();
      await press(LogicalKeyboardKey.arrowRight);
      await press(LogicalKeyboardKey.arrowRight);
      expect(focused(tester), 'documents');
      expect(asked, <String>['activity'], reason: 'documents is the chosen tab');

      // Up and Down are the page's: they reach its own key handling and choose nothing.
      asked.clear();
      await press(LogicalKeyboardKey.arrowDown);
      expect(asked, isEmpty);
      expect(focused(tester), isNot(anyOf('documents', 'activity', 'team')));
    });

    testWidgets('right to left: Left chooses the next section', (tester) async {
      final List<String> asked = await focusIn(tester, direction: TextDirection.rtl);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(focused(tester), 'team');
      expect(asked, <String>['team']);
    });

    testWidgets('the group is one tab stop: Tab leaves it', (tester) async {
      await pumpAura(tester, _keys(_nav(_four, 'activity')));
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(focused(tester), 'activity');
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(focused(tester), 'after');
      Future<void> back() async {
        await tester.sendKeyDownEvent(LogicalKeyboardKey.shift);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.sendKeyUpEvent(LogicalKeyboardKey.shift);
      }

      await back();
      expect(focused(tester), 'activity');
      await back();
      expect(focused(tester), 'before');
    });
  });

  testWidgets('semantics: a labelled group of tabs, the chosen one selected', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _nav(_four, 'activity'));
    expect(find.bySemanticsLabel('Workspace sections'), findsOneWidget);
    final SemanticsNode activity = tester.getSemantics(find.text('Activity'));
    final SemanticsData data = activity.getSemanticsData();
    expect(data.role, SemanticsRole.tab);
    expect(data.label, 'Activity');
    expect(data.flagsCollection.isSelected, Tristate.isTrue);
    expect(data.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
    expect(data.hasAction(SemanticsAction.tap), isTrue);
    expect(data.flagsCollection.isFocused, isNot(Tristate.none), reason: 'focusable');
    final SemanticsData overview = tester.getSemantics(find.text('Overview')).getSemanticsData();
    expect(overview.flagsCollection.isSelected, Tristate.isFalse);
    handle.dispose();
  });
}
