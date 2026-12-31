import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

void main() {
  goldens(
    'pressable',
    () => sheet(<List<Widget>>[
      for (final AuraShownState Function(Widget) state in <AuraShownState Function(Widget)>[
        (Widget child) => AuraShownState(child: child),
        (Widget child) => AuraShownState(pressed: true, child: child),
        (Widget child) => AuraShownState(hovered: true, child: child),
      ])
        <Widget>[for (final Widget variant in _variants()) state(variant)],
    ]),
    size: const Size(720, 300),
  );

  testWidgets('a material change leaves press and focus intact while a palette change repaints both', (
    WidgetTester tester,
  ) async {
    const control = AuraShownState(
      focused: true,
      child: AuraPressable(
        onTap: noop,
        beatBeforeTap: true,
        enableHaptics: false,
        treatment: AuraPressTreatment.darken,
        child: SizedBox(width: 120, height: 48),
      ),
    );
    Future<void> show(AuraThemeData data) => tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: AuraTheme(data: data, child: control),
        ),
      ),
    );
    final press = find.descendant(of: find.byType(AuraPressable), matching: find.byType(GestureDetector));
    final ring = find.descendant(of: find.byType(AuraFocusRing), matching: find.byType(CustomPaint));
    await show(AuraThemeData.compose());
    // A release and a delayed tap must not widen the interaction dependency.
    await tester.tap(press);
    await tester.pumpAndSettle();
    final gesture = tester.widget<GestureDetector>(press);
    final focus = tester.widget<CustomPaint>(ring);
    await show(AuraThemeData.compose(material: AuraMaterial.glass));
    expect(tester.widget<GestureDetector>(press), same(gesture));
    expect(tester.widget<CustomPaint>(ring), same(focus));

    final touch = await tester.startGesture(tester.getCenter(press));
    await tester.pump();
    final theme = AuraThemeData.compose(material: AuraMaterial.glass, palette: AuraPalette.black);
    await show(theme);
    _expectFills(tester, [theme.colors.brand.press]);
    expect(tester.renderObject(ring), paints..drrect(color: theme.colors.wayfinding.focus));
    await touch.up();
    await tester.pumpAndSettle();
    _expectFills(tester, [theme.colors.brand.primary]);
  });

  testWidgets('a focus builder reading the full theme still follows material changes', (tester) async {
    AuraMaterial? seen;
    final control = AuraPressable(
      onTap: noop,
      focusBuilder: (context, visible, child) {
        seen = context.aura.material;
        return child;
      },
      child: const SizedBox.square(dimension: 48),
    );
    for (final material in [AuraMaterial.flat, AuraMaterial.glass, AuraMaterial.flat]) {
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: AuraTheme(
            data: AuraThemeData.compose(material: material),
            child: control,
          ),
        ),
      );
      expect(seen, material);
    }
  });

  testWidgets('pressed on the touch-down frame, held, then eased out over durFast', (
    WidgetTester tester,
  ) async {
    await pumpAura(tester, AuraPressable(onTap: () {}, child: const SizedBox(width: 120, height: 48)));
    const affordance = AuraAffordance();
    double wash() => _wash(tester);

    expect(wash(), 0);
    final TestGesture gesture = await tester.startGesture(tester.getCenter(find.byType(AuraPressable)));
    await tester.pump();
    expect(wash(), closeTo(affordance.tintOpacity, 1e-6), reason: 'no animation in');
    await tester.pump(const Duration(milliseconds: 400));
    expect(wash(), closeTo(affordance.tintOpacity, 1e-6), reason: 'held for the whole touch');

    await gesture.up();
    await tester.pump();
    final int half = affordance.durFast.inMicroseconds ~/ 2;
    await tester.pump(Duration(microseconds: half));
    final double eased = 1 - affordance.easeOut.transform(0.5);
    expect(wash(), closeTo(affordance.tintOpacity * eased, 1e-6));
    await tester.pump(Duration(microseconds: half));
    expect(wash(), 0, reason: 'touch never hovers');

    // A mouse eases the hover wash in; a press replaces it.
    final Offset centre = tester.getCenter(find.byType(AuraPressable));
    final TestGesture mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await mouse.addPointer(location: centre);
    await tester.pump();
    await tester.pump(affordance.durFast);
    expect(wash(), closeTo(affordance.hoverMix, 1e-6));
    await mouse.down(centre);
    await tester.pump();
    expect(wash(), closeTo(affordance.tintOpacity, 1e-6));
    await mouse.up();
    await mouse.removePointer();
    await tester.pumpAndSettle();
    expect(wash(), 0);

    // Reduced motion: the press still appears; the release is instant.
    await pumpAura(
      tester,
      AuraPressable(onTap: () {}, child: const SizedBox(width: 120, height: 48)),
      reduceMotion: true,
    );
    final TestGesture again = await tester.startGesture(tester.getCenter(find.byType(AuraPressable)));
    await tester.pump();
    expect(wash(), closeTo(affordance.tintOpacity, 1e-6));
    await again.up();
    await tester.pump();
    expect(wash(), 0);

    // Darken keeps the same clock: the fill is the base, then the pressed fill, then eases back.
    final colors = AuraThemeData.compose().colors;
    await pumpAura(
      tester,
      AuraPressable(
        onTap: () {},
        treatment: AuraPressTreatment.darken,
        child: const SizedBox(width: 120, height: 48),
      ),
    );
    Color mix(double t) => Color.lerp(colors.brand.primary, colors.brand.press, t)!;
    _expectFills(tester, <Color>[colors.brand.primary]);
    final TestGesture dark = await tester.startGesture(tester.getCenter(find.byType(AuraPressable)));
    await tester.pump();
    _expectFills(tester, <Color>[colors.brand.press]);
    await dark.up();
    await tester.pump();
    await tester.pump(Duration(microseconds: half));
    _expectFills(tester, <Color>[mix(eased)]);
    await tester.pump(Duration(microseconds: half));
    _expectFills(tester, <Color>[colors.brand.primary]);
  });

  testWidgets('darken reports its base fill and border as fillPart, its pressed fill as press-layer', (
    WidgetTester tester,
  ) async {
    final colors = AuraThemeData.compose().colors;
    final registry = AuraPartRegistry();
    addTearDown(registry.dispose);
    Widget held(Set<String>? only) => AuraPartScope(
      only: only,
      registry: registry,
      child: AuraShownState(
        pressed: true,
        child: AuraPressable(
          onTap: () {},
          treatment: AuraPressTreatment.darken,
          fillPart: 'container',
          border: Border.all(color: colors.hairlines.line),
          child: const SizedBox(width: 120, height: 48),
        ),
      ),
    );

    // Drawn together, the two pieces are one fill (no rim where two edges would stack).
    await pumpAura(tester, held(null));
    expect(registry.ids, <String>['container', 'press-layer', 'focus-ring']);
    _expectFills(tester, <Color>[colors.brand.press]);
    expect(_borders(tester), 1);
    expect(tester.getSize(find.byType(AuraPressable)), const Size(120, 48), reason: 'a border takes no room');
    await pumpAura(tester, held(<String>{'container'}));
    _expectFills(tester, <Color>[colors.brand.primary]);
    expect(_borders(tester), 1);
    await pumpAura(tester, held(<String>{'press-layer'}));
    _expectFills(tester, <Color>[colors.brand.press]);
    expect(_borders(tester), 0, reason: 'the border belongs to the fill part');
  });

  testWidgets('disabled: announced as an unavailable button; no press, hover, haptic or callback', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    var haptics = 0, taps = 0, longPresses = 0, behind = 0;
    final messenger = tester.binding.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(SystemChannels.platform, (MethodCall call) async {
      if (call.method == 'HapticFeedback.vibrate') haptics++;
      return null;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(SystemChannels.platform, null));
    const control = Key('control');
    Widget build({required bool disabled, bool shown = false}) => SizedBox.square(
      dimension: 200,
      child: Stack(
        children: <Widget>[
          Positioned.fill(
            child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => behind++),
          ),
          Center(
            child: AuraShownState(
              pressed: shown,
              hovered: shown,
              child: AuraPressable(
                key: control,
                disabled: disabled,
                onTap: () => taps++,
                onLongPress: () => longPresses++,
                child: const SizedBox.square(dimension: 24),
              ),
            ),
          ),
        ],
      ),
    );

    await pumpAura(tester, build(disabled: false));
    await tester.tap(find.byKey(control));
    await tester.pump(const Duration(seconds: 1));
    expect(<int>[taps, haptics, behind], <int>[1, 1, 0], reason: 'the enabled baseline');

    await pumpAura(tester, build(disabled: true));
    final TestGesture touch = await tester.startGesture(tester.getCenter(find.byKey(control)));
    await tester.pump(const Duration(milliseconds: 200));
    expect(_wash(tester), 0, reason: 'no pressed state');
    await touch.up();
    await tester.longPress(find.byKey(control));
    await tester.pump(const Duration(seconds: 1));
    expect(
      <int>[taps, longPresses, haptics, behind],
      <int>[1, 0, 1, 0],
      reason: 'nothing fires; touches swallowed',
    );
    expect(tester.getSize(find.byKey(control)), const Size(48, 48));
    expect(
      tester.getSemantics(find.byKey(control)),
      matchesSemantics(isButton: true, hasEnabledState: true, isEnabled: false, size: const Size(48, 48)),
    );

    await pumpAura(tester, build(disabled: true, shown: true));
    expect(_wash(tester), 0, reason: 'held pressed and hovered, a disabled control still shows neither');
    semantics.dispose();
  });

  testWidgets('a small child gets the hit-area floor, in layout and in semantics', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    var taps = 0;
    const standard = Key('standard'), minimum = Key('minimum'), inert = Key('inert'), glyph = Key('glyph');
    await pumpAura(
      tester,
      Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          AuraPressable(
            key: standard,
            onTap: () => taps++,
            semanticLabel: 'Add',
            child: const SizedBox.square(key: glyph, dimension: 24),
          ),
          AuraPressable(
            key: minimum,
            onTap: () {},
            tapTarget: AuraTapTarget.minimum,
            child: const SizedBox(width: 64, height: 32),
          ),
          const AuraPressable(key: inert, child: SizedBox.square(dimension: 24)),
        ],
      ),
    );

    expect(tester.getSize(find.byKey(standard)), const Size(48, 48));
    expect(tester.getSize(find.byKey(minimum)), const Size(64, 44));
    expect(tester.getSize(find.byKey(glyph)), const Size(24, 24), reason: 'the visual keeps its own size');
    expect(tester.getCenter(find.byKey(glyph)), tester.getCenter(find.byKey(standard)));

    await tester.tapAt(tester.getTopLeft(find.byKey(standard)) + const Offset(2, 2));
    expect(taps, 1, reason: 'the transparent padding takes the tap');

    expect(
      tester.getSemantics(find.byKey(standard)),
      matchesSemantics(
        label: 'Add',
        isButton: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
        isFocusable: true,
        hasFocusAction: true,
        size: const Size(48, 48),
      ),
    );
    expect(
      tester.getSemantics(find.byKey(inert)),
      matchesSemantics(isButton: false, hasEnabledState: true, isEnabled: false, size: const Size(48, 48)),
    );
    await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
    semantics.dispose();
  });

  group('keyboard focus', () {
    testWidgets('one tab stop, worked once by Enter and once by Space; none when it cannot be tapped', (
      WidgetTester tester,
    ) async {
      final node = FocusNode();
      addTearDown(node.dispose);
      var taps = 0, others = 0;
      const box = SizedBox(width: 64, height: 48);
      await pumpAura(
        tester,
        _keys(
          Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              AuraPressable(disabled: true, onTap: () => others++, child: box),
              AuraPressable(onLongPress: () => others++, child: box),
              AuraPressable(focusable: false, onTap: () => others++, child: box),
              // A key has no haptic for the beat to wait on, so it works at once.
              AuraPressable(focusNode: node, beatBeforeTap: true, onTap: () => taps++, child: box),
            ],
          ),
        ),
      );

      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(node.hasPrimaryFocus, isTrue, reason: 'disabled, long press only and focusable: false are skipped');
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(node.hasPrimaryFocus, isTrue, reason: 'the only stop');

      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(taps, 1);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.space);
      await tester.sendKeyRepeatEvent(LogicalKeyboardKey.space);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.space);
      expect(<int>[taps, others], <int>[2, 0]);
    });

    // On a desktop the framework counts a mouse as a keyboard, and starts that way.
    testWidgets('the ring shows after a key and when held, never after a tap or a click', (
      WidgetTester tester,
    ) async {
      final node = FocusNode();
      addTearDown(node.dispose);
      Widget control({bool held = false, bool disabled = false}) => AuraShownState(
        focused: held,
        child: AuraPressable(
          focusNode: node,
          disabled: disabled,
          onTap: () {},
          child: const SizedBox(width: 100, height: 40),
        ),
      );
      bool ringed() => tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible;

      await pumpAura(tester, control());
      node.requestFocus();
      await tester.pump();
      expect([node.hasFocus, ringed()], [true, false], reason: 'given focus before any key');
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(ringed(), isTrue);
      await tester.tap(find.byType(AuraPressable));
      await tester.pump();
      expect([node.hasFocus, ringed()], [true, false], reason: 'a tap');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(ringed(), isTrue);
      await tester.tap(find.byType(AuraPressable), kind: ui.PointerDeviceKind.mouse);
      await tester.pump();
      expect([node.hasFocus, ringed()], [true, false], reason: 'a click');

      node.unfocus();
      await pumpAura(tester, control(held: true));
      expect(ringed(), isTrue, reason: 'held focused, as the gallery holds it');
      await pumpAura(tester, control(held: true, disabled: true));
      expect([node.canRequestFocus, ringed()], [false, false], reason: 'disabled leaves the order');
    }, variant: TargetPlatformVariant.only(TargetPlatform.macOS));

    testWidgets('the ring goes round the visible box, not the tap floor; pressed, the wash cuts none of it', (
      WidgetTester tester,
    ) async {
      const glyph = Key('glyph'), neighbour = Key('neighbour');
      Widget build({required bool focused}) => AuraShownState(
        focused: focused,
        pressed: focused,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            AuraPressable(
              onTap: () {},
              borderRadius: BorderRadius.circular(8),
              child: const SizedBox.square(key: glyph, dimension: 24),
            ),
            const SizedBox.square(key: neighbour, dimension: 8),
          ],
        ),
      );

      await pumpAura(tester, build(focused: false));
      final Rect before = tester.getRect(find.byKey(neighbour));
      await pumpAura(tester, build(focused: true));
      expect(tester.getRect(find.byKey(neighbour)), before, reason: 'paint only');
      expect(tester.getSize(find.byType(AuraPressable)), const Size(48, 48));
      expect(tester.getSize(find.byType(AuraFocusRing)), const Size(24, 24), reason: 'the child, not the floor');
      expect(
        tester.renderObject(find.descendant(of: find.byType(AuraFocusRing), matching: find.byType(CustomPaint))),
        paints..drrect(
          outer: RRect.fromRectAndRadius(const Rect.fromLTRB(-4, -4, 28, 28), const Radius.circular(12)),
          inner: RRect.fromRectAndRadius(const Rect.fromLTRB(-2, -2, 26, 26), const Radius.circular(10)),
        ),
      );

      // On screen, past the child's box: the paper in the gap, then the ring, whole.
      final Rect box = tester.getRect(find.byKey(glyph));
      final double y = box.center.dy;
      final colors = AuraThemeData.compose().colors;
      expect(await _pixel(tester, Offset(box.left - 1, y)), colors.surfaces.paper);
      expect(await _pixel(tester, Offset(box.left - 3, y)), colors.wayfinding.focus);
      expect(await _pixel(tester, Offset(box.right + 2, y)), colors.wayfinding.focus);
    });

    testWidgets('focusBuilder draws in place of the ring, from the same signal', (WidgetTester tester) async {
      final List<bool> seen = <bool>[];
      Widget build({required bool held}) => AuraShownState(
        focused: held,
        child: AuraPressable(
          onTap: () {},
          focusBuilder: (BuildContext context, bool focusVisible, Widget child) {
            seen.add(focusVisible);
            return child;
          },
          child: const SizedBox(width: 100, height: 40),
        ),
      );

      await pumpAura(tester, build(held: false));
      await pumpAura(tester, build(held: true));
      expect(seen, <bool>[false, true]);
      expect(find.byType(AuraFocusRing), findsNothing);
    });

    testWidgets('one semantics node: the label, the role, enabled and focus', (WidgetTester tester) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      final node = FocusNode();
      addTearDown(node.dispose);
      for (final bool labelled in <bool>[false, true]) {
        // Its own words, or one label with the child's left out: either way the one node.
        await pumpAura(
          tester,
          AuraPressable(
            focusNode: node,
            onTap: () {},
            semanticLabel: labelled ? 'Add a shift' : null,
            excludeChildSemantics: labelled,
            child: const Text('Add'),
          ),
        );
        final SemanticsNode button = tester.getSemantics(find.byType(AuraPressable));
        expect(button.mergeAllDescendantsIntoThisNode || button.childrenCount == 0, isTrue);
        if (!labelled) expect(tester.getSemantics(find.text('Add')).id, button.id);
        expect(
          button,
          matchesSemantics(
            label: labelled ? 'Add a shift' : 'Add',
            isButton: true,
            hasEnabledState: true,
            isEnabled: true,
            hasTapAction: true,
            isFocusable: true,
            hasFocusAction: true,
          ),
        );

        // An assistive technology moves focus to it through the same node.
        button.owner!.performAction(button.id, SemanticsAction.focus);
        // The focus lands between frames; the node says so on the next.
        await tester.pump();
        await tester.pump();
        expect(node.hasPrimaryFocus, isTrue);
        expect(tester.getSemantics(find.byType(AuraPressable)).flagsCollection.isFocused, ui.Tristate.isTrue);
        node.unfocus();
        await tester.pump();
      }
      semantics.dispose();
    });
  });
}

