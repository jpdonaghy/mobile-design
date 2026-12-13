import 'dart:ui' show PointerDeviceKind;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The week strip as a phone holds it: a short trip at the end of the week, a range that runs on
/// past it, one day, and nothing picked yet. Every one is live: a tap picks a day, and the
/// arrows or a swipe change the week. `data-state` of `disabled` turns it off.
final Specimen specimen = Specimen(
  id: 'week-picker',
  variants: const <String>['range', 'across-weeks', 'one-day', 'nothing-picked'],
  labels: const <String, String>{'one-day': 'One day'},
  captions: const <String, String>{
    'range': 'Pick a first and last day.',
    'across-weeks': 'A range that runs on past the week.',
    'one-day': 'Pick a single day.',
    'nothing-picked': 'Before the first tap.',
  },
  states: const <SpecimenState>[
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the top row, then each page's band behind its columns, then the summary.
  parts: const <SpecimenPart>[
    (id: 'navigation-row', label: 'Top row'),
    (id: 'previous-button', label: 'Back'),
    (id: 'week-label', label: 'Week'),
    (id: 'next-button', label: 'Next'),
    (id: 'week-pager', label: 'Pages'),
    (id: 'range-band', label: 'Band'),
    (id: 'range-continuation-tab', label: 'Band tab'),
    (id: 'column', label: 'Column'),
    (id: 'weekday-label', label: 'Weekday'),
    (id: 'day-action', label: 'Day'),
    (id: 'circle', label: 'Circle'),
    (id: 'day-number', label: 'Number'),
    (id: 'today-bar', label: 'Today'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'summary-row', label: 'Summary row'),
    (id: 'summary-text', label: 'Summary'),
    (id: 'clear', label: 'Clear'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'tap-area',
      label: 'Tap area',
      part: 'previous-button',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.gap(
      id: 'top-gap',
      label: 'Gap',
      from: 'navigation-row',
      to: 'week-pager',
      axis: Axis.vertical,
      token: 'spacing.s3',
    ),
    SpecimenMeasure.height(id: 'pager-height', label: 'Pages', part: 'week-pager'),
    SpecimenMeasure.inset(
      id: 'page-padding',
      label: 'Side padding',
      part: 'column',
      within: 'week-pager',
      edge: MeasureEdge.start,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.gap(
      id: 'weekday-gap',
      label: 'Gap',
      from: 'weekday-label',
      to: 'day-action',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.height(
      id: 'day-height',
      label: 'Day',
      part: 'day-action',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.width(
      id: 'circle',
      label: 'Circle',
      part: 'circle',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.height(id: 'band', label: 'Band', part: 'range-band'),
    SpecimenMeasure.width(id: 'tab', label: 'Band tab', part: 'range-continuation-tab', token: 'spacing.s2'),
    SpecimenMeasure.width(id: 'today-width', label: 'Today', part: 'today-bar', token: 'spacing.s5'),
    SpecimenMeasure.inset(
      id: 'today-lift',
      label: 'Today',
      part: 'today-bar',
      within: 'circle',
      edge: MeasureEdge.bottom,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.gap(
      id: 'summary-gap',
      label: 'Gap',
      from: 'week-pager',
      to: 'summary-row',
      axis: Axis.vertical,
      token: 'spacing.s3',
    ),
    SpecimenMeasure.gap(
      id: 'clear-gap',
      label: 'Gap',
      from: 'summary-text',
      to: 'clear',
      axis: Axis.horizontal,
      token: 'spacing.s3',
      variants: <String>['range', 'across-weeks'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _Live(
    key: ValueKey<String>('${args.variant}/${args.state}'),
    setup: _setups[args.variant] ?? _setups['range']!,
    enabled: args.state != 'disabled',
  ),
);

/// A phone's width: the strip fills what it is given.
const double _width = 360;

// ---------------------------------------------------------------------------------------------
// The host: planning time away, written in US English. Every date is fixed, today included.

const Locale _en = Locale('en', 'US');

DateTime _d(int month, int day) => DateTime(2026, month, day);

/// Wednesday 14 October 2026.
final DateTime _today = _d(10, 14);

const List<String> _sundayFirst = <String>['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const List<String> _mondayFirst = <String>['M', 'T', 'W', 'T', 'F', 'S', 'S'];

String _short(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _full(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

/// "Oct 11 – 17"; the month and year only where the week crosses them.
String _weekLabel(DateTime start) => AuraDateRangeFormat.compactVisible(
  start,
  AuraDateSelectionPolicy.shiftCalendarDate(start, DateTime.daysPerWeek - 1),
  locale: _en,
  includeYearWithinSameYear: false,
);

String _summary(AuraDatePickerMode mode, AuraDatePickerValue v) {
  final DateTime? start = v.start, end = v.end;
  if (mode == AuraDatePickerMode.single) return start == null ? 'Select a date' : _short(start);
  if (start == null) return 'Select a date range';
  if (end == null) return 'Select an end date';
  return AuraDateRangeFormat.compactVisible(start, end, locale: _en, includeYearWithinSameYear: false);
}

/// One variant's question and rules, and where it starts.
class _Setup {
  const _Setup({
    required this.mode,
    required this.value,
    this.weekdays = _sundayFirst,
    this.firstDayOfWeek = DateTime.sunday,
    this.minDate,
    this.maxDate,
    this.blackouts = const <AuraDatePickerBlackout>[],
    this.clear = true,
    this.calendar = true,
  });

  final AuraDatePickerMode mode;
  final AuraDatePickerValue value;
  final List<String> weekdays;
  final int firstDayOfWeek;
  final DateTime? minDate;
  final DateTime? maxDate;
  final List<AuraDatePickerBlackout> blackouts;
  final bool clear;
  final bool calendar;
}

final Map<String, _Setup> _setups = <String, _Setup>{
  'range': _Setup(
    mode: AuraDatePickerMode.range,
    value: AuraDatePickerValue(start: _d(10, 15), end: _d(10, 17)),
  ),
  'across-weeks': _Setup(
    mode: AuraDatePickerMode.range,
    value: AuraDatePickerValue(start: _d(10, 13), end: _d(10, 20)),
    minDate: _d(10, 12),
    maxDate: _d(11, 30),
    blackouts: <AuraDatePickerBlackout>[AuraDatePickerBlackout(date: _d(10, 12), label: 'Office closed')],
  ),
  'one-day': _Setup(
    mode: AuraDatePickerMode.single,
    value: AuraDatePickerValue(start: _d(10, 16)),
    weekdays: _mondayFirst,
    firstDayOfWeek: DateTime.monday,
    clear: false,
    calendar: false,
  ),
  'nothing-picked': const _Setup(mode: AuraDatePickerMode.range, value: AuraDatePickerValue.empty),
};

/// The picker, holding its own choice and week as a page would.
class _Live extends StatefulWidget {
  const _Live({super.key, required this.setup, required this.enabled});

  final _Setup setup;
  final bool enabled;

  @override
  State<_Live> createState() => _LiveState();
}

class _LiveState extends State<_Live> {
  late AuraDatePickerValue _value = widget.setup.value;
  late DateTime _week = _today;

  @override
  Widget build(BuildContext context) {
    final _Setup s = widget.setup;
    return SizedBox(
      width: _width,
      // A mouse drags the pages too, as a finger would.
      child: ScrollConfiguration(
        behavior: ScrollConfiguration.of(context).copyWith(dragDevices: PointerDeviceKind.values.toSet()),
        child: AuraWeekPicker(
          mode: s.mode,
          value: _value,
          onChanged: (AuraDatePickerValue v) => setState(() => _value = v),
          visibleWeek: _week,
          onVisibleWeekChanged: (DateTime w) => setState(() => _week = w),
          weekdayLabels: s.weekdays,
          firstDayOfWeek: s.firstDayOfWeek,
          weekLabelBuilder: _weekLabel,
          dayLabel: _short,
          dayAccessibilityLabel: _full,
          selectionSummary: _summary(s.mode, _value),
          previousWeekSemanticLabel: 'Previous week',
          nextWeekSemanticLabel: 'Next week',
          rangeCrossesBlackoutPrefix: 'Your dates cross',
          unavailableSemanticLabel: 'Unavailable',
          blackoutSemanticLabel: 'Closed',
          selectedSemanticLabel: 'Selected',
          rangeStartSemanticLabel: 'Start of range',
          rangeEndSemanticLabel: 'End of range',
          rangeSpanSemanticLabel: 'In range',
          todaySemanticLabel: 'Today',
          clearSelectionLabel: s.clear ? 'Clear' : null,
          clearSelectionSemanticLabel: s.clear ? 'Clear selected dates' : null,
          openCalendarSemanticLabel: s.calendar ? 'Open full calendar' : null,
          // The stage has no room for the full calendar; the label still answers the hand.
          onOpenCalendar: s.calendar ? () {} : null,
          minDate: s.minDate,
          maxDate: s.maxDate,
          blackouts: s.blackouts,
          today: _today,
          enabled: widget.enabled,
        ),
      ),
    );
  }
}
