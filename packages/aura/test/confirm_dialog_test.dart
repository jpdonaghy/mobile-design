import 'package:flutter/services.dart';

import 'support/glass_shot.dart';

AuraConfirmDialog _dialog({
  String title = 'Discard this request?',
  String? message = 'The dates and note you entered won\'t be saved.',
  String confirm = 'Discard',
  String cancel = 'Keep editing',
  AuraConfirmDialogTone tone = AuraConfirmDialogTone.destructive,
  AuraConfirmDialogActionLayout layout = AuraConfirmDialogActionLayout.auto,
  VoidCallback onConfirm = noop,
  VoidCallback onCancel = noop,
}) => AuraConfirmDialog(
  title: title,
  message: message,
  confirmLabel: confirm,
  cancelLabel: cancel,
  tone: tone,
  actionLayout: layout,
  onConfirm: onConfirm,
  onCancel: onCancel,
);

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    child,
    density: density,
    textScale: textScale,
    direction: direction,
    size: const Size(480, 900),
  );
}

/// A tiny app with a Navigator and a button that opens the dialog.
Widget _host(ValueSetter<bool?> onResult, {bool root = true}) => Navigator(
  onGenerateRoute: (RouteSettings s) => PageRouteBuilder<void>(
    pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => Center(
      child: GestureDetector(
        key: const ValueKey<String>('open'),
        behavior: HitTestBehavior.opaque,
        onTap: () async => onResult(
          await showAuraConfirmDialog(
            context,
            title: 'Sign out?',
            confirmLabel: 'Sign out',
            cancelLabel: 'Stay',
            useRootNavigator: root,
          ),
        ),
        child: const SizedBox(width: 80, height: 80),
      ),
    ),
  ),
);

