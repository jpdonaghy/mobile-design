import 'package:aura/src/components/date_picker/date_picker_calendar.dart';
import 'package:aura/src/components/date_picker/date_picker_sheet.dart';

import 'support/aura_tester.dart';

// ---------------------------------------------------------------------------------------------
// A host: a time-off request, written in US English. Every date is passed in; nothing reads the
// clock.

const Locale _en = Locale('en', 'US');

DateTime _d(int month, int day) => DateTime(2026, month, day);

String _day(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _spoken(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue v) {
  switch (mode) {
    case AuraDatePickerMode.range:
      final DateTime? start = v.start, end = v.end;
      if (start == null) {
        return const AuraDatePickerCopy(
          footerLabel: 'Use dates',
          complete: false,
          selectionStatus: 'Choose a start date',
        );
      }
      if (end == null) {
        return AuraDatePickerCopy(
          footerLabel: '${_day(start)} –',
          complete: false,
          selectionStatus: 'Choose an end date',
          incompleteMessage: 'Choose an end date',
        );
      }
      final String range = AuraDateRangeFormat.compactVisible(
        start,
        end,
        locale: _en,
        includeYearWithinSameYear: false,
      );
      return AuraDatePickerCopy(
        footerLabel: range,
        footerSemanticLabel: 'Use $range',
        complete: true,
        selectionStatus: range,
      );
    case AuraDatePickerMode.single:
      final DateTime? day = v.start;
      return day == null
          ? const AuraDatePickerCopy(
              footerLabel: 'Use date',
              complete: false,
              selectionStatus: 'Choose a day',
            )
          : AuraDatePickerCopy(
              footerLabel: 'Use ${_day(day)}',
              complete: true,
              selectionStatus: _spoken(day),
            );
    case AuraDatePickerMode.multi:
      final int n = v.days.length;
      return AuraDatePickerCopy(footerLabel: n == 1 ? 'Use 1 day' : 'Use $n days', complete: n > 0);
  }
}

const DatePickerDayWords _words = DatePickerDayWords(
  unavailable: 'Unavailable',
  blackout: 'Blocked',
  selected: 'Selected',
  rangeStart: 'Start date',
  rangeEnd: 'End date',
  rangeSpan: 'In range',
  today: 'Today',
);

const List<String> _sundayFirst = <String>['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const List<String> _mondayFirst = <String>['M', 'T', 'W', 'T', 'F', 'S', 'S'];

List<AuraDatePickerMonth> _months(List<(int, String)> months) => <AuraDatePickerMonth>[
  for (final (int m, String label) in months) AuraDatePickerMonth(month: _d(m, 1), label: label),
];

final List<AuraDatePickerMonth> _autumn = _months(<(int, String)>[
  (10, 'October 2026'),
  (11, 'November 2026'),
  (12, 'December 2026'),
]);

final List<AuraDatePickerBlackout> _inventoryWeek = <AuraDatePickerBlackout>[
  for (int day = 26; day <= 30; day++)
    AuraDatePickerBlackout(date: _d(10, day), label: 'Blackout · Inventory week'),
];

DatePickerConfig _rangeConfig() => DatePickerConfig(
  mode: AuraDatePickerMode.range,
  months: _autumn,
  weekdayLabels: _sundayFirst,
  dayLabel: _day,
  dayAccessibilityLabel: _spoken,
  copyBuilder: _copy,
  clearLabel: 'Clear',
  rangeCrossesBlackoutPrefix: 'Your dates cross',
  words: _words,
  minDate: _d(10, 8),
  maxDate: _d(11, 30),
  blackouts: _inventoryWeek,
  sheetKicker: 'Time off',
  sheetTitle: 'Choose dates',
  voiceIdleText: 'Requires 7 days notice. Open through Nov 30.',
  derivedFact: (AuraDatePickerValue v) => v.end == null
      ? null
      : const AuraDatePickerFact(term: 'Balance after', value: '−1 day', isNegative: true),
  today: _d(10, 1),
);

DatePickerConfig _singleConfig() => DatePickerConfig(
  mode: AuraDatePickerMode.single,
  months: _months(<(int, String)>[(10, 'October 2026'), (11, 'November 2026')]),
  weekdayLabels: _sundayFirst,
  dayLabel: _day,
  dayAccessibilityLabel: _spoken,
  copyBuilder: _copy,
  clearLabel: 'Clear',
  rangeCrossesBlackoutPrefix: 'Your dates cross',
  words: _words,
  sheetTitle: 'Back at work',
  today: _d(10, 14),
);

DatePickerConfig _multiConfig() => DatePickerConfig(
  mode: AuraDatePickerMode.multi,
  months: _months(<(int, String)>[(10, 'October 2026'), (11, 'November 2026')]),
  weekdayLabels: _mondayFirst,
  firstDayOfWeek: DateTime.monday,
  dayLabel: _day,
  dayAccessibilityLabel: _spoken,
  copyBuilder: _copy,
  clearLabel: 'Clear',
  rangeCrossesBlackoutPrefix: 'Your dates cross',
  words: _words,
  minDate: _d(10, 5),
  sheetKicker: 'Training',
  sheetTitle: 'Course days',
  voiceIdleText: 'Pick each day you will attend.',
  today: _d(10, 1),
);

final AuraDatePickerValue _chosenRange = AuraDatePickerValue(start: _d(10, 12), end: _d(10, 16));

/// A screen-sized box with the scrim and the sheet drawn in place on it.
class _Screen extends StatelessWidget {
  const _Screen({required this.config, required this.value, this.size = const Size(360, 720)});

  final DatePickerConfig config;
  final AuraDatePickerValue value;
  final Size size;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SizedBox.fromSize(
      size: size,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: aura.colors.surfaces.paper,
          border: Border.all(color: aura.colors.hairlines.line),
        ),
        child: ClipRect(
          child: Stack(
            fit: StackFit.expand,
            children: <Widget>[
              ColoredBox(color: AuraSheet.scrimOf(context)),
              DatePickerSheet(config: config, initialValue: value, onCommit: (_) {}),
            ],
          ),
        ),
      ),
    );
  }
}

