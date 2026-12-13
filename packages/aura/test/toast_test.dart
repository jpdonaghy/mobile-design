import 'package:aura/src/components/nav_pill/nav_pill_geometry.dart';
import 'package:aura/src/components/toast/toast_obstruction.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/glass_shot.dart';

/// The specimen's variants, in its order.
List<Widget> _variants({bool working = false}) => <Widget>[
  AuraToast(message: 'Link copied', working: working),
  AuraToast(tone: AuraBannerTone.success, message: 'Punched out · 8h 12m', working: working),
  AuraToast(message: 'Shift removed', actionLabel: 'Undo', onAction: noop, working: working),
  AuraToast(
    tone: AuraBannerTone.info,
    message: 'Your request was sent to your manager',
    showClose: true,
    closeSemanticLabel: 'Close',
    onClose: noop,
    working: working,
  ),
  AuraToast(
    tone: AuraBannerTone.danger,
    message: 'Couldn\'t save your note',
    actionLabel: 'Retry',
    onAction: noop,
    working: working,
  ),
  AuraToast(
    tone: AuraBannerTone.warning,
    message: 'You\'re offline. Changes will sync later.',
    working: working,
  ),
  AuraToast(
    tone: AuraBannerTone.brand,
    message: 'Your schedule for next week is ready',
    onTap: noop,
    semanticLabel: 'Open next week\'s schedule',
    working: working,
  ),
  AuraToast(message: 'Copied', hideIcon: true, working: working),
];

/// Pumps [toast] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _parts(
  WidgetTester tester,
  Widget toast, {
  double width = 360,
  AuraDensity density = auraDefaultDensity,
  AuraRadiusScale radius = auraDefaultRadius,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    AuraPartScope(
      registry: parts,
      child: SizedBox(width: width, child: toast),
    ),
    density: density,
    radius: radius,
    textScale: textScale,
    direction: direction,
  );
  return parts;
}

/// The surface the stack tests run on: a phone-sized overlay.
const Size _screen = Size(400, 800);

/// Pumps an overlay filling [_screen], with [below] as its page, and returns a context inside it.
Future<BuildContext> _overlay(
  WidgetTester tester, {
  EdgeInsets padding = EdgeInsets.zero,
  EdgeInsets viewInsets = EdgeInsets.zero,
  Widget below = const SizedBox.expand(),
  bool reduceMotion = false,
}) async {
  late BuildContext inside;
  await pumpAura(
    tester,
    Builder(
      builder: (BuildContext context) => MediaQuery(
        data: MediaQuery.of(context).copyWith(padding: padding, viewPadding: padding, viewInsets: viewInsets),
        child: SizedBox.expand(
          child: Overlay(
            // A fresh overlay each time, so its first entry builds again.
            key: UniqueKey(),
            initialEntries: <OverlayEntry>[
              OverlayEntry(
                builder: (BuildContext context) {
                  inside = context;
                  return below;
                },
              ),
            ],
          ),
        ),
      ),
    ),
    size: _screen,
    reduceMotion: reduceMotion,
  );
  return inside;
}

/// The pill of the toast showing [message].
Rect _pill(WidgetTester tester, String message) =>
    tester.getRect(find.ancestor(of: find.text(message), matching: find.byType(AuraToast)));

