import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

void _noop(String? _) {}

const List<AuraSelectionOption<String>> _plain = <AuraSelectionOption<String>>[
  AuraSelectionOption(value: 'email', label: 'Email'),
  AuraSelectionOption(value: 'text', label: 'Text message'),
  AuraSelectionOption(value: 'post', label: 'Letter in the post'),
];

const List<AuraSelectionOption<String>> _long = <AuraSelectionOption<String>>[
  AuraSelectionOption(value: 'email', label: 'Email', supportingText: 'A summary arrives the same day.'),
  AuraSelectionOption(value: 'text', label: 'Text message', supportingText: 'Short alerts, at most one a day.'),
  AuraSelectionOption(value: 'post', label: 'Letter in the post', supportingText: 'It takes about a week.'),
];

/// The specimen's variants, in its order.
List<Widget> _variants({ValueChanged<String?>? onChanged = _noop}) {
  Widget row(Widget child) => SizedBox(width: 360, child: child);
  return <Widget>[
    row(AuraChoiceGroup<String>(options: _plain, value: 'text', onChanged: onChanged)),
    row(AuraChoiceGroup<String>(options: _long, value: 'email', onChanged: onChanged)),
    row(
      AuraFieldScope(
        label: 'How should we reach you?',
        containerless: true,
        child: AuraChoiceGroup<String>(options: _plain, value: 'post', onChanged: onChanged, contained: true),
      ),
    ),
    row(
      AuraFieldScope(
        label: 'How should we reach you?',
        errorText: 'Pick one to continue.',
        containerless: true,
        child: AuraChoiceGroup<String>(options: _plain, onChanged: onChanged),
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
    size: const Size(640, 900),
  );
}

// The row's own focus node: the nearest one that can take focus.
FocusNode _rowNode(WidgetTester tester, String label) {
  FocusNode? found;
  tester.element(find.text(label)).visitAncestorElements((Element e) {
    if (e.widget is Focus && (e.widget as Focus).focusNode != null) {
      found = (e.widget as Focus).focusNode;
      return false;
    }
    return true;
  });
  return found!;
}

void _focusRow(WidgetTester tester, String label) => _rowNode(tester, label).requestFocus();

void main() {
  goldens('choice_group', () {
    Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget b in _variants()) held(b, focused: true)],
      <Widget>[for (final Widget b in _variants()) held(b, pressed: true)],
      _variants(onChanged: null),
    ];
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(1700, 900));

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('single line, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          AuraChoiceGroup<String>(options: _plain, value: 'text', onChanged: _noop),
          density: density,
        );
        expect(p['row'].height, spacing.rowH);
        expect(p['indicator'].left - p['row'].left, spacing.padScreen);
        expect(p['label'].left - p['indicator'].right, 12);
        expect(p['indicator'].center.dy, p['row'].center.dy);
        expect(p['hairline'].height, 1);
        expect(p['hairline'].top, p['row'].bottom);
      });
    }
  });

  testWidgets('contained: the circle starts at the row edge', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      AuraChoiceGroup<String>(options: _plain, value: 'text', onChanged: _noop, contained: true),
    );
    expect(p['indicator'].left, p['row'].left);
  });

  testWidgets('supporting text: 1 gap, circle 2 down, 12 padding', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      AuraChoiceGroup<String>(options: _long, value: 'text', onChanged: _noop),
    );
    expect(p['supporting-text'].top - p['label'].bottom, 1);
    expect(p['indicator'].top - p['label'].top, 2);
    expect(p['row'].height, 69, reason: '12 + 24 + 1 + 20 + 12');
  });

  testWidgets('right to left: the circle at the start, on the right', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      AuraChoiceGroup<String>(options: _plain, value: 'text', onChanged: _noop),
      direction: TextDirection.rtl,
    );
    expect(p['row'].right - p['indicator'].right, 20);
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      AuraChoiceGroup<String>(options: _long, value: 'text', onChanged: _noop),
      textScale: 2,
    );
    expect(p['row'].height, greaterThan(56));
    expect(tester.takeException(), isNull);
  });

  group('logic', () {
    Future<List<String?>> pumpGroup(
      WidgetTester tester, {
      String? value,
      bool allowEmpty = false,
      List<AuraSelectionOption<String>> options = _plain,
    }) async {
      final List<String?> got = <String?>[];
      await _pump(
        tester,
        AuraChoiceGroup<String>(options: options, value: value, onChanged: got.add, allowEmptySelection: allowEmpty),
      );
      return got;
    }

    testWidgets('tapping an unselected row picks it; the selected one is a no-op', (WidgetTester tester) async {
      final List<String?> got = await pumpGroup(tester, value: 'text');
      await tester.tap(find.text('Email'));
      await tester.tap(find.text('Text message'));
      expect(got, <String?>['email']);
    });

    testWidgets('allowEmptySelection: tapping the selected row clears', (WidgetTester tester) async {
      final List<String?> got = await pumpGroup(tester, value: 'text', allowEmpty: true);
      await tester.tap(find.text('Text message'));
      expect(got, <String?>[null]);
    });

    testWidgets('arrows pick the next row and wrap; Up goes back', (WidgetTester tester) async {
      final List<String?> got = await pumpGroup(tester, value: 'post');
      _focusRow(tester, 'Letter in the post');
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      expect(got, <String?>['email', 'post']);
    });

    testWidgets('arrows skip a disabled row', (WidgetTester tester) async {
      final List<String?> got = await pumpGroup(
        tester,
        value: 'email',
        options: const <AuraSelectionOption<String>>[
          AuraSelectionOption(value: 'email', label: 'Email'),
          AuraSelectionOption(value: 'text', label: 'Text message', enabled: false),
          AuraSelectionOption(value: 'post', label: 'Letter in the post'),
        ],
      );
      _focusRow(tester, 'Email');
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      expect(got, <String?>['post']);
    });

    testWidgets('Space and Enter activate the focused row', (WidgetTester tester) async {
      final List<String?> got = await pumpGroup(tester, value: 'email');
      _focusRow(tester, 'Text message');
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(got, <String?>['text', 'text']);
    });

    testWidgets('Tab stop is the selected row, else the first', (WidgetTester tester) async {
      List<bool> skipped() => <bool>[
        for (final String l in <String>['Email', 'Text message', 'Letter in the post'])
          _rowNode(tester, l).skipTraversal,
      ];
      await pumpGroup(tester, value: 'text');
      expect(skipped(), <bool>[true, false, true]);
      await pumpGroup(tester);
      expect(skipped(), <bool>[false, true, true]);
    });

    testWidgets('a group with no handler, or a pending Field, ignores taps', (WidgetTester tester) async {
      final List<String?> got = <String?>[];
      await _pump(
        tester,
        AuraFieldScope(
          label: 'Reach',
          dependentPending: true,
          child: AuraChoiceGroup<String>(options: _plain, onChanged: got.add),
        ),
      );
      await tester.tap(find.text('Email'));
      expect(got, isEmpty);
    });

    testWidgets('semantics: row label, hint, checked and exclusive', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(
        tester,
        AuraChoiceGroup<String>(
          options: const <AuraSelectionOption<String>>[
            AuraSelectionOption(value: 'a', label: 'Email', supportingText: ' Same day. '),
            AuraSelectionOption(value: 'b', label: 'Text'),
            AuraSelectionOption(value: 'c', label: 'Post'),
          ],
          value: 'a',
          onChanged: _noop,
          semanticLabel: 'Contact',
        ),
      );
      expect(
        tester.getSemantics(find.text('Email')),
        isSemantics(
          label: 'Email',
          hint: 'Same day.',
          hasCheckedState: true,
          isChecked: true,
          isInMutuallyExclusiveGroup: true,
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasTapAction: true,
        ),
      );
      handle.dispose();
    });
  });
}
