import 'package:flutter/services.dart';

import 'support/glass_shot.dart';

void _noop(bool _) {}

/// The specimen's variants, in its order.
List<Widget> _variants({ValueChanged<bool>? onChanged = _noop, bool loading = false}) {
  Widget row(String label, bool value, {String? text, AuraSwitchLabelRole role = AuraSwitchLabelRole.body}) =>
      SizedBox(
        width: 360,
        child: AuraSwitch(
          label: label,
          value: value,
          supportingText: text,
          labelRole: role,
          onChanged: onChanged,
          loading: loading,
          loadingSemanticLabel: loading ? 'Saving' : null,
        ),
      );
  return <Widget>[
    row('Show holidays', false),
    row('Show holidays', true),
    row('Show holidays', false, text: 'Public holidays appear on your calendar.'),
    row('Reminders', true, role: AuraSwitchLabelRole.section),
  ];
}

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: 360, child: child),
    density: density,
    textScale: textScale,
    direction: direction,
  );
}

void main() {
  goldens('switch', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false, bool focused = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, focused: focused, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget b in _variants()) held(b, pressed: true)],
      <Widget>[for (final Widget b in _variants()) held(b, focused: true)],
      _variants(onChanged: null),
      _variants(loading: true),
    ];
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(1960, 360));

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('single line, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          const AuraSwitch(label: 'Show holidays', value: true, onChanged: _noop),
          density: density,
        );
        expect(p['row'].height, spacing.rowH);
        expect(p['switch'].size, const Size(42, 25));
        expect(p['thumb'].size, const Size.square(19));
        expect(p['label'].left - p['row'].left, spacing.padScreen);
        expect(p['row'].right - p['switch'].right, spacing.padScreen);
        expect(p['switch'].left - p['label'].right, greaterThan(12 - 1));
        expect(p['switch'].center.dy, p['row'].center.dy);
        expect(p['label'].center.dy, p['row'].center.dy);
        // On: the thumb sits 2 from the outer end edge.
        expect(p['switch'].right - p['thumb'].right, 2);
      });
    }
  });

  testWidgets('off: the thumb sits 2 from the start edge; travel is 19', (WidgetTester tester) async {
    final AuraPartRegistry off = await _pump(
      tester,
      const AuraSwitch(label: 'Show holidays', value: false, onChanged: _noop),
    );
    expect(off['thumb'].left - off['switch'].left, 2);
  });

  testWidgets('supporting text: top aligned, 1 gap, switch 2 down', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraSwitch(
        label: 'Show holidays',
        supportingText: 'Public holidays appear on your calendar.',
        value: false,
        onChanged: _noop,
      ),
    );
    expect(p['supporting-text'].top - p['label'].bottom, 1);
    expect(p['switch'].top - p['label'].top, 2);
    expect(p['label'].top - p['row'].top, 12, reason: 'vertical padding s3');
    expect(p['row'].height, 69, reason: '12 + 24 + 1 + 20 + 12');
  });

  testWidgets('right to left: the switch at the start of the screen, thumb toward the end', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraSwitch(label: 'Show holidays', value: true, onChanged: _noop),
      direction: TextDirection.rtl,
    );
    expect(p['switch'].left - p['row'].left, 20);
    expect(p['thumb'].left - p['switch'].left, 2, reason: 'on moves toward the logical end, the left');
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraSwitch(
        label: 'Show holidays on the shared calendar',
        supportingText: 'Public holidays appear on your calendar.',
        value: true,
        onChanged: _noop,
      ),
      textScale: 2,
    );
    expect(p['row'].height, greaterThan(56));
    expect(p['switch'].size, const Size(42, 25));
    expect(tester.takeException(), isNull);
  });

  group('input', () {
    testWidgets('a tap anywhere on the row asks for the other value', (WidgetTester tester) async {
      final List<bool> got = <bool>[];
      await _pump(tester, AuraSwitch(label: 'Show holidays', value: false, onChanged: got.add));
      await tester.tapAt(tester.getTopLeft(find.byType(AuraSwitch)) + const Offset(30, 24));
      expect(got, <bool>[true]);
    });

    testWidgets('Enter and Space toggle a focused row', (WidgetTester tester) async {
      final List<bool> got = <bool>[];
      await _pump(tester, AuraSwitch(label: 'Show holidays', value: true, onChanged: got.add));
      Focus.of(tester.element(find.text('Show holidays'))).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(got, <bool>[false, false]);
    });

    testWidgets('disabled and loading ignore taps and keys', (WidgetTester tester) async {
      final List<bool> got = <bool>[];
      await _pump(
        tester,
        AuraSwitch(
          label: 'Show holidays',
          value: true,
          onChanged: got.add,
          loading: true,
          loadingSemanticLabel: 'Saving',
        ),
      );
      await tester.tap(find.byType(AuraSwitch));
      expect(Focus.of(tester.element(find.text('Show holidays'))).canRequestFocus, isFalse);
      expect(got, isEmpty);
    });

    testWidgets('loading keeps the switch geometry', (WidgetTester tester) async {
      final AuraPartRegistry idle = await _pump(
        tester,
        const AuraSwitch(label: 'Show holidays', value: true, onChanged: _noop),
      );
      final Rect thumb = idle['thumb'];
      final AuraPartRegistry busy = await _pump(
        tester,
        const AuraSwitch(
          label: 'Show holidays',
          value: true,
          onChanged: _noop,
          loading: true,
          loadingSemanticLabel: 'Saving',
        ),
      );
      expect(busy['thumb'], thumb);
      expect(busy['loading-indicator'].size, const Size.square(11));
    });
  });

  group('semantics', () {
    testWidgets('one toggled node: label, supporting text, state', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(
        tester,
        const AuraSwitch(
          label: 'Show holidays',
          supportingText: ' Public holidays appear. ',
          semanticLabel: 'Holidays',
          value: true,
          onChanged: _noop,
        ),
      );
      expect(
        tester.getSemantics(find.byType(AuraSwitch)),
        isSemantics(
          label: 'Holidays, Public holidays appear.',
          hasToggledState: true,
          isToggled: true,
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasTapAction: true,
        ),
      );
      handle.dispose();
    });

    testWidgets('loading: the value is the loading label and the node is not enabled', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(
        tester,
        const AuraSwitch(
          label: 'Show holidays',
          value: false,
          onChanged: _noop,
          loading: true,
          loadingSemanticLabel: 'Saving',
        ),
      );
      expect(
        tester.getSemantics(find.byType(AuraSwitch)),
        isSemantics(
          label: 'Show holidays',
          value: 'Saving',
          hasToggledState: true,
          isToggled: false,
          hasEnabledState: true,
          isEnabled: false,
        ),
      );
      handle.dispose();
    });
  });

  group('glass', () {
    Widget row({ValueChanged<bool>? onChanged = _noop, bool value = false}) => SizedBox(
      width: 360,
      child: AuraSwitch(label: 'Show holidays', value: value, onChanged: onChanged),
    );

    for (final Brightness brightness in Brightness.values) {
      testWidgets('lens glass in ${brightness.name} builds the flat row\'s size', (
        WidgetTester tester,
      ) async {
        await _pump(tester, row());
        final Size flat = tester.getSize(find.byType(AuraSwitch));
        await pumpGlass(tester, row(), brightness: brightness);
        expect(find.byType(AuraLensField), findsOneWidget);
        expect(tester.getSize(find.byType(AuraSwitch)), flat);
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('a tap toggles and asks once for the new value', (WidgetTester tester) async {
      final List<bool> got = <bool>[];
      await pumpGlass(tester, row(onChanged: got.add));
      await tester.tap(find.byType(AuraSwitch));
      for (int i = 0; i < 60; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(got, <bool>[true]);
    });

    testWidgets('the thumb uses the first elapsed frame after a value change', (WidgetTester tester) async {
      final value = ValueNotifier<bool>(false);
      addTearDown(value.dispose);
      await pumpGlass(
        tester,
        ValueListenableBuilder<bool>(
          valueListenable: value,
          builder: (context, on, _) => row(value: on, onChanged: (next) => value.value = next),
        ),
      );
      double left() => tester.widget<AuraLensField>(find.byType(AuraLensField)).lenses.single.box.left;
      final double start = left();
      await tester.tap(find.text('Show holidays'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 16));
      final double moving = left();
      expect(moving, greaterThan(start));
      await tester.pumpAndSettle();
      expect(left(), greaterThan(moving));
    });

    testWidgets('a held thumb rests open and wakes on drag and release', (WidgetTester tester) async {
      final List<bool> got = <bool>[];
      await pumpGlass(tester, row(onChanged: got.add));
      final field = find.byType(AuraLensField);
      AuraFieldLens thumb() => tester.widget<AuraLensField>(field).lenses.single;
      final Rect start = thumb().box;
      final finger = await tester.startGesture(tester.getTopLeft(field) + start.center);
      Future<void> settle() async {
        await tester.pumpAndSettle(
          const Duration(milliseconds: 16),
          EnginePhase.sendSemanticsUpdate,
          const Duration(seconds: 3),
        );
      }

      await settle();
      expect(thumb().openness, 1);
      await finger.moveBy(Offset(tester.getSize(field).width / 2, 0));
      await settle();
      expect(thumb().box.left, greaterThan(start.left));
      expect(thumb().openness, 1);
      await finger.up();
      await settle();
      expect(got, <bool>[true]);
      expect(thumb().openness, 0);
      expect(thumb().box, start, reason: 'the parent kept the original value');
    });

    testWidgets('a specimen held pressed rests with the lens fully open', (WidgetTester tester) async {
      await pumpGlass(tester, AuraShownState(pressed: true, child: row()));
      await tester.pumpAndSettle(
        const Duration(milliseconds: 16),
        EnginePhase.sendSemanticsUpdate,
        const Duration(seconds: 3),
      );
      expect(tester.widget<AuraLensField>(find.byType(AuraLensField)).lenses.single.openness, 1);
    });

    testWidgets('disabled builds the flat form', (WidgetTester tester) async {
      await pumpGlass(tester, row(onChanged: null));
      expect(find.byType(AuraLensField), findsNothing);
    });
  });
}