void _noop(AuraDatePickerValue _) {}

AuraDatePicker _picker({AuraDatePickerValue? value, String? displayText, bool enabled = true}) =>
    AuraDatePicker(
      mode: AuraDatePickerMode.range,
      value: value ?? AuraDatePickerValue.empty,
      onChanged: _noop,
      months: _autumn,
      weekdayLabels: _sundayFirst,
      dayLabel: _day,
      dayAccessibilityLabel: _spoken,
      copyBuilder: _copy,
      clearLabel: 'Clear',
      rangeCrossesBlackoutPrefix: 'Your dates cross',
      unavailableSemanticLabel: 'Unavailable',
      blackoutSemanticLabel: 'Blocked',
      selectedSemanticLabel: 'Selected',
      rangeStartSemanticLabel: 'Start date',
      rangeEndSemanticLabel: 'End date',
      rangeSpanSemanticLabel: 'In range',
      todaySemanticLabel: 'Today',
      displayText: displayText,
      placeholderText: 'Choose dates',
      enabled: enabled,
      today: _d(10, 1),
    );

/// The field states: chosen, empty, waiting on an earlier answer, off, and pressed.
List<Widget> _fields() {
  Widget field(String label, Widget picker, {String? help, bool pending = false, bool enabled = true}) =>
      SizedBox(
        width: 320,
        child: AuraField(
          label: label,
          helpText: help,
          dependentPending: pending,
          enabled: enabled,
          child: picker,
        ),
      );
  return <Widget>[
    field('Dates', _picker(value: _chosenRange, displayText: 'Oct 12 – 16, 2026')),
    field('Dates', _picker(), help: 'Requires 7 days notice'),
    field('Return trip', _picker(), help: 'Choose your dates first', pending: true),
    field(
      'Dates',
      _picker(value: _chosenRange, displayText: 'Oct 12 – 16, 2026', enabled: false),
      enabled: false,
    ),
    AuraShownState(
      pressed: true,
      child: field('Dates', _picker(value: _chosenRange, displayText: 'Oct 12 – 16, 2026')),
    ),
  ];
}

/// The focus node of the day cell for [date] in the [sheet]th sheet on screen.
FocusNode _dayFocus(WidgetTester tester, DateTime date, {int sheet = 0}) => tester
    .widget<Focus>(
      find.descendant(of: find.byKey(ValueKey<DateTime>(date)).at(sheet), matching: find.byType(Focus)).first,
    )
    .focusNode!;

