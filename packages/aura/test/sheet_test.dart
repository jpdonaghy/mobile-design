import 'package:aura/src/components/sheet/sheet_logic.dart';
import 'package:aura/src/components/sheet/sheet_pane.dart';
import 'package:aura/src/components/toast/toast_obstruction.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';
import 'support/glass_shot.dart' show paintGlassField;

// ---------------------------------------------------------------------------------------------
// Content

AuraSheetHeader _head({String title = 'Family visit', VoidCallback? onClose}) => AuraSheetHeader(
  kicker: 'Time off',
  title: title,
  subtitle: '15 to 19 December',
  badgeLabel: 'Approved',
  badgeTone: AuraBadgeTone.success,
  closeSemanticLabel: 'Close',
  onClose: onClose ?? noop,
);

const List<(String, String)> _facts = <(String, String)>[
  ('Type', 'Vacation'),
  ('Days', '5 days'),
  ('Approved by', 'Dana Ortiz'),
  ('Sent', '2 December'),
  ('Balance after', '7 days'),
  ('Covering', 'Sam Lee'),
  ('Calendar', 'Added'),
  ('Note', 'Back on the 22nd'),
];

List<Widget> _rows([int count = 8]) => <Widget>[
  for (int i = 0; i < count; i++)
    AuraDefinitionRow(term: _facts[i % _facts.length].$1, value: _facts[i % _facts.length].$2, last: i == count - 1),
];

AuraSheetActions _actions() => const AuraSheetActions(
  secondary: AuraSheetAction(label: 'Withdraw', onPressed: noop),
  primary: AuraSheetAction(label: 'Edit dates', onPressed: noop),
);

AuraSheet _detented(AuraSheetDetent detent, {bool footer = true}) => AuraSheet(
  head: _head(),
  body: _rows(),
  footer: footer ? _actions() : null,
  initialDetent: detent,
);

AuraSheet _fitted() => AuraSheet(
  fitContent: true,
  head: const AuraSheetHeader(
    title: 'Lunch receipt',
    subtitle: 'Paid 4 December',
    closeSemanticLabel: 'Close',
    onClose: noop,
  ),
  body: const <Widget>[
    AuraDefinitionRow(term: 'Amount', value: '18.40'),
    AuraDefinitionRow(term: 'Category', value: 'Meals'),
    AuraDefinitionRow(term: 'Card', value: 'Ending 4821', last: true),
  ],
  footer: const AuraSheetActions(primary: AuraSheetAction(label: 'Add to report', onPressed: noop)),
);

AuraSheet _flush() => AuraSheet(
  fitContent: true,
  flushBody: true,
  head: const AuraSheetHeader(title: 'Pay statement', subtitle: 'November', closeSemanticLabel: 'Close', onClose: noop),
  body: <Widget>[
    AuraActionSheet<String>(
      onSelected: (_) {},
      items: const <AuraActionSheetItem<String>>[
        AuraActionSheetItem<String>(id: 'pdf', label: 'Download PDF', icon: AuraIconName.download),
        AuraActionSheetItem<String>(id: 'share', label: 'Share statement', icon: AuraIconName.share),
        AuraActionSheetItem<String>(id: 'link', label: 'Copy link', icon: AuraIconName.link),
      ],
    ),
  ],
);

AuraSheet _pinned() => AuraSheet(
  head: const AuraSheetHeader(title: 'Shift details', subtitle: 'Store 12', closeSemanticLabel: 'Close', onClose: noop),
  pinnedSubject: const AuraListRow(
    title: 'Morning shift',
    subtitle: '7:00 to 15:00',
    dateBlock: AuraDateBlock(dow: 'Fri', date: 12, time: AuraDateBlockTime.future),
    showChevron: false,
    last: true,
  ),
  belowHead: const AuraInlineAlert(message: 'Swaps close on Thursday.'),
  body: const <Widget>[
    AuraDefinitionRow(term: 'Role', value: 'Cashier'),
    AuraDefinitionRow(term: 'Break', value: '30 minutes'),
    AuraDefinitionRow(term: 'Team lead', value: 'Ana Ruiz'),
    AuraDefinitionRow(term: 'Location', value: 'Front tills', last: true),
  ],
  footer: const AuraSheetActions(primary: AuraSheetAction(label: 'Offer a swap', onPressed: noop)),
);

AuraSheetLayer _firstLayer(VoidCallback dismiss) => AuraSheetLayer(
  head: AuraSheetHeader(title: 'New request', subtitle: 'Time off', closeSemanticLabel: 'Close', onClose: dismiss),
  body: _rows(4),
  footer: const AuraSheetActions(primary: AuraSheetAction(label: 'Send request', onPressed: noop)),
);

AuraSheetLayer _secondLayer(VoidCallback close, {VoidCallback? onDispose, bool fit = false}) => AuraSheetLayer(
  head: AuraSheetHeader(title: 'Choose a reason', subtitle: 'Pick one', closeSemanticLabel: 'Back', onClose: close),
  body: const <Widget>[
    AuraListRow(title: 'Vacation', showChevron: false),
    AuraListRow(title: 'Family event', showChevron: false),
    AuraListRow(title: 'Moving house', showChevron: false, last: true),
  ],
  fitContent: fit,
  onDispose: onDispose,
);

/// A stack drawn in place with its second layer opened as it starts.
Widget _twoLayers() => AuraSheetStack<void>(
  primaryBuilder: (BuildContext context, void Function([void]) dismiss) => _firstLayer(dismiss),
  registerLayerOpener: (AuraSheetLayerOpener open) =>
      WidgetsBinding.instance.addPostFrameCallback((Duration _) => open(_secondLayer)),
);

