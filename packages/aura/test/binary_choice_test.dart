import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const _yes = AuraBinaryChoiceOption<String>(value: 'yes', label: 'Yes');
const _no = AuraBinaryChoiceOption<String>(value: 'no', label: 'No');

const String _question = 'Did you work on a holiday?';

Widget _choice({
  double width = 360,
  String? value,
  ValueChanged<String?>? onChanged,
  String? requiredLabel,
  String? errorText,
  bool showQuestion = true,
  bool contained = false,
  bool last = false,
  bool enabled = true,
}) => SizedBox(
  width: width,
  child: AuraBinaryChoice<String>(
    question: _question,
    firstOption: _yes,
    secondOption: _no,
    selectedValue: value,
    onChanged: enabled ? (onChanged ?? (_) {}) : null,
    requiredLabel: requiredLabel,
    errorText: errorText,
    showQuestion: showQuestion,
    contained: contained,
    last: last,
  ),
);

void main() {
  goldens('binary_choice', () {
    return sheet(<List<Widget>>[
      <Widget>[_choice(), _choice(value: 'yes')],
      <Widget>[
        _choice(value: 'no', requiredLabel: 'Required'),
        _choice(requiredLabel: 'Required', errorText: 'Choose an answer.'),
      ],
      <Widget>[_choice(enabled: false, value: 'yes'), _choice(showQuestion: false, last: true)],
    ]);
  }, size: const Size(880, 520));

  testWidgets('contained choice uses the full width inside a form gutter', (tester) async {
    final parts = await pumpAuraParts(tester, _choice(contained: true));
    expect(parts.rectOf('segmented-control')!.width, 360);
    expect(parts.rectOf('segment')!.height, 44);
  });

  testWidgets('dimensions: segments 44 tall, half the width each, pill inset 3', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _choice(value: 'yes'));
    final Rect control = parts.rectOf('segmented-control')!, pill = parts.rectOf('selection-pill')!;
    expect(parts.rectOf('segment')!.height, 44);
    expect(control.height, 46, reason: '44 inside a 1 px border');
    expect(control.width, 360 - 2 * 20);
    expect(pill.top - control.top, 1 + 3);
    expect(pill.height, 38);
    expect(pill.left - control.left, 1 + 3);
    expect(parts.rectOf('row-container')!.height, greaterThanOrEqualTo(52));
  });

  testWidgets('the message lane keeps its height when hidden', (tester) async {
    final AuraPartRegistry a = await pumpAuraParts(tester, _choice());
    final double hidden = a.rectOf('row-container')!.height;
    final AuraPartRegistry b = await pumpAuraParts(tester, _choice(errorText: 'Choose an answer.'));
    expect(b.rectOf('row-container')!.height, hidden);
    expect(find.text('Choose an answer.'), findsOneWidget);
  });

  testWidgets('taps: the other segment answers, the chosen one clears', (tester) async {
    final List<String?> got = <String?>[];
    await pumpAuraParts(tester, _choice(value: 'yes', onChanged: got.add));
    await tester.tap(find.text('No'));
    await tester.tap(find.text('Yes'));
    expect(got, <String?>['no', null]);
  });

  testWidgets('right to left: the first answer sits at the right', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _choice(value: 'yes'),
      direction: TextDirection.rtl,
    );
    expect(tester.getCenter(find.text('Yes')).dx, greaterThan(tester.getCenter(find.text('No')).dx));
    expect(parts.rectOf('segmented-control')!.right - parts.rectOf('selection-pill')!.right, 1 + 3);
  });

  testWidgets('disabled takes no taps', (tester) async {
    await pumpAuraParts(tester, _choice(enabled: false));
    await tester.tap(find.text('Yes'), warnIfMissed: false);
    expect(tester.takeException(), isNull);
  });

  testWidgets('semantics: question label, answer value, error hint, exclusive buttons', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(
      tester,
      _choice(value: 'no', errorText: 'Choose an answer.', requiredLabel: 'Required'),
    );
    expect(
      tester.getSemantics(find.text('No')),
      matchesSemantics(
        label: 'No',
        isButton: true,
        hasToggledState: true,
        isToggled: true,
        isInMutuallyExclusiveGroup: true,
        isEnabled: true,
        hasEnabledState: true,
        hasTapAction: true,
        isFocusable: false,
      ),
    );
    expect(find.bySemanticsLabel('Did you work on a holiday?'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('the mark: after the last word, 2 from it, on its line, the slot in negative.color', (
    tester,
  ) async {
    for (final String? error in <String?>[null, 'Choose an answer.']) {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _choice(requiredLabel: 'Required', errorText: error),
      );
      final AuraThemeData aura = tester.element(find.byType(AuraBinaryChoice<String>)).aura;
      expect(
        tester.widget<Text>(find.text('*')).style,
        aura.typography.requiredMark(color: aura.colors.negative.color),
        reason: 'unchanged by an error',
      );
      final Rect mark = parts.rectOf('required-mark')!, question = parts.rectOf('question')!;
      final Rect lastWord = tester.getRect(find.text('holiday?'));
      expect(mark.left - lastWord.right, closeTo(2, 0.01), reason: 's1/2 from the last word');
      // The word and the mark are drawn on the question's own line, forced, so they share its
      // baseline.
      expect(mark.top, question.top);
      expect(lastWord.top, question.top);
      expect(mark.height, 24);
      expect(question.height, 24, reason: 'the mark adds no height');
    }
    await pumpAuraParts(tester, _choice());
    expect(find.text('*'), findsNothing);
  });

  testWidgets('the mark goes to a new line with the last word, never alone', (tester) async {
    await pumpAuraParts(tester, _choice());
    // Wide enough for the question alone on one line, not for the question and its mark.
    final AuraThemeData aura = tester.element(find.byType(AuraBinaryChoice<String>)).aura;
    final TextPainter alone = TextPainter(
      text: TextSpan(text: _question, style: aura.typography.body),
      textDirection: TextDirection.ltr,
    )..layout();
    addTearDown(alone.dispose);
    final double fits = alone.width.ceilToDouble() + 1;
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _choice(width: fits + 2 * 20, requiredLabel: 'Required'),
    );
    final Rect mark = parts.rectOf('required-mark')!, question = parts.rectOf('question')!;
    final Rect lastWord = tester.getRect(find.text('holiday?'));
    expect(question.height, 48, reason: 'two lines, each the question\'s');
    expect(mark.top, question.top + 24, reason: 'on the second line');
    expect(lastWord.top, mark.top, reason: 'with the last word');
    expect(lastWord.left, question.left, reason: 'which starts the line');
    expect(mark.left - lastWord.right, closeTo(2, 0.01));
  });

  testWidgets('the word is not drawn; it is the hint', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, _choice(requiredLabel: 'Required'));
    expect(find.text('Required'), findsNothing);
    expect(
      tester.getSemantics(find.byType(AuraBinaryChoice<String>)),
      isSemantics(label: _question, hint: 'Required'),
    );
    handle.dispose();
  });

  testWidgets('at 200% text nothing overflows', (tester) async {
    await pumpAuraParts(
      tester,
      _choice(requiredLabel: 'Required', errorText: 'Choose an answer to go on.'),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('keys: one Tab stop, arrows answer, Enter clears, disabled passes', (tester) async {
    showKeyboardFocus();
    final List<String?> got = <String?>[];
    String? value;
    int page = 0;
    Widget build({bool enabled = true}) => tabPage(
      key: ValueKey<int>(page++), // a fresh page, so focus starts above the control again
      Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          _choice(value: value, onChanged: got.add, enabled: enabled),
          const Focus(child: SizedBox(height: 10)),
        ],
      ),
    );
    await pumpAura(tester, build());
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(find.byType(AuraFocusRing), findsOneWidget);
    expect(tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible, isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    expect(got, isEmpty, reason: 'no answer: Enter does nothing');
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    expect(got, <String?>['no', 'yes']);
    got.clear();
    // Tab leaves the control after one stop.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible, isFalse);

    // Chosen: its own key calls nothing, the other answers, Enter clears.
    value = 'yes';
    got.clear();
    await pumpAura(tester, build());
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    expect(got, isEmpty);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    expect(got, <String?>['no', null]);

    // Right to left: the keys swap.
    value = null;
    got.clear();
    await pumpAura(tester, build(), direction: TextDirection.rtl);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    expect(got, <String?>['yes', 'no']);

    // Disabled: no focus, no keys.
    got.clear();
    await pumpAura(tester, build(enabled: false));
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    expect(got, isEmpty);
    expect(tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible, isFalse);
  });
}
