import 'package:aura/src/components/action_menu/panel.dart';
import 'package:aura/src/components/action_menu/placement.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';

import 'support/glass_shot.dart';

enum _Act { compare, open, download, share }

void _ignore(Object? _) {}

const List<AuraActionMenuEntry<_Act>> _statement = <AuraActionMenuEntry<_Act>>[
  AuraActionMenuEntry<_Act>(
    id: _Act.compare,
    icon: AuraIconName.compare,
    label: 'Compare',
    meta: 'vs Jul 31',
  ),
  AuraActionMenuEntry<_Act>(id: _Act.open, icon: AuraIconName.doc, label: 'View full statement'),
  AuraActionMenuEntry<_Act>(id: _Act.download, icon: AuraIconName.download, label: 'Download PDF'),
  AuraActionMenuEntry<_Act>(id: _Act.share, label: 'Share'),
];

const List<AuraActionMenuEntry<String>> _plain = <AuraActionMenuEntry<String>>[
  AuraActionMenuEntry<String>(id: 'rename', label: 'Rename'),
  AuraActionMenuEntry<String>(id: 'move', label: 'Move to folder'),
];

const List<AuraActionMenuEntry<String>> _help = <AuraActionMenuEntry<String>>[
  AuraActionMenuEntry<String>(id: 'guide', label: 'Read the guide', external: true),
  AuraActionMenuEntry<String>(id: 'chat', label: 'Chat with us', meta: 'Closed now', enabled: false),
  AuraActionMenuEntry<String>(id: 'call', label: 'Call support', meta: '9 to 5', external: true),
];

const List<AuraActionMenuEntry<String>> _account = <AuraActionMenuEntry<String>>[
  AuraActionMenuEntry<String>(id: 'switch', icon: AuraIconName.cycle, label: 'Switch account'),
  AuraActionMenuEntry<String>(id: 'add', icon: AuraIconName.groupAdd, label: 'Add another account'),
];

const List<AuraActionMenuEntry<String>> _thread = <AuraActionMenuEntry<String>>[
  AuraActionMenuEntry<String>(id: 'reply', icon: AuraIconName.send, label: 'Reply'),
  AuraActionMenuEntry<String>(id: 'unread', icon: AuraIconName.chatBubble, label: 'Mark as unread'),
  AuraActionMenuEntry<String>(id: 'pin', icon: AuraIconName.pin, label: 'Pin'),
];

