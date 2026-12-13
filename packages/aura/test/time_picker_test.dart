import 'package:aura/src/components/time_picker/time_picker_logic.dart';
import 'package:flutter/rendering.dart' show RenderEditable;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const AuraTimeOfDay _morning = AuraTimeOfDay(hour: 9, minute: 30);
const AuraTimeOfDay _evening = AuraTimeOfDay(hour: 17, minute: 45);

const List<AuraTimeSuggestion> _suggestions = <AuraTimeSuggestion>[
  AuraTimeSuggestion(source: 'Scheduled', label: '5:00 PM', time: AuraTimeOfDay(hour: 17, minute: 0)),
  AuraTimeSuggestion(source: 'Now', label: '6:12 PM', time: AuraTimeOfDay(hour: 18, minute: 12)),
];

/// As a Field with an error tells it, without drawing the Field.
Widget _erred(Widget child) =>
    AuraFieldScope(label: 'Start', errorText: 'Enter a start time.', containerless: true, child: child);

Widget _held(Widget child) => AuraShownState(focused: true, child: child);

/// One picker in its main states: empty, answered, focused, in error, disabled.
List<Widget> _states({required bool use24, required AuraTimeOfDay value, AuraTimePickerVariant? variant}) {
  final AuraTimePickerVariant v = variant ?? AuraTimePickerVariant.form;
  AuraTimePicker picker({AuraTimeOfDay? at, bool enabled = true}) =>
      AuraTimePicker(use24HourFormat: use24, value: at, enabled: enabled, variant: v);
  return <Widget>[
    picker(),
    picker(at: value),
    _held(picker(at: value)),
    _erred(picker(at: value)),
    picker(at: value, enabled: false),
  ];
}

Widget _inField({required bool containerless, bool error = false, bool focused = false}) {
  final Widget field = SizedBox(
    width: 300,
    child: AuraField(
      label: 'Punch out',
      helpText: error ? null : 'Scheduled: 5:00 PM',
      errorText: error ? 'Enter the time you left.' : null,
      requiredLabel: 'Required',
      containerless: containerless,
      child: const AuraTimePicker(use24HourFormat: false, value: _evening),
    ),
  );
  return focused ? _held(field) : field;
}

/// Pumps [picker] under a part scope and returns where its parts landed.
EditableText _editor(WidgetTester tester, int index) =>
    tester.widget<EditableText>(find.byType(EditableText).at(index));

