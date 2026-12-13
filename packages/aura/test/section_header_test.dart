import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/semantics.dart' show SemanticsData;

import 'support/aura_tester.dart';

void _none() {}

/// The specimen's variants, in its order.
const List<String> _variants = <String>[
  'see-all',
  'plain',
  'smaller',
  'icon-action',
  'menu',
  'sheet',
  'long-name',
  'in-a-card',
];

/// The variants that carry an action.
const Set<String> _withAction = <String>{'see-all', 'smaller', 'icon-action', 'menu', 'sheet', 'long-name'};

/// A phone screen's width: the header runs edge to edge.
const double _screenWidth = 360;

/// Each variant as packages/aura_gallery/lib/specimens/section_header.dart draws it.
Widget _variant(String variant, {bool disabled = false}) {
  final VoidCallback? on = disabled ? null : _none;
  final Widget header = switch (variant) {
    'plain' => const AuraSectionHeader(label: 'Your accounts', level: AuraSectionHeaderLevel.h2),
    'smaller' => AuraSectionHeader(
      label: 'Upcoming bills',
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(label: 'View all', trailingIcon: AuraIconName.chevron, onPressed: on),
        ],
      ),
    ),
    'icon-action' => AuraSectionHeader(
      label: 'Saved places',
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(
            label: 'Add a place',
            icon: AuraIconName.plus,
            singleStyle: AuraSectionHeaderSingleActionStyle.iconOnly,
            onPressed: on,
          ),
        ],
      ),
    ),
    'menu' => AuraSectionHeader(
      label: 'Documents',
      level: AuraSectionHeaderLevel.h2,
      actions: AuraSectionHeaderActions(
        menuSemanticLabel: 'Document actions',
        items: <AuraSectionHeaderAction>[
          const AuraSectionHeaderAction(label: 'Sort by date', icon: AuraIconName.filter, onPressed: _none),
          AuraSectionHeaderAction(label: 'Download all', icon: AuraIconName.download, onPressed: on),
          const AuraSectionHeaderAction(label: 'Share folder', icon: AuraIconName.share, onPressed: _none),
        ],
      ),
    ),
    'sheet' => AuraSectionHeader(
      label: 'Payment cards',
      level: AuraSectionHeaderLevel.h2,
      actions: AuraSectionHeaderActions(
        menuSemanticLabel: 'Card actions',
        sheetTitle: 'Payment cards',
        items: <AuraSectionHeaderAction>[
          const AuraSectionHeaderAction(label: 'Add a card', icon: AuraIconName.plus, onPressed: _none),
          AuraSectionHeaderAction(label: 'Set as default', icon: AuraIconName.check, onPressed: on),
          const AuraSectionHeaderAction(
            label: 'Remove a card',
            icon: AuraIconName.close,
            destructive: true,
            onPressed: _none,
          ),
        ],
      ),
    ),
    'long-name' => AuraSectionHeader(
      label: 'Payments that go out on the first of every month',
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'Edit', onPressed: on)],
      ),
    ),
    'in-a-card' => const AuraSubsectionHeader(label: 'Spent this month', trailingText: '1,240.50'),
    _ => AuraSectionHeader(
      label: 'Recent activity',
      level: AuraSectionHeaderLevel.h2,
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'See all', onPressed: on)],
      ),
    ),
  };
  return variant == 'in-a-card' ? header : SizedBox(width: _screenWidth, child: header);
}

/// One header in a screen-wide box.
Widget _wide(Widget header) => SizedBox(width: _screenWidth, child: header);