/// An item that opens a contextual menu: a conversation row, on its own surface.
class _ThreadRow extends StatelessWidget {
  const _ThreadRow();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return ColoredBox(
      color: aura.colors.surfaces.surface,
      child: SizedBox(
        width: 320,
        child: Padding(
          padding: EdgeInsets.all(aura.spacing.s4),
          child: Row(
            children: <Widget>[
              const AuraAvatar(semanticLabel: null, initials: 'MC'),
              SizedBox(width: aura.spacing.s3),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text('Maya Chen', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
                    Text(
                      'Thursday works for me',
                      style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Widget _overflow({bool compact = false, List<AuraActionMenuEntry<_Act>> items = _statement}) =>
    AuraActionMenu<_Act>.overflow(
      semanticLabel: 'Statement actions',
      items: items,
      inSectionHeader: compact,
      onSelected: _ignore,
    );

Widget _labeled({AuraTextButtonEmphasis emphasis = AuraTextButtonEmphasis.brand}) =>
    AuraActionMenu<String>.labeled(
      triggerLabel: 'Not you?',
      semanticLabel: 'Account actions',
      triggerEmphasis: emphasis,
      items: _account,
      onSelected: _ignore,
    );

Widget _contextual() => AuraActionMenu<String>.contextual(
  semanticLabel: 'Conversation actions',
  dismissSemanticLabel: 'Close conversation actions',
  items: _thread,
  onSelected: _ignore,
  child: const _ThreadRow(),
);

Widget _held(Widget menu, {bool open = true}) => AuraOverlayInPlace(open: open, child: menu);

/// Pumps [menu] held open in place under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pumpHeld(
  WidgetTester tester,
  Widget menu, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = const Size(640, 640),
}) async {
  return pumpAuraParts(
    tester,
    _held(menu),
    density: density,
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

/// Pumps [child] in an overlay that fills the surface, as an app's root overlay does.
Future<void> _pumpInOverlay(
  WidgetTester tester,
  Widget child, {
  TextDirection direction = TextDirection.ltr,
  Size size = const Size(400, 640),
}) => pumpAura(
  tester,
  Overlay(initialEntries: <OverlayEntry>[OverlayEntry(builder: (BuildContext context) => child)]),
  direction: direction,
  size: size,
);

void main() {
  goldens('action_menu', () {
    Widget shown(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    return sheet(<List<Widget>>[
      // Open, at rest: the three kinds.
      <Widget>[_held(_overflow()), _held(_labeled()), _held(_contextual())],
      // No icons; external links and an unavailable row; the compact header trigger.
      <Widget>[
        _held(AuraActionMenu<String>.overflow(items: _plain, onSelected: _ignore)),
        _held(AuraActionMenu<String>.overflow(items: _help, onSelected: _ignore)),
        _held(_overflow(compact: true, items: _statement.sublist(0, 2))),
      ],
      // Pressed and focused, every row at once; then closed triggers, which need no overlay.
      <Widget>[
        shown(_held(_overflow(items: _statement.sublist(0, 2))), pressed: true),
        shown(_held(_overflow(items: _statement.sublist(0, 2))), focused: true),
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          spacing: 8,
          children: <Widget>[
            _overflow(),
            _labeled(emphasis: AuraTextButtonEmphasis.ink),
            _labeled(emphasis: AuraTextButtonEmphasis.muted),
            _labeled(emphasis: AuraTextButtonEmphasis.destructive),
          ],
        ),
      ],
    ]);
  }, size: const Size(1000, 860));

  group('sizes, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);

      testWidgets('${density.name}: panel, rows, glyph slot, meta, dividers, trigger', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pumpHeld(tester, _overflow(), density: density);
        final Rect panel = parts['panel'], row = parts['row'], trigger = parts['trigger'];
        expect(panel.width, 248, reason: 'actionMenuWidth');
        expect(row.width, panel.width, reason: 'a row is the full panel width');
        expect(row.height, spacing.rowH);
        expect(parts['glyph-slot'].left - row.left, 24, reason: 'side padding s6');
        expect(parts['glyph-slot'].size, const Size.square(18));
        expect(parts['label'].left - parts['glyph-slot'].right, 12, reason: 'glyph to label s3');
        expect(parts['meta'].left - parts['label'].right, 8, reason: 'label to meta s2');
        expect(row.right - parts['meta'].right, 24);
        expect(parts['label'].width / parts['meta'].width, closeTo(3 / 2, 0.02), reason: 'flex 3 : 2');
        final Rect divider = parts['divider'];
        expect(divider.height, 1);
        expect(divider.top, row.bottom, reason: 'no vertical margin');
        expect(divider.left - panel.left, 24);
        expect(panel.right - divider.right, 24);
        expect(trigger.size, const Size.square(48));
        expect(parts['trigger-icon'].size, const Size.square(20));
        expect(parts['trigger-icon'].center, trigger.center);
        expect(panel.top - trigger.bottom, 4, reason: 'gap s1');
        expect(panel.right, trigger.right, reason: 'the panel lines up with the trigger\'s end');
      });
    }
  });

  testWidgets('without icons no glyph slot is reserved', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(
      tester,
      AuraActionMenu<String>.overflow(items: _plain, onSelected: _ignore),
    );
    expect(parts.rectOf('glyph-slot'), isNull);
    expect(parts['label'].left - parts['row'].left, 24);
  });

  testWidgets('external indicator: 18, 8 after the meta, 24 from the end', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(
      tester,
      AuraActionMenu<String>.overflow(
        items: <AuraActionMenuEntry<String>>[_help[2], _help[0]],
        onSelected: _ignore,
      ),
    );
    final Rect external = parts['external-link-indicator'];
    expect(external.size, const Size.square(18));
    expect(external.left - parts['meta'].right, 8);
    expect(parts['row'].right - external.right, 24);
  });

  testWidgets('section header: a 44 trigger, the glyph on its bottom edge', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(tester, _overflow(compact: true));
    final Rect trigger = parts['trigger'], glyph = parts['trigger-icon'];
    expect(trigger.size, const Size.square(44));
    expect(glyph.bottom, trigger.bottom);
    expect(glyph.center.dx, trigger.center.dx);
  });

  testWidgets('among a header\'s own actions the 44 trigger centres its glyph', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(
      tester,
      AuraSectionHeaderCenteredActionsScope(child: _overflow(compact: true)),
    );
    final Rect trigger = parts['trigger'], glyph = parts['trigger-icon'];
    expect(trigger.size, const Size.square(44));
    expect(glyph.center, trigger.center);
  });

  testWidgets('labeled trigger: 48 tap area, 16 arrow 4 after the text', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(tester, _labeled());
    final Rect trigger = parts['trigger'], label = parts['trigger-label'], arrow = parts['trigger-icon'];
    expect(trigger.height, 48);
    expect(trigger.width, greaterThanOrEqualTo(48));
    expect(arrow.size, const Size.square(16));
    expect(arrow.left - label.right, 4);
    expect(parts['panel'].right, trigger.right);
  });