/// The app's keys, which a bare test tree lacks: Tab moves focus, starting from the page.
Widget _keys(Widget child) => Shortcuts(
  shortcuts: WidgetsApp.defaultShortcuts,
  child: Actions(
    actions: WidgetsApp.defaultActions,
    child: Focus(autofocus: true, skipTraversal: true, child: child),
  ),
);

/// The colour drawn at [at] on the whole surface, read back from the rendered image.
Future<Color> _pixel(WidgetTester tester, Offset at) async {
  final boundary = tester.renderObject<RenderRepaintBoundary>(surface);
  final ByteData bytes = (await tester.runAsync<ByteData?>(() async {
    final ui.Image image = await boundary.toImage();
    return image.toByteData();
  }))!;
  final int i = (at.dy.floor() * boundary.size.width.toInt() + at.dx.floor()) * 4;
  return Color.fromARGB(bytes.getUint8(i + 3), bytes.getUint8(i), bytes.getUint8(i + 1), bytes.getUint8(i + 2));
}

/// The four press treatments as the specimen shows them, on plain shapes.
List<Widget> _variants() => <Widget>[
  Builder(
    builder: (BuildContext context) {
      final aura = context.aura;
      final radius = BorderRadius.circular(aura.radii.md);
      return AuraPressable(
        onTap: () {},
        borderRadius: radius,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: aura.colors.surfaces.surface,
            borderRadius: radius,
            border: Border.all(color: aura.colors.hairlines.lineStrong),
          ),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: aura.spacing.s5, vertical: aura.spacing.s3),
            child: Text('Show details', style: aura.typography.label(color: aura.colors.ink.primary)),
          ),
        ),
      );
    },
  ),
  Builder(
    builder: (BuildContext context) {
      final aura = context.aura;
      return AuraPressable(
        onTap: () {},
        treatment: AuraPressTreatment.darken,
        borderRadius: BorderRadius.circular(aura.radii.md),
        contentColor: aura.colors.brand.ink,
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: aura.spacing.s5, vertical: aura.spacing.s3),
          child: Text('Save changes', style: aura.typography.label(color: aura.colors.brand.ink)),
        ),
      );
    },
  ),
  Builder(
    builder: (BuildContext context) {
      final aura = context.aura;
      return AuraPressable(
        onTap: () {},
        treatment: AuraPressTreatment.compress,
        borderRadius: BorderRadius.circular(aura.radii.pill),
        child: DecoratedBox(
          decoration: BoxDecoration(color: aura.colors.surfaces.surface2, shape: BoxShape.circle),
          child: SizedBox.square(
            dimension: aura.spacing.s8,
            child: Center(
              child: Text('+', style: aura.typography.title(color: aura.colors.ink.primary)),
            ),
          ),
        ),
      );
    },
  ),
  Builder(
    builder: (BuildContext context) {
      final aura = context.aura;
      return AuraPressable(
        onTap: () {},
        enforceMinTapTarget: false,
        child: ColoredBox(
          color: aura.colors.surfaces.surface,
          child: SizedBox(
            width: 220,
            height: aura.spacing.rowH,
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: Padding(
                padding: EdgeInsetsDirectional.only(start: aura.spacing.padScreen),
                child: Text('Notifications', style: aura.typography.body(color: aura.colors.ink.primary)),
              ),
            ),
          ),
        ),
      );
    },
  ),
];

