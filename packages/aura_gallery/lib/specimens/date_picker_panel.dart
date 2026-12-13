import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The panel in the scrolling area a host gives it, outlined so its edges show: a range, one
/// day, several days, and a whole year built as it scrolls. Every one is live: a tap picks, and
/// the arrow keys move between days. `data-state` of `disabled` turns the days off.
final Specimen specimen = Specimen(
  id: 'date-picker-panel',
  variants: const <String>['range', 'one-day', 'several-days', 'a-year'],
  labels: const <String, String>{'one-day': 'One day'},
  captions: const <String, String>{
    'range': 'Pick the first and last day.',
    'one-day': 'Pick a single day.',
    'several-days': 'Pick days that are apart.',
    'a-year': 'A whole year to scroll through.',
  },
  states: const <SpecimenState>[(id: 'disabled', label: 'Disabled')],
  // Back to front: the weekdays, each month and its days, then the notes under them.
  parts: const <SpecimenPart>[
    (id: 'weekday-band', label: 'Weekdays'),
    (id: 'month-block', label: 'Month'),
    (id: 'month-heading', label: 'Month name'),
    (id: 'divider', label: 'Divider'),
    (id: 'range-band', label: 'Band'),
    (id: 'day-cell', label: 'Day'),
    (id: 'shape', label: 'Circle'),
    (id: 'number', label: 'Number'),
    (id: 'tail', label: 'Notes'),
    (id: 'voice-line', label: 'Note'),
    (id: 'fact-row', label: 'Fact'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'cell-height', label: 'Day', part: 'day-cell'),
    SpecimenMeasure.width(id: 'circle', label: 'Circle', part: 'shape'),
    SpecimenMeasure.height(id: 'band-height', label: 'Band', part: 'range-band'),
    SpecimenMeasure.gap(
      id: 'weekday-gap',
      label: 'Gap',
      from: 'weekday-band',
      to: 'month-heading',
      axis: Axis.vertical,
      token: 'spacing.s3',
    ),
    SpecimenMeasure.gap(
      id: 'heading-gap',
      label: 'Gap',
      from: 'month-heading',
      to: 'day-cell',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.inset(
      id: 'side',
      label: 'Side padding',
      part: 'month-heading',
      within: 'month-block',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    SpecimenMeasure.inset(
      id: 'notes-top',
      label: 'Top padding',
      part: 'voice-line',
      within: 'tail',
      edge: MeasureEdge.top,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.gap(
      id: 'fact-gap',
      label: 'Gap',
      from: 'voice-line',
      to: 'fact-row',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _Scene(
    key: ValueKey<String>('${args.variant}/${args.state}'),
    setup: switch (args.variant) {
      'one-day' => _backAtWork,
      'several-days' => _courseDays,
      'a-year' => _nextReview,
      _ => _timeOff,
    },
    enabled: args.state != 'disabled',
  ),
);

/// The host's scrolling area: a phone's width, a fixed height, so the panel never stretches.
const Size _areaSize = Size(390, 600);

// ---------------------------------------------------------------------------------------------
// The host: a time-off form, written in US English. Every date is fixed, today included.

const Locale _en = Locale('en', 'US');

/// The day the specimen calls today.
final DateTime _today = DateTime(2026, 10, 1);

const List<String> _monthNames = <String>[
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const List<String> _sundayFirst = <String>['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const List<String> _mondayFirst = <String>['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/// [count] months from [year] and [month], with their headings.
List<AuraDatePickerMonth> _months(int year, int month, int count) => <AuraDatePickerMonth>[
  for (int i = 0; i < count; i++)
    AuraDatePickerMonth(
      month: DateTime(year, month + i),
      label: '${_monthNames[DateTime(year, month + i).month - 1]} ${DateTime(year, month + i).year}',
    ),
];

String _short(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _full(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

String _days(int n) => n == 1 ? '1 day' : '$n days';

/// What the host's own title and button would say; the panel shows none of it.
AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue v) {
  final DateTime? start = v.start, end = v.end;
  return switch (mode) {
    AuraDatePickerMode.range when start == null => const AuraDatePickerCopy(
      footerLabel: 'Use dates',
      complete: false,
      selectionStatus: 'Choose a start date',
    ),
    AuraDatePickerMode.range when end == null => AuraDatePickerCopy(
      footerLabel: '${_short(start!)} –',
      complete: false,
      selectionStatus: 'Choose an end date',
    ),
    AuraDatePickerMode.range => AuraDatePickerCopy(
      footerLabel: AuraDateRangeFormat.compactVisible(start!, end!, locale: _en, includeYearWithinSameYear: false),
      complete: true,
    ),
    AuraDatePickerMode.single => AuraDatePickerCopy(
      footerLabel: start == null ? 'Use date' : _short(start),
      complete: start != null,
    ),
    AuraDatePickerMode.multi => AuraDatePickerCopy(
      footerLabel: v.days.isEmpty ? 'Use dates' : _days(v.days.length),
      complete: v.days.isNotEmpty,
    ),
  };
}

/// Weekdays from [a] to [b], both counted.
int _workdays(DateTime a, DateTime b) {
  int n = 0;
  for (DateTime d = a; !d.isAfter(b); d = AuraDateSelectionPolicy.shiftCalendarDate(d, 1)) {
    if (d.weekday <= DateTime.friday) n++;
  }
  return n;
}

/// Days of leave left before this request.
const int _balance = 4;

AuraDatePickerFact? _balanceAfter(AuraDatePickerValue v) {
  final DateTime? start = v.start;
  if (start == null) return null;
  final int left = _balance - _workdays(start, v.end ?? start);
  return AuraDatePickerFact(
    term: 'Balance after',
    // A true minus sign, as counts are written.
    value: left < 0 ? '−${_days(-left)}' : _days(left),
    isNegative: left < 0,
  );
}

/// One question and its rules.
class _Setup {
  const _Setup({
    required this.mode,
    required this.months,
    required this.initial,
    this.weekdays = _sundayFirst,
    this.firstDayOfWeek = DateTime.sunday,
    this.minDate,
    this.maxDate,
    this.blackouts = const <AuraDatePickerBlackout>[],
    this.voice,
    this.fact,
    this.asSliver = false,
  });

  final AuraDatePickerMode mode;
  final List<AuraDatePickerMonth> months;
  final AuraDatePickerValue initial;
  final List<String> weekdays;
  final int firstDayOfWeek;
  final DateTime? minDate;
  final DateTime? maxDate;
  final List<AuraDatePickerBlackout> blackouts;
  final String? voice;
  final AuraDatePickerFactBuilder? fact;
  final bool asSliver;

  AuraDatePickerPanel panel({
    required AuraDatePickerValue value,
    required ValueChanged<AuraDatePickerValue> onChanged,
    required bool enabled,
  }) => AuraDatePickerPanel(
    mode: mode,
    value: value,
    onChanged: onChanged,
    months: months,
    weekdayLabels: weekdays,
    firstDayOfWeek: firstDayOfWeek,
    dayLabel: _short,
    dayAccessibilityLabel: _full,
    copyBuilder: _copy,
    rangeCrossesBlackoutPrefix: 'Your dates cross',
    unavailableSemanticLabel: 'Unavailable',
    blackoutSemanticLabel: 'Blocked',
    selectedSemanticLabel: 'Selected',
    rangeStartSemanticLabel: 'Start date',
    rangeEndSemanticLabel: 'End date',
    rangeSpanSemanticLabel: 'In range',
    todaySemanticLabel: 'Today',
    minDate: minDate,
    maxDate: maxDate,
    blackouts: blackouts,
    voiceIdleText: voice,
    derivedFact: fact,
    today: _today,
    enabled: enabled,
    asSliver: asSliver,
  );
}

final _Setup _timeOff = _Setup(
  mode: AuraDatePickerMode.range,
  months: _months(2026, 10, 2),
  initial: AuraDatePickerValue(start: DateTime(2026, 10, 12), end: DateTime(2026, 10, 16)),
  minDate: DateTime(2026, 10, 8),
  maxDate: DateTime(2026, 11, 30),
  blackouts: <AuraDatePickerBlackout>[
    for (int day = 26; day <= 30; day++)
      AuraDatePickerBlackout(date: DateTime(2026, 10, day), label: 'Blackout · Inventory week'),
  ],
  voice: 'Requires 7 days notice. Open through Nov 30.',
  fact: _balanceAfter,
);

final _Setup _backAtWork = _Setup(
  mode: AuraDatePickerMode.single,
  months: _months(2026, 10, 2),
  initial: AuraDatePickerValue(start: DateTime(2026, 10, 22)),
  weekdays: _mondayFirst,
  firstDayOfWeek: DateTime.monday,
  minDate: _today,
  maxDate: DateTime(2026, 11, 30),
);

final _Setup _courseDays = _Setup(
  mode: AuraDatePickerMode.multi,
  months: _months(2026, 10, 2),
  initial: AuraDatePickerValue(
    days: <DateTime>{DateTime(2026, 10, 6), DateTime(2026, 10, 7), DateTime(2026, 10, 13), DateTime(2026, 10, 20)},
  ),
  weekdays: _mondayFirst,
  firstDayOfWeek: DateTime.monday,
  minDate: DateTime(2026, 10, 5),
  blackouts: <AuraDatePickerBlackout>[
    AuraDatePickerBlackout(date: DateTime(2026, 10, 16), label: 'Closed · Site visit'),
  ],
  voice: 'Pick each day you will attend.',
);

final _Setup _nextReview = _Setup(
  mode: AuraDatePickerMode.single,
  months: _months(2026, 10, 12),
  initial: AuraDatePickerValue.empty,
  minDate: _today,
  asSliver: true,
);

// ---------------------------------------------------------------------------------------------
// The scene: the host's scrolling area, holding the selection the panel reports.

class _Scene extends StatefulWidget {
  const _Scene({super.key, required this.setup, required this.enabled});

  final _Setup setup;
  final bool enabled;

  @override
  State<_Scene> createState() => _SceneState();
}

class _SceneState extends State<_Scene> {
  late AuraDatePickerValue _value = widget.setup.initial;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraDatePickerPanel panel = widget.setup.panel(
      value: _value,
      onChanged: (AuraDatePickerValue v) => setState(() => _value = v),
      enabled: widget.enabled,
    );
    return SizedBox.fromSize(
      size: _areaSize,
      child: DecoratedBox(
        // Over the days, so a day scrolled to the edge never covers the line.
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(border: Border.all(color: aura.colors.hairlines.line)),
        child: ClipRect(
          child: CustomScrollView(
            slivers: <Widget>[
              SliverPadding(
                padding: EdgeInsets.symmetric(vertical: aura.spacing.s3),
                sliver: panel.asSliver ? panel : SliverToBoxAdapter(child: panel),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
