import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const List<AuraChoiceOption<String?>> _plain = <AuraChoiceOption<String?>>[
  AuraChoiceOption(id: 'weekly', label: 'Weekly'),
  AuraChoiceOption(id: 'biweekly', label: 'Every two weeks'),
  AuraChoiceOption(id: 'monthly', label: 'Monthly'),
];

const List<AuraChoiceOption<String?>> _rich = <AuraChoiceOption<String?>>[
  AuraChoiceOption(id: 'checking', label: 'Checking', sub: 'Ends in 4821', trailing: '\$3,737'),
  AuraChoiceOption(id: 'savings', label: 'Savings', sub: 'Ends in 9034', trailing: '\$12,450'),
];

final List<AuraChoiceOption<String?>> _withContent = <AuraChoiceOption<String?>>[
  const AuraChoiceOption(id: 'full', label: 'Pay in full'),
  const AuraChoiceOption(id: 'custom', label: 'Pay another amount', content: Text('Up to \$480')),
  const AuraChoiceOption(
    id: 'flat',
    label: 'Pay later',
    content: Text('Pick a day'),
    contentContainerless: true,
  ),
];

Widget _picker(
  List<AuraChoiceOption<String?>> options, {
  String? value = 'weekly',
  bool dense = false,
  AuraChoicePickerVariant variant = AuraChoicePickerVariant.rows,
  ValueChanged<String?>? onChange,
  bool allowEmpty = false,
  VoidCallback? onClear,
}) => SizedBox(
  width: 340,
  child: AuraChoicePicker<String?>(
    options: options,
    value: value,
    dense: dense,
    variant: variant,
    allowEmptySelection: allowEmpty,
    onClearSelection: onClear,
    onChange: onChange ?? (_) {},
  ),
);