Future<AuraPartRegistry> _pumpParts(
  WidgetTester tester,
  Widget child, {
  Size size = const Size(480, 800),
  TextDirection direction = TextDirection.ltr,
  AuraDensity density = auraDefaultDensity,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    child,
    size: size,
    direction: direction,
    density: density,
  );
  await tester.pumpAndSettle();
  return parts;
}

void main() {
  // -------------------------------------------------------------------------------------------
  // Golden: three sheets (a range with every kind of day, one day with today and a focused day,
  // several days with a focused picked day) and the field's states.

  for (final Brightness brightness in Brightness.values) {
    testWidgets('date-picker golden, ${brightness.name}', (WidgetTester tester) async {
      showKeyboardFocus();
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              _Screen(config: _rangeConfig(), value: _chosenRange),
              _Screen(
                config: _singleConfig(),
                value: AuraDatePickerValue(start: _d(10, 22)),
              ),
              _Screen(
                config: _multiConfig(),
                value: AuraDatePickerValue(days: <DateTime>{_d(10, 6), _d(10, 7), _d(10, 13), _d(10, 20)}),
              ),
              Column(mainAxisSize: MainAxisSize.min, spacing: 24, children: _fields()),
            ],
          ]),
          brightness: brightness,
          size: const Size(1536, 768),
        );
        await tester.pumpAndSettle();
        // A picked day in the third sheet, ringed in the circle's own ink.
        _dayFocus(tester, _d(10, 13), sheet: 2).requestFocus();
        await tester.pumpAndSettle();
        await expectGolden('date-picker', brightness);
      });
    });
  }

  // -------------------------------------------------------------------------------------------
  // Dimensions the spec states.

  group('collapsed field', () {
    testWidgets('48 tall, a 20 chevron 8 after the text', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        SizedBox(
          width: 320,
          child: AuraField(label: 'Dates', child: _picker()),
        ),
      );
      final Rect row = parts['row'], text = parts['text'], chevron = parts['chevron'];
      expect(row.height, 48);
      expect(chevron.size, const Size.square(20));
      expect(chevron.left - text.right, 8);
      expect(chevron.center.dy, row.center.dy);
      expect(chevron.right, row.right, reason: 'the chevron sits at the end');
    });
  });

  group('sheet', () {
    testWidgets('day cell: 52 tall, a 38 circle centred, a 48 tap area', (WidgetTester tester) async {
      // Wide enough that a column is at least 48.
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _Screen(
          config: _singleConfig(),
          value: AuraDatePickerValue(start: _d(10, 1)),
          size: const Size(400, 760),
        ),
      );
      // 1 October is the first day drawn, so its pieces are the ones the parts report.
      final Rect cell = tester.getRect(find.byKey(ValueKey<DateTime>(_d(10, 1))));
      final Rect shape = parts['shape'];
      final Rect hit = tester.getRect(
        find.descendant(of: find.byKey(ValueKey<DateTime>(_d(10, 1))), matching: find.byType(AuraPressable)),
      );
      expect(parts['day-cell'].height, 52);
      expect(cell.height, 52);
      expect(shape.size, const Size.square(38));
      expect(shape.center, cell.center);
      expect(hit.size, const Size.square(48));
      expect(hit.center, cell.center);
      expect(parts['number'].center.dx, closeTo(shape.center.dx, 0.5), reason: 'the number is centred');
      expect(parts['number'].center.dy, closeTo(shape.center.dy, 0.5));
    });

    testWidgets('range band: 38 tall, centred, from the start circle to the end circle', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _Screen(config: _rangeConfig(), value: _chosenRange),
      );
      final Rect band = parts['range-band'], row = parts['week-row'];
      Rect cellOf(int day) => tester.getRect(find.byKey(ValueKey<DateTime>(_d(10, day))));
      expect(band.height, 38);
      expect(band.center.dy, cellOf(12).center.dy);
      expect(
        band.left,
        closeTo(cellOf(12).center.dx, 0.01),
        reason: 'the start fills the end half of its cell',
      );
      expect(
        band.right,
        closeTo(cellOf(16).center.dx, 0.01),
        reason: 'the end fills the start half of its cell',
      );
      expect(row.height, 52);
    });

    testWidgets('range band mirrors in right to left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _Screen(config: _rangeConfig(), value: _chosenRange),
        direction: TextDirection.rtl,
      );
      final Rect band = parts['range-band'];
      Rect cellOf(int day) => tester.getRect(find.byKey(ValueKey<DateTime>(_d(10, day))));
      expect(
        cellOf(12).center.dx,
        greaterThan(cellOf(16).center.dx),
        reason: 'the week reads from the right',
      );
      expect(band.right, closeTo(cellOf(12).center.dx, 0.01));
      expect(band.left, closeTo(cellOf(16).center.dx, 0.01));
    });

    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('month blocks and bands, ${density.name}', (WidgetTester tester) async {
        final AuraSpacing spacing = AuraSpacing.of(density);
        final AuraPartRegistry parts = await _pumpParts(
          tester,
          _Screen(config: _rangeConfig(), value: _chosenRange, size: const Size(360, 2000)),
          size: const Size(480, 2100),
          density: density,
        );
        final Rect band = parts['weekday-band'],
            firstHeading = parts['month-heading'],
            firstRow = parts['week-row'];
        final Rect divider = parts['divider'], block = parts['month-block'];
        final Rect october31 = tester.getRect(find.byKey(ValueKey<DateTime>(_d(10, 31))));
        final Rect november = tester.getRect(find.text('November 2026'));
        expect(firstHeading.top - band.bottom, 24, reason: '12 under the labels and 12 atop the body');
        expect(firstRow.top - firstHeading.bottom, 8, reason: 'heading to grid');
        expect(divider.height, 1);
        expect(divider.top - october31.bottom, 16, reason: 'the block ends 16 under its last week');
        expect(november.top - divider.bottom, 20, reason: 'the divider is 20 above the next heading');
        expect(firstHeading.left - block.left, spacing.padScreen);
        expect(band.left - parts['surface'].left, spacing.padScreen);
        expect(band.width, firstRow.width, reason: 'labels and days share their columns');
      });
    }

    testWidgets('head is at least 48; the footer holds the voice, the fact and the button, in order', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _Screen(config: _rangeConfig(), value: _chosenRange),
      );
      final Rect head = parts['head'];
      final Rect voice = parts['status-line'], fact = parts['fact-row'], button = parts['primary'];
      expect(head.height - 12 - 12, greaterThanOrEqualTo(48));
      expect(parts['kicker'].top - head.top, 12);
      // Its 32 label box, centred in a 48 tap area, meets the top of the head row.
      expect(
        parts['clear'].top + (48 - 32) / 2,
        parts['kicker'].top,
        reason: 'Clear holds the top of the head row',
      );
      // The shared footer's own gaps are its test's; here, what goes where.
      expect(fact, parts['detail'], reason: 'the fact row is the detail');
      expect(voice.bottom, lessThan(fact.top));
      expect(fact.bottom, lessThan(button.top));
      expect(
        find.descendant(of: find.byType(AuraSheetActions), matching: find.text('Requires 7 days notice. Open through Nov 30.')),
        findsOneWidget,
      );
    });

    testWidgets('an empty selection keeps the head 48 tall with Clear hidden in place', (
      WidgetTester tester,
    ) async {
      final DatePickerConfig bare = DatePickerConfig(
        mode: AuraDatePickerMode.multi,
        months: _autumn,
        weekdayLabels: _sundayFirst,
        dayLabel: _day,
        dayAccessibilityLabel: _spoken,
        copyBuilder: _copy,
        clearLabel: 'Clear',
        rangeCrossesBlackoutPrefix: 'Your dates cross',
        words: _words,
      );
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _Screen(config: bare, value: AuraDatePickerValue.empty),
      );
      expect(parts['head'].height, 12 + 48 + 12);
      expect(parts['clear'].height, 48, reason: 'Clear keeps its space while hidden');
    });
  });

  // -------------------------------------------------------------------------------------------
  // The selection policy (logic: true).

  group('AuraDatePickerValue', () {
    test('strips time, freezes days, compares by value', () {
      final AuraDatePickerValue v = AuraDatePickerValue(
        start: DateTime(2026, 10, 12, 18, 30),
        end: DateTime(2026, 10, 16, 0, 0, 1),
        days: <DateTime>{DateTime(2026, 10, 20, 9)},
      );
      expect(v.start, _d(10, 12));
      expect(v.end, _d(10, 16));
      expect(v.days, <DateTime>{_d(10, 20)});
      expect(() => v.days.add(_d(10, 21)), throwsUnsupportedError);
      expect(v, AuraDatePickerValue(start: _d(10, 12), end: _d(10, 16), days: <DateTime>{_d(10, 20)}));
      expect(AuraDatePickerValue.empty.isEmpty, isTrue);
      expect(AuraDatePickerValue(), AuraDatePickerValue.empty);
      expect(v.isEmpty, isFalse);
    });
  });

  group('AuraDateSelectionPolicy', () {
    AuraDateSelectionPolicy policy(
      AuraDatePickerMode mode, {
      AuraDatePickerValue? value,
      List<AuraDatePickerBlackout> blackouts = const <AuraDatePickerBlackout>[],
    }) => AuraDateSelectionPolicy(
      mode: mode,
      value: value ?? AuraDatePickerValue.empty,
      minDate: DateTime(2026, 10, 8, 15),
      maxDate: DateTime(2026, 11, 30, 1),
      blackouts: blackouts,
    );

    AuraDatePickerValue range(int? start, [int? end]) => AuraDatePickerValue(
      start: start == null ? null : _d(10, start),
      end: end == null ? null : _d(10, end),
    );

    test('the window compares calendar days', () {
      final AuraDateSelectionPolicy p = policy(AuraDatePickerMode.single);
      expect(p.isUnavailable(DateTime(2026, 10, 7, 23, 59)), isTrue);
      expect(p.isUnavailable(DateTime(2026, 10, 8)), isFalse);
      expect(p.isUnavailable(DateTime(2026, 11, 30, 23)), isFalse);
      expect(p.isUnavailable(DateTime(2026, 12, 1)), isTrue);
    });

    test('visuals: dead before blackout before membership', () {
      final AuraDateSelectionPolicy p = policy(
        AuraDatePickerMode.range,
        value: AuraDatePickerValue(start: _d(10, 5), end: _d(10, 28)),
        blackouts: _inventoryWeek,
      );
      expect(p.visualFor(_d(10, 5)), AuraDateSelectionVisual.unavailable);
      expect(p.visualFor(_d(10, 26)), AuraDateSelectionVisual.blackout);
      expect(p.visualFor(_d(10, 28)), AuraDateSelectionVisual.blackout);
      expect(p.visualFor(_d(10, 12)), AuraDateSelectionVisual.rangeSpan);
      expect(p.blackoutFor(DateTime(2026, 10, 27, 12))?.label, 'Blackout · Inventory week');
      expect(p.blackoutFor(_d(10, 25)), isNull);
    });

    test('range visuals: start, end, span; a lone or one-day endpoint is picked', () {
      AuraDateSelectionVisual at(AuraDatePickerValue v, int day) =>
          policy(AuraDatePickerMode.range, value: v).visualFor(_d(10, day));
      expect(at(range(12, 16), 12), AuraDateSelectionVisual.rangeStart);
      expect(at(range(12, 16), 14), AuraDateSelectionVisual.rangeSpan);
      expect(at(range(12, 16), 16), AuraDateSelectionVisual.rangeEnd);
      expect(at(range(12, 16), 17), AuraDateSelectionVisual.plain);
      expect(at(range(12), 12), AuraDateSelectionVisual.selected);
      expect(at(range(12, 12), 12), AuraDateSelectionVisual.selected);
    });

    test('single: pick, move, withdraw', () {
      AuraDatePickerValue tap(AuraDatePickerValue v, int day) =>
          policy(AuraDatePickerMode.single, value: v).select(_d(10, day)).value;
      expect(tap(AuraDatePickerValue.empty, 12), range(12));
      expect(tap(range(12), 14), range(14));
      expect(tap(range(12), 12), AuraDatePickerValue.empty);
      expect(
        policy(AuraDatePickerMode.single, value: range(12)).visualFor(_d(10, 12)),
        AuraDateSelectionVisual.selected,
      );
    });

    test('multi: toggles each day', () {
      final AuraDateSelectionPolicy p = policy(
        AuraDatePickerMode.multi,
        value: AuraDatePickerValue(days: <DateTime>{_d(10, 12)}),
      );
      expect(p.select(_d(10, 14)).value.days, <DateTime>{_d(10, 12), _d(10, 14)});
      expect(p.select(_d(10, 12)).value.days, isEmpty);
      expect(p.visualFor(_d(10, 12)), AuraDateSelectionVisual.selected);
    });

    test('range reducer, rule by rule', () {
      AuraDateSelectionResult tap(AuraDatePickerValue v, int day) =>
          policy(AuraDatePickerMode.range, value: v, blackouts: _inventoryWeek).select(_d(10, day));
      expect(tap(range(12), 12).value, range(12, 12), reason: '1. the lone start again: one day');
      expect(
        tap(range(12, 12), 12).value,
        AuraDatePickerValue.empty,
        reason: '2. the one-day range again: none',
      );
      expect(tap(range(12, 16), 12).value, range(16), reason: '3. the start withdrawn, the end starts');
      expect(tap(range(12, 16), 16).value, range(12), reason: '4. the end withdrawn');
      expect(tap(AuraDatePickerValue.empty, 14).value, range(14), reason: '5. a first start');
      expect(tap(range(12, 16), 20).value, range(20), reason: '5. a whole range starts over');
      expect(tap(range(14), 12).value, range(12), reason: '6. the start moves earlier');
      expect(tap(range(12), 16).value, range(12, 16), reason: '7. the end');
    });

    test('a range may not cross a blackout', () {
      final AuraDateSelectionResult r = policy(
        AuraDatePickerMode.range,
        value: range(22),
        blackouts: _inventoryWeek,
      ).select(_d(11, 2));
      expect(r.accepted, isFalse);
      expect(r.rejection, AuraDateSelectionRejection.rangeCrossesBlackout);
      expect(r.blockingBlackout!.date, _d(10, 26), reason: 'the first blackout on the way');
      expect(r.value, range(22), reason: 'unchanged');
    });

    test('refusals: off, outside the window, a blackout', () {
      final AuraDateSelectionPolicy p = policy(
        AuraDatePickerMode.range,
        value: range(12),
        blackouts: _inventoryWeek,
      );
      expect(p.select(_d(10, 14), enabled: false).rejection, AuraDateSelectionRejection.disabled);
      expect(p.select(_d(10, 2)).rejection, AuraDateSelectionRejection.unavailable);
      final AuraDateSelectionResult barred = p.select(_d(10, 27));
      expect(barred.rejection, AuraDateSelectionRejection.blackout);
      expect(barred.blockingBlackout!.date, _d(10, 27));
      expect(barred.value, range(12));
      expect(p.select(_d(10, 14)).accepted, isTrue);
    });

    test('calendar-day arithmetic', () {
      // Across a daylight-saving change, a month and a year: always the next date, at midnight.
      expect(AuraDateSelectionPolicy.shiftCalendarDate(DateTime(2026, 3, 8), 1), DateTime(2026, 3, 9));
      expect(AuraDateSelectionPolicy.shiftCalendarDate(DateTime(2026, 11, 1), 1), DateTime(2026, 11, 2));
      expect(AuraDateSelectionPolicy.shiftCalendarDate(DateTime(2026, 10, 31), 1), DateTime(2026, 11, 1));
      expect(AuraDateSelectionPolicy.shiftCalendarDate(DateTime(2027, 1, 1), -1), DateTime(2026, 12, 31));
      expect(AuraDateSelectionPolicy.shiftCalendarDate(DateTime(2026, 10, 1), -7), DateTime(2026, 9, 24));
      // Thursday 1 October 2026.
      expect(AuraDateSelectionPolicy.startOfWeek(_d(10, 1), DateTime.sunday), DateTime(2026, 9, 27));
      expect(AuraDateSelectionPolicy.startOfWeek(_d(10, 1), DateTime.monday), DateTime(2026, 9, 28));
      expect(AuraDateSelectionPolicy.startOfWeek(_d(10, 1), DateTime.thursday), _d(10, 1));
      expect(AuraDateSelectionPolicy.sameDay(DateTime(2026, 10, 1, 23), _d(10, 1)), isTrue);
      expect(AuraDateSelectionPolicy.sameDay(null, _d(10, 1)), isFalse);
    });
  });
}