  testWidgets('contextual: the preview is the child inset 8, the panel 8 below it', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await _pumpHeld(tester, _contextual());
    final Rect child = parts['trigger'], preview = parts['preview'], panel = parts['panel'];
    expect(preview.left - child.left, 8);
    expect(child.right - preview.right, 8);
    expect(preview.height, child.height);
    expect(panel.top - preview.bottom, 8);
    expect(panel.left, preview.left);
    expect(panel.width, 248);
  });

  testWidgets('right to left: the panel lines up with the trigger\'s left edge', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(tester, _overflow(), direction: TextDirection.rtl);
    expect(parts['panel'].left, parts['trigger'].left);
    expect(parts['row'].right - parts['glyph-slot'].right, 24);
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpHeld(
      tester,
      _overflow(),
      textScale: 2,
      size: const Size(640, 900),
    );
    expect(tester.takeException(), isNull);
    expect(parts['row'].height, greaterThan(56));
    expect(parts['meta'].top, greaterThan(parts['label'].bottom), reason: 'large text stacks the meta');
    expect(parts['meta'].left, parts['label'].left);
    for (final Element text in find.byType(RichText).evaluate()) {
      final RenderParagraph paragraph = text.renderObject! as RenderParagraph;
      if (paragraph.maxLines == 1) continue;
      expect(paragraph.didExceedMaxLines, isFalse);
    }
  });

  group('placement', () {
    const Size overlay = Size(400, 800);
    Rect place(
      Rect anchor, {
      TextDirection direction = TextDirection.ltr,
      bool alignEnd = true,
      double h = 200,
    }) => placeActionMenu(
      anchor: anchor,
      panel: Size(248, h),
      overlay: overlay,
      direction: direction,
      alignEnd: alignEnd,
      gap: 4,
      margin: 4,
    );

    test('opens below, end on the trigger\'s end', () {
      final Rect r = place(const Rect.fromLTWH(340, 100, 48, 48));
      expect(r.top, 152);
      expect(r.right, 388);
    });
    test('opens above when the trigger\'s centre is below the middle', () {
      final Rect r = place(const Rect.fromLTWH(340, 500, 48, 48));
      expect(r.bottom, 496);
    });
    test('right to left: the left edges meet', () {
      expect(place(const Rect.fromLTWH(12, 100, 48, 48), direction: TextDirection.rtl).left, 12);
    });
    test('kept 4 from the edges; the left wins', () {
      expect(place(const Rect.fromLTWH(10, 100, 48, 48)).left, 4);
      expect(place(const Rect.fromLTWH(380, 100, 48, 48), direction: TextDirection.rtl).right, 396);
      expect(
        placeActionMenu(
          anchor: const Rect.fromLTWH(100, 100, 48, 48),
          panel: const Size(248, 100),
          overlay: const Size(200, 800),
          direction: TextDirection.ltr,
          alignEnd: true,
          gap: 4,
          margin: 4,
        ).left,
        4,
      );
      expect(place(const Rect.fromLTWH(340, 380, 48, 48), h: 600).top, 4);
    });
    test('contextual: start on the preview\'s start', () {
      expect(place(const Rect.fromLTWH(24, 100, 300, 72), alignEnd: false).left, 24);
      expect(
        place(const Rect.fromLTWH(24, 100, 300, 72), alignEnd: false, direction: TextDirection.rtl).right,
        324,
      );
      expect(contextualMenuWidth(248, 240, 8), 224);
    });
  });

  group('motion', () {
    const AuraMotion motion = AuraMotion();
    test('enters from 0.92 and 4 above, settles at rest', () {
      final ActionMenuFrame start = ActionMenuFrame.at(0, exiting: false, above: false, motion: motion);
      final ActionMenuFrame end = ActionMenuFrame.at(1, exiting: false, above: false, motion: motion);
      expect((start.opacity, start.scale, start.dy), (0, 0.92, -4));
      expect((end.opacity, end.scale, end.dy), (1, 1, 0));
      expect(ActionMenuFrame.at(0, exiting: false, above: true, motion: motion).dy, 4);
    });
    test('leaves to 0.95, 3 back toward the trigger', () {
      final ActionMenuFrame gone = ActionMenuFrame.at(0, exiting: true, above: false, motion: motion);
      expect((gone.opacity, gone.scale, gone.dy), (0, 0.95, -3));
      expect(ActionMenuFrame.at(1, exiting: true, above: false, motion: motion).scale, 1);
    });
  });

  group('opening and closing', () {
    testWidgets('the trigger opens the menu in the overlay, against the trigger\'s end', (
      WidgetTester tester,
    ) async {
      int opened = 0;
      await _pumpInOverlay(
        tester,
        Align(
          alignment: Alignment.topRight,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: AuraActionMenu<_Act>.overflow(
              items: _statement,
              onSelected: _ignore,
              onOpened: () => opened++,
            ),
          ),
        ),
      );
      final SemanticsHandle semantics = tester.ensureSemantics();
      expect(
        tester.getSemantics(find.bySemanticsLabel('More actions')),
        isSemantics(isButton: true, hasExpandedState: true, isExpanded: false),
      );
      await tester.tap(find.bySemanticsLabel('More actions'));
      await tester.pumpAndSettle();
      expect(opened, 1);
      expect(find.text('View full statement'), findsOneWidget);
      final Rect trigger = tester.getRect(find.byType(AuraPressable).first);
      expect(tester.getRect(find.byType(ActionMenuPanel)).right, trigger.right);
      expect(tester.getRect(find.byType(ActionMenuPanel)).top, trigger.bottom + 4);
      expect(find.bySemanticsLabel('More actions menu'), findsOneWidget);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Compare')),
        isSemantics(label: 'Compare', value: 'vs Jul 31', isButton: true, isEnabled: true),
        reason: 'one node per row: the label as its name, the meta as its value',
      );
      semantics.dispose();
    });

    testWidgets('a row hands its id over, then the menu closes', (WidgetTester tester) async {
      final List<String> log = <String>[];
      await _pumpInOverlay(
        tester,
        Center(
          child: AuraActionMenu<_Act>.overflow(
            items: _statement,
            onSelected: (_Act a) => log.add('selected ${a.name}'),
          ),
        ),
      );
      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Download PDF'));
      expect(log, <String>['selected download']);
      await tester.pumpAndSettle();
      expect(find.text('Download PDF'), findsNothing);
    });

    testWidgets('an unavailable row does nothing', (WidgetTester tester) async {
      final List<String> log = <String>[];
      await _pumpInOverlay(
        tester,
        Center(
          child: AuraActionMenu<String>.overflow(items: _help, onSelected: log.add),
        ),
      );
      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Chat with us'));
      await tester.pumpAndSettle();
      expect(log, isEmpty);
      expect(find.text('Chat with us'), findsOneWidget);
    });

    testWidgets('its trigger, a tap outside, or Escape closes it', (WidgetTester tester) async {
      await _pumpInOverlay(tester, Center(child: _overflow()));
      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      expect(find.text('Compare'), findsNothing);

      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(20, 20));
      await tester.pumpAndSettle();
      expect(find.text('Compare'), findsNothing);

      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Compare'), findsNothing);
    });

    testWidgets('only one menu is open at a time', (WidgetTester tester) async {
      await _pumpInOverlay(
        tester,
        Column(mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[_overflow(), _labeled()]),
      );
      await tester.tap(find.byType(AuraPressable).first);
      await tester.pumpAndSettle();
      expect(find.text('Compare'), findsOneWidget);
      // The second opens from the keyboard, so no touch outside closes the first.
      Focus.of(tester.element(find.text('Not you?'))).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(find.text('Compare'), findsNothing, reason: 'closed at once, with no exit motion');
      expect(find.text('Switch account'), findsOneWidget);
    });

    testWidgets('contextual: a long press lifts a preview; every row is a custom action', (
      WidgetTester tester,
    ) async {
      final List<String> log = <String>[];
      final SemanticsHandle semantics = tester.ensureSemantics();
      await _pumpInOverlay(
        tester,
        Center(
          child: AuraActionMenu<String>.contextual(
            semanticLabel: 'Conversation actions',
            dismissSemanticLabel: 'Close conversation actions',
            items: _thread,
            onSelected: log.add,
            child: const _ThreadRow(),
          ),
        ),
      );
      final SemanticsNode node = tester.getSemantics(find.byType(_ThreadRow));
      expect(
        node.getSemanticsData().customSemanticsActionIds!.map(
          (int id) => CustomSemanticsAction.getAction(id)!.label,
        ),
        <String>['Reply', 'Mark as unread', 'Pin'],
      );
      await tester.longPress(find.byType(_ThreadRow));
      await tester.pumpAndSettle();
      expect(find.byType(_ThreadRow), findsNWidgets(2), reason: 'the child and its preview');
      expect(find.bySemanticsLabel('Close conversation actions'), findsOneWidget);
      final Rect child = tester.getRect(find.byType(_ThreadRow).first);
      final Rect preview = tester.getRect(find.byType(_ThreadRow).last);
      expect(preview, Rect.fromLTRB(child.left + 8, child.top, child.right - 8, child.bottom));
      await tester.tap(find.text('Pin'));
      await tester.pumpAndSettle();
      expect(log, <String>['pin']);
      expect(find.byType(_ThreadRow), findsOneWidget);
      semantics.dispose();
    });
  });

  group('glass', () {
    // Glass moves on frames: many short pumps rather than one long one.
    Future<void> frames(WidgetTester tester) async {
      for (int i = 0; i < 20; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
    }

    testWidgets('over a page the panel is a pane, the size of the flat panel; not the contextual kind', (
      WidgetTester tester,
    ) async {
      const Size size = Size(480, 400);
      final Widget contextual = _contextual();
      for (final Widget menu in <Widget>[_overflow(), contextual]) {
        await pumpAura(tester, _held(menu), size: size);
        final Size flat = tester.getSize(find.byType(ActionMenuPanel));
        for (final Brightness brightness in Brightness.values) {
          await tester.pumpWidget(const SizedBox());
          await pumpGlass(tester, _held(menu), brightness: brightness, size: size);
          expect(tester.takeException(), isNull);
          expect(tester.getSize(find.byType(ActionMenuPanel)), flat);
          // The contextual kind stands on a ground it dims and blurs itself, and is never glass.
          if (identical(menu, contextual)) {
            expect(find.byType(AuraGlassPane), findsNothing);
          } else {
            expect(tester.getSize(find.byType(AuraGlassPane)), flat);
          }
        }
        await tester.pumpWidget(const SizedBox());
      }
    });

    testWidgets('a row still hands its id over, then the menu closes', (WidgetTester tester) async {
      final List<String> log = <String>[];
      await pumpGlass(
        tester,
        Overlay(
          initialEntries: <OverlayEntry>[
            OverlayEntry(
              builder: (BuildContext context) => Center(
                child: AuraActionMenu<_Act>.overflow(
                  items: _statement,
                  onSelected: (_Act a) => log.add(a.name),
                ),
              ),
            ),
          ],
        ),
        size: const Size(400, 640),
      );
      await tester.tap(find.byType(AuraPressable).first);
      await frames(tester);
      expect(find.byType(AuraGlassPane), findsOneWidget, reason: 'the overlay stands over the page');
      await tester.tap(find.text('Download PDF'));
      expect(log, <String>['download']);
      await frames(tester);
      expect(find.text('Download PDF'), findsNothing);
      expect(find.byType(AuraGlassPane), findsNothing);
    });

    testWidgets('with nothing declared behind, the panel is drawn as in flat', (WidgetTester tester) async {
      // Asked for glass, the theme loads the shader, which arrives only outside the fake clock.
      await tester.runAsync(AuraGlass.load);
      await pumpAura(
        tester,
        AuraTheme(
          data: AuraThemeData.compose(material: AuraMaterial.glass),
          child: _held(_overflow()),
        ),
        size: const Size(480, 400),
      );
      expect(find.byType(AuraGlassPane), findsNothing);
      expect(
        find.descendant(
          of: find.byType(ActionMenuPanel),
          matching: find.byWidgetPredicate(
            (Widget w) =>
                w is DecoratedBox &&
                w.decoration is BoxDecoration &&
                (w.decoration as BoxDecoration).border != null,
          ),
        ),
        findsOneWidget,
        reason: 'the flat panel keeps its hairline',
      );
    });
  });
}