/// Lets a toast enter, or leave and its slot close, frame by frame.
Future<void> _settle(WidgetTester tester) async {
  for (int i = 0; i < 24; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

/// Records how [handle] resolved.
List<AuraToastDismissReason> _reasons(AuraToastHandle handle) {
  final List<AuraToastDismissReason> out = <AuraToastDismissReason>[];
  handle.dismissed.then(out.add);
  return out;
}

void main() {
  goldens('toast', () {
    Widget sized(Widget toast) => SizedBox(width: 300, child: toast);
    final List<Widget> rest = _variants(), working = _variants(working: true);
    final List<Widget> pressed = _variants(), focused = _variants();
    // One row per variant: at rest, working, pressed, focused.
    return sheet(<List<Widget>>[
      for (int v = 0; v < rest.length; v++)
        <Widget>[
          sized(rest[v]),
          sized(working[v]),
          sized(AuraShownState(pressed: true, child: pressed[v])),
          sized(AuraShownState(focused: true, child: focused[v])),
        ],
    ]);
  }, size: const Size(1320, 800));

  group('the pill', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: 48 tall, padding 16 and 12, a 20 glyph 12 from the message', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _parts(tester, _variants()[0], density: density);
        final Rect pill = parts['pill-surface'], glyph = parts['leading-glyph'], message = parts['message'];
        expect(pill.height, 48);
        expect(pill.width, 360);
        expect(glyph.size, const Size.square(20));
        expect(glyph.left - pill.left, 16);
        expect(message.left - glyph.right, 12);
        expect(message.top - pill.top, 12);
        expect(pill.bottom - message.bottom, 12);
        expect(pill.right - message.right, 16);
        expect(glyph.center.dy, message.center.dy, reason: 'the glyph sits on the first line');
      });
    }

    testWidgets('with an action: 68 tall; the action is 40 drawn in a 44 tap area, 12 from the message', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _parts(tester, _variants()[2]);
      final Rect pill = parts['pill-surface'], action = parts['action-pill'], message = parts['message'];
      expect(pill.height, 68);
      expect(action.height, 40);
      expect(action.left - message.right, 12);
      expect(pill.right - action.right, 16);
      expect(action.center.dy, pill.center.dy);
      final Size target = tester.getSize(
        find.ancestor(of: find.text('Undo'), matching: find.byType(AuraPressable)).first,
      );
      expect(target.height, 44);
    });

    testWidgets('with a close: a 44 x 44 target 8 from the message and 16 from the end', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _parts(tester, _variants()[3]);
      final Rect pill = parts['pill-surface'], close = parts['close'], message = parts['message'];
      expect(close.size, const Size.square(44));
      expect(close.left - message.right, 8);
      expect(pill.right - close.right, 16);
      expect(pill.height, greaterThanOrEqualTo(68));
      expect(close.center.dy, pill.center.dy);
    });

    testWidgets('working: a 16 spinner in place of the glyph, 12 from the message', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _parts(tester, _variants(working: true)[0]);
      final Rect pill = parts['pill-surface'], glyph = parts['leading-glyph'], message = parts['message'];
      expect(glyph.size, const Size.square(16));
      expect(glyph.left - pill.left, 16);
      expect(message.left - glyph.right, 12);
      expect(pill.height, 48);
    });

    testWidgets('without a glyph the message starts at the padding', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _parts(tester, _variants()[7]);
      expect(parts.rectOf('leading-glyph'), isNull);
      expect(parts['message'].left - parts['pill-surface'].left, 16);
    });

    for (final AuraRadiusScale scale in AuraRadiusScale.values) {
      testWidgets('${scale.name}: the corner is radius.lg', (WidgetTester tester) async {
        await _parts(tester, _variants()[0], radius: scale);
        final AuraThemeData theme = AuraThemeData.compose(radius: scale);
        final DecoratedBox pill = tester.widget(
          find.byWidgetPredicate(
            (Widget w) =>
                w is DecoratedBox &&
                w.decoration is BoxDecoration &&
                (w.decoration as BoxDecoration).color == theme.colors.surfaces.inverse,
          ),
        );
        expect((pill.decoration as BoxDecoration).borderRadius, BorderRadius.circular(theme.radii.lg));
      });
    }

    testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
      for (final int v in <int>[0, 2, 3]) {
        final AuraPartRegistry parts = await _parts(tester, _variants()[v], width: 340, textScale: 2);
        final Rect pill = parts['pill-surface'], message = parts['message'];
        expect(
          pill.contains(message.topLeft) && pill.contains(message.bottomRight - const Offset(1, 1)),
          isTrue,
        );
        final RenderParagraph text = tester.renderObject(find.byType(RichText).first);
        expect(text.didExceedMaxLines, isFalse);
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('right to left: the glyph at the right, the action at the left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _parts(tester, _variants()[2], direction: TextDirection.rtl);
      final Rect pill = parts['pill-surface'], glyph = parts['leading-glyph'], action = parts['action-pill'];
      expect(pill.right - glyph.right, 16);
      expect(action.left - pill.left, 16);
    });

    testWidgets('read once as a live region; the action and the close are named buttons', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await _parts(
        tester,
        const AuraToast(
          message: 'Shift removed',
          actionLabel: 'Undo',
          onAction: noop,
          showClose: true,
          closeSemanticLabel: 'Close',
          onClose: noop,
        ),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Shift removed')),
        matchesSemantics(label: 'Shift removed', isLiveRegion: true),
      );
      expect(find.bySemanticsLabel('Undo'), findsOneWidget);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Undo')),
        matchesSemantics(
          label: 'Undo',
          isButton: true,
          hasEnabledState: true,
          isEnabled: true,
          hasTapAction: true,
          isFocusable: true,
          hasFocusAction: true,
        ),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Close')),
        matchesSemantics(
          label: 'Close',
          isButton: true,
          hasEnabledState: true,
          isEnabled: true,
          hasTapAction: true,
          isFocusable: true,
          hasFocusAction: true,
        ),
      );
      semantics.dispose();
    });
  });

  group('the stack', () {
    testWidgets('bottom: 16 from the sides and 8 above the edge; newer ones stack above, 8 apart', (
      WidgetTester tester,
    ) async {
      final BuildContext context = await _overlay(tester);
      showAuraToast(context, message: 'First');
      showAuraToast(context, message: 'Second');
      await _settle(tester);
      final Rect first = _pill(tester, 'First'), second = _pill(tester, 'Second');
      expect(first.left, 16);
      expect(first.right, _screen.width - 16);
      expect(first.bottom, _screen.height - 8);
      expect(first.top - second.bottom, 8);
    });

    testWidgets('top: 8 under the safe area; newer ones below', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester, padding: const EdgeInsets.only(top: 44));
      showAuraToast(context, message: 'First', placement: AuraToastPlacement.top);
      showAuraToast(context, message: 'Second', placement: AuraToastPlacement.top);
      await _settle(tester);
      expect(_pill(tester, 'First').top, 44 + 8);
      expect(_pill(tester, 'Second').top - _pill(tester, 'First').bottom, 8);
    });

    testWidgets('bottom clears the safe area, the keyboard and the edge inset', (WidgetTester tester) async {
      BuildContext context = await _overlay(tester, padding: const EdgeInsets.only(bottom: 34));
      showAuraToast(context, message: 'Saved', edgeInset: 24);
      await _settle(tester);
      expect(_pill(tester, 'Saved').bottom, _screen.height - 34 - 8 - 24);

      context = await _overlay(tester, viewInsets: const EdgeInsets.only(bottom: 300));
      showAuraToast(context, message: 'Sent');
      await _settle(tester);
      expect(_pill(tester, 'Sent').bottom, _screen.height - 300 - 8);
    });

    testWidgets('a bottom surface pushes it up', (WidgetTester tester) async {
      final BuildContext context = await _overlay(
        tester,
        below: const Align(
          alignment: Alignment.bottomCenter,
          child: AuraToastObstruction(child: SizedBox(height: 72, width: double.infinity)),
        ),
      );
      showAuraToast(context, message: 'Saved');
      await _settle(tester);
      expect(_pill(tester, 'Saved').bottom, _screen.height - 72 - 8);
    });

    testWidgets('the nav pill pushes it up: 8 above the bar, not above the dock', (
      WidgetTester tester,
    ) async {
      final double gap = AuraThemeData.compose().spacing.s2;
      final BuildContext context = await _overlay(
        tester,
        below: Align(
          alignment: Alignment.bottomCenter,
          child: AuraNavPill(
            destinations: const <AuraNavDestination>[
              AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
              AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
            ],
            active: 'home',
            onSelect: (String _) {},
          ),
        ),
      );
      showAuraToast(context, message: 'Saved');
      await _settle(tester);
      final double barTop =
          tester.getTopLeft(find.byType(AuraNavPill)).dy +
          navDockHeight(0) -
          navBarBottom(0) -
          navHorizontalInset -
          navHeight +
          (navHeight - navBarExtent) / 2;
      expect(_pill(tester, 'Saved').bottom, barTop - gap);
    });

    testWidgets('a focused field under it, with the keyboard up: it rises above the field', (
      WidgetTester tester,
    ) async {
      final TextEditingController text = TextEditingController();
      final FocusNode focus = FocusNode();
      addTearDown(text.dispose);
      addTearDown(focus.dispose);
      final BuildContext context = await _overlay(
        tester,
        viewInsets: const EdgeInsets.only(bottom: 40),
        below: Stack(
          children: <Widget>[
            Positioned(
              left: 0,
              right: 0,
              top: 700,
              height: 40,
              child: EditableText(
                controller: text,
                focusNode: focus,
                style: const TextStyle(fontSize: 16),
                cursorColor: const Color(0xFF000000),
                backgroundCursorColor: const Color(0xFF000000),
              ),
            ),
          ],
        ),
      );
      showAuraToast(context, message: 'Saved');
      await _settle(tester);
      expect(_pill(tester, 'Saved').bottom, _screen.height - 40 - 8, reason: 'no field focused yet');
      focus.requestFocus();
      await _settle(tester);
      expect(_pill(tester, 'Saved').bottom, 700 - 8);
    });

    testWidgets('at most three on screen; the rest wait in order', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      final List<AuraToastHandle> handles = <AuraToastHandle>[
        for (final String m in <String>['One', 'Two', 'Three', 'Four', 'Five'])
          showAuraToast(context, message: m, persistent: true, closeSemanticLabel: 'Close'),
      ];
      await _settle(tester);
      expect(find.byType(AuraToast), findsNWidgets(3));
      expect(find.text('Four'), findsNothing);
      expect(handles.every((AuraToastHandle h) => h.isActive), isTrue, reason: 'queued ones are active');

      handles[1].dismiss();
      await _settle(tester);
      expect(find.text('Two'), findsNothing);
      expect(find.text('Four'), findsOneWidget);
      expect(find.text('Five'), findsNothing);
      expect(_pill(tester, 'Three').bottom, _pill(tester, 'One').top - 8, reason: 'the survivors close up');
      expect(_pill(tester, 'Four').bottom, _pill(tester, 'Three').top - 8);
    });
  });

  group('timing', () {
    testWidgets('holds 5 s, 8 s with an action, or the given duration', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      for (final (AuraToastHandle Function() show, Duration hold) in <(AuraToastHandle Function(), Duration)>[
        (() => showAuraToast(context, message: 'Copied'), const Duration(seconds: 5)),
        (
          () => showAuraToast(context, message: 'Removed', actionLabel: 'Undo', onAction: noop),
          const Duration(seconds: 8),
        ),
        (
          () => showAuraToast(context, message: 'Saved', duration: const Duration(seconds: 2)),
          const Duration(seconds: 2),
        ),
      ]) {
        final AuraToastHandle handle = show();
        final List<AuraToastDismissReason> reasons = _reasons(handle);
        // The hold starts when the toast is on screen.
        await tester.pump();
        await tester.pump(hold - const Duration(milliseconds: 100));
        expect(handle.isActive, isTrue);
        await tester.pump(const Duration(milliseconds: 100));
        expect(handle.isActive, isFalse);
        await _settle(tester);
        expect(reasons, <AuraToastDismissReason>[AuraToastDismissReason.timeout]);
      }
    });

    testWidgets('persistent and working hold until dismissed', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      final AuraToastHandle kept = showAuraToast(
        context,
        message: 'Read the new policy',
        persistent: true,
        closeSemanticLabel: 'Close',
      );
      final AuraToastHandle busy = showAuraToast(context, message: 'Recording punch…', working: true);
      await tester.pump(const Duration(minutes: 1));
      expect(kept.isActive, isTrue);
      expect(busy.isActive, isTrue);
    });

    testWidgets('the clock pauses while a finger is down and resumes on release', (
      WidgetTester tester,
    ) async {
      final BuildContext context = await _overlay(tester);
      final AuraToastHandle handle = showAuraToast(context, message: 'Copied');
      await tester.pump();
      await tester.pump(const Duration(seconds: 2));
      final TestGesture finger = await tester.startGesture(_pill(tester, 'Copied').center);
      await tester.pump(const Duration(seconds: 30));
      expect(handle.isActive, isTrue);
      await finger.up();
      await tester.pump(const Duration(milliseconds: 2900));
      expect(handle.isActive, isTrue);
      await tester.pump(const Duration(milliseconds: 200));
      expect(handle.isActive, isFalse);
    });

    testWidgets('update morphs in place, restarts the hold and drops persistence when work ends', (
      WidgetTester tester,
    ) async {
      final BuildContext context = await _overlay(tester);
      final AuraToastHandle handle = showAuraToast(
        context,
        message: 'Recording punch…',
        working: true,
        persistent: true,
        closeSemanticLabel: 'Close',
      );
      await _settle(tester);
      final Rect before = _pill(tester, 'Recording punch…');
      expect(find.byType(AuraSpinner), findsOneWidget);
      expect(tester.widget<AuraToast>(find.byType(AuraToast)).showClose, isTrue);

      handle.update(tone: AuraBannerTone.success, message: 'Punched out · 8h 12m', working: false);
      await _settle(tester);
      expect(find.text('Recording punch…'), findsNothing);
      expect(find.byType(AuraSpinner), findsNothing);
      final Rect after = _pill(tester, 'Punched out · 8h 12m');
      expect(
        (after.left, after.right, after.bottom),
        (before.left, before.right, before.bottom),
        reason: 'in place',
      );
      expect(after.height, 48, reason: 'no close any more: the pill eased to its new height');
      expect(tester.widget<AuraToast>(find.byType(AuraToast)).showClose, isFalse);
      await tester.pump(const Duration(seconds: 5));
      expect(handle.isActive, isFalse);
    });

    testWidgets('an invalid update changes nothing', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      final AuraToastHandle handle = showAuraToast(context, message: 'Saved');
      await _settle(tester);
      expect(() => handle.update(message: 'Undone', actionLabel: 'Undo'), throwsAssertionError);
      expect(() => handle.update(clearIcon: true, icon: AuraIconName.bell), throwsAssertionError);
      expect(() => handle.update(persistent: true), throwsAssertionError);
      await tester.pump();
      expect(find.text('Saved'), findsOneWidget);
      expect(tester.widget<AuraToast>(find.byType(AuraToast)).actionLabel, isNull);
    });
  });

  group('dismissal resolves once, with its reason', () {
    testWidgets('action: runs the callback, then leaves, even if the callback throws', (
      WidgetTester tester,
    ) async {
      final BuildContext context = await _overlay(tester);
      final List<String> log = <String>[];
      final AuraToastHandle handle = showAuraToast(
        context,
        message: 'Shift removed',
        actionLabel: 'Undo',
        onAction: () {
          log.add('undo');
          throw StateError('offline');
        },
        onDismissed: (AuraToastDismissReason r) => log.add('then ${r.name}'),
      );
      handle.dismissed.then((AuraToastDismissReason r) => log.add('future ${r.name}'));
      await _settle(tester);
      await tester.tap(find.text('Undo'));
      expect(tester.takeException(), isStateError);
      expect(handle.isActive, isFalse);
      await _settle(tester);
      expect(log, <String>['undo', 'future action', 'then action']);
      expect(find.byType(AuraToast), findsNothing);
    });

    testWidgets('close, and a tap on the body that never dismisses', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      int taps = 0;
      final AuraToastHandle handle = showAuraToast(
        context,
        message: 'Your schedule is ready',
        onTap: () => taps++,
        semanticLabel: 'Open your schedule',
        persistent: true,
        closeSemanticLabel: 'Close',
      );
      final List<AuraToastDismissReason> reasons = _reasons(handle);
      await _settle(tester);
      await tester.tap(find.text('Your schedule is ready'));
      await _settle(tester);
      expect(taps, 1);
      expect(handle.isActive, isTrue);
      await tester.tap(
        find.byWidgetPredicate((Widget w) => w is AuraPressable && w.semanticLabel == 'Close'),
      );
      await _settle(tester);
      expect(reasons, <AuraToastDismissReason>[AuraToastDismissReason.close]);
    });

    testWidgets('swipe: toward the edge commits at 40; less springs back; away is held at 0.28', (
      WidgetTester tester,
    ) async {
      final BuildContext context = await _overlay(tester);
      final AuraToastHandle handle = showAuraToast(context, message: 'Copied');
      final List<AuraToastDismissReason> reasons = _reasons(handle);
      await _settle(tester);
      final Rect rest = _pill(tester, 'Copied');

      // Past the touch slop, the drag starts where it was accepted; then it follows the finger.
      TestGesture finger = await tester.startGesture(rest.center);
      await finger.moveBy(const Offset(0, -20));
      await tester.pump();
      final double start = _pill(tester, 'Copied').top;
      await finger.moveBy(const Offset(0, -50));
      await tester.pump();
      expect(_pill(tester, 'Copied').top - start, closeTo(-50 * 0.28, 0.01), reason: 'away from the edge');
      await finger.up();
      await _settle(tester);
      expect(_pill(tester, 'Copied'), rest);

      finger = await tester.startGesture(rest.center);
      await finger.moveBy(const Offset(0, 20));
      await tester.pump();
      final double past = _pill(tester, 'Copied').top - rest.top;
      await finger.moveBy(Offset(0, 39 - past));
      await tester.pump();
      expect(
        _pill(tester, 'Copied').top - rest.top,
        closeTo(39, 0.01),
        reason: 'toward the edge, as the finger',
      );
      await finger.up();
      await _settle(tester);
      expect(handle.isActive, isTrue);
      expect(_pill(tester, 'Copied'), rest);

      finger = await tester.startGesture(rest.center);
      await finger.moveBy(const Offset(0, 20));
      await tester.pump();
      await finger.moveBy(Offset(0, 40 - (_pill(tester, 'Copied').top - rest.top)));
      await finger.up();
      await _settle(tester);
      expect(reasons, <AuraToastDismissReason>[AuraToastDismissReason.swipe]);
    });

    testWidgets('programmatic: a queued request leaves at once, never shown', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      for (final String m in <String>['One', 'Two', 'Three']) {
        showAuraToast(context, message: m, persistent: true, closeSemanticLabel: 'Close');
      }
      final AuraToastHandle waiting = showAuraToast(context, message: 'Four');
      final List<AuraToastDismissReason> reasons = _reasons(waiting);
      await _settle(tester);
      waiting.dismiss();
      waiting.dismiss();
      await tester.pump();
      expect(reasons, <AuraToastDismissReason>[AuraToastDismissReason.programmatic]);
      expect(waiting.isActive, isFalse);
    });

    testWidgets('overlay disposed: on screen and queued alike', (WidgetTester tester) async {
      final BuildContext context = await _overlay(tester);
      final List<List<AuraToastDismissReason>> reasons = <List<AuraToastDismissReason>>[
        for (final String m in <String>['One', 'Two', 'Three', 'Four'])
          _reasons(showAuraToast(context, message: m, working: true)),
      ];
      await _settle(tester);
      await tester.pumpWidget(const SizedBox());
      await tester.pump();
      for (final List<AuraToastDismissReason> r in reasons) {
        expect(r, <AuraToastDismissReason>[AuraToastDismissReason.overlayDisposed]);
      }
    });
  });

  group('glass', () {
    testWidgets('over a page, a pane in light and dark, exactly the size of the flat toast', (
      WidgetTester tester,
    ) async {
      for (final int v in <int>[0, 2, 3]) {
        final Size flat = (await _parts(tester, _variants()[v]))['pill-surface'].size;
        for (final Brightness brightness in Brightness.values) {
          final AuraPartRegistry parts = AuraPartRegistry();
          addTearDown(parts.dispose);
          await tester.pumpWidget(const SizedBox());
          await pumpGlass(
            tester,
            AuraPartScope(
              registry: parts,
              child: SizedBox(width: 360, child: _variants()[v]),
            ),
            brightness: brightness,
          );
          expect(tester.takeException(), isNull);
          expect(find.byType(AuraGlassPane), findsOneWidget);
          expect(parts['pill-surface'].size, flat);
        }
      }
    });

    testWidgets('shown by the host, the action and the close still fire', (WidgetTester tester) async {
      late BuildContext context;
      await pumpGlass(
        tester,
        SizedBox(
          width: _screen.width,
          height: _screen.height,
          child: Overlay(
            initialEntries: <OverlayEntry>[
              OverlayEntry(
                builder: (BuildContext inside) {
                  context = inside;
                  return const SizedBox.expand();
                },
              ),
            ],
          ),
        ),
        size: _screen,
      );
      final List<String> log = <String>[];
      final List<AuraToastDismissReason> undone = _reasons(
        showAuraToast(
          context,
          message: 'Shift removed',
          actionLabel: 'Undo',
          onAction: () => log.add('undo'),
        ),
      );
      await _settle(tester);
      expect(find.byType(AuraGlassPane), findsOneWidget);
      await tester.tap(find.text('Undo'));
      await _settle(tester);
      expect(log, <String>['undo']);
      expect(undone, <AuraToastDismissReason>[AuraToastDismissReason.action]);

      final List<AuraToastDismissReason> closed = _reasons(
        showAuraToast(context, message: 'Read the new policy', persistent: true, closeSemanticLabel: 'Close'),
      );
      await _settle(tester);
      expect(find.byType(AuraGlassPane), findsOneWidget);
      await tester.tap(
        find.byWidgetPredicate((Widget w) => w is AuraPressable && w.semanticLabel == 'Close'),
      );
      await _settle(tester);
      expect(closed, <AuraToastDismissReason>[AuraToastDismissReason.close]);
    });

    testWidgets('risen, and after the stack reflows, the pane reads the page where it stands', (
      WidgetTester tester,
    ) async {
      // Where the backdrop's origin fell in the last picture glass took of it.
      (double, double) seen = (double.nan, double.nan);
      Future<BuildContext> host({bool reduceMotion = false}) async {
        late BuildContext context;
        await pumpGlass(
          tester,
          SizedBox(
            width: _screen.width,
            height: _screen.height,
            child: Overlay(
              initialEntries: <OverlayEntry>[
                OverlayEntry(
                  builder: (BuildContext inside) {
                    context = inside;
                    return const SizedBox.expand();
                  },
                ),
              ],
            ),
          ),
          size: _screen,
          reduceMotion: reduceMotion,
          behind: (Canvas canvas, Size size) {
            final List<double> m = canvas.getTransform();
            // The screen paints the backdrop at 1; the glass takes its pictures at the ratio.
            if (m[0] != 1) seen = (m[12], m[13]);
          },
        );
        return context;
      }

      Future<AuraToastHandle> show(BuildContext context) async {
        final AuraToastHandle handle = showAuraToast(
          context,
          message: 'Shift removed',
          duration: const Duration(minutes: 1),
        );
        await tester.pump();
        // The pane hears of the shader, loaded outside the fake clock, once the real loop has a turn.
        await tester.runAsync(() => Future<void>.delayed(Duration.zero));
        await _settle(tester);
        return handle;
      }

      // One that appeared in place, under reduced motion.
      await show(await host(reduceMotion: true));
      final (double, double) inPlace = seen;
      expect(inPlace.$2.isFinite, isTrue, reason: 'the pane did not read its backdrop');

      final BuildContext context = await host();
      final AuraToastHandle older = await show(context);
      expect(seen, inPlace, reason: 'risen');
      await show(context);
      older.dismiss();
      await _settle(tester);
      expect(find.byType(AuraGlassPane), findsOneWidget);
      expect(seen, inPlace, reason: 'come down into the slot the older one left');
    });

    testWidgets('with nothing declared behind it, the flat pill', (WidgetTester tester) async {
      AuraGlass.debugShaderLoads = true;
      addTearDown(() => AuraGlass.debugShaderLoads = null);
      final AuraThemeData theme = AuraThemeData.compose(material: AuraMaterial.glass);
      await pumpAura(
        tester,
        AuraTheme(
          data: theme,
          child: SizedBox(width: 360, child: _variants()[0]),
        ),
      );
      expect(find.byType(AuraGlassPane), findsNothing);
      final DecoratedBox pill = tester.widget(
        find.byWidgetPredicate(
          (Widget w) =>
              w is DecoratedBox &&
              w.decoration is BoxDecoration &&
              (w.decoration as BoxDecoration).color == theme.colors.surfaces.inverse,
        ),
      );
      final BoxDecoration decoration = pill.decoration as BoxDecoration;
      expect(decoration.border, isNotNull);
      expect(decoration.boxShadow, theme.shadows.level2);
    });
  });
}