// ---------------------------------------------------------------------------------------------
// Screens: a box that stands for the screen, the scrim over it, the sheet on it.

// Tall enough that the lowest rest holds the head and a pair of buttons.
const Size _screen = Size(300, 640);

Widget _onScreen(Widget sheet, {Size size = _screen}) => Builder(
  builder: (BuildContext context) {
    final aura = context.aura;
    return Container(
      width: size.width,
      height: size.height,
      decoration: BoxDecoration(
        color: aura.colors.surfaces.paper,
        border: Border.all(color: aura.colors.hairlines.line),
      ),
      child: Stack(
        fit: StackFit.expand,
        children: <Widget>[
          ColoredBox(color: AuraSheet.scrimOf(context)),
          sheet,
        ],
      ),
    );
  },
);

/// Scrolls the body it sits in once it is laid out, to show the top fade.
class _Scrolled extends StatefulWidget {
  const _Scrolled({required this.child});

  final Widget child;

  @override
  State<_Scrolled> createState() => _ScrolledState();
}

class _ScrolledState extends State<_Scrolled> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) Scrollable.maybeOf(context)?.position.jumpTo(72);
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

AuraSheet _scrolled() => AuraSheet(
  head: _head(),
  body: <Widget>[_Scrolled(child: _rows(1).single), ..._rows(9).skip(1)],
  footer: _actions(),
);

// ---------------------------------------------------------------------------------------------
// Pumping

Future<AuraPartRegistry> _pumpInPlace(
  WidgetTester tester,
  Widget sheet, {
  Size screen = const Size(360, 640),
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
  double textScale = 1,
  bool reduceMotion = false,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    // A fresh sheet each time: a pane reads its opening height once.
    SizedBox.fromSize(key: UniqueKey(), size: screen, child: sheet),
    density: density,
    direction: direction,
    textScale: textScale,
    reduceMotion: reduceMotion,
    size: Size(screen.width, screen.height),
  );
  await tester.pumpAndSettle();
  return parts;
}

/// An app-like host: a theme, a local navigator, and a page whose context opens things.
Future<BuildContext> _host(
  WidgetTester tester, {
  Size size = const Size(400, 800),
  bool reduceMotion = false,
  EdgeInsets padding = EdgeInsets.zero,
  EdgeInsets viewInsets = EdgeInsets.zero,
  AuraPartRegistry? parts,
}) async {
  late BuildContext host;
  await tester.runAsync(loadAuraFonts);
  tester.view
    ..physicalSize = size
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final AuraThemeData theme = AuraThemeData.compose();
  final Widget page = AuraOverlayScope.local(
    Navigator(
      // A new navigator each time, so its first page is built again.
      key: UniqueKey(),
      onGenerateRoute: (RouteSettings s) => PageRouteBuilder<void>(
        settings: s,
        pageBuilder: (BuildContext c, Animation<double> a, Animation<double> b) {
          host = c;
          return const SizedBox.expand();
        },
      ),
    ),
  );
  await tester.pumpWidget(
    MediaQuery(
      data: MediaQueryData(size: size, disableAnimations: reduceMotion, padding: padding, viewInsets: viewInsets),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: AuraTheme(
          data: theme,
          child: DefaultTextStyle(
            style: theme.typography.body.copyWith(color: theme.colors.ink.primary),
            child: parts == null ? page : AuraPartScope(registry: parts, child: page),
          ),
        ),
      ),
    ),
  );
  return host;
}

/// A host in [material] whose page is declared behind its navigator, as an app's shell declares
/// it (overlays.md, Glass), unless [backdrop] is false. The shader is loaded first, outside the
/// fake clock.
Future<BuildContext> _glassHost(
  WidgetTester tester, {
  AuraMaterial material = AuraMaterial.glass,
  Brightness brightness = Brightness.light,
  bool backdrop = true,
  bool transparency = true,
  AuraPartRegistry? parts,
}) async {
  late BuildContext host;
  await tester.runAsync(loadAuraFonts);
  expect(await tester.runAsync(AuraGlass.load), isTrue, reason: 'the glass shader loads under flutter test');
  const Size size = Size(400, 800);
  tester.view
    ..physicalSize = size
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final AuraThemeData theme = AuraThemeData.compose(brightness: brightness, material: material);
  Widget page = AuraOverlayScope.local(
    Navigator(
      key: UniqueKey(),
      onGenerateRoute: (RouteSettings s) => PageRouteBuilder<void>(
        settings: s,
        pageBuilder: (BuildContext c, Animation<double> a, Animation<double> b) {
          host = c;
          return const SizedBox.expand();
        },
      ),
    ),
  );
  if (parts != null) page = AuraPartScope(registry: parts, child: page);
  if (backdrop) {
    page = AuraGlassBackdrop(
      painter: (Canvas canvas, Size size) => paintGlassField(canvas, size, theme),
      child: page,
    );
  }
  await tester.pumpWidget(
    MediaQuery(
      data: MediaQueryData(size: size, platformBrightness: brightness),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: AuraTheme(
          data: theme,
          child: AuraReduceTransparency(
            enabled: !transparency,
            child: DefaultTextStyle(
              style: theme.typography.body.copyWith(color: theme.colors.ink.primary),
              child: page,
            ),
          ),
        ),
      ),
    ),
  );
  return host;
}

