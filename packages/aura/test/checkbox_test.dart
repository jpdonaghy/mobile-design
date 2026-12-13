import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

void _noop(bool _) {}

/// The specimen's variants, in its order.
List<Widget> _variants({ValueChanged<bool>? onChanged = _noop}) {
  Widget row(Widget child) => SizedBox(width: 360, child: child);
  return <Widget>[
    row(AuraCheckbox(label: 'Notify my manager', checked: false, onChanged: onChanged)),
    row(AuraCheckbox(label: 'Notify my manager', checked: true, onChanged: onChanged)),
    row(
      AuraCheckbox(
        label: 'Notify my manager',
        supportingText: 'They get a short note when you submit.',
        checked: true,
        onChanged: onChanged,
      ),
    ),
    row(
      AuraFieldScope(
        label: 'Terms',
        errorText: 'Tick the box to continue.',
        child: AuraCheckbox(label: 'I agree to the house rules', checked: false, onChanged: onChanged),
      ),
    ),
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
  goldens('checkbox', () {
    Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget b in _variants()) held(b, pressed: true)],
      <Widget>[for (final Widget b in _variants()) held(b, focused: true)],
      _variants(onChanged: null),
    ];
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(1600, 360));

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('single line, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          const AuraCheckbox(label: 'Notify my manager', checked: true, onChanged: _noop),
          density: density,
        );
        expect(p['row'].height, spacing.rowH);
        expect(p['indicator'].left - p['row'].left, spacing.padScreen);
        expect(p['label'].left - p['indicator'].right, 12);
        expect(p['indicator'].center.dy, p['row'].center.dy);
      });
    }
  });

  testWidgets('contained: the indicator starts at the row edge', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraCheckbox(label: 'Notify my manager', checked: false, onChanged: _noop, contained: true),
    );
    expect(p['indicator'].left, p['row'].left);
  });

  testWidgets('supporting text: top aligned, 1 gap, indicator 2 down, 12 padding', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraCheckbox(
        label: 'Notify my manager',
        supportingText: 'They get a short note when you submit.',
        checked: false,
        onChanged: _noop,
      ),
    );
    expect(p['supporting-text'].top - p['label'].bottom, 1);
    expect(p['indicator'].top - p['label'].top, 2);
    expect(p['row'].height, 69, reason: '12 + 24 + 1 + 20 + 12');
  });

  testWidgets('right to left: the indicator at the start, on the right', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraCheckbox(label: 'Notify my manager', checked: true, onChanged: _noop),
      direction: TextDirection.rtl,
    );
    expect(p['row'].right - p['indicator'].right, 20);
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      const AuraCheckbox(
        label: 'Notify my manager about every change',
        supportingText: 'They get a short note when you submit.',
        checked: true,
        onChanged: _noop,
      ),
      textScale: 2,
    );
    expect(p['row'].height, greaterThan(56));
    expect(tester.takeException(), isNull);
  });

  testWidgets('a tap asks for the other value; Space too; disabled ignores', (WidgetTester tester) async {
    final List<bool> got = <bool>[];
    await _pump(tester, AuraCheckbox(label: 'Notify my manager', checked: false, onChanged: got.add));
    await tester.tapAt(tester.getTopLeft(find.byType(AuraCheckbox)) + const Offset(300, 24));
    Focus.of(tester.element(find.text('Notify my manager'))).requestFocus();
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    expect(got, <bool>[true, true]);
    got.clear();
    await _pump(
      tester,
      AuraFieldScope(
        label: 'Terms',
        dependentPending: true,
        child: AuraCheckbox(label: 'Notify my manager', checked: false, onChanged: got.add),
      ),
    );
    await tester.tap(find.byType(AuraCheckbox));
    expect(got, isEmpty);
  });

  testWidgets('semantics: one node with label, hint and checked state', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(
      tester,
      const AuraCheckbox(
        label: 'Notify my manager',
        supportingText: ' A short note. ',
        semanticLabel: 'Manager note',
        checked: true,
        onChanged: _noop,
      ),
    );
    expect(
      tester.getSemantics(find.byType(AuraCheckbox)),
      isSemantics(
        label: 'Manager note',
        hint: 'A short note.',
        hasCheckedState: true,
        isChecked: true,
        hasEnabledState: true,
        isEnabled: true,
        isFocusable: true,
        hasTapAction: true,
      ),
    );
    handle.dispose();
  });
}