void main() {
  goldens('choice_picker', () {
    return sheet(<List<Widget>>[
      <Widget>[
        _picker(_plain),
        _picker(_plain, variant: AuraChoicePickerVariant.contained, value: 'biweekly'),
      ],
      <Widget>[_picker(_rich, value: 'savings'), _picker(_plain, dense: true, value: 'monthly')],
      <Widget>[
        _picker(_withContent, value: 'custom'),
        _picker(_withContent, value: 'flat', variant: AuraChoicePickerVariant.contained),
      ],
    ]);
  }, size: const Size(840, 880));

  group('dimensions', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('row height and indicator, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(tester, _picker(_plain), density: density);
        final Rect row = parts.rectOf('row-container')!;
        expect(row.height, spacing.rowH);
        final Rect dot = parts.rectOf('state-indicator')!;
        expect(dot.left - row.left, spacing.s4 - spacing.s1 / 2, reason: 'rows: start padding');
        expect(parts.rectOf('text-column')!.left - dot.right, spacing.s3, reason: 'gap after the circle');
        expect(row.center.dy, dot.center.dy);
      });
    }

    testWidgets('dense rows are 48 tall', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, _picker(_plain, dense: true));
      expect(parts.rectOf('row-container')!.height, 48);
    });

    testWidgets('rows are 8 apart; contained rows touch', (WidgetTester tester) async {
      final Finder picker = find.byType(AuraChoicePicker<String?>);
      AuraPartRegistry parts = await pumpAuraParts(tester, _picker(_plain));
      final double rowH = parts.rectOf('row-container')!.height;
      expect(tester.getSize(picker).height, 3 * rowH + 2 * 8);
      parts = await pumpAuraParts(tester, _picker(_plain, variant: AuraChoicePickerVariant.contained));
      expect(tester.getSize(picker).height, 3 * rowH);
      final Rect row = parts.rectOf('row-container')!;
      expect(parts['state-indicator'].left - row.left, 8, reason: 'contained: side padding s2');
    });

    testWidgets('gaps: text to value 8; row ends 14 after the value', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, _picker(_rich, value: 'checking'));
      final Rect row = parts.rectOf('row-container')!;
      final Rect value = parts.rectOf('trailing-text')!;
      final Rect text = parts.rectOf('text-column')!;
      expect(value.left - text.right, greaterThanOrEqualTo(8));
      expect(row.right - value.right, 14);
    });

    testWidgets('choosing a row moves nothing', (WidgetTester tester) async {
      Future<List<Rect>> rects(String value) async {
        final AuraPartRegistry parts = await pumpAuraParts(tester, _picker(_rich, value: value));
        return <Rect>[
          parts['state-indicator'],
          parts['text-column'],
          parts['trailing-text'],
          tester.getRect(find.text('Checking')),
          tester.getRect(find.text('\$3,737')),
        ];
      }

      final List<Rect> chosen = await rects('checking');
      final List<Rect> resting = await rects('savings');
      expect(resting, chosen);
    });

    testWidgets('embedded content: card inset 16 and 20, flat content inset 48', (WidgetTester tester) async {
      await pumpAuraParts(tester, _picker(_withContent, value: 'custom'));
      final double left = tester.getTopLeft(find.byType(AuraChoicePicker<String?>)).dx;
      expect(tester.getRect(find.text('Up to \$480')).left - left, 16 + 20);
      expect(tester.getRect(find.text('Pick a day')).left - left, 48);
    });
  });

  group('behaviour', () {
    testWidgets('tapping a row reports its id', (WidgetTester tester) async {
      String? got;
      await pumpAuraParts(tester, _picker(_plain, onChange: (String? id) => got = id));
      await tester.tap(find.text('Monthly'));
      expect(got, 'monthly');
    });

    testWidgets('tapping the chosen row clears it when allowed', (WidgetTester tester) async {
      String? got = 'unset';
      bool cleared = false;
      await pumpAuraParts(
        tester,
        _picker(_plain, onChange: (String? id) => got = id, allowEmpty: true, onClear: () => cleared = true),
      );
      await tester.tap(find.text('Weekly'));
      expect(cleared, isTrue);
      expect(got, 'unset');
    });

    testWidgets('semantics: label, sub, value joined; selected; exclusive group', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAuraParts(tester, _picker(_rich, value: 'checking'));
      expect(
        tester.getSemantics(find.bySemanticsLabel('Checking, Ends in 4821, \$3,737')),
        matchesSemantics(
          label: 'Checking, Ends in 4821, \$3,737',
          isButton: true,
          isSelected: true,
          isInMutuallyExclusiveGroup: true,
          hasSelectedState: true,
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasTapAction: true,
          hasFocusAction: true,
        ),
      );
      handle.dispose();
    });
  });

  group('keys', () {
    testWidgets('one Tab stop; the arrows choose and go round; embedded content keeps its own stop', (
      WidgetTester tester,
    ) async {
      String? value = 'biweekly';
      final List<String?> got = <String?>[];
      final FocusNode inner = FocusNode();
      addTearDown(inner.dispose);
      final List<AuraChoiceOption<String?>> options = <AuraChoiceOption<String?>>[
        const AuraChoiceOption(id: 'weekly', label: 'Weekly'),
        const AuraChoiceOption(id: 'biweekly', label: 'Every two weeks'),
        AuraChoiceOption(
          id: 'monthly',
          label: 'Monthly',
          content: Focus(focusNode: inner, child: const Text('Pick a day')),
        ),
      ];
      await pumpAuraParts(
        tester,
        tabPage(StatefulBuilder(
          builder: (BuildContext context, StateSetter set) => _picker(
            options,
            value: value,
            onChange: (String? id) {
              got.add(id);
              set(() => value = id);
            },
          ),
        )),
      );
      FocusNode? primary() => FocusManager.instance.primaryFocus;
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(primary()!.debugLabel, 'choice-picker row 1', reason: 'Tab lands on the chosen row');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(got, <String?>['monthly']);
      expect(primary()!.debugLabel, 'choice-picker row 2');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(got.last, 'weekly', reason: 'goes round at the end');
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pump();
      expect(got.last, 'monthly');
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pump();
      expect(got.last, 'weekly');
      expect(primary()!.debugLabel, 'choice-picker row 0');
      // Tab goes on to the row's embedded control, not to another row; the arrows never enter it.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(value, 'monthly');
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(primary(), inner);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      await tester.pump();
      expect(value, 'monthly', reason: 'the arrows are not the embedded control\'s to take');
    });
  });

  testWidgets('at 200% text and in right to left nothing overflows', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _picker(_rich, value: 'checking'),
      textScale: 2,
      direction: TextDirection.rtl,
    );
    final Rect row = parts.rectOf('row-container')!;
    final Rect dot = parts.rectOf('state-indicator')!;
    expect(row.right - dot.right, 14, reason: 'the circle sits at the logical start');
    expect(row.height, greaterThan(64));
    expect(tester.takeException(), isNull);
  });
}