/// Settles what was opened; a pane hears of the shader, loaded outside the fake clock, once the
/// real loop has had a turn.
Future<void> _settleGlass(WidgetTester tester) async {
  await tester.pump();
  await tester.runAsync(() => Future<void>.delayed(Duration.zero));
  await tester.pumpAndSettle();
}

Rect _surfaceOf(WidgetTester tester) => tester.getRect(
  find.descendant(of: find.byType(AuraSheetFrame), matching: find.byType(DecoratedBox)).first,
);

SheetPaneState _pane(WidgetTester tester, [int index = 0]) =>
    tester.state<SheetPaneState>(find.byType(SheetPane).at(index));

/// The close button in the head of frame [index].
Finder _close(WidgetTester tester, [int index = 0]) => find
    .descendant(
      of: find.descendant(of: find.byType(AuraSheetFrame).at(index), matching: find.byType(AuraSheetHeader)),
      matching: find.byType(AuraPressable),
    )
    .last;

// ---------------------------------------------------------------------------------------------

void main() {
  // The golden: each detent and layout on its screen, and the body scrolled.
  for (final Brightness brightness in Brightness.values) {
    testWidgets('sheet golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              _onScreen(_detented(AuraSheetDetent.half)),
              _onScreen(_detented(AuraSheetDetent.peek)),
              _onScreen(_detented(AuraSheetDetent.full)),
              _onScreen(_scrolled()),
            ],
            <Widget>[_onScreen(_fitted()), _onScreen(_flush()), _onScreen(_pinned()), _onScreen(_twoLayers())],
          ]),
          brightness: brightness,
          size: const Size(1320, 1352),
        );
        await tester.pumpAndSettle();
        await expectGolden('sheet', brightness);
      });
    });
  }

  group('dimensions', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('${density.name}: grabber, head, body, footer line and footer insets', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pumpInPlace(tester, _detented(AuraSheetDetent.half), density: density);
        final Rect surface = parts.rectOf('surface')!;
        final Rect grabber = parts.rectOf('grabber')!;
        final Rect head = parts.rectOf('head')!;
        final Rect identity = parts.rectOf('identity')!;
        final Rect body = parts.rectOf('body')!;
        final Rect line = parts.rectOf('footer-line')!;
        final Rect footer = parts.rectOf('footer')!;
        final Rect primary = parts.rectOf('primary')!;
        final Rect secondary = parts.rectOf('secondary')!;

        expect(grabber.size, const Size(32, 4), reason: 'grabber s7 x s1');
        expect(grabber.top - surface.top, 8, reason: 's2 above the grabber');
        expect(grabber.center.dx, surface.center.dx, reason: 'centred');
        expect(head.top, grabber.bottom);
        expect(identity.left - head.left, spacing.padScreen, reason: 'head start padding');
        expect(identity.top - head.top, 12, reason: 'head top padding s3');
        expect(head.right - parts.rectOf('close')!.right, spacing.padScreen, reason: 'head end padding');
        expect(body.top, head.bottom, reason: 'the body starts under the head');
        expect(body.left, surface.left, reason: 'blocks span the full width');
        expect(body.width, surface.width);
        expect(tester.getRect(find.byType(AuraDefinitionRow).first).top - body.top, 12, reason: 'body inset s3');
        // The line lies where the body ends, the sheet's full width; the actions sit s3 under it.
        expect(line, Rect.fromLTWH(surface.left, body.bottom, surface.width, 1), reason: '1 px, full width');
        expect(footer.top, line.bottom, reason: 'the footer is not part of the scroll');
        expect(primary.top - footer.top, 12, reason: 'footer top padding s3');
        expect(footer.bottom - secondary.bottom, 24, reason: 'footer bottom padding s6');
        expect(secondary.left - footer.left, spacing.padScreen, reason: 'footer start padding');
        expect(footer.right - primary.right, spacing.padScreen, reason: 'footer end padding');
        expect(footer.bottom, surface.bottom);
      });
    }

    testWidgets('detents are 46, 68 and 93% of the height', (WidgetTester tester) async {
      for (final AuraSheetDetent detent in AuraSheetDetent.values) {
        final AuraPartRegistry parts = await _pumpInPlace(tester, _detented(detent));
        expect(parts.rectOf('surface')!.height, closeTo(640 * detent.fraction, 0.01), reason: detent.name);
      }
      expect(AuraSheetDetent.values.map((AuraSheetDetent d) => d.fraction), <double>[0.46, 0.68, 0.93]);
    });

    testWidgets('the top fade is 32 high; nothing fades at the foot, with a footer or without', (
      WidgetTester tester,
    ) async {
      final Finder fades = find.descendant(of: find.byType(AuraSheetFrame), matching: find.byType(AnimatedOpacity));
      for (final bool footer in <bool>[true, false]) {
        final AuraPartRegistry parts = await _pumpInPlace(tester, _detented(AuraSheetDetent.half, footer: footer));
        expect(fades, findsOneWidget);
        expect(tester.getRect(fades), Rect.fromLTWH(0, parts.rectOf('body')!.top, 360, 32));
      }
    });

    testWidgets('flush body drops the body inset; with no footer s6 stands under the last row', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpInPlace(tester, _flush());
      expect(tester.getRect(find.byType(AuraActionSheetRow).first).top, parts.rectOf('body')!.top);
      expect(parts.rectOf('body')!.bottom - tester.getRect(find.byType(AuraActionSheetRow).last).bottom, 24);
    });

    testWidgets('pinned subject has no padding; below head is padded start, end and top', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpInPlace(tester, _pinned());
      final Rect head = parts.rectOf('head')!;
      final Rect subject = parts.rectOf('pinned-subject')!;
      final Rect below = parts.rectOf('below-head')!;
      final Rect alert = tester.getRect(find.byType(AuraInlineAlert));
      expect(subject.top, head.bottom);
      expect(tester.getRect(find.byType(AuraListRow)), subject, reason: 'no padding round the subject');
      expect(below.top, subject.bottom);
      expect(alert.top - below.top, 12);
      expect(alert.left - below.left, 20);
      expect(below.right - alert.right, 20);
      expect(alert.bottom, below.bottom, reason: 'no bottom padding');
      expect(parts.rectOf('body')!.top, below.bottom);
    });

    testWidgets('content-fit: as tall as the content, capped at 93%, blocks or a lazy list', (
      WidgetTester tester,
    ) async {
      AuraPartRegistry parts = await _pumpInPlace(tester, _fitted());
      final double content = 8 + 4 + <String>['head', 'body', 'footer-line', 'footer'].fold<double>(
        0,
        (double sum, String id) => sum + parts.rectOf(id)!.height,
      );
      expect(parts.rectOf('surface')!.height, content, reason: 'nothing spare');
      expect(parts.rectOf('body')!.height, 3 * 56 + 24, reason: 'three rows and the s3 insets');

      parts = await _pumpInPlace(
        tester,
        AuraSheet(fitContent: true, head: _head(), body: _rows(30), footer: _actions()),
      );
      expect(parts.rectOf('surface')!.height, closeTo(640 * 0.93, 0.01));

      // A short lazy list stands as tall as the same rows as blocks.
      parts = await _pumpInPlace(tester, AuraSheet(fitContent: true, head: _head(), body: _rows(2), footer: _actions()));
      final double blocks = parts.rectOf('surface')!.height;
      parts = await _pumpInPlace(
        tester,
        AuraSheet(fitContent: true, head: _head(), bodySliver: SliverList.list(children: _rows(2)), footer: _actions()),
      );
      expect(parts.rectOf('surface')!.height, blocks);
      expect(blocks, lessThan(640 * 0.93));

      // A long one stands at the cap and builds only the rows near the view.
      final Set<int> built = <int>{};
      parts = await _pumpInPlace(
        tester,
        AuraSheet(
          fitContent: true,
          head: _head(),
          bodySliver: SliverList.builder(
            itemCount: 600,
            itemBuilder: (BuildContext context, int i) {
              built.add(i);
              return AuraDefinitionRow(term: 'Day ${i + 1}', value: '8 hours');
            },
          ),
          footer: _actions(),
        ),
      );
      expect(parts.rectOf('surface')!.height, closeTo(640 * 0.93, 0.01));
      expect(built.length, lessThan(20), reason: 'the rows in view and the cache past them, not 600');
    });

    testWidgets('keeping its height, a fitted sheet never gets shorter; the room lies above the footer', (
      WidgetTester tester,
    ) async {
      final ValueNotifier<int> count = ValueNotifier<int>(5);
      final ValueNotifier<double> keyboard = ValueNotifier<double>(0);
      addTearDown(count.dispose);
      addTearDown(keyboard.dispose);
      final AuraPartRegistry parts = await _pumpInPlace(
        tester,
        ValueListenableBuilder<double>(
          valueListenable: keyboard,
          builder: (BuildContext context, double inset, Widget? _) => MediaQuery(
            data: MediaQuery.of(context).copyWith(viewInsets: EdgeInsets.only(bottom: inset)),
            child: ValueListenableBuilder<int>(
              valueListenable: count,
              builder: (BuildContext context, int n, Widget? _) => AuraSheet(
                fitContent: true,
                keepFitHeight: true,
                head: _head(),
                bodySliver: SliverList.list(children: _rows(n)),
                footer: _actions(),
              ),
            ),
          ),
        ),
      );
      final Rect opened = parts.rectOf('surface')!;
      count.value = 1;
      await tester.pumpAndSettle();
      expect(parts.rectOf('surface'), opened, reason: 'the top edge stays put');
      expect(parts.rectOf('body')!.height, 56 + 24, reason: 'the body is its one row');
      expect(parts.rectOf('footer')!.bottom, opened.bottom, reason: 'the footer stays on the bottom edge');
      expect(parts.rectOf('footer-line')!.top - parts.rectOf('body')!.bottom, greaterThan(0));

      // The keyboard lifts it, the cap of what it leaves; gone, the kept height is back.
      keyboard.value = 300;
      await tester.pumpAndSettle();
      expect(parts.rectOf('surface')!.bottom, 640 - 300);
      expect(parts.rectOf('surface')!.height, closeTo(340 * 0.93, 0.01));
      keyboard.value = 0;
      await tester.pumpAndSettle();
      expect(parts.rectOf('surface'), opened);

      count.value = 30;
      await tester.pumpAndSettle();
      expect(parts.rectOf('surface')!.height, closeTo(640 * 0.93, 0.01), reason: 'it still grows');
    });

    testWidgets('right to left: head and footer insets mirror', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pumpInPlace(
        tester,
        _detented(AuraSheetDetent.half),
        direction: TextDirection.rtl,
      );
      expect(parts.rectOf('head')!.right - parts.rectOf('identity')!.right, 20);
      expect(parts.rectOf('close')!.left - parts.rectOf('head')!.left, 20);
      expect(parts.rectOf('footer')!.right - parts.rectOf('secondary')!.right, 20);
    });

    testWidgets('at 200% text nothing overflows', (WidgetTester tester) async {
      await _pumpInPlace(tester, _detented(AuraSheetDetent.half), textScale: 2);
      expect(tester.takeException(), isNull);
      await _pumpInPlace(tester, _fitted(), textScale: 2);
      expect(tester.takeException(), isNull);
      await _pumpInPlace(tester, _pinned(), textScale: 2);
      expect(tester.takeException(), isNull);
    });

    testWidgets('the safe area: added to the body without a footer, to the footer with one', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester, padding: const EdgeInsets.only(bottom: 34));
      showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => _detented(AuraSheetDetent.half));
      await tester.pumpAndSettle();
      final Rect button = tester.getRect(find.byType(AuraButton).last);
      expect(800 - button.bottom, 34, reason: 'max(s6, safe area) under the footer');
      Navigator.of(host).pop();
      await tester.pumpAndSettle();

      showAuraSheet<void>(
        host,
        barrierLabel: 'Close details',
        builder: (_) => AuraSheet(fitContent: true, head: _head(), body: _rows(2)),
      );
      await tester.pumpAndSettle();
      final Rect last = tester.getRect(find.byType(AuraDefinitionRow).last);
      expect(800 - last.bottom, 12 + 34, reason: 's3 and the safe area under the body');
    });

    testWidgets('the keyboard lifts the frame by its height', (WidgetTester tester) async {
      final BuildContext host = await _host(tester, viewInsets: const EdgeInsets.only(bottom: 300));
      showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => _detented(AuraSheetDetent.half));
      await tester.pumpAndSettle();
      final Rect surface = _surfaceOf(tester);
      expect(surface.bottom, 500, reason: 'the footer rides above the keyboard');
      expect(surface.height, closeTo(500 * 0.68, 0.01), reason: 'the detent is of what the keyboard leaves');
    });
  });

  group('logic: where a released sheet rests', () {
    final List<double> detents = <double>[0.46, 0.68, 0.93];
    double? settle({double extent = 0.68, double pull = 0, double velocity = 0, bool canLeave = true}) =>
        settleSheet(
          rests: detents,
          extent: extent,
          pull: pull,
          velocity: velocity,
          canLeave: canLeave,
          dismissDistance: 56,
        );

    test('a slow release settles on the nearest detent', () {
      expect(settle(extent: 0.5), 0.46);
      expect(settle(extent: 0.6), 0.68);
      expect(settle(extent: 0.82), 0.93);
      expect(settle(extent: 0.79), 0.68);
    });

    test('a fling goes on to the next detent in its direction', () {
      expect(settle(extent: 0.70, velocity: -700), 0.93);
      expect(settle(extent: 0.47, velocity: -1200), 0.68);
      expect(settle(extent: 0.90, velocity: 700), 0.68);
      expect(settle(extent: 0.66, velocity: 900), 0.46);
      expect(settle(extent: 0.93, velocity: -2000), 0.93, reason: 'nothing above full');
      expect(settle(extent: 0.70, velocity: -699), 0.68, reason: 'under 700 px/s is no fling');
    });

    test('pulled below peek it leaves at 56, or on a downward fling; otherwise it returns', () {
      expect(settle(extent: 0.46, pull: 56), isNull);
      expect(settle(extent: 0.46, pull: 55), 0.46);
      expect(settle(extent: 0.46, pull: 10, velocity: 700), isNull);
      expect(settle(extent: 0.46, pull: 10, velocity: -900), 0.46);
      expect(settle(extent: 0.46, pull: 200, canLeave: false), 0.46, reason: 'drag dismissal off');
    });

    test('a sheet with one height returns to it or leaves', () {
      expect(settleSheet(rests: <double>[0.4], extent: 0.4, pull: 30, velocity: 0, canLeave: true, dismissDistance: 56), 0.4);
      expect(settleSheet(rests: <double>[0.4], extent: 0.4, pull: 60, velocity: 0, canLeave: true, dismissDistance: 56), isNull);
      expect(sheetDismissDistance(AuraSpacing.of(AuraDensity.compact)), 56);
    });

    test('the second layer stands 22 below the full detent, between peek and full', () {
      final AuraSpacing spacing = AuraSpacing.of(auraDefaultDensity);
      expect(sheetLayerTwoFraction(800, spacing), closeTo(0.93 - 22 / 800, 1e-9));
      expect(800 * (1 - sheetLayerTwoFraction(800, spacing)) - 800 * (1 - 0.93), closeTo(22, 1e-9));
      expect(sheetLayerTwoFraction(40, spacing), 0.46);
    });
  });

  group('logic: dragging', () {
    testWidgets('the head drags the sheet between detents and it snaps on release', (WidgetTester tester) async {
      await _pumpInPlace(tester, _detented(AuraSheetDetent.half));
      expect(_pane(tester).extent, 0.68);
      await tester.timedDrag(find.text('Family visit'), const Offset(0, -150), const Duration(milliseconds: 600));
      await tester.pumpAndSettle();
      expect(_pane(tester).extent, closeTo(0.93, 1e-9));
      await tester.timedDrag(find.text('Family visit'), const Offset(0, 300), const Duration(milliseconds: 800));
      await tester.pumpAndSettle();
      expect(_pane(tester).extent, closeTo(0.46, 1e-9));
    });

    testWidgets('a body drag moves the sheet before the body scrolls', (WidgetTester tester) async {
      await _pumpInPlace(tester, _detented(AuraSheetDetent.half));
      final ScrollPosition body = tester.state<ScrollableState>(find.byType(Scrollable).first).position;
      final TestGesture finger = await tester.startGesture(tester.getCenter(find.text('Vacation')));
      await finger.moveBy(const Offset(0, -20));
      await finger.moveBy(const Offset(0, -100));
      await tester.pump();
      expect(_pane(tester).extent, greaterThan(0.68), reason: 'the sheet rises first');
      expect(body.pixels, 0, reason: 'the body has not scrolled');
      await finger.moveBy(const Offset(0, -300));
      await tester.pump();
      expect(_pane(tester).extent, closeTo(0.93, 1e-9));
      expect(body.pixels, greaterThan(0), reason: 'once full, the body scrolls');
      await finger.up();
      await tester.pumpAndSettle();
      expect(_pane(tester).extent, closeTo(0.93, 1e-9));
    });

    testWidgets('the top fade shows once the body has scrolled', (WidgetTester tester) async {
      await _pumpInPlace(tester, _detented(AuraSheetDetent.full));
      double opacity() => tester
          .widget<AnimatedOpacity>(find.descendant(of: find.byType(AuraSheetFrame), matching: find.byType(AnimatedOpacity)))
          .opacity;
      expect(opacity(), 0, reason: 'at the top');
      tester.state<ScrollableState>(find.byType(Scrollable).first).position.jumpTo(40);
      await tester.pumpAndSettle();
      expect(opacity(), 1);
    });

    testWidgets('a fitted sheet grows over 240 ms on decelerate; instantly under reduced motion', (
      WidgetTester tester,
    ) async {
      for (final bool reduce in <bool>[false, true]) {
        final ValueNotifier<int> count = ValueNotifier<int>(2);
        addTearDown(count.dispose);
        final AuraPartRegistry parts = await _pumpInPlace(
          tester,
          ValueListenableBuilder<int>(
            valueListenable: count,
            builder: (BuildContext context, int n, Widget? _) =>
                AuraSheet(fitContent: true, head: _head(), body: _rows(n), footer: _actions()),
          ),
          reduceMotion: reduce,
        );
        final double before = parts.rectOf('surface')!.height;
        count.value = 4;
        await tester.pump();
        // The clock starts after the frame that saw the change, and ticks from the next one.
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 120));
        final double midway = tester.getSize(find.byType(SheetFitBox)).height;
        await tester.pumpAndSettle();
        final double after = tester.getSize(find.byType(SheetFitBox)).height;
        expect(after - before, 2 * 56, reason: 'two more rows');
        if (reduce) {
          expect(midway, after);
        } else {
          // decelerate at half time is about 0.86 of the way.
          expect(midway, closeTo(before + (after - before) * const Cubic(0, 0, 0.2, 1).transform(0.5), 6));
          expect(midway, lessThan(after));
        }
      }
    });
  });

  group('logic: showAuraSheet', () {
    testWidgets('opens at half on a scrim named by its label, and the barrier dismisses', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      final BuildContext host = await _host(tester);
      String? result = 'unset';
      showAuraSheet<String>(
        host,
        barrierLabel: 'Close details',
        builder: (_) => _detented(AuraSheetDetent.half),
      ).then((String? v) => result = v);
      await tester.pumpAndSettle();
      expect(_surfaceOf(tester).height, closeTo(800 * 0.68, 0.01));
      expect(find.bySemanticsLabel('Close details'), findsOneWidget);
      await tester.tapAt(const Offset(200, 40));
      await tester.pumpAndSettle();
      expect(result, isNull);
      expect(find.byType(AuraSheet), findsNothing);
      semantics.dispose();
    });

    testWidgets('not dismissible: the barrier does nothing, Esc still closes', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      showAuraSheet<void>(
        host,
        barrierLabel: 'Close details',
        isDismissible: false,
        builder: (_) => _detented(AuraSheetDetent.half),
      );
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(200, 40));
      await tester.pumpAndSettle();
      expect(find.byType(AuraSheet), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.byType(AuraSheet), findsNothing);
    });

    testWidgets('pulled 56 below peek it closes; less, it returns; drag dismissal can be turned off', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      for (final bool enableDrag in <bool>[true, false]) {
        showAuraSheet<void>(
          host,
          barrierLabel: 'Close details',
          enableDrag: enableDrag,
          builder: (_) => _detented(AuraSheetDetent.peek),
        );
        await tester.pumpAndSettle();
        await tester.timedDrag(find.text('Family visit'), const Offset(0, 40), const Duration(seconds: 1));
        await tester.pumpAndSettle();
        expect(find.byType(AuraSheet), findsOneWidget, reason: 'short of 56');
        expect(_pane(tester).pull, 0);
        await tester.timedDrag(find.text('Family visit'), const Offset(0, 120), const Duration(seconds: 1));
        await tester.pumpAndSettle();
        expect(find.byType(AuraSheet), enableDrag ? findsNothing : findsOneWidget);
        if (!enableDrag) {
          Navigator.of(host).pop();
          await tester.pumpAndSettle();
        }
      }
    });

    testWidgets('on a short screen peek rises to hold the head, the footer and one row; a pull still closes it', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      final BuildContext host = await _host(tester, size: const Size(300, 520), parts: parts);
      showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => _detented(AuraSheetDetent.peek));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: 'nothing overflows');
      final Rect surface = parts.rectOf('surface')!;
      final Rect footer = parts.rectOf('footer')!;
      final Rect actions = tester.getRect(find.byType(AuraSheetActions));
      expect(surface.height, greaterThan(520 * AuraSheetDetent.peek.fraction), reason: 'peek is raised');
      expect(parts.rectOf('body')!.height, closeTo(AuraSpacing.of(auraDefaultDensity).rowH, 0.01), reason: 'one row');
      expect(footer.bottom, 520, reason: 'the footer is on screen');
      expect(actions.top - footer.top, 12, reason: 'the footer is whole');
      expect(footer.bottom - actions.bottom, 24);

      await tester.timedDrag(find.text('Family visit'), const Offset(0, 120), const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.byType(AuraSheet), findsNothing, reason: 'pulled 56 below the raised rest');
    });

    testWidgets('a guard in the content keeps the sheet on Back, barrier and pull', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      showAuraSheet<void>(
        host,
        barrierLabel: 'Close details',
        builder: (_) => PopScope<Object?>(canPop: false, child: _detented(AuraSheetDetent.peek)),
      );
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(200, 40));
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.timedDrag(find.text('Family visit'), const Offset(0, 200), const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.byType(AuraSheet), findsOneWidget);
      expect(_pane(tester).pull, 0, reason: 'refused, it returns');
    });

    testWidgets('it rises and leaves over 220 ms; under reduced motion it does not move', (
      WidgetTester tester,
    ) async {
      BuildContext host = await _host(tester);
      showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => _detented(AuraSheetDetent.half));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 110));
      expect(_surfaceOf(tester).top, greaterThan(800 - 800 * 0.68), reason: 'still rising');
      await tester.pump(const Duration(milliseconds: 110));
      expect(_surfaceOf(tester).top, closeTo(800 - 800 * 0.68, 0.01));
      Navigator.of(host).pop();
      await tester.pumpAndSettle();

      host = await _host(tester, reduceMotion: true);
      showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => _detented(AuraSheetDetent.half));
      await tester.pump();
      await tester.pump();
      expect(_surfaceOf(tester).top, closeTo(800 - 800 * 0.68, 0.01));
      for (final Element e in find.ancestor(of: find.text('Vacation'), matching: find.byType(Opacity)).evaluate()) {
        expect((e.widget as Opacity).opacity, 1, reason: 'blocks show at once');
      }
    });

    testWidgets('the footer and its line are where toasts rise above', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => _detented(AuraSheetDetent.half));
      await tester.pumpAndSettle();
      final List<RenderBox> boxes = ToastObstructions.instance.boxes.toList();
      expect(boxes, hasLength(1));
      final Rect footer = MatrixUtils.transformRect(boxes.single.getTransformTo(null), Offset.zero & boxes.single.size);
      expect(footer.bottom, 800);
      expect(footer.top, tester.getRect(find.byType(AuraSheetActions)).top - 12 - 1, reason: 's3 and the line');
    });
  });

  group('logic: the sheet stack', () {
    late AuraSheetLayerOpener openLayer;

    Future<String?> Function() openStack(
      WidgetTester tester,
      BuildContext host, {
      bool Function()? canDismiss,
    }) {
      String? result = 'unset';
      showAuraSheetStack<String>(
        host,
        barrierLabel: 'Close request',
        canDismiss: canDismiss,
        primaryBuilder: (BuildContext context, void Function([String?]) dismiss) => _firstLayer(dismiss),
        registerLayerOpener: (AuraSheetLayerOpener open) => openLayer = open,
      ).then((String? v) => result = v);
      return () async => result;
    }

    testWidgets('a second layer: the first recedes to full with a 12 inset and goes inert', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      openStack(tester, host);
      await tester.pumpAndSettle();
      expect(_pane(tester).extent, 0.68);
      openLayer(_secondLayer);
      await tester.pumpAndSettle();

      final Rect first = tester.getRect(
        find.descendant(of: find.byType(AuraSheetFrame).first, matching: find.byType(DecoratedBox)).first,
      );
      final Rect second = tester.getRect(
        find.descendant(of: find.byType(AuraSheetFrame).last, matching: find.byType(DecoratedBox)).first,
      );
      expect(first.top, closeTo(800 * 0.07 + 12, 0.01), reason: 'full, inset 12');
      expect(first.left, 12);
      expect(first.right, 388);
      expect(second.top, closeTo(800 * 0.07 + 22, 0.01), reason: '22 below the full top');
      expect(second.left, 0);
      // The first layer takes no touch, focus or semantics.
      IgnorePointer inert(int i) => tester.widget<IgnorePointer>(
        find.ancestor(of: find.byType(AuraSheetFrame).at(i), matching: find.byType(IgnorePointer)).first,
      );
      expect(inert(0).ignoring, isTrue);
      expect(inert(1).ignoring, isFalse);
      await tester.timedDrag(find.text('Choose a reason'), const Offset(0, -200), const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(tester.getRect(
        find.descendant(of: find.byType(AuraSheetFrame).last, matching: find.byType(DecoratedBox)).first,
      ).top, second.top, reason: 'the second layer cannot be dragged');
    });

    testWidgets('Back, the barrier and a pull close the second layer first, then the route', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final Future<String?> Function() result = openStack(tester, host);
      await tester.pumpAndSettle();

      openLayer(_secondLayer);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Choose a reason'), findsNothing);
      expect(find.text('New request'), findsOneWidget);

      openLayer(_secondLayer);
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(200, 20));
      await tester.pumpAndSettle();
      expect(find.text('Choose a reason'), findsNothing);
      expect(find.text('New request'), findsOneWidget);

      openLayer(_secondLayer);
      await tester.pumpAndSettle();
      await tester.timedDrag(find.text('Choose a reason'), const Offset(0, 80), const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.text('Choose a reason'), findsNothing);
      expect(find.text('New request'), findsOneWidget);

      await tester.tapAt(const Offset(200, 20));
      await tester.pumpAndSettle();
      expect(find.text('New request'), findsNothing);
      expect(await result(), isNull);
    });

    testWidgets('onDispose runs once on close, on replacement and when the stack goes', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      openStack(tester, host);
      await tester.pumpAndSettle();
      final List<String> disposed = <String>[];

      openLayer((VoidCallback close) => _secondLayer(close, onDispose: () => disposed.add('a')));
      await tester.pumpAndSettle();
      openLayer((VoidCallback close) => _secondLayer(close, onDispose: () => disposed.add('b')));
      await tester.pumpAndSettle();
      expect(disposed, <String>['a'], reason: 'replaced');
      await tester.tap(_close(tester, 1));
      await tester.pumpAndSettle();
      expect(disposed, <String>['a', 'b'], reason: 'closed');

      openLayer((VoidCallback close) => _secondLayer(close, onDispose: () => disposed.add('c')));
      await tester.pumpAndSettle();
      Navigator.of(host).pop();
      await tester.pumpAndSettle();
      expect(disposed, <String>['a', 'b', 'c'], reason: 'the stack went');
    });

    testWidgets('canDismiss guards Back and dismiss, and turns off barrier and pull', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      bool allow = false;
      final Future<String?> Function() result = openStack(tester, host, canDismiss: () => allow);
      await tester.pumpAndSettle();

      await tester.tapAt(const Offset(200, 20));
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.tap(_close(tester));
      await tester.timedDrag(find.text('New request'), const Offset(0, 400), const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.text('New request'), findsOneWidget);

      allow = true;
      await tester.tapAt(const Offset(200, 20));
      await tester.pumpAndSettle();
      expect(find.text('New request'), findsOneWidget, reason: 'the barrier stays off');
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('New request'), findsNothing);
      expect(await result(), isNull);
    });

    testWidgets('focus moves into the second layer and comes back', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      openStack(tester, host);
      await tester.pumpAndSettle();
      final FocusNode close = Focus.of(
        tester.element(find.descendant(of: _close(tester), matching: find.byType(AuraIcon))),
      );
      close.requestFocus();
      await tester.pump();
      openLayer(_secondLayer);
      await tester.pumpAndSettle();
      expect(close.hasFocus, isFalse);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(close.hasFocus, isTrue);
    });

    testWidgets('a fitted second layer is capped at the second layer height', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      openStack(tester, host);
      await tester.pumpAndSettle();
      openLayer(
        (VoidCallback close) => AuraSheetLayer(
          fitContent: true,
          head: AuraSheetHeader(title: 'Choose a reason', subtitle: 'Pick one', closeSemanticLabel: 'Back', onClose: close),
          body: _rows(30),
        ),
      );
      await tester.pumpAndSettle();
      final Rect second = tester.getRect(
        find.descendant(of: find.byType(AuraSheetFrame).last, matching: find.byType(DecoratedBox)).first,
      );
      expect(second.top, closeTo(800 * 0.07 + 22, 0.01));
    });
  });

  group('glass', () {
    for (final Brightness brightness in Brightness.values) {
      testWidgets(
        'over the page the surface is a pane, exactly the size of the flat one, ${brightness.name}',
        (WidgetTester tester) async {
          Future<List<Rect>> surfaces(AuraMaterial material) async {
            final List<Rect> rects = <Rect>[];
            for (final AuraSheet sheet in <AuraSheet>[_detented(AuraSheetDetent.half), _fitted()]) {
              final AuraPartRegistry parts = AuraPartRegistry();
              addTearDown(parts.dispose);
              final BuildContext host = await _glassHost(
                tester,
                material: material,
                brightness: brightness,
                parts: parts,
              );
              showAuraSheet<void>(host, barrierLabel: 'Close details', builder: (_) => sheet);
              await _settleGlass(tester);
              expect(tester.takeException(), isNull);
              expect(
                find.descendant(of: find.byType(AuraSheetFrame), matching: find.byType(AuraGlassPane)),
                material == AuraMaterial.glass ? findsOneWidget : findsNothing,
              );
              rects.add(parts.rectOf('surface')!);
            }
            return rects;
          }

          final List<Rect> glass = await surfaces(AuraMaterial.glass);
          expect(glass.first, Rect.fromLTWH(0, 800 - 800 * 0.68, 400, 800 * 0.68));
          expect(glass, await surfaces(AuraMaterial.flat));
        },
      );
    }

    testWidgets('with nothing declared behind it, or transparency off, it is drawn flat', (
      WidgetTester tester,
    ) async {
      for (final (bool backdrop, bool transparency) in <(bool, bool)>[(false, true), (true, false)]) {
        final BuildContext host = await _glassHost(tester, backdrop: backdrop, transparency: transparency);
        showAuraSheet<void>(
          host,
          barrierLabel: 'Close details',
          builder: (_) => _detented(AuraSheetDetent.half),
        );
        await _settleGlass(tester);
        expect(find.byType(AuraGlassPane), findsNothing);
        final DecoratedBox fill = tester.widget<DecoratedBox>(
          find.descendant(of: find.byType(AuraSheetFrame), matching: find.byType(DecoratedBox)).first,
        );
        expect(
          (fill.decoration as BoxDecoration).color,
          AuraThemeData.compose(material: AuraMaterial.glass).colors.surfaces.surface,
        );
      }
    });
  });
}