void main() {
  goldens('confirm-dialog', () {
    Widget d(AuraConfirmDialog w) => SizedBox(width: 312, child: w);
    return sheet(<List<Widget>>[
      <Widget>[
        d(
          _dialog(
            tone: AuraConfirmDialogTone.neutral,
            title: 'Save your changes?',
            confirm: 'Save',
            cancel: 'Not now',
          ),
        ),
        d(_dialog()),
      ],
      <Widget>[
        d(
          _dialog(
            title: 'Sign out?',
            message: null,
            confirm: 'Sign out',
            cancel: 'Stay',
            tone: AuraConfirmDialogTone.neutral,
          ),
        ),
        d(
          _dialog(
            confirm: 'Withdraw request',
            cancel: 'Keep it open',
            layout: AuraConfirmDialogActionLayout.stacked,
          ),
        ),
      ],
    ]);
  }, size: const Size(720, 760));

  group('logic: when auto stacks', () {
    bool stacks(
      WidgetTester tester, {
      String confirm = 'Delete',
      String cancel = 'Keep',
      double scale = 1,
      AuraConfirmDialogActionLayout layout = AuraConfirmDialogActionLayout.auto,
    }) {
      final theme = AuraThemeData.compose(brightness: Brightness.light);
      return auraConfirmDialogStacks(
        layout: layout,
        confirmLabel: confirm,
        cancelLabel: cancel,
        contentWidth: 264,
        padCard: theme.spacing.padCard,
        gap: 8,
        labelStyle: theme.typography.label,
        textScaler: TextScaler.linear(scale),
        textDirection: TextDirection.ltr,
      );
    }

    testWidgets('short labels at normal size stay side by side', (WidgetTester tester) async {
      await tester.runAsync(loadAuraFonts);
      expect(stacks(tester), isFalse);
    });
    testWidgets('text scale of 1.3 stacks, 1.29 does not', (WidgetTester tester) async {
      await tester.runAsync(loadAuraFonts);
      expect(stacks(tester, scale: 1.3), isTrue);
      expect(stacks(tester, scale: 1.29), isFalse);
    });
    testWidgets('a label of 13 graphemes stacks, 12 does not', (WidgetTester tester) async {
      await tester.runAsync(loadAuraFonts);
      expect(stacks(tester, confirm: 'Ok'.padRight(13, 'i')), isTrue);
      expect(stacks(tester, confirm: 'Ok'.padRight(12, 'i')), isFalse);
    });
    testWidgets('a label wider than its half stacks', (WidgetTester tester) async {
      await tester.runAsync(loadAuraFonts);
      // Twelve wide capitals: within the length rule, past the 88 px of room.
      expect(stacks(tester, cancel: 'WWWWWWWWWWWW'), isTrue);
    });
    testWidgets('stacked always stacks', (WidgetTester tester) async {
      expect(stacks(tester, layout: AuraConfirmDialogActionLayout.stacked), isTrue);
    });
  });

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('side by side, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          _dialog(title: 'Sign out?', confirm: 'Sign out', cancel: 'Stay'),
          density: density,
        );
        final Rect box = p.rectOf('container')!, title = p.rectOf('title')!, message = p.rectOf('message')!;
        final Rect actions = p.rectOf('actions')!;
        expect(box.width, 312);
        expect(title.left - box.left, 24);
        expect(box.right - actions.right, 24);
        expect(title.top - box.top, 24);
        expect(message.top - title.bottom, 8);
        expect(actions.top - message.bottom, 24);
        expect(box.bottom - actions.bottom, 24);
        final List<Rect> buttons = tester
            .widgetList<AuraButton>(find.byType(AuraButton))
            .map((AuraButton b) => tester.getRect(find.byWidget(b)))
            .toList();
        expect(buttons, hasLength(2));
        // Dismissive leads, confirming trails, equal halves with an 8 gap.
        expect(buttons[0].left, lessThan(buttons[1].left));
        expect(buttons[0].width, buttons[1].width);
        expect(buttons[1].left - buttons[0].right, 8);
        // The rect is the tap area: at least 48 around the control's own height.
        expect(buttons[0].height, spacing.controlH < 48 ? 48 : spacing.controlH);
      });

      testWidgets('stacked, ${density.name}', (WidgetTester tester) async {
        await _pump(
          tester,
          _dialog(layout: AuraConfirmDialogActionLayout.stacked, confirm: 'Discard', cancel: 'Keep editing'),
          density: density,
        );
        final Rect confirm = tester.getRect(find.widgetWithText(AuraButton, 'Discard'));
        final Rect cancel = tester.getRect(find.widgetWithText(AuraButton, 'Keep editing'));
        expect(confirm.top, lessThan(cancel.top), reason: 'confirming on top');
        expect(cancel.top - confirm.bottom, 8);
        expect(confirm.width, cancel.width);
        expect(confirm.height, spacing.controlH < 48 ? 48 : spacing.controlH);
      });
    }
  });

  testWidgets('narrow screens give the dialog 24 from each edge', (WidgetTester tester) async {
    int? answer;
    await pumpAura(tester, _host((bool? r) => answer = r == true ? 1 : 0), size: const Size(280, 600));
    await tester.tap(find.byKey(const ValueKey<String>('open')));
    await tester.pumpAndSettle();
    final Rect box = tester.getRect(find.byType(AuraConfirmDialog));
    expect(box.width, 280 - 48);
    expect(box.center.dx, 140);
    expect(answer, isNull);
  });

  testWidgets('at 200% text the actions stack and nothing overflows', (WidgetTester tester) async {
    await pumpAura(
      tester,
      _dialog(
        message: 'The dates and note you entered won\'t be saved. Nothing else changes in your account.',
      ),
      textScale: 2,
      size: const Size(360, 480),
    );
    expect(tester.takeException(), isNull);
    final Rect confirm = tester.getRect(find.widgetWithText(AuraButton, 'Discard'));
    final Rect cancel = tester.getRect(find.widgetWithText(AuraButton, 'Keep editing'));
    expect(cancel.top, greaterThan(confirm.top));
  });

  testWidgets('right to left: dismissive leads on the right', (WidgetTester tester) async {
    await _pump(
      tester,
      _dialog(title: 'Sign out?', confirm: 'Sign out', cancel: 'Stay'),
      direction: TextDirection.rtl,
    );
    final Rect confirm = tester.getRect(find.widgetWithText(AuraButton, 'Sign out'));
    final Rect cancel = tester.getRect(find.widgetWithText(AuraButton, 'Stay'));
    expect(cancel.left, greaterThan(confirm.left));
  });

  group('the route', () {
    Future<void> open(WidgetTester tester, ValueSetter<bool?> sink) async {
      await pumpAura(tester, _host(sink), size: const Size(480, 800));
      await tester.tap(find.byKey(const ValueKey<String>('open')));
      await tester.pumpAndSettle();
    }

    testWidgets('confirm completes true, cancel false', (WidgetTester tester) async {
      bool? got;
      bool done = false;
      await open(tester, (bool? r) {
        got = r;
        done = true;
      });
      await tester.tap(find.widgetWithText(AuraButton, 'Sign out'));
      await tester.pumpAndSettle();
      expect(done, isTrue);
      expect(got, isTrue);

      done = false;
      await tester.tap(find.byKey(const ValueKey<String>('open')));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AuraButton, 'Stay'));
      await tester.pumpAndSettle();
      expect(got, isFalse);
    });

    testWidgets('a scrim tap nudges and never dismisses', (WidgetTester tester) async {
      bool done = false;
      await open(tester, (bool? _) => done = true);
      final Finder dialog = find.byType(AuraConfirmDialog);
      await tester.tapAt(const Offset(10, 10));
      await tester.pump();
      double peak = 0;
      // The nudge rises to 1.02 and comes back, in 180 ms.
      for (int i = 0; i < 18; i++) {
        await tester.pump(const Duration(milliseconds: 10));
        final double w = tester.getTopRight(dialog).dx - tester.getTopLeft(dialog).dx;
        if (w > peak) peak = w;
      }
      expect(peak, closeTo(312 * 1.02, 0.5));
      await tester.pumpAndSettle();
      expect(tester.getTopRight(dialog).dx - tester.getTopLeft(dialog).dx, 312);
      expect(dialog, findsOneWidget);
      expect(done, isFalse);
    });

    testWidgets('Esc dismisses with null', (WidgetTester tester) async {
      bool done = false;
      bool? got = true;
      await open(tester, (bool? r) {
        got = r;
        done = true;
      });
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(done, isTrue);
      expect(got, isNull);
      expect(find.byType(AuraConfirmDialog), findsNothing);
    });

    testWidgets('focus starts on the dismissive action', (WidgetTester tester) async {
      await open(tester, (bool? _) {});
      final FocusNode? focus = FocusManager.instance.primaryFocus;
      expect(focus, isNotNull);
      final Rect cancel = tester.getRect(find.widgetWithText(AuraButton, 'Stay'));
      expect(cancel.contains(focus!.rect.center), isTrue);
    });

    testWidgets('under reduced motion a scrim tap gives no nudge', (WidgetTester tester) async {
      await pumpAura(tester, _host((bool? _) {}), reduceMotion: true, size: const Size(480, 800));
      await tester.tap(find.byKey(const ValueKey<String>('open')));
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(10, 10));
      await tester.pump(const Duration(milliseconds: 90));
      final Finder dialog = find.byType(AuraConfirmDialog);
      expect(tester.getTopRight(dialog).dx - tester.getTopLeft(dialog).dx, 312);
    });
  });

  group('glass', () {
    Widget probe() => SizedBox(width: 312, child: _dialog());

    for (final Brightness b in Brightness.values) {
      testWidgets('over a backdrop it builds the flat size, ${b.name}', (
        WidgetTester tester,
      ) async {
        await pumpAura(tester, SizedBox(width: 312, child: _dialog()), brightness: b);
        final Size flat = tester.getSize(find.byType(AuraConfirmDialog));
        await pumpGlass(tester, probe(), brightness: b, size: const Size(480, 600));
        expect(tester.takeException(), isNull);
        expect(tester.getSize(find.byType(AuraConfirmDialog)), flat);
        expect(find.byType(AuraGlassPane), findsOneWidget);
        expect(tester.widget<AuraGlassPane>(find.byType(AuraGlassPane)).blur, 3);
      });
    }

    testWidgets('with no backdrop declared it builds the flat form', (WidgetTester tester) async {
      await tester.runAsync(loadAuraFonts);
      await tester.runAsync(AuraGlass.load);
      final AuraThemeData theme = AuraThemeData.compose(
        brightness: Brightness.light,
        material: AuraMaterial.glass,
      );
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(size: Size(480, 400)),
          child: Directionality(
            textDirection: TextDirection.ltr,
            child: AuraTheme(
              data: theme,
              child: Center(child: probe()),
            ),
          ),
        ),
      );
      expect(find.byType(AuraGlassPane), findsNothing);
    });
  });
}