/// The opacity of the wash over the child: press or hover.
double _wash(WidgetTester tester) {
  final DecoratedBox box = tester
      .widgetList<DecoratedBox>(find.byType(DecoratedBox))
      .firstWhere((DecoratedBox box) => box.position == DecorationPosition.foreground);
  return (box.decoration as BoxDecoration).color?.a ?? 0;
}

void _expectFills(WidgetTester tester, List<Color> expected) {
  final List<Color> fills = _fills(tester);
  expect(fills.length, expected.length, reason: 'fills: $fills');
  for (var i = 0; i < fills.length; i++) {
    for (final (double a, double b) in <(double, double)>[
      (fills[i].r, expected[i].r),
      (fills[i].g, expected[i].g),
      (fills[i].b, expected[i].b),
      (fills[i].a, expected[i].a),
    ]) {
      expect(a, closeTo(b, 1e-6), reason: 'fills: $fills, expected: $expected');
    }
  }
}

/// Every fill painted behind a child, in paint order.
List<Color> _fills(WidgetTester tester) => <Color>[
  for (final DecoratedBox box in tester.widgetList<DecoratedBox>(find.byType(DecoratedBox)))
    if (box.position == DecorationPosition.background && box.decoration is BoxDecoration)
      if ((box.decoration as BoxDecoration).color case final Color color) color,
];

/// How many borders are painted behind a child.
int _borders(WidgetTester tester) => tester
    .widgetList<DecoratedBox>(find.byType(DecoratedBox))
    .where(
      (DecoratedBox box) =>
          box.decoration is BoxDecoration && (box.decoration as BoxDecoration).border != null,
    )
    .length;
