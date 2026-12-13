import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

void main() {
  goldens(
    'focus_and_keyboard',
    () => sheet(<List<Widget>>[
      _shapes(),
      <Widget>[for (final Widget shape in _shapes()) AuraShownState(focused: true, child: shape)],
      // A row rings its box, not itself: full width, then inside a card's padding.
      <Widget>[
        for (final bool contained in <bool>[false, true])
          AuraShownState(
            focused: true,
            child: SizedBox(width: 244, child: _Row(contained: contained)),
          ),
      ],
    ]),
    size: const Size(560, 380),
  );

  testWidgets('the ring is 2 px wide, 2 clear outside, concentric, unclipped, and moves nothing', (
    WidgetTester tester,
  ) async {
    const control = Key('control'), neighbour = Key('neighbour');
    // Under a part scope, as in the gallery; nothing above clips.
    Widget row({required bool visible}) => AuraPartScope(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          AuraFocusRing(
            visible: visible,
            borderRadius: BorderRadius.circular(14),
            child: const SizedBox(key: control, width: 100, height: 40),
          ),
          const SizedBox(key: neighbour, width: 20, height: 20),
        ],
      ),
    );

    await pumpAura(tester, row(visible: false));
    final Rect before = tester.getRect(find.byKey(neighbour));
    await pumpAura(tester, row(visible: true));
    expect(tester.getRect(find.byKey(neighbour)), before, reason: 'focus never moves anything');
    expect(tester.getSize(find.byType(AuraFocusRing)), const Size(100, 40), reason: 'no layout space');

    final RenderObject ring = tester.renderObject(
      find.descendant(of: find.byType(AuraFocusRing), matching: find.byType(CustomPaint)),
    );
    expect(
      ring,
      paints..drrect(
        outer: RRect.fromRectAndRadius(const Rect.fromLTRB(-4, -4, 104, 44), const Radius.circular(18)),
        inner: RRect.fromRectAndRadius(const Rect.fromLTRB(-2, -2, 102, 42), const Radius.circular(16)),
        color: const Color(0xFF121524),
      ),
    );

    // What reaches the screen past the control's box: the paper in the gap, then the ring.
    final Rect box = tester.getRect(find.byKey(control));
    final double y = box.center.dy;
    expect(await _pixel(tester, Offset(box.left - 1, y)), const Color(0xFFF8F9FB));
    expect(await _pixel(tester, Offset(box.left - 3, y)), const Color(0xFF121524));
    expect(await _pixel(tester, Offset(box.right + 2, y)), const Color(0xFF121524));
  });

  // focus-and-keyboard.md, Rows: the box is `padScreen - s2` in from each side, its corners
  // `radius.md - 6`, never under 0 and never over 8; the ring stands 2 clear of it.
  testWidgets('a row box has corners of 8 at the soft and the round scale, 0 at the sharp one', (
    WidgetTester tester,
  ) async {
    for (final (AuraRadiusScale scale, double corner) in <(AuraRadiusScale, double)>[
      (AuraRadiusScale.soft, 8),
      (AuraRadiusScale.sharp, 0),
      (AuraRadiusScale.pill, 8),
    ]) {
      await pumpAura(
        tester,
        const AuraShownState(focused: true, child: SizedBox(width: 320, child: _Row(contained: false))),
        radius: scale,
      );
      // The box is 320 less 12 at each side, by 56: the ring's edges are its own, past that.
      expect(
        tester.renderObject(find.descendant(of: find.byType(AuraFocusRing), matching: find.byType(CustomPaint))),
        paints..drrect(
          outer: RRect.fromRectAndRadius(const Rect.fromLTRB(-4, -4, 300, 60), Radius.circular(corner + 4)),
          inner: RRect.fromRectAndRadius(const Rect.fromLTRB(-2, -2, 298, 58), Radius.circular(corner + 2)),
        ),
        reason: scale.name,
      );
    }
  });

  // The contract is behaviour as much as paint: a ring for keyboard focus only, and one
  // activation per key press.
  testWidgets('keyboard focus rings and a pointer does not; Enter and Space activate once', (
    WidgetTester tester,
  ) async {
    final node = FocusNode();
    addTearDown(node.dispose);
    var activations = 0;
    // A control that takes focus as a whole round its pressable, which then takes none.
    Widget control({required bool enabled}) => AuraPressable(
      onTap: enabled ? () {} : null,
      focusable: false,
      child: AuraFocusable(
        focusNode: node,
        onActivate: enabled ? () => activations++ : null,
        builder: (BuildContext context, bool focusVisible) =>
            AuraFocusRing(visible: focusVisible, child: const SizedBox(width: 100, height: 40)),
      ),
    );
    bool ringed() => tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible;

    await pumpAura(tester, control(enabled: true));
    await tester.tap(find.byType(AuraPressable));
    node.requestFocus();
    await tester.pump();
    expect([node.hasFocus, ringed()], [true, false], reason: 'focus after a pointer shows no ring');

    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(ringed(), isTrue);

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.sendKeyDownEvent(LogicalKeyboardKey.space);
    await tester.sendKeyRepeatEvent(LogicalKeyboardKey.space);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.space);
    expect(activations, 2);

    await tester.tap(find.byType(AuraPressable));
    await tester.pump();
    expect(ringed(), isFalse);

    await pumpAura(tester, AuraShownState(focused: true, child: control(enabled: false)));
    expect([node.hasFocus, node.canRequestFocus, ringed()], [false, false, false]);
  });

  // On a desktop the framework counts a mouse as a keyboard, and starts that way.
  testWidgets('with a mouse, focus is drawn only after a key', (WidgetTester tester) async {
    final node = FocusNode();
    addTearDown(node.dispose);
    await pumpAura(
      tester,
      AuraFocusable(
        focusNode: node,
        onActivate: () {},
        builder: (BuildContext context, bool focusVisible) =>
            AuraFocusRing(visible: focusVisible, child: const SizedBox(width: 100, height: 40)),
      ),
    );
    bool ringed() => tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible;

    node.requestFocus();
    await tester.pump();
    expect([node.hasFocus, ringed()], [true, false], reason: 'given focus before any key, as a menu gives its row');

    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect([node.hasFocus, ringed()], [true, true]);

    await tester.tapAt(tester.getCenter(find.byType(AuraFocusRing)), kind: ui.PointerDeviceKind.mouse);
    await tester.pump();
    expect([node.hasFocus, ringed()], [true, false], reason: 'a click is a pointer');

    await tester.sendKeyEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pump();
    expect(ringed(), isFalse, reason: 'a modifier alone says nothing');
  }, variant: TargetPlatformVariant.only(TargetPlatform.macOS));

  // The controls that could not be reached by keys before the pressable took focus (decision
  // focus-every-control), and the two floating buttons, which draw their own press.
  testWidgets('Escape from inside calls onDismiss once; with onDismiss null the key is left alone', (
    WidgetTester tester,
  ) async {
    int dismissed = 0, behind = 0;
    Widget page(VoidCallback? onDismiss) => Focus(
      key: UniqueKey(),
      onKeyEvent: (FocusNode _, KeyEvent event) {
        if (event is KeyDownEvent && event.logicalKey == LogicalKeyboardKey.escape) behind++;
        return KeyEventResult.ignored;
      },
      child: AuraEscapeDismiss(onDismiss: onDismiss, child: const Focus(autofocus: true, child: SizedBox(width: 40, height: 40))),
    );
    await pumpAura(tester, page(() => dismissed++));
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    expect(dismissed, 1);
    expect(behind, 0);
    await pumpAura(tester, page(null));
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    expect(dismissed, 1);
    expect(behind, 1);
  });

  test('an arrow key is read by how its group lies, and a move passes over what cannot be chosen', () {
    AuraGroupMove? read(LogicalKeyboardKey key, AuraGroupLayout layout, [TextDirection direction = TextDirection.ltr]) =>
        auraGroupMove(key, layout: layout, direction: direction);
    // Side by side, Left and Right go the way they point; in a column Right is always next.
    expect(read(LogicalKeyboardKey.arrowRight, AuraGroupLayout.row), AuraGroupMove.next);
    expect(read(LogicalKeyboardKey.arrowRight, AuraGroupLayout.row, TextDirection.rtl), AuraGroupMove.previous);
    expect(read(LogicalKeyboardKey.arrowDown, AuraGroupLayout.row, TextDirection.rtl), AuraGroupMove.next);
    expect(read(LogicalKeyboardKey.arrowRight, AuraGroupLayout.column, TextDirection.rtl), AuraGroupMove.next);
    // Over the content they choose, Up and Down stay the page's.
    expect(read(LogicalKeyboardKey.arrowDown, AuraGroupLayout.strip), isNull);
    expect(read(LogicalKeyboardKey.arrowLeft, AuraGroupLayout.strip, TextDirection.rtl), AuraGroupMove.next);
    // A value rises with Up and with the key toward the end.
    expect(read(LogicalKeyboardKey.arrowUp, AuraGroupLayout.value), AuraGroupMove.next);
    expect(read(LogicalKeyboardKey.arrowLeft, AuraGroupLayout.value, TextDirection.rtl), AuraGroupMove.next);
    expect(read(LogicalKeyboardKey.home, AuraGroupLayout.column), AuraGroupMove.first);
    expect(read(LogicalKeyboardKey.keyA, AuraGroupLayout.row), isNull);

    // Of four, the second and the fourth cannot be chosen.
    int? land(int from, AuraGroupMove move, {bool wrap = false}) =>
        auraGroupTarget(from: from, move: move, count: 4, enabled: (int i) => i.isEven, wrap: wrap);
    expect(land(0, AuraGroupMove.next), 2);
    expect(land(2, AuraGroupMove.next), isNull, reason: 'it stops at the end');
    expect(land(2, AuraGroupMove.next, wrap: true), 0, reason: 'or goes round when asked');
    expect(land(0, AuraGroupMove.previous, wrap: true), 2);
    expect(land(0, AuraGroupMove.last), 2);
    expect(land(2, AuraGroupMove.last), isNull, reason: 'already there');
    expect(land(-1, AuraGroupMove.previous), 2, reason: 'with nothing focused, a step back starts from the end');
    expect(land(-1, AuraGroupMove.next), 0);
  });

  testWidgets('every kind of tappable control is reached by Tab and worked by Enter', (WidgetTester tester) async {
    final Map<String, Widget Function(VoidCallback tap)> controls = <String, Widget Function(VoidCallback)>{
      'a tappable card': (VoidCallback tap) =>
          AuraCard(onTap: tap, semanticLabel: 'Payslip', child: const Text('Payslip')),
      'an action row value': (VoidCallback tap) => AuraActionRow.value(
        kicker: 'Period total',
        value: '38:00',
        sub: 'Approved',
        detailSemanticLabel: 'Period total, 38 hours, view details',
        onOpen: tap,
      ),
      'a tappable chip': (VoidCallback tap) => AuraChip(label: 'Pay', onTap: tap),
      'a definition row': (VoidCallback tap) => AuraDefinitionRow(term: 'Hours', value: '38', onTap: tap),
      'a stat': (VoidCallback tap) => AuraStat(label: 'Hours', value: '38', onTap: tap),
      'a list group': (VoidCallback tap) => AuraList(
        groups: <AuraListGroup>[
          AuraListGroup(entries: const <Widget>[Text('Paid on Friday')], onTap: tap, semanticLabel: 'Pay'),
        ],
      ),
      'a text button': (VoidCallback tap) => AuraTextButton(label: 'Edit', onPressed: tap),
      'the top nav account button': (VoidCallback tap) =>
          AuraTopNav(title: 'Home', initials: 'JD', accountSemanticsLabel: 'Account', onAccountTap: tap),
      'a notification link': (VoidCallback tap) => AuraNotificationLink(label: 'See all', onTap: tap),
      'a banner dismiss': (VoidCallback tap) =>
          AuraBanner(title: 'Pay is late this week', onDismiss: tap, dismissSemanticLabel: 'Dismiss'),
      'a floating button': (VoidCallback tap) =>
          AuraFabRegistry.specimen(child: AuraFab.pill(label: 'Go', onPressed: tap)),
      'an inline floating button': (VoidCallback tap) => AuraInlineFab(label: 'Go', onPressed: tap),
    };

    for (final MapEntry<String, Widget Function(VoidCallback)> control in controls.entries) {
      var taps = 0;
      await pumpAura(
        tester,
        // Keyed, so each control starts from a page that has just taken focus.
        tabPage(
          key: ValueKey<String>(control.key),
          SizedBox(width: 360, child: control.value(() => taps++)),
        ),
      );
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump(const Duration(seconds: 1));
      expect(taps, 1, reason: '${control.key}: Tab reaches it and Enter works it, once');
    }
  });
}

