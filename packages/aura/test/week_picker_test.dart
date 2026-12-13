import 'package:aura/src/components/date_picker/date_picker_calendar.dart' show DatePickerDayWords;
import 'package:aura/src/components/week_picker/week_picker_policy.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

// ---------------------------------------------------------------------------------------------
// A host: a time-off planner, written in US English. Every date is passed in, today included;
// nothing reads the clock.

const Locale _en = Locale('en', 'US');

DateTime _d(int month, int day) => DateTime(2026, month, day);

/// Wednesday 14 October 2026; its Sunday-first week is Oct 11 to 17.
final DateTime _today = _d(10, 14);

String _day(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _spoken(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

String _weekLabel(DateTime start) => AuraDateRangeFormat.compactVisible(
  start,
  AuraDateSelectionPolicy.shiftCalendarDate(start, 6),
  locale: _en,
  includeYearWithinSameYear: false,
);

String _summary(AuraDatePickerMode mode, AuraDatePickerValue v) {
  final DateTime? start = v.start, end = v.end;
  if (mode == AuraDatePickerMode.single) return start == null ? 'Select a date' : _day(start);
  if (start == null) return 'Select a date range';
  if (end == null) return 'Select an end date';
  return AuraDateRangeFormat.compactVisible(start, end, locale: _en, includeYearWithinSameYear: false);
}

const List<String> _sundayFirst = <String>['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const List<String> _mondayFirst = <String>['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const DatePickerDayWords _words = DatePickerDayWords(
  unavailable: 'Unavailable',
  blackout: 'Closed',
  selected: 'Selected',
  rangeStart: 'Start of range',
  rangeEnd: 'End of range',
  rangeSpan: 'In range',
  today: 'Today',
);

final List<AuraDatePickerBlackout> _closed = <AuraDatePickerBlackout>[
  AuraDatePickerBlackout(date: _d(10, 12), label: 'Office closed'),
];

void _noValue(AuraDatePickerValue _) {}
void _noWeek(DateTime _) {}
AuraWeekPicker _picker({
  AuraDatePickerMode mode = AuraDatePickerMode.range,
  AuraDatePickerValue? value,
  ValueChanged<AuraDatePickerValue> onChanged = _noValue,
  DateTime? visibleWeek,
  ValueChanged<DateTime> onVisibleWeekChanged = _noWeek,
  int firstDayOfWeek = DateTime.sunday,
  List<String> weekdays = _sundayFirst,
  DateTime? minDate,
  DateTime? maxDate,
  List<AuraDatePickerBlackout> blackouts = const <AuraDatePickerBlackout>[],
  bool clear = true,
  bool calendar = true,
  bool enabled = true,
  EdgeInsetsGeometry headerPadding = EdgeInsets.zero,
}) {
  final AuraDatePickerValue v = value ?? AuraDatePickerValue.empty;
  return AuraWeekPicker(
    mode: mode,
    value: v,
    onChanged: onChanged,
    visibleWeek: visibleWeek ?? _today,
    onVisibleWeekChanged: onVisibleWeekChanged,
    weekdayLabels: weekdays,
    firstDayOfWeek: firstDayOfWeek,
    weekLabelBuilder: _weekLabel,
    dayLabel: _day,
    dayAccessibilityLabel: _spoken,
    selectionSummary: _summary(mode, v),
    previousWeekSemanticLabel: 'Previous week',
    nextWeekSemanticLabel: 'Next week',
    rangeCrossesBlackoutPrefix: 'Your dates cross',
    unavailableSemanticLabel: _words.unavailable,
    blackoutSemanticLabel: _words.blackout,
    selectedSemanticLabel: _words.selected,
    rangeStartSemanticLabel: _words.rangeStart,
    rangeEndSemanticLabel: _words.rangeEnd,
    rangeSpanSemanticLabel: _words.rangeSpan,
    todaySemanticLabel: _words.today,
    clearSelectionLabel: clear ? 'Clear' : null,
    clearSelectionSemanticLabel: clear ? 'Clear selected dates' : null,
    openCalendarSemanticLabel: calendar ? 'Open full calendar' : null,
    onOpenCalendar: calendar ? noop : null,
    minDate: minDate,
    maxDate: maxDate,
    blackouts: blackouts,
    today: _today,
    enabled: enabled,
    headerPadding: headerPadding,
  );
}

/// The specimen's variants, in its order.
List<AuraWeekPicker> _variants({bool enabled = true}) => <AuraWeekPicker>[
  // A trip at the end of the week.
  _picker(value: AuraDatePickerValue(start: _d(10, 15), end: _d(10, 17)), enabled: enabled),
  // A range running on into next week, today inside it, a day before the window, a closed day.
  _picker(
    value: AuraDatePickerValue(start: _d(10, 13), end: _d(10, 20)),
    minDate: _d(10, 12),
    maxDate: _d(11, 30),
    blackouts: _closed,
    enabled: enabled,
  ),
  // One day, Monday first, with nothing beside the summary.
  _picker(
    mode: AuraDatePickerMode.single,
    value: AuraDatePickerValue(start: _d(10, 16)),
    firstDayOfWeek: DateTime.monday,
    weekdays: _mondayFirst,
    clear: false,
    calendar: false,
    enabled: enabled,
  ),
  // Nothing picked yet: Clear holds its place unseen.
  _picker(enabled: enabled),
];

/// The width the specimen stands the picker in: a phone's.
const double _width = 360;

Widget _sized(Widget picker, {double width = _width}) => SizedBox(width: width, child: picker);

/// Pumps [picker] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget picker, {
  double width = _width,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    _sized(picker, width: width),
    textScale: textScale,
    direction: direction,
    size: const Size(640, 640),
  );
}

/// A host that holds the selection and the week, as an app does, and keeps what it was told.
class _Host extends StatefulWidget {
  const _Host({required this.build});

  final AuraWeekPicker Function(
    AuraDatePickerValue value,
    ValueChanged<AuraDatePickerValue> onChanged,
    DateTime week,
    ValueChanged<DateTime> onWeek,
  )
  build;

  @override
  State<_Host> createState() => _HostState();
}

class _HostState extends State<_Host> {
  AuraDatePickerValue value = AuraDatePickerValue.empty;
  DateTime week = _today;
  final List<DateTime> weeks = <DateTime>[];
  final List<AuraDatePickerValue> values = <AuraDatePickerValue>[];

  void moveTo(DateTime to) => setState(() => week = to);

  @override
  Widget build(BuildContext context) => _sized(
    widget.build(
      value,
      (AuraDatePickerValue v) => setState(() {
        values.add(v);
        value = v;
      }),
      week,
      (DateTime w) => setState(() {
        weeks.add(w);
        week = w;
      }),
    ),
  );
}

Finder _arrow(String label) =>
    find.byWidgetPredicate((Widget w) => w is AuraTextButton && w.semanticsLabel == label);

String _live(WidgetTester tester) => tester
    .widget<Semantics>(
      find.byWidgetPredicate((Widget w) => w is Semantics && (w.properties.liveRegion ?? false)),
    )
    .properties
    .label!;

void main() {
  goldens('week-picker', () {
    Widget focused(Widget child) => AuraShownState(focused: true, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      <Widget>[for (final AuraWeekPicker p in _variants()) _sized(p)],
      <Widget>[for (final AuraWeekPicker p in _variants()) focused(_sized(p))],
      <Widget>[for (final AuraWeekPicker p in _variants(enabled: false)) _sized(p)],
    ];
    // One row per variant: at rest, focused, off.
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(1180, 900));

  group('sizes', () {
    testWidgets('rows, gaps and the pager: 48, 12, 74, 12', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _variants().first);
      final Rect nav = parts['navigation-row'], pager = parts['week-pager'], summary = parts['summary-row'];
      expect(nav.height, 48);
      expect(pager.top - nav.bottom, 12, reason: 'nav row to pager, s3');
      expect(pager.height, 74, reason: 'max(16, 20) + 4 + 48 + 2');
      expect(summary.top - pager.bottom, 12, reason: 'pager to summary, s3');
      expect(summary.height, 48, reason: 'Clear keeps its 48 tap area');
      final Rect whole = tester.getRect(find.byType(AuraWeekPicker));
      expect(whole.height, nav.height + 12 + pager.height + 12 + summary.height);
      expect(whole.width, _width);
      expect(parts['previous-button'].size, const Size(48, 48));
      expect(parts['next-button'].size, const Size(48, 48));
      expect(parts['next-button'].right, whole.right);
    });

    testWidgets('columns: inset 8, seven equal, weekday 20, gap 4, day 48, 2 below', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _variants().first);
      final Rect pager = parts['week-pager'], column = parts['column'];
      final Rect weekday = parts['weekday-label'], day = parts['day-action'], circle = parts['circle'];
      expect(column.left - pager.left, 8, reason: 'page padding s2');
      expect(column.width, closeTo((_width - 16) / 7, 0.01));
      expect(weekday.top, pager.top);
      expect(weekday.height, 20, reason: 'max(weekday line 16, s5)');
      expect(day.top - weekday.bottom, 4, reason: 's1');
      expect(day.height, 48);
      expect(pager.bottom - day.bottom, 2, reason: 's1 / 2');
      expect(circle.size, const Size(48, 48));
      expect((circle.center - day.center).distance, closeTo(0, 0.01));
    });

    testWidgets('the circle stays 48 in a column narrower than it', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _variants().first, width: 300);
      expect(parts['column'].width, lessThan(48));
      expect(parts['circle'].size, const Size(48, 48));
      expect(parts['circle'].center.dx, closeTo(parts['column'].center.dx, 0.01));
      expect(tester.takeException(), isNull);
    });

    testWidgets('band: 44 high, 2 in from the day, endpoint to endpoint centre', (WidgetTester tester) async {
      // Thursday to Saturday: from Thursday's centre to Saturday's.
      final AuraPartRegistry parts = await _pump(tester, _variants().first);
      final Rect pager = parts['week-pager'], day = parts['day-action'], band = parts['range-band'];
      final double col = (_width - 16) / 7, start = pager.left + 8;
      expect(band.height, 44, reason: '48 - s1');
      expect(band.top - day.top, 2);
      expect(band.left, closeTo(start + col * 4.5, 0.01), reason: 'the start fills its end half');
      expect(band.right, closeTo(start + col * 6.5, 0.01), reason: 'the end fills its start half');
      expect(parts.rectOf('range-continuation-tab'), isNull, reason: 'the range ends with the week');
    });

    testWidgets('a range past the week: band to the column edge and a tab 8 wide into the inset', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _variants()[1]);
      final Rect pager = parts['week-pager'], day = parts['day-action'];
      final Rect band = parts['range-band'], tab = parts['range-continuation-tab'];
      expect(band.right, closeTo(pager.right - 8, 0.01), reason: 'Saturday is in range all the way');
      expect(tab.size, const Size(8, 44));
      expect(tab.left, closeTo(pager.right - 8, 0.01));
      expect(tab.right, closeTo(pager.right, 0.01));
      expect(tab.top - day.top, 2);
    });

    testWidgets('right to left: columns from the right, the tab at the left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _variants()[1], direction: TextDirection.rtl);
      final Rect pager = parts['week-pager'], column = parts['column'], tab = parts['range-continuation-tab'];
      expect(pager.right - column.right, closeTo(8, 0.01), reason: 'the first day sits at the start, on the right');
      expect(tab.left, closeTo(pager.left, 0.01));
      expect(tab.width, 8);
    });

    testWidgets('today bar: 20 x 2, centred, 4 above the circle\'s bottom', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _variants().first);
      final Rect pager = parts['week-pager'], day = parts['day-action'], bar = parts['today-bar'];
      final double col = (_width - 16) / 7;
      expect(bar.size, const Size(20, 2));
      // Wednesday is the fourth column.
      expect(bar.center.dx, closeTo(pager.left + 8 + col * 3.5, 0.01));
      expect(day.bottom - bar.bottom, 4, reason: 's1 above the bottom of the 48 circle');
    });

    testWidgets('summary to Clear 12; headerPadding insets only that row', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        _picker(
          value: AuraDatePickerValue(start: _d(10, 15)),
          headerPadding: const EdgeInsetsDirectional.symmetric(horizontal: 20),
        ),
      );
      final Rect whole = tester.getRect(find.byType(AuraWeekPicker));
      expect(parts['clear'].left - parts['summary-text'].right, 12, reason: 's3');
      expect(parts['summary-row'].left - whole.left, 20);
      expect(whole.right - parts['summary-row'].right, 20);
      expect(parts['navigation-row'].width, _width);
      expect(parts['week-pager'].width, _width);
      expect(parts['summary-text'].height, 20, reason: 'one line of bodySmall');
    });

    testWidgets('at 200% text: the pager grows, the summary takes two lines, Clear goes under', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        _picker(value: AuraDatePickerValue(start: _d(10, 15), end: _d(10, 17))),
        textScale: 2,
      );
      expect(parts['week-pager'].height, 32 + 4 + 48 + 2, reason: 'the weekday line, 32, over s5');
      final Rect summary = parts['summary-text'], clear = parts['clear'];
      expect(summary.height, 80, reason: 'two lines of 40');
      expect(clear.top, summary.bottom);
      expect(clear.right, parts['summary-row'].right, reason: 'end-aligned');
      expect(tester.takeException(), isNull);
    });
  });

  group('the window and its pages', () {
    test('a week starts on the first day of the week, whatever the time of day', () {
      final WeekPickerWindow sunday = WeekPickerWindow(firstDayOfWeek: DateTime.sunday);
      final WeekPickerWindow monday = WeekPickerWindow(firstDayOfWeek: DateTime.monday);
      expect(sunday.weekOf(DateTime(2026, 10, 14, 23, 30)), _d(10, 11));
      expect(sunday.weekOf(_d(10, 11)), _d(10, 11));
      expect(monday.weekOf(_d(10, 11)), _d(10, 5));
      expect(monday.weekOf(_d(10, 14)), _d(10, 12));
      expect(sunday.daysOf(_d(10, 11)).last, _d(10, 17));
    });

    test('unbounded: 200001 pages anchored in the middle', () {
      final WeekPickerPages pages = WeekPickerPages(WeekPickerWindow(firstDayOfWeek: DateTime.sunday), _today);
      expect(pages.count, 200001);
      expect(pages.anchorIndex, 100000);
      expect(pages.anchor, _d(10, 11));
      expect(pages.weekAt(pages.anchorIndex + 1), _d(10, 18));
      expect(pages.indexOf(_d(10, 4)), pages.anchorIndex - 1);
    });

    test('limits stop the pages at the weeks holding them, and clamp the week shown', () {
      final WeekPickerWindow window = WeekPickerWindow(
        firstDayOfWeek: DateTime.sunday,
        minDate: _d(10, 12),
        maxDate: _d(11, 3),
      );
      expect(window.firstWeek, _d(10, 11));
      expect(window.lastWeek, _d(11, 1));
      expect(window.clamp(_d(9, 1)), _d(10, 11));
      expect(window.clamp(_d(12, 25)), _d(11, 1));
      final WeekPickerPages pages = WeekPickerPages(window, _d(10, 21));
      expect(pages.anchor, _d(10, 18));
      expect(pages.anchorIndex, 1);
      expect(pages.count, 4);
      expect(pages.weekAt(0), _d(10, 11));
      expect(pages.weekAt(3), _d(11, 1));
      expect(pages.contains(4), isFalse);

      final WeekPickerPages onlyMin = WeekPickerPages(
        WeekPickerWindow(firstDayOfWeek: DateTime.sunday, minDate: _d(10, 1)),
        _today,
      );
      expect(onlyMin.anchorIndex, 2);
      expect(onlyMin.count, 2 + weekPickerReach + 1);
    });

    test('the arrows stop at the window\'s weeks', () {
      final WeekPickerWindow window = WeekPickerWindow(
        firstDayOfWeek: DateTime.sunday,
        minDate: _d(10, 12),
        maxDate: _d(10, 30),
      );
      expect(window.previous(_d(10, 14)), isNull);
      expect(window.next(_d(10, 14)), _d(10, 18));
      expect(window.next(_d(10, 25)), isNull);
      expect(window.previous(_d(10, 25)), _d(10, 18));
      final WeekPickerWindow open = WeekPickerWindow(firstDayOfWeek: DateTime.sunday);
      expect(open.previous(_d(10, 14)), _d(10, 4));
    });

    test('weeks are counted in calendar days, across a change of clock', () {
      // Clocks in many places change in March and November.
      expect(WeekPickerWindow.weeksBetween(DateTime(2026, 3, 1), DateTime(2026, 3, 15)), 2);
      expect(WeekPickerWindow.weeksBetween(DateTime(2026, 11, 8), DateTime(2026, 10, 25)), -2);
      final WeekPickerPages pages = WeekPickerPages(
        WeekPickerWindow(firstDayOfWeek: DateTime.sunday),
        DateTime(2026, 3, 1),
      );
      expect(pages.weekAt(pages.anchorIndex + 2), DateTime(2026, 3, 15));
    });

    test('a maximum before the minimum leaves one week', () {
      final WeekPickerWindow window = WeekPickerWindow(
        firstDayOfWeek: DateTime.sunday,
        minDate: _d(10, 20),
        maxDate: _d(10, 2),
      );
      expect(WeekPickerPages(window, _today).count, 1);
    });
  });

  group('keys', () {
    final AuraDateSelectionPolicy policy = AuraDateSelectionPolicy(
      mode: AuraDatePickerMode.single,
      value: AuraDatePickerValue.empty,
      minDate: _d(10, 12),
      maxDate: _d(10, 30),
    );

    test('left and right follow the eye; up and down are a week', () {
      expect(weekPickerKeyDelta(LogicalKeyboardKey.arrowRight, TextDirection.ltr), 1);
      expect(weekPickerKeyDelta(LogicalKeyboardKey.arrowLeft, TextDirection.ltr), -1);
      expect(weekPickerKeyDelta(LogicalKeyboardKey.arrowRight, TextDirection.rtl), -1);
      expect(weekPickerKeyDelta(LogicalKeyboardKey.arrowLeft, TextDirection.rtl), 1);
      expect(weekPickerKeyDelta(LogicalKeyboardKey.arrowUp, TextDirection.ltr), -7);
      expect(weekPickerKeyDelta(LogicalKeyboardKey.arrowDown, TextDirection.rtl), 7);
      expect(weekPickerKeyDelta(LogicalKeyboardKey.keyA, TextDirection.ltr), 0);
    });

    test('a day past the window stops the key', () {
      expect(weekPickerKeyTarget(_d(10, 17), 1, policy), _d(10, 18));
      expect(weekPickerKeyTarget(_d(10, 14), 7, policy), _d(10, 21));
      expect(weekPickerKeyTarget(_d(10, 12), -1, policy), isNull);
      expect(weekPickerKeyTarget(_d(10, 25), 7, policy), isNull);
      expect(weekPickerKeyTarget(_d(10, 14), 0, policy), isNull);
    });
  });

  group('taps', () {
    AuraDateSelectionPolicy range(AuraDatePickerValue value) => AuraDateSelectionPolicy(
      mode: AuraDatePickerMode.range,
      value: value,
      minDate: _d(10, 12),
      blackouts: <AuraDatePickerBlackout>[AuraDatePickerBlackout(date: _d(10, 16), label: 'Office closed')],
    );
    WeekPickerTap tap(AuraDateSelectionPolicy policy, DateTime day, {bool enabled = true}) => weekPickerTap(
      policy,
      day,
      enabled: enabled,
      dayLabel: _day,
      rangeCrossesBlackoutPrefix: 'Your dates cross',
    );

    test('a day starts a range, a later one ends it, the start again withdraws it', () {
      final WeekPickerTap first = tap(range(AuraDatePickerValue.empty), _d(10, 13));
      expect(first, WeekPickerTap(value: AuraDatePickerValue(start: _d(10, 13))));
      final WeekPickerTap second = tap(range(first.value!), _d(10, 15));
      expect(second.value, AuraDatePickerValue(start: _d(10, 13), end: _d(10, 15)));
      expect(tap(range(second.value!), _d(10, 13)).value, AuraDatePickerValue(start: _d(10, 15)));
    });

    test('one day: a tap picks it, the same tap withdraws it', () {
      AuraDateSelectionPolicy single(AuraDatePickerValue v) =>
          AuraDateSelectionPolicy(mode: AuraDatePickerMode.single, value: v);
      final AuraDatePickerValue picked = tap(single(AuraDatePickerValue.empty), _d(10, 14)).value!;
      expect(picked, AuraDatePickerValue(start: _d(10, 14)));
      expect(tap(single(picked), _d(10, 14)).value, AuraDatePickerValue.empty);
    });

    test('a blackout refuses in the host\'s words, and so does a range across one', () {
      expect(tap(range(AuraDatePickerValue.empty), _d(10, 16)), const WeekPickerTap(refusal: 'Oct 16 · Office closed'));
      expect(
        tap(range(AuraDatePickerValue(start: _d(10, 14))), _d(10, 20)),
        const WeekPickerTap(refusal: 'Your dates cross Oct 16 · Office closed'),
      );
    });

    test('a dead day and a picker that is off answer nothing', () {
      expect(tap(range(AuraDatePickerValue.empty), _d(10, 11)), const WeekPickerTap());
      expect(tap(range(AuraDatePickerValue.empty), _d(10, 13), enabled: false), const WeekPickerTap());
    });

    test('Clear only while on and something is chosen', () {
      expect(weekPickerCanClear(enabled: true, value: AuraDatePickerValue(start: _d(10, 13))), isTrue);
      expect(weekPickerCanClear(enabled: false, value: AuraDatePickerValue(start: _d(10, 13))), isFalse);
      expect(weekPickerCanClear(enabled: true, value: AuraDatePickerValue.empty), isFalse);
    });

    test('the live region: a refusal, else the announcement, else the summary', () {
      expect(weekPickerLiveText(refusal: 'No', announcement: 'Picked', summary: 'Oct 13'), 'No');
      expect(weekPickerLiveText(announcement: 'Picked', summary: 'Oct 13'), 'Picked');
      expect(weekPickerLiveText(summary: 'Oct 13'), 'Oct 13');
    });
  });

  group('the band', () {
    const AuraDateSelectionVisual p = AuraDateSelectionVisual.plain, s = AuraDateSelectionVisual.rangeStart;
    const AuraDateSelectionVisual m = AuraDateSelectionVisual.rangeSpan, e = AuraDateSelectionVisual.rangeEnd;

    test('runs in half columns, joined', () {
      expect(weekPickerBandRuns(<AuraDateSelectionVisual>[p, s, m, m, e, p, p]), <(int, int)>[(3, 9)]);
      expect(weekPickerBandRuns(<AuraDateSelectionVisual>[m, m, e, p, p, p, s]), <(int, int)>[(0, 5), (13, 14)]);
      expect(weekPickerBandRuns(<AuraDateSelectionVisual>[p, p, p, p, p, p, p]), isEmpty);
    });

    test('tabs only where a whole range runs on past the week', () {
      ({bool start, bool end}) tabs(AuraDatePickerValue v, {AuraDatePickerMode mode = AuraDatePickerMode.range}) =>
          weekPickerContinuation(mode, v, _d(10, 11));
      expect(tabs(AuraDatePickerValue(start: _d(10, 13), end: _d(10, 20))), (start: false, end: true));
      expect(tabs(AuraDatePickerValue(start: _d(10, 5), end: _d(10, 13))), (start: true, end: false));
      expect(tabs(AuraDatePickerValue(start: _d(10, 5), end: _d(10, 25))), (start: true, end: true));
      expect(tabs(AuraDatePickerValue(start: _d(10, 20), end: _d(10, 5))), (start: true, end: true));
      expect(tabs(AuraDatePickerValue(start: _d(10, 5), end: _d(10, 10))), (start: false, end: false));
      expect(tabs(AuraDatePickerValue(start: _d(10, 11), end: _d(10, 17))), (start: false, end: false));
      expect(tabs(AuraDatePickerValue(start: _d(10, 5))), (start: false, end: false));
      expect(
        tabs(AuraDatePickerValue(start: _d(10, 5)), mode: AuraDatePickerMode.single),
        (start: false, end: false),
      );
    });

    test('a day speaks its date, then its status words', () {
      expect(
        weekPickerDaySemantics(date: 'Wednesday', visual: AuraDateSelectionVisual.rangeSpan, words: _words, today: true),
        'Wednesday, In range, Today',
      );
      expect(
        weekPickerDaySemantics(
          date: 'Monday',
          visual: AuraDateSelectionVisual.blackout,
          words: _words,
          blackout: _closed.first,
        ),
        'Monday, Closed: Office closed',
      );
      expect(
        weekPickerDaySemantics(date: 'Sunday', visual: AuraDateSelectionVisual.unavailable, words: _words),
        'Sunday, Unavailable',
      );
    });
  });

  group('the picker, held by a host', () {
    testWidgets('the next arrow pages a week and says so; the first week has no previous', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, const _Host(build: _heldRange));
      final _HostState host = tester.state(find.byType(_Host));
      expect(find.text('Oct 11 – 17'), findsOneWidget);
      await tester.tap(_arrow('Previous week'));
      await tester.pumpAndSettle();
      expect(host.weeks, isEmpty);
      await tester.tap(_arrow('Next week'));
      await tester.pumpAndSettle();
      expect(host.weeks, <DateTime>[_d(10, 18)]);
      expect(find.text('Oct 18 – 24'), findsOneWidget);
    });

    testWidgets('the host moving the week recentres without a call back', (WidgetTester tester) async {
      await pumpAura(tester, const _Host(build: _heldRange));
      final _HostState host = tester.state(find.byType(_Host));
      host.moveTo(_d(11, 4));
      await tester.pumpAndSettle();
      expect(find.text('Nov 1 – 7'), findsOneWidget);
      expect(host.weeks, isEmpty);
    });

    testWidgets('a tap commits; a closed day speaks; Clear empties', (WidgetTester tester) async {
      await pumpAura(tester, const _Host(build: _heldRange));
      final _HostState host = tester.state(find.byType(_Host));
      await tester.tap(find.text('13'));
      await tester.pump();
      expect(host.values.last, AuraDatePickerValue(start: _d(10, 13)));
      expect(_live(tester), 'Select an end date');
      await tester.tap(find.text('12'));
      await tester.pump();
      expect(host.values, hasLength(1), reason: 'a closed day never selects');
      expect(_live(tester), 'Oct 12 · Office closed');
      await tester.tap(find.text('15'));
      await tester.pump();
      expect(host.values.last, AuraDatePickerValue(start: _d(10, 13), end: _d(10, 15)));
      expect(_live(tester), 'Oct 13 – 15', reason: 'an accepted tap clears the refusal');
      await tester.tap(find.text('Clear'));
      await tester.pump();
      expect(host.values.last, AuraDatePickerValue.empty);
    });

    testWidgets('an arrow key past the week\'s end pages there and focus follows', (WidgetTester tester) async {
      await pumpAura(tester, const _Host(build: _heldRange));
      final _HostState host = tester.state(find.byType(_Host));
      Focus.of(tester.element(find.text('17'))).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(host.weeks, <DateTime>[_d(10, 18)]);
      final BuildContext? focused = FocusManager.instance.primaryFocus?.context;
      expect(focused, isNotNull);
      expect(find.descendant(of: find.byElementPredicate((Element e) => e == focused), matching: find.text('18')), findsOneWidget);
      // Back past the window's first day: nothing.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(host.weeks, <DateTime>[_d(10, 18), _d(10, 11)]);
    });
  });
}

AuraWeekPicker _heldRange(
  AuraDatePickerValue value,
  ValueChanged<AuraDatePickerValue> onChanged,
  DateTime week,
  ValueChanged<DateTime> onWeek,
) => _picker(
  value: value,
  onChanged: onChanged,
  visibleWeek: week,
  onVisibleWeekChanged: onWeek,
  minDate: _d(10, 12),
  blackouts: _closed,
);
