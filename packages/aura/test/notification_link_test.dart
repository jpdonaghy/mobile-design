import 'dart:ui' show Tristate;

import 'package:flutter/semantics.dart';

import 'support/aura_tester.dart';

const List<String> _labels = <String>['View', 'Try again', 'Review your details'];

void main() {
  goldens('notification_link', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, child: child);
    return sheet(<List<Widget>>[
      for (final String l in _labels)
        <Widget>[
          AuraNotificationLink(label: l, onTap: noop),
          held(AuraNotificationLink(label: l, onTap: noop), hovered: true),
          held(AuraNotificationLink(label: l, onTap: noop), pressed: true),
        ],
    ]);
  }, size: const Size(480, 200));

  testWidgets('24 high, shrink-wrapped to the label, label centred', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraNotificationLink(label: 'View', onTap: noop),
    );
    final Rect wrap = parts.rectOf('pressable-wrapper')!, label = parts.rectOf('label')!;
    expect(wrap.height, 24);
    expect(wrap.width, label.width);
    expect(label.height, 16);
    expect(label.center, wrap.center);
  });

  testWidgets('starts at the logical start and shrink-wraps, in both directions', (
    WidgetTester tester,
  ) async {
    for (final TextDirection d in TextDirection.values) {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: 400,
            child: AuraNotificationLink(label: 'Try again', onTap: noop),
          ),
        ),
        direction: d,
      );
      final Rect wrap = parts.rectOf('pressable-wrapper')!, label = parts.rectOf('label')!;
      expect(wrap.width, label.width);
      final Rect box = tester.getRect(find.byType(SizedBox).last);
      if (d == TextDirection.ltr) {
        expect(wrap.left, box.left);
      } else {
        expect(wrap.right, box.right);
      }
    }
  });

  testWidgets('style: 12/16, medium, underlined, link colour, no tabular figures', (
    WidgetTester tester,
  ) async {
    await pumpAura(tester, const AuraNotificationLink(label: 'View 3', onTap: noop));
    final AuraThemeData aura = AuraTheme.of(tester.element(find.byType(AuraNotificationLink)));
    final TextStyle style = AuraNotificationLink.styleOf(aura);
    expect(style.fontSize, 12);
    expect(style.height! * style.fontSize!, 16);
    expect(style.fontWeight, FontWeight.w500);
    expect(style.decoration, TextDecoration.underline);
    expect(style.color, aura.colors.wayfinding.link);
    expect(style.decorationColor, style.color);
    expect(style.fontFeatures ?? const <FontFeature>[], isEmpty);
  });

  testWidgets('link semantics, read once, assistive tap runs the action', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    int taps = 0;
    await pumpAura(tester, AuraNotificationLink(label: 'View', onTap: () => taps++));
    expect(find.semantics.byLabel('View'), findsOneWidget, reason: 'read once');
    final SemanticsNode node = find.semantics.byLabel('View').evaluate().single;
    expect(node.getSemanticsData().flagsCollection.isLink, isTrue);
    tester.semantics.tap(find.semantics.byLabel('View'));
    expect(taps, 1);
    handle.dispose();
  });

  testWidgets('one node carries the label, the link role, the tap and focus', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, AuraNotificationLink(label: 'View', onTap: noop));
    final SemanticsNode node = find.semantics.byLabel('View').evaluate().single;
    final data = node.getSemanticsData();
    expect(data.flagsCollection.isLink, isTrue);
    expect(data.hasAction(SemanticsAction.tap), isTrue);
    expect(data.hasAction(SemanticsAction.focus), isTrue);
    expect(data.flagsCollection.isFocused, Tristate.isFalse);
    node.owner!.performAction(node.id, SemanticsAction.focus);
    await tester.pump();
    await tester.pump();
    expect(
      find.semantics.byLabel('View').evaluate().single.getSemanticsData().flagsCollection.isFocused,
      Tristate.isTrue,
    );
    handle.dispose();
  });

  testWidgets('a tap runs the action', (WidgetTester tester) async {
    int taps = 0;
    await pumpAura(tester, AuraNotificationLink(label: 'View', onTap: () => taps++));
    await tester.tap(find.text('View'));
    expect(taps, 1);
  });

  testWidgets('at 200% text nothing overlaps and the box grows with the label', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraNotificationLink(label: 'Review your details', onTap: noop),
      textScale: 2,
    );
    final Rect wrap = parts.rectOf('pressable-wrapper')!, label = parts.rectOf('label')!;
    expect(wrap.height, greaterThanOrEqualTo(24));
    expect(wrap.contains(label.topLeft) && wrap.contains(label.bottomRight - const Offset(1, 1)), isTrue);
    expect(tester.takeException(), isNull);
  });
}