/// The shapes a ring follows: a rounded rectangle, a pill, a circle, and a destructive control.
List<Widget> _shapes() => <Widget>[
  _Control(label: 'Continue', radius: (AuraRadii r) => r.md),
  _Control(label: 'Filters', radius: (AuraRadii r) => r.pill),
  _Control(label: '+', radius: (AuraRadii r) => r.pill, circle: true),
  _Control(label: 'Delete draft', radius: (AuraRadii r) => r.md, destructive: true),
];

class _Control extends StatelessWidget {
  const _Control({required this.label, required this.radius, this.circle = false, this.destructive = false});

  final String label;
  final double Function(AuraRadii) radius;
  final bool circle;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final corners = BorderRadius.circular(radius(aura.radii));
    final Color fill = destructive ? aura.colors.priority.criticalFill : aura.colors.surfaces.surface;
    final Color ink = destructive ? aura.colors.priority.criticalInk : aura.colors.ink.primary;
    final Widget text = Text(label, style: aura.typography.label(color: ink));
    // The pressable's own ring; a destructive control's in its own colour.
    return AuraPressable(
      onTap: () {},
      borderRadius: corners,
      contentColor: ink,
      focusBuilder: destructive
          ? (BuildContext context, bool focusVisible, Widget child) =>
                AuraFocusRing(visible: focusVisible, borderRadius: corners, destructive: true, child: child)
          : null,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: fill,
          borderRadius: corners,
          border: destructive ? null : Border.all(color: aura.colors.hairlines.lineStrong),
        ),
        child: circle
            ? SizedBox.square(
                dimension: aura.affordance.standardTapTarget,
                child: Center(child: text),
              )
            : Padding(
                padding: EdgeInsets.symmetric(horizontal: aura.spacing.s5, vertical: aura.spacing.s3),
                child: text,
              ),
      ),
    );
  }
}