void main() {
  goldens('time-picker', () {
    return sheet(<List<Widget>>[
      _states(use24: false, value: _morning),
      _states(use24: true, value: _evening),
      <Widget>[
        _inField(containerless: true),
        _inField(containerless: true, error: true),
        _inField(containerless: false),
        _inField(containerless: false, focused: true),
      ],
      <Widget>[
        const AuraTimePicker(
          use24HourFormat: false,
          suggestions: _suggestions,
          suggestionsLabel: 'Suggested times',
        ),
        const AuraTimePicker(
          use24HourFormat: false,
          suggestions: _suggestions,
          suggestionsLabel: 'Suggested times',
          enabled: false,
        ),
      ],
      <Widget>[
        const AuraTimePicker(
          use24HourFormat: false,
          variant: AuraTimePickerVariant.hero,
          value: AuraTimeOfDay(hour: 18, minute: 12),
          suggestions: _suggestions,
          suggestionsLabel: 'Suggestions',
        ),
        const AuraTimePicker(use24HourFormat: false, variant: AuraTimePickerVariant.hero),
        _erred(const AuraTimePicker(use24HourFormat: true, variant: AuraTimePickerVariant.hero, value: _evening)),
      ],
    ]);
  }, size: const Size(1280, 860));

  group('sizes', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);

      testWidgets('form, ${density.name}: segments, colon, pair, gaps', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(
          tester,
          const AuraTimePicker(use24HourFormat: false, value: _morning),
          density: density,
        );
        final Rect hour = parts['hour-segment'], minute = parts['minute-segment'];
        final Rect colon = parts['colon-separator'], pair = parts['meridiem-pair'];
        expect(hour.size, const Size(48, 48), reason: 'standardTapTarget, at every density');
        expect(minute.size, const Size(48, 48));
        expect(colon.left - hour.right, 4, reason: 'colon padding s1');
        expect(minute.left - colon.right, 4);
        expect(pair.size, const Size(84, 46), reason: 'two 40 x 44 buttons, 2 apart, 1 of frame');
        expect(pair.left - minute.right, 8, reason: 'gap s2');
        expect(parts['meridiem-fill'].size, const Size(40, 44));
        expect(parts['meridiem-fill'].topLeft - pair.topLeft, const Offset(1, 1), reason: 'AM: at the start, inset 1');
      });

      testWidgets('hero, ${density.name}: units follow controlH', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(
          tester,
          const AuraTimePicker(
            use24HourFormat: false,
            value: _evening,
            variant: AuraTimePickerVariant.hero,
          ),
          density: density,
          size: const Size(800, 480),
        );
        final double unitW = spacing.controlH + 20, unitH = spacing.controlH + 8;
        final Rect hour = parts['hour-segment'], minute = parts['minute-segment'];
        final Rect colon = parts['colon-separator'], pair = parts['meridiem-pair'];
        expect(hour.size, Size(unitW, unitH));
        expect(minute.size, Size(unitW, unitH));
        expect(colon.left - hour.right, 8, reason: 'colon padding s2');
        expect(minute.left - colon.right, 8);
        expect(pair.size, const Size(136, 56), reason: 'two 66 x 54 buttons, 2 apart, 1 of frame');
        expect(pair.left - minute.right, 12, reason: 'gap s3');
        expect(parts['meridiem-fill'].size, const Size(66, 54));
        expect(pair.bottomRight - parts['meridiem-fill'].bottomRight, const Offset(1, 1), reason: 'PM: at the end, inset 1');
      });
    }

    testWidgets('choosing a side changes no width or position', (WidgetTester tester) async {
      for (final AuraTimePickerVariant variant in AuraTimePickerVariant.values) {
        final List<List<Rect>> seen = <List<Rect>>[];
        for (final AuraTimeOfDay? value in <AuraTimeOfDay?>[_morning, _evening, null]) {
          final AuraPartRegistry parts = await pumpAuraParts(
            tester,
            AuraTimePicker(use24HourFormat: false, value: value, variant: variant),
            size: const Size(800, 480),
          );
          expect(parts.rectOf('meridiem-fill') != null, value != null);
          seen.add(<Rect>[parts['meridiem-pair'], parts['hour-segment'], parts['minute-segment']]);
        }
        expect(seen[1], seen[0]);
        expect(seen[2], seen[0]);
      }
    });

    testWidgets('hero comfortable is 68 x 56', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const AuraTimePicker(use24HourFormat: true, variant: AuraTimePickerVariant.hero),
      );
      expect(parts['hour-segment'].size, const Size(68, 56));
    });

    testWidgets('suggestions: 8 under the segments, label then 4, chips 48 tall', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const AuraTimePicker(use24HourFormat: false, suggestions: _suggestions, suggestionsLabel: 'Suggested times'),
      );
      final Rect hour = parts['hour-segment'];
      final Rect label = parts['suggestions-label'], chip = parts['suggestion-chip'];
      expect(label.top - hour.bottom, 8);
      expect(chip.top - label.bottom, 4);
      expect(chip.height, 48);
      expect(chip.width, greaterThanOrEqualTo(48));
      expect(parts['chip-source'].left - chip.left, 12, reason: 'side padding s3');
      expect(parts['chip-label'].left - parts['chip-source'].right, 4);
    });

    testWidgets('hero scales down, from the start, to fit a narrow width', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const SizedBox(
          width: 240,
          child: AuraTimePicker(use24HourFormat: false, variant: AuraTimePickerVariant.hero, value: _evening),
        ),
      );
      final Rect hour = parts['hour-segment'], pair = parts['meridiem-pair'];
      expect(pair.right - hour.left, moreOrLessEquals(240, epsilon: 0.01));
      expect(hour.height / hour.width, moreOrLessEquals(56 / 68, epsilon: 0.001), reason: 'uniform');
      expect(pair.top, moreOrLessEquals(hour.top, epsilon: 0.01), reason: 'one row');
      expect(tester.takeException(), isNull);
    });

    testWidgets('form wraps the pair under the segments when short', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const SizedBox(width: 150, child: AuraTimePicker(use24HourFormat: false)),
      );
      expect(parts['meridiem-pair'].top - parts['hour-segment'].bottom, 8, reason: 'run spacing 8');
    });

    testWidgets('24-hour has no pair and no room for one', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, const AuraTimePicker(use24HourFormat: true));
      expect(parts.rectOf('meridiem-pair'), isNull);
      expect(tester.getSize(find.byType(AuraTimePicker)).width, parts['minute-segment'].right - parts['hour-segment'].left);
    });

    testWidgets('right to left: hour at the right, AM at the right of the pair', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const AuraTimePicker(use24HourFormat: false, value: _morning),
        direction: TextDirection.rtl,
      );
      expect(parts['hour-segment'].left, greaterThan(parts['minute-segment'].right));
      expect(parts['meridiem-pair'].right, lessThan(parts['minute-segment'].left));
      expect(parts['meridiem-pair'].right - parts['meridiem-fill'].right, 1);
    });

    testWidgets('the digits sit centred in their box, either way round', (WidgetTester tester) async {
      for (final TextDirection direction in TextDirection.values) {
        for (final AuraTimePickerVariant variant in AuraTimePickerVariant.values) {
          final AuraPartRegistry parts = await pumpAuraParts(
            tester,
            AuraTimePicker(use24HourFormat: true, value: const AuraTimeOfDay(hour: 10, minute: 0), variant: variant),
            direction: direction,
          );
          final RenderEditable editable = tester.allRenderObjects.whereType<RenderEditable>().first;
          final List<TextBox> boxes = editable.getBoxesForSelection(const TextSelection(baseOffset: 0, extentOffset: 2));
          final Offset origin = editable.localToGlobal(Offset.zero);
          final double textCentre = origin.dx + (boxes.first.left + boxes.last.right) / 2;
          expect(textCentre, moreOrLessEquals(parts['hour-segment'].center.dx, epsilon: 0.5));
        }
      }
    });

    testWidgets('at 200% text nothing clips or overflows', (WidgetTester tester) async {
      for (final double width in <double>[600, 260]) {
        for (final AuraTimePickerVariant variant in AuraTimePickerVariant.values) {
          final AuraPartRegistry parts = await pumpAuraParts(
            tester,
            SizedBox(
              width: width,
              child: AuraTimePicker(
                use24HourFormat: false,
                value: _evening,
                variant: variant,
                suggestions: _suggestions,
                suggestionsLabel: 'Suggested times',
              ),
            ),
            textScale: 2,
            size: const Size(800, 700),
          );
          expect(tester.takeException(), isNull);
          final Rect hour = parts['hour-segment'], number = parts['number'];
          expect(hour.contains(number.topLeft) && hour.contains(number.bottomRight - const Offset(1, 1)), isTrue);
          final Rect pair = parts['meridiem-pair'], label = parts['meridiem-label'];
          expect(pair.contains(label.topLeft) && pair.contains(label.bottomRight - const Offset(1, 1)), isTrue);
        }
      }
    });
  });

  group('logic', () {
    test('hour typing: digits only, more than two or past the top keeps the digit typed', () {
      String hour12(String before, String after) => auraTimeSegmentEdit(before, after, max: 12);
      String hour24(String before, String after) => auraTimeSegmentEdit(before, after, max: 23);
      expect(hour12('', '1'), '1');
      expect(hour12('1', '12'), '12');
      expect(hour12('1', '13'), '3', reason: 'past 12: a fresh 3');
      expect(hour12('1', '19'), '9');
      expect(hour12('12', '125'), '5', reason: 'a third digit: the one typed');
      expect(hour12('', 'a1'), '1');
      expect(hour12('', '7:45'), '5', reason: 'a paste keeps its last digit');
      expect(hour12('12', '1'), '1', reason: 'deleting is kept');
      expect(hour12('5', '5x'), '5', reason: 'a letter is stripped');
      expect(hour24('2', '23'), '23');
      expect(hour24('2', '24'), '4');
      expect(auraTimeSegmentEdit('6', '65', max: 59), '5');
      expect(auraTimeSegmentEdit('5', '59', max: 59), '59');
    });

    test('hour moves on after two digits, or one whose tenfold is past the top', () {
      bool advances12(String s) => auraTimeHourAdvances(s, max: 12);
      bool advances24(String s) => auraTimeHourAdvances(s, max: 23);
      expect(<String>['0', '1'].map(advances12), everyElement(isFalse));
      expect(<String>['2', '3', '9', '10', '12'].map(advances12), everyElement(isTrue));
      expect(<String>['0', '1', '2'].map(advances24), everyElement(isFalse));
      expect(<String>['3', '9', '23'].map(advances24), everyElement(isTrue));
      expect(auraTimeTyped('12', '1'), isFalse);
      expect(auraTimeTyped('1', '3'), isTrue);
    });

    test('arrows step and wrap; from empty, up is the least and down the most', () {
      expect(auraTimeNudge(null, 1, min: 1, max: 12), 1);
      expect(auraTimeNudge(null, -1, min: 1, max: 12), 12);
      expect(auraTimeNudge(12, 1, min: 1, max: 12), 1);
      expect(auraTimeNudge(1, -1, min: 1, max: 12), 12);
      expect(auraTimeNudge(0, -1, min: 1, max: 12), 12, reason: 'an out-of-range 0 wraps too');
      expect(auraTimeNudge(23, 1, min: 0, max: 23), 0);
      expect(auraTimeNudge(59, 1, min: 0, max: 59), 0);
      expect(auraTimeNudge(0, -1, min: 0, max: 59), 59);
    });

    test('composing needs an hour in range, a minute and, on 12 hours, a half of the day', () {
      AuraTimeOfDay? on12(String h, String m, AuraMeridiem? x) =>
          auraTimeCompose((hour: h, minute: m, meridiem: x), use24HourFormat: false);
      AuraTimeOfDay? on24(String h, String m) =>
          auraTimeCompose((hour: h, minute: m, meridiem: null), use24HourFormat: true);
      expect(on12('5', '30', AuraMeridiem.pm), const AuraTimeOfDay(hour: 17, minute: 30));
      expect(on12('12', '00', AuraMeridiem.am), const AuraTimeOfDay(hour: 0, minute: 0));
      expect(on12('12', '00', AuraMeridiem.pm), const AuraTimeOfDay(hour: 12, minute: 0));
      expect(on12('0', '00', AuraMeridiem.am), isNull, reason: '0 is incomplete on 12 hours');
      expect(on12('5', '30', null), isNull);
      expect(on12('5', '', AuraMeridiem.am), isNull);
      expect(on24('17', '5'), const AuraTimeOfDay(hour: 17, minute: 5));
      expect(on24('0', '00'), const AuraTimeOfDay(hour: 0, minute: 0));
      expect(on24('', '00'), isNull);
    });

    test('seeding shows 12 for 0 and 12, and the minute in two digits', () {
      expect(
        auraTimeSeed(const AuraTimeOfDay(hour: 17, minute: 30), use24HourFormat: false),
        (hour: '5', minute: '30', meridiem: AuraMeridiem.pm),
      );
      expect(
        auraTimeSeed(const AuraTimeOfDay(hour: 0, minute: 5), use24HourFormat: false),
        (hour: '12', minute: '05', meridiem: AuraMeridiem.am),
      );
      expect(
        auraTimeSeed(const AuraTimeOfDay(hour: 12, minute: 0), use24HourFormat: false),
        (hour: '12', minute: '00', meridiem: AuraMeridiem.pm),
      );
      expect(
        auraTimeSeed(const AuraTimeOfDay(hour: 9, minute: 5), use24HourFormat: true),
        (hour: '9', minute: '05', meridiem: null),
      );
      expect(auraTimeSeed(null, use24HourFormat: false), auraTimeEmpty);
    });

    test('flipping the clock: 5 PM becomes 17; a partial answer keeps what converts', () {
      expect(
        auraTimeSwitchClock((hour: '5', minute: '30', meridiem: AuraMeridiem.pm), toUse24HourFormat: true),
        (hour: '17', minute: '30', meridiem: null),
      );
      expect(
        auraTimeSwitchClock((hour: '17', minute: '30', meridiem: null), toUse24HourFormat: false),
        (hour: '5', minute: '30', meridiem: AuraMeridiem.pm),
      );
      expect(
        auraTimeSwitchClock((hour: '5', minute: '', meridiem: AuraMeridiem.pm), toUse24HourFormat: true),
        (hour: '17', minute: '', meridiem: null),
      );
      expect(
        auraTimeSwitchClock((hour: '5', minute: '30', meridiem: null), toUse24HourFormat: true),
        (hour: '', minute: '30', meridiem: null),
        reason: 'no half of the day: the hour would be a guess',
      );
      expect(
        auraTimeSwitchClock((hour: '17', minute: '', meridiem: null), toUse24HourFormat: false),
        (hour: '5', minute: '', meridiem: AuraMeridiem.pm),
      );
    });
  });

  group('behaviour', () {
    testWidgets('typing reports each change of the answer once, and null when it breaks', (
      WidgetTester tester,
    ) async {
      final List<AuraTimeOfDay?> changes = <AuraTimeOfDay?>[];
      final List<AuraTimeOfDay> completions = <AuraTimeOfDay>[];
      await pumpAura(
        tester,
        AuraTimePicker(use24HourFormat: false, onChanged: changes.add, onCompleted: completions.add),
      );
      await tester.enterText(find.byType(EditableText).at(0), '9');
      expect(_editor(tester, 1).focusNode.hasFocus, isTrue, reason: '9 cannot take a second digit');
      await tester.enterText(find.byType(EditableText).at(1), '1');
      await tester.enterText(find.byType(EditableText).at(1), '15');
      expect(changes, isEmpty, reason: 'no half of the day yet');
      await tester.tap(find.text('PM'));
      await tester.pump();
      expect(changes, <AuraTimeOfDay?>[const AuraTimeOfDay(hour: 21, minute: 15)]);
      await tester.tap(find.text('PM'));
      await tester.pump();
      expect(changes, hasLength(1), reason: 'the same answer is not reported again');
      await tester.enterText(find.byType(EditableText).at(1), '');
      expect(changes.last, isNull);
      await tester.enterText(find.byType(EditableText).at(1), '7');
      expect(changes.last, const AuraTimeOfDay(hour: 21, minute: 7));
      expect(completions, <AuraTimeOfDay>[
        const AuraTimeOfDay(hour: 21, minute: 15),
        const AuraTimeOfDay(hour: 21, minute: 7),
      ]);
    });

    testWidgets('a 1 waits for a second digit; a stray 9 after it starts again', (WidgetTester tester) async {
      await pumpAura(tester, const AuraTimePicker(use24HourFormat: false));
      final Finder hour = find.byType(EditableText).at(0);
      await tester.enterText(hour, '1');
      expect(_editor(tester, 0).focusNode.hasFocus, isTrue);
      await tester.enterText(hour, '19');
      expect(_editor(tester, 0).controller.text, '9');
      expect(_editor(tester, 1).focusNode.hasFocus, isTrue);
    });

    testWidgets('an echo keeps the half-typed answer; a new value reseeds', (WidgetTester tester) async {
      AuraTimeOfDay? value = const AuraTimeOfDay(hour: 17, minute: 30);
      late StateSetter rebuild;
      await pumpAura(
        tester,
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) {
            rebuild = setState;
            return AuraTimePicker(
              use24HourFormat: false,
              value: value,
              onChanged: (AuraTimeOfDay? t) => setState(() => value = t),
            );
          },
        ),
      );
      await tester.enterText(find.byType(EditableText).at(1), '');
      await tester.pump();
      expect(value, isNull);
      expect(_editor(tester, 0).controller.text, '5', reason: 'the echo of null does not clear the hour');
      rebuild(() => value = const AuraTimeOfDay(hour: 8, minute: 5));
      await tester.pump();
      expect(_editor(tester, 0).controller.text, '8');
      expect(_editor(tester, 1).controller.text, '05');
    });

    testWidgets('flipping to 24 hours shows 5 PM as 17 and reports nothing', (WidgetTester tester) async {
      bool use24 = false;
      int reports = 0;
      late StateSetter rebuild;
      await pumpAura(
        tester,
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) {
            rebuild = setState;
            return AuraTimePicker(
              use24HourFormat: use24,
              value: const AuraTimeOfDay(hour: 17, minute: 0),
              onChanged: (_) => reports++,
            );
          },
        ),
      );
      rebuild(() => use24 = true);
      await tester.pump();
      expect(_editor(tester, 0).controller.text, '17');
      expect(find.text('PM'), findsNothing);
      expect(reports, 0);
    });

    testWidgets('arrows step the focused segment and select it', (WidgetTester tester) async {
      final List<AuraTimeOfDay?> changes = <AuraTimeOfDay?>[];
      await pumpAura(
        tester,
        AuraTimePicker(use24HourFormat: true, value: const AuraTimeOfDay(hour: 23, minute: 0), onChanged: changes.add),
      );
      await tester.tap(find.byType(EditableText).at(0));
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      expect(_editor(tester, 0).controller.value.text, '0');
      expect(changes.last, const AuraTimeOfDay(hour: 0, minute: 0));
      await tester.tap(find.byType(EditableText).at(1));
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      final TextEditingValue minute = _editor(tester, 1).controller.value;
      expect(minute.text, '59');
      expect(minute.selection, const TextSelection(baseOffset: 0, extentOffset: 2));
      expect(changes.last, const AuraTimeOfDay(hour: 0, minute: 59));
    });

    testWidgets('a suggestion fills the whole answer in one tap', (WidgetTester tester) async {
      final List<AuraTimeOfDay?> changes = <AuraTimeOfDay?>[];
      await pumpAura(
        tester,
        AuraTimePicker(use24HourFormat: false, suggestions: _suggestions, onChanged: changes.add),
      );
      await tester.tap(find.text('6:12 PM'));
      await tester.pump();
      expect(changes, <AuraTimeOfDay?>[const AuraTimeOfDay(hour: 18, minute: 12)]);
      expect(_editor(tester, 0).controller.text, '6');
      expect(_editor(tester, 1).controller.text, '12');
    });

    testWidgets('disabled or waiting: no input, no focus, no taps', (WidgetTester tester) async {
      final List<AuraTimeOfDay?> changes = <AuraTimeOfDay?>[];
      for (final Widget picker in <Widget>[
        AuraTimePicker(use24HourFormat: false, enabled: false, suggestions: _suggestions, onChanged: changes.add),
        SizedBox(
          width: 300,
          child: AuraField(
            label: 'Punch out',
            dependentPending: true,
            containerless: true,
            child: AuraTimePicker(use24HourFormat: false, suggestions: _suggestions, onChanged: changes.add),
          ),
        ),
      ]) {
        await pumpAura(tester, picker);
        await tester.tap(find.byType(EditableText).first, warnIfMissed: false);
        await tester.tap(find.text('AM'), warnIfMissed: false);
        await tester.tap(find.text('5:00 PM'), warnIfMissed: false);
        await tester.pump();
        expect(_editor(tester, 0).focusNode.hasFocus, isFalse);
        expect(changes, isEmpty);
      }
    });

    testWidgets('spoken names fold in the Field label; disabled speaks the dashes as the value', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(
        tester,
        const SizedBox(
          width: 300,
          child: AuraField(
            label: 'Punch out',
            requiredLabel: 'Required',
            containerless: true,
            child: AuraTimePicker(use24HourFormat: false, suggestions: _suggestions, suggestionsLabel: 'Suggested times'),
          ),
        ),
      );
      expect(find.bySemanticsLabel('Punch out Hour'), findsOneWidget);
      expect(find.bySemanticsLabel('Punch out Minute'), findsOneWidget);
      expect(find.bySemanticsLabel('Punch out AM'), findsOneWidget);
      expect(find.bySemanticsLabel('Punch out PM'), findsOneWidget);
      expect(find.bySemanticsLabel('Scheduled 5:00 PM'), findsOneWidget);
      expect(find.bySemanticsLabel('Suggested times'), findsNothing);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Punch out Hour')),
        isSemantics(label: 'Punch out Hour', hint: 'Required', isTextField: true, isEnabled: true),
      );

      await pumpAura(tester, const AuraTimePicker(use24HourFormat: false, enabled: false));
      expect(
        tester.getSemantics(find.bySemanticsLabel('Hour')),
        isSemantics(label: 'Hour', value: '–', isTextField: true, isEnabled: false),
      );
      handle.dispose();
    });
  });
}