/// Pumps [child] under a part scope, on a phone-sized view, and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = const Size(_screenWidth, 640),
}) async {
  return pumpAuraParts(
    tester,
    child,
    density: density,
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

/// Pumps [child] on a page of a fresh navigator, so menus and sheets can open.
Future<void> _pumpLive(WidgetTester tester, Widget child) => pumpAura(
  tester,
  Navigator(
    key: UniqueKey(),
    onGenerateRoute: (RouteSettings settings) => PageRouteBuilder<void>(
      settings: settings,
      pageBuilder: (BuildContext c, Animation<double> a, Animation<double> b) => Center(child: child),
    ),
  ),
  size: const Size(_screenWidth, 720),
);

Finder _icon(AuraIconName name) => find.byWidgetPredicate((Widget w) => w is AuraIcon && w.name == name);

void main() {
  goldens('section_header', () {
    Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    // One row per variant: at rest, pressed, focused, unavailable; one alone without an action.
    return sheet(<List<Widget>>[
      for (final String v in _variants)
        <Widget>[
          _variant(v),
          if (_withAction.contains(v)) ...<Widget>[
            held(_variant(v), pressed: true),
            held(_variant(v), focused: true),
            _variant(v, disabled: true),
          ],
        ],
    ]);
  }, size: const Size(1560, 860));

  group('sizes, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing s = AuraSpacing.of(density);
      final double related = s.gapList, grouped = s.gapList + s.s1, sectioned = s.gapList * 2 + s.s2;

      testWidgets('${density.name}: row, gutter, gap and the air it owns', (WidgetTester tester) async {
        AuraPartRegistry p = await _pump(tester, _variant('see-all'), density: density);
        final Rect row = p['row'], label = p['label'], slot = p['action-slot'], outer = p['outer-spacing'];
        expect(row.height, 44, reason: 'touchTarget, with an action');
        expect(row.width, _screenWidth, reason: 'full width');
        expect(label.left - row.left, s.padScreen, reason: 'padScreen at the start');
        expect(row.right - slot.right, s.padScreen, reason: 'padScreen at the end');
        expect(slot.left - label.right, 12, reason: 's3 between label and action');
        expect(row.top - outer.top, sectioned, reason: 'h2 alone opens sectioned');
        expect(outer.bottom - row.bottom, related, reason: 'related below');
        expect(label.center.dy, row.center.dy);
        expect(slot.center.dy, row.center.dy, reason: 'the action centres on the label');

        p = await _pump(tester, _variant('plain'), density: density);
        expect(p['row'].height, 44, reason: 'touchTarget, without an action');
        expect(p['label'].left - p['row'].left, s.padScreen);

        p = await _pump(tester, _variant('smaller'), density: density);
        expect(p['row'].top - p['outer-spacing'].top, grouped, reason: 'h3 alone opens grouped');
        expect(p['outer-spacing'].bottom - p['row'].bottom, related);

        p = await _pump(tester, _wide(const AuraSectionHeader(label: 'Bills', first: true)), density: density);
        expect(p['row'].top, p['outer-spacing'].top, reason: 'first: no top gap');
      });

      testWidgets('${density.name}: the actions\' own sizes', (WidgetTester tester) async {
        // Text with a trailing icon: 8 at each side, 4 above and below, 4 before the 18 icon.
        AuraPartRegistry p = await _pump(tester, _variant('smaller'), density: density);
        Rect wash = p['press-layer'], text = p['action-label'], arrow = p['trailing-icon'];
        expect(text.left - wash.left, 8);
        expect(wash.right - arrow.right, 8);
        expect(arrow.left - text.right, 4);
        expect(arrow.size, const Size.square(18));
        expect(wash.height, 24 + 8);
        expect(p['action-slot'].height, 44, reason: 'the tap area is at least 44');
        expect(wash.center.dy, p['label'].center.dy);

        // Icon only: a 20 glyph in a 28 box, in a 44 tap area, centred on the label.
        p = await _pump(tester, _variant('icon-action'), density: density);
        expect(p['action-icon'].size, const Size.square(20));
        expect(p['press-layer'].size, const Size.square(28));
        expect(p['action-slot'].size, const Size.square(44));
        expect(p['action-icon'].center.dy, p['label'].center.dy);
        expect(p['action-slot'].center, p['press-layer'].center);

        // The sheet's three dots: the same icon-only button.
        p = await _pump(tester, _variant('sheet'), density: density);
        expect(p['action-icon'].size, const Size.square(20));
        expect(p['action-slot'].size, const Size.square(44));
        expect(p['row'].height, 44);

        // The menu's three dots: a 44 tap area that leaves the row at 44, the glyph in its middle.
        p = await _pump(tester, _variant('menu'), density: density);
        expect(p['action-slot'].size, const Size.square(44));
        expect(p['row'].height, 44);
        expect(p['row'].right - p['action-slot'].right, s.padScreen);
        final Rect dots = tester.getRect(
          find.descendant(of: find.byType(AuraActionMenu<int>), matching: _icon(AuraIconName.more)),
        );
        expect(dots.size, const Size.square(20));
        expect(dots.center, p['action-slot'].center);
        expect(dots.center.dy, p['label'].center.dy);
      });

      testWidgets('${density.name}: the small label in a card', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              SizedBox(height: 10, width: 10),
              AuraSubsectionHeader(label: 'Spent this month', trailingText: '1,240.50'),
            ],
          ),
          density: density,
        );
        final double top = tester.getTopLeft(find.byType(AuraSubsectionHeader)).dy;
        expect(p['label'].top - top, 16, reason: 's4 above');
        expect(p['trailing'].left - p['label'].right, 8, reason: 's2, right after the label');
        expect(
          tester.getBottomLeft(find.byType(AuraSubsectionHeader)).dy,
          p['label'].bottom,
          reason: 'nothing below',
        );
      });

      testWidgets('${density.name}: a wrapped small label keeps its value close', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          const SizedBox(
            width: 300,
            child: AuraSubsectionHeader(
              label: 'A long label that has to give way to the value beside it',
              trailingText: '2 due',
            ),
          ),
          density: density,
        );
        expect(p['label'].height, greaterThan(20), reason: 'it wraps');
        expect(p['trailing'].left - p['label'].right, 8, reason: 's2 from the longest line');
        expect(tester.takeException(), isNull);
      });
    }
  });

  testWidgets('a long text action stops at half the screen, on one line', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      _wide(
        AuraSectionHeader(
          label: 'Statements',
          actions: AuraSectionHeaderActions(
            items: <AuraSectionHeaderAction>[
              AuraSectionHeaderAction(label: 'See every statement from the last two years', onPressed: _none),
            ],
          ),
        ),
      ),
    );
    expect(p['action-slot'].width, _screenWidth / 2);
    expect(p['row'].height, 44, reason: 'the action never changes the row');
    final RenderParagraph text = tester.renderObject(find.text('See every statement from the last two years'));
    expect(text.didExceedMaxLines, isTrue, reason: 'ellipsized on one line');
  });

  testWidgets('at 200% text the label wraps, the row grows, nothing clips', (WidgetTester tester) async {
    for (final String v in _variants) {
      final AuraPartRegistry p = await _pump(tester, _variant(v), textScale: 2);
      expect(tester.takeException(), isNull, reason: v);
      if (v == 'in-a-card') continue;
      final Rect row = p['row'], label = p['label'];
      expect(row.height, greaterThanOrEqualTo(44), reason: v);
      expect(label.top >= row.top && label.bottom <= row.bottom, isTrue, reason: v);
      if (_withAction.contains(v)) {
        final Rect slot = p['action-slot'];
        expect(slot.top >= row.top && slot.bottom <= row.bottom, isTrue, reason: v);
        expect(slot.width, lessThanOrEqualTo(_screenWidth / 2), reason: v);
        expect(slot.center.dy, closeTo(label.center.dy, 0.5), reason: v);
      }
    }
    final AuraPartRegistry p = await _pump(tester, _variant('long-name'), textScale: 2);
    expect(p['label'].height, greaterThanOrEqualTo(48 * 3), reason: 'the long name wraps');
  });

  testWidgets('right to left: the label at the start, the action at the end', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(tester, _variant('smaller'), direction: TextDirection.rtl);
    final Rect row = p['row'], label = p['label'], slot = p['action-slot'];
    expect(row.right - label.right, 20);
    expect(slot.left - row.left, 20);
    expect(label.left - slot.right, 12);
    expect(p['action-label'].left, greaterThan(p['trailing-icon'].right), reason: 'the arrow follows the text');
  });

  group('the air it owns', () {
    // `above` is what the page already put there; `inset` is the top padding of what follows.
    Future<(double top, double bottom)> air(
      WidgetTester tester, {
      AuraSectionHeaderLevel level = AuraSectionHeaderLevel.h3,
      bool? first,
      AuraSectionHeaderSlot? slot,
      double inset = 0,
      AuraDensity density = auraDefaultDensity,
    }) async {
      Widget header = AuraSectionHeader(label: 'Bills', level: level, first: first);
      if (inset > 0) header = AuraSectionHeaderContentInsetScope(inset: inset, child: header);
      if (slot != null) {
        header = AuraSectionHeaderSlotScope(first: slot.first, above: slot.above, child: header);
      }
      final AuraPartRegistry p = await _pump(tester, _wide(header), density: density);
      return (p['row'].top - p['outer-spacing'].top, p['outer-spacing'].bottom - p['row'].bottom);
    }

    testWidgets('the worked examples', (WidgetTester tester) async {
      const AuraSectionHeaderLevel h2 = AuraSectionHeaderLevel.h2;
      expect(await air(tester, slot: (first: false, above: 12)), (4.0, 12.0), reason: 'h3 after a gap of 12');
      expect(await air(tester, level: h2, slot: (first: false, above: 12)), (20.0, 12.0));
      expect(await air(tester, level: h2, slot: (first: false, above: 33)), (0.0, 12.0), reason: 'after a line');
      expect(await air(tester, slot: (first: true, above: 0)), (0.0, 12.0), reason: 'opens its container');
      expect(await air(tester, inset: 12), (16.0, 0.0), reason: 'over rows, they give the air');
      expect(await air(tester), (16.0, 12.0), reason: 'no page: not first, nothing above');
      expect(await air(tester, level: h2), (32.0, 12.0));
      expect(
        await air(tester, level: h2, density: AuraDensity.compact, slot: (first: false, above: 8)),
        (16.0, 8.0),
      );
      expect(
        await air(tester, level: h2, density: AuraDensity.spacious, inset: 12),
        (40.0, 4.0),
      );
    });

    testWidgets('first, when given, wins over the page', (WidgetTester tester) async {
      expect(await air(tester, first: true, slot: (first: false, above: 0)), (0.0, 12.0));
      expect(await air(tester, first: false, slot: (first: true, above: 0)), (16.0, 12.0));
      expect(await air(tester, first: false, slot: (first: false, above: 12)), (4.0, 12.0));
    });

    testWidgets('in a stack: a header between other content', (WidgetTester tester) async {
      final AuraThemeData aura = AuraThemeData.compose();
      final AuraPartRegistry p = await _pump(
        tester,
        _wide(
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: auraStackWithSectionHeaders(
              children: const <Widget>[
                SizedBox(height: 40),
                AuraSectionHeader(label: 'Recent activity'),
                SizedBox(height: 40),
              ],
              aura: aura,
              opener: (first: true, above: 0),
              gapAfter: (int i) => (widget: const SizedBox(height: 12), height: 12),
              wrap: (Widget scoped, Widget child) => scoped,
            ),
          ),
        ),
      );
      expect(auraIsBareSectionHeader(const AuraSectionHeader(label: 'Bills')), isTrue);
      expect(p['row'].top - p['outer-spacing'].top, 4, reason: 'grouped less the gap of 12');
    });
  });

  group('the actions it shows follow what they are', () {
    Widget header(List<AuraSectionHeaderAction> items) =>
        _wide(AuraSectionHeader(label: 'Bills', actions: AuraSectionHeaderActions(items: items)));
    AuraSectionHeaderAction act(String label, {bool destructive = false}) =>
        AuraSectionHeaderAction(label: label, destructive: destructive, onPressed: _none);

    testWidgets('one: inline text, or an icon (a chevron unless given one)', (WidgetTester tester) async {
      await _pumpLive(tester, header(<AuraSectionHeaderAction>[act('See all')]));
      expect(find.text('See all'), findsOneWidget);
      expect(_icon(AuraIconName.more), findsNothing);

      await _pumpLive(
        tester,
        header(const <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(
            label: 'Open bills',
            singleStyle: AuraSectionHeaderSingleActionStyle.iconOnly,
            onPressed: _none,
          ),
        ]),
      );
      expect(find.text('Open bills'), findsNothing);
      expect(_icon(AuraIconName.chevron), findsOneWidget);
    });

    testWidgets('two to four: a menu', (WidgetTester tester) async {
      for (final int n in <int>[2, 3, 4]) {
        await _pumpLive(tester, header(<AuraSectionHeaderAction>[for (int i = 0; i < n; i++) act('Item $i')]));
        expect(find.byType(AuraActionMenu<int>), findsOneWidget, reason: '$n');
      }
    });

    testWidgets('five or more, or any that removes: a sheet', (WidgetTester tester) async {
      for (final List<AuraSectionHeaderAction> items in <List<AuraSectionHeaderAction>>[
        <AuraSectionHeaderAction>[for (int i = 0; i < 5; i++) act('Item $i')],
        <AuraSectionHeaderAction>[act('Remove', destructive: true)],
        <AuraSectionHeaderAction>[act('Rename'), act('Remove', destructive: true)],
      ]) {
        await _pumpLive(tester, header(items));
        expect(find.byType(AuraActionMenu<int>), findsNothing);
        expect(_icon(AuraIconName.more), findsOneWidget);
      }
    });

    testWidgets('the menu runs the chosen action', (WidgetTester tester) async {
      final List<String> ran = <String>[];
      await _pumpLive(
        tester,
        header(<AuraSectionHeaderAction>[
          AuraSectionHeaderAction(label: 'Sort by date', onPressed: () => ran.add('sort')),
          AuraSectionHeaderAction(label: 'Download all', onPressed: () => ran.add('download')),
          const AuraSectionHeaderAction(label: 'Share folder', onPressed: null),
        ]),
      );
      await tester.tap(find.bySemanticsLabel('More actions'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Download all'));
      await tester.pumpAndSettle();
      expect(ran, <String>['download']);
      expect(find.text('Download all'), findsNothing, reason: 'the menu closed');
    });

    testWidgets('the sheet closes, gives focus back to its button, then runs the action', (
      WidgetTester tester,
    ) async {
      final List<String> ran = <String>[];
      await _pumpLive(
        tester,
        _wide(
          AuraSectionHeader(
            label: 'Payment cards',
            actions: AuraSectionHeaderActions(
              sheetTitle: 'Card actions',
              items: <AuraSectionHeaderAction>[
                AuraSectionHeaderAction(label: 'Add a card', meta: 'Debit or credit', onPressed: () => ran.add('add')),
                AuraSectionHeaderAction(
                  label: 'Remove a card',
                  destructive: true,
                  onPressed: () => ran.add('remove'),
                ),
              ],
            ),
          ),
        ),
      );
      await tester.tap(find.bySemanticsLabel('More actions'));
      await tester.pumpAndSettle();
      expect(find.text('Card actions'), findsOneWidget);
      expect(find.text('Debit or credit'), findsOneWidget, reason: 'meta stands in for a subtitle');
      await tester.tap(find.text('Remove a card'));
      await tester.pumpAndSettle();
      expect(find.text('Card actions'), findsNothing);
      expect(ran, <String>['remove']);
      expect(FocusManager.instance.primaryFocus?.debugLabel, 'section header actions');
    });
  });

  testWidgets('semantics: a heading at its level, read once; actions named', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pumpLive(
      tester,
      _wide(
        const AuraSectionHeader(
          label: 'Recent activity',
          level: AuraSectionHeaderLevel.h2,
          actions: AuraSectionHeaderActions(
            items: <AuraSectionHeaderAction>[
              AuraSectionHeaderAction(label: 'See all', semanticLabel: 'See all activity', onPressed: _none),
            ],
          ),
        ),
      ),
    );
    SemanticsData data = tester.getSemantics(find.bySemanticsLabel('Recent activity')).getSemanticsData();
    expect(data.flagsCollection.isHeader, isTrue);
    expect(data.headingLevel, 2);
    expect(find.bySemanticsLabel('Recent activity'), findsOneWidget);
    expect(find.bySemanticsLabel('See all activity'), findsOneWidget);
    expect(find.bySemanticsLabel('See all'), findsNothing, reason: 'the spoken name replaces the text');

    await _pumpLive(
      tester,
      _wide(
        const AuraSectionHeader(
          label: 'Saved places',
          actions: AuraSectionHeaderActions(
            items: <AuraSectionHeaderAction>[
              AuraSectionHeaderAction(
                label: 'Add a place',
                singleStyle: AuraSectionHeaderSingleActionStyle.iconOnly,
                onPressed: null,
              ),
            ],
          ),
        ),
      ),
    );
    data = tester.getSemantics(find.bySemanticsLabel('Saved places')).getSemanticsData();
    expect(data.headingLevel, 3);
    expect(
      tester.getSemantics(find.bySemanticsLabel('Add a place')),
      matchesSemantics(label: 'Add a place', isButton: true, hasEnabledState: true, isFocusable: false),
      reason: 'unavailable, still announced as a button',
    );
    handle.dispose();
  });
}