/// A row on its own surface that rings its box when focused: full width, keeping `padScreen`
/// inside it, or [contained] in a card, whose padding it stands in.
class _Row extends StatelessWidget {
  const _Row({required this.contained});

  final bool contained;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Widget row = AuraPressable(
      onTap: () {},
      treatment: AuraPressTreatment.tint,
      enforceMinTapTarget: false,
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
          AuraRowFocus(visible: focusVisible, contained: contained, child: child),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: aura.spacing.rowH),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: contained ? 0 : aura.spacing.padScreen),
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            heightFactor: 1,
            child: Text('Time off', style: aura.typography.body(color: aura.colors.ink.primary)),
          ),
        ),
      ),
    );
    return contained ? AuraCard(child: row) : ColoredBox(color: aura.colors.surfaces.surface, child: row);
  }
}

/// The colour drawn at [at] on the whole surface, read back from the rendered image.
Future<Color> _pixel(WidgetTester tester, Offset at) async {
  final boundary = tester.renderObject<RenderRepaintBoundary>(surface);
  final ByteData bytes = (await tester.runAsync<ByteData?>(() async {
    final ui.Image image = await boundary.toImage();
    return image.toByteData();
  }))!;
  final int width = boundary.size.width.toInt();
  final int i = (at.dy.floor() * width + at.dx.floor()) * 4;
  return Color.fromARGB(
    bytes.getUint8(i + 3),
    bytes.getUint8(i),
    bytes.getUint8(i + 1),
    bytes.getUint8(i + 2),
  );
}
