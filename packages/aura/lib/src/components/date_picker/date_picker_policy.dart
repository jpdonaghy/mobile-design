// The date picker's shared types and its selection policy (date-picker.md, API: Enums and data
// classes; AuraDateSelectionPolicy). Pure logic: no widgets and no clock. The week picker and the
// date picker panel read the same rules from here.
import 'package:flutter/foundation.dart';

/// The answer's shape, chosen by the composer, never by the person (date-picker.md, API).
enum AuraDatePickerMode {
  /// One day, held in [AuraDatePickerValue.start].
  single,

  /// A first and a last day, held in [AuraDatePickerValue.start] and [AuraDatePickerValue.end].
  range,

  /// Separate days, held in [AuraDatePickerValue.days].
  multi,
}

/// A selection: a start, an end and a set of days, each a calendar date with no time of day
/// (date-picker.md, Value normalization).
@immutable
class AuraDatePickerValue {
  /// Strips the time from every date; [days] becomes an unmodifiable set.
  factory AuraDatePickerValue({DateTime? start, DateTime? end, Set<DateTime> days = const <DateTime>{}}) =>
      AuraDatePickerValue._(
        AuraDateSelectionPolicy.normalizeNullable(start),
        AuraDateSelectionPolicy.normalizeNullable(end),
        Set<DateTime>.unmodifiable(days.map(AuraDateSelectionPolicy.normalize)),
      );

  const AuraDatePickerValue._(this.start, this.end, this.days);

  /// Nothing chosen.
  static const AuraDatePickerValue empty = AuraDatePickerValue._(null, null, <DateTime>{});

  /// The one day of [AuraDatePickerMode.single], or a range's first day.
  final DateTime? start;

  /// A range's last day.
  final DateTime? end;

  /// The days of [AuraDatePickerMode.multi].
  final Set<DateTime> days;

  /// True when start, end and days are all empty.
  bool get isEmpty => start == null && end == null && days.isEmpty;

  @override
  bool operator ==(Object other) =>
      other is AuraDatePickerValue && other.start == start && other.end == end && setEquals(other.days, days);

  @override
  int get hashCode => Object.hash(start, end, Object.hashAllUnordered(days));

  @override
  String toString() => 'AuraDatePickerValue(start: $start, end: $end, days: $days)';
}

/// One month of the window, with its heading already written by the host (date-picker.md, API).
@immutable
class AuraDatePickerMonth {
  const AuraDatePickerMonth({required this.month, required this.label});

  /// Any date within the month.
  final DateTime month;

  /// The heading, drawn as written: "September 2026".
  final String label;

  @override
  bool operator ==(Object other) =>
      other is AuraDatePickerMonth &&
      other.month.year == month.year &&
      other.month.month == month.month &&
      other.label == label;

  @override
  int get hashCode => Object.hash(month.year, month.month, label);
}

/// A day inside the window that cannot be picked, and why (date-picker.md, API).
@immutable
class AuraDatePickerBlackout {
  const AuraDatePickerBlackout({required this.date, required this.label});

  final DateTime date;

  /// The reason, written by the host and spoken as written: "Blackout · Inventory week".
  final String label;

  @override
  bool operator ==(Object other) =>
      other is AuraDatePickerBlackout &&
      AuraDateSelectionPolicy.sameDay(other.date, date) &&
      other.label == label;

  @override
  int get hashCode => Object.hash(date.year, date.month, date.day, label);
}

/// One fact the selection leads to, shown above the commit button (date-picker.md, API).
@immutable
class AuraDatePickerFact {
  const AuraDatePickerFact({required this.term, required this.value, this.isNegative = false});

  final String term;
  final String value;

  /// Draws [value] in `negative.color`.
  final bool isNegative;

  @override
  bool operator ==(Object other) =>
      other is AuraDatePickerFact &&
      other.term == term &&
      other.value == value &&
      other.isNegative == isNegative;

  @override
  int get hashCode => Object.hash(term, value, isNegative);
}

/// The sheet's words for the current selection, written by the host on every change
/// (date-picker.md, API; Commit model).
@immutable
class AuraDatePickerCopy {
  const AuraDatePickerCopy({
    required this.footerLabel,
    required this.complete,
    this.footerSemanticLabel,
    this.selectionStatus,
    this.incompleteMessage,
    this.announcement,
  });

  /// The commit button's text, a short receipt: "Oct 12 –".
  final String footerLabel;

  /// Whether the selection can be committed.
  final bool complete;

  /// The commit button's spoken label; null speaks [footerLabel].
  final String? footerSemanticLabel;

  /// A visible line under the title: "Choose an end date".
  final String? selectionStatus;

  /// The toast when the commit button is tapped incomplete; null shows [footerLabel].
  final String? incompleteMessage;

  /// Spoken on each change; null speaks [selectionStatus], else [footerLabel].
  final String? announcement;

  @override
  bool operator ==(Object other) =>
      other is AuraDatePickerCopy &&
      other.footerLabel == footerLabel &&
      other.complete == complete &&
      other.footerSemanticLabel == footerSemanticLabel &&
      other.selectionStatus == selectionStatus &&
      other.incompleteMessage == incompleteMessage &&
      other.announcement == announcement;

  @override
  int get hashCode => Object.hash(
    footerLabel,
    complete,
    footerSemanticLabel,
    selectionStatus,
    incompleteMessage,
    announcement,
  );
}

/// Writes the sheet's words for a selection.
typedef AuraDatePickerCopyBuilder = AuraDatePickerCopy Function(
  AuraDatePickerMode mode,
  AuraDatePickerValue value,
);

/// Writes the fact a selection leads to; null hides the fact row.
typedef AuraDatePickerFactBuilder = AuraDatePickerFact? Function(AuraDatePickerValue value);

/// How one day is drawn (date-picker.md, Variants). `unavailable` is the grid's dead day and
/// `selected` its picked day.
enum AuraDateSelectionVisual { plain, unavailable, blackout, selected, rangeStart, rangeEnd, rangeSpan }

/// Why a tap changed nothing (date-picker.md, AuraDateSelectionPolicy).
enum AuraDateSelectionRejection {
  /// The control is off.
  disabled,

  /// The day is outside the policy window.
  unavailable,

  /// The day is a blackout.
  blackout,

  /// A range to this day would cross a blackout.
  rangeCrossesBlackout,
}

/// What a tap leads to: the new value, or the old one and why it stayed.
@immutable
class AuraDateSelectionResult {
  const AuraDateSelectionResult({required this.value, this.rejection, this.blockingBlackout});

  final AuraDatePickerValue value;

  /// Null when the tap was accepted.
  final AuraDateSelectionRejection? rejection;

  /// The blackout that refused it, for [AuraDateSelectionRejection.blackout] and
  /// [AuraDateSelectionRejection.rangeCrossesBlackout].
  final AuraDatePickerBlackout? blockingBlackout;

  bool get accepted => rejection == null;

  @override
  bool operator ==(Object other) =>
      other is AuraDateSelectionResult &&
      other.value == value &&
      other.rejection == rejection &&
      other.blockingBlackout == blockingBlackout;

  @override
  int get hashCode => Object.hash(value, rejection, blockingBlackout);

  @override
  String toString() => 'AuraDateSelectionResult($value, rejection: $rejection, blocking: $blockingBlackout)';
}

/// Which days can be picked and what a tap on one does (date-picker.md, Selection rules;
/// AuraDateSelectionPolicy).
///
/// Every comparison is by calendar day, and every step is calendar-day arithmetic, never a fixed
/// 24 hours, so a daylight-saving change cannot repeat or skip a date.
@immutable
class AuraDateSelectionPolicy {
  AuraDateSelectionPolicy({
    required this.mode,
    required this.value,
    DateTime? minDate,
    DateTime? maxDate,
    List<AuraDatePickerBlackout> blackouts = const <AuraDatePickerBlackout>[],
  }) : minDate = normalizeNullable(minDate),
       maxDate = normalizeNullable(maxDate),
       blackouts = List<AuraDatePickerBlackout>.unmodifiable(blackouts),
       _barred = <DateTime, AuraDatePickerBlackout>{
         // The first blackout given for a day is the one that speaks for it.
         for (final AuraDatePickerBlackout b in blackouts.reversed) normalize(b.date): b,
       };

  final AuraDatePickerMode mode;
  final AuraDatePickerValue value;

  /// The first day that can be picked, or null for no limit.
  final DateTime? minDate;

  /// The last day that can be picked, or null for no limit.
  final DateTime? maxDate;

  final List<AuraDatePickerBlackout> blackouts;

  final Map<DateTime, AuraDatePickerBlackout> _barred;

  /// True when [date]'s day is before [minDate] or after [maxDate].
  bool isUnavailable(DateTime date) {
    final DateTime d = normalize(date);
    final DateTime? min = minDate, max = maxDate;
    return (min != null && d.isBefore(min)) || (max != null && d.isAfter(max));
  }

  /// The blackout on [date]'s day, or null.
  AuraDatePickerBlackout? blackoutFor(DateTime date) => _barred[normalize(date)];

  /// How [date] is drawn: unavailable first, then blackout, then by mode.
  AuraDateSelectionVisual visualFor(DateTime date) {
    final DateTime d = normalize(date);
    if (isUnavailable(d)) return AuraDateSelectionVisual.unavailable;
    if (blackoutFor(d) != null) return AuraDateSelectionVisual.blackout;
    switch (mode) {
      case AuraDatePickerMode.single:
        return sameDay(value.start, d) ? AuraDateSelectionVisual.selected : AuraDateSelectionVisual.plain;
      case AuraDatePickerMode.multi:
        return value.days.contains(d) ? AuraDateSelectionVisual.selected : AuraDateSelectionVisual.plain;
      case AuraDatePickerMode.range:
        final DateTime? start = value.start, end = value.end;
        if (start != null && end != null && !sameDay(start, end)) {
          // A range handed in back to front is drawn front to back.
          final DateTime first = start.isBefore(end) ? start : end;
          final DateTime last = start.isBefore(end) ? end : start;
          if (sameDay(d, first)) return AuraDateSelectionVisual.rangeStart;
          if (sameDay(d, last)) return AuraDateSelectionVisual.rangeEnd;
          if (d.isAfter(first) && d.isBefore(last)) return AuraDateSelectionVisual.rangeSpan;
          return AuraDateSelectionVisual.plain;
        }
        // A lone endpoint, or a one-day range, is a picked day.
        return sameDay(start, d) || sameDay(end, d)
            ? AuraDateSelectionVisual.selected
            : AuraDateSelectionVisual.plain;
    }
  }

  /// What a tap on [date] does (date-picker.md, Selection rules; Range reducer).
  AuraDateSelectionResult select(DateTime date, {bool enabled = true}) {
    final DateTime d = normalize(date);
    AuraDateSelectionResult refuse(AuraDateSelectionRejection why, [AuraDatePickerBlackout? blackout]) =>
        AuraDateSelectionResult(value: value, rejection: why, blockingBlackout: blackout);

    if (!enabled) return refuse(AuraDateSelectionRejection.disabled);
    if (isUnavailable(d)) return refuse(AuraDateSelectionRejection.unavailable);
    final AuraDatePickerBlackout? barred = blackoutFor(d);
    if (barred != null) return refuse(AuraDateSelectionRejection.blackout, barred);

    switch (mode) {
      case AuraDatePickerMode.single:
        return AuraDateSelectionResult(
          value: sameDay(value.start, d) ? AuraDatePickerValue.empty : AuraDatePickerValue(start: d),
        );
      case AuraDatePickerMode.multi:
        final Set<DateTime> days = <DateTime>{...value.days};
        if (!days.remove(d)) days.add(d);
        return AuraDateSelectionResult(
          value: AuraDatePickerValue(start: value.start, end: value.end, days: days),
        );
      case AuraDatePickerMode.range:
        final DateTime? start = value.start, end = value.end;
        // 1. The lone start again: a one-day range.
        if (sameDay(start, d) && end == null) {
          return AuraDateSelectionResult(
            value: AuraDatePickerValue(start: d, end: d),
          );
        }
        // 2. A one-day range's day again: nothing.
        if (sameDay(start, d) && sameDay(end, d)) {
          return const AuraDateSelectionResult(value: AuraDatePickerValue.empty);
        }
        // 3. The start of a longer range: withdrawn; the old end is the new lone start.
        if (sameDay(start, d)) return AuraDateSelectionResult(value: AuraDatePickerValue(start: end));
        // 4. The end: withdrawn.
        if (sameDay(end, d)) return AuraDateSelectionResult(value: AuraDatePickerValue(start: start));
        // 5. Nothing started, or a range already whole: a new start.
        if (start == null || end != null) {
          return AuraDateSelectionResult(value: AuraDatePickerValue(start: d));
        }
        // 6. Before the start: the start moves earlier.
        if (d.isBefore(start)) return AuraDateSelectionResult(value: AuraDatePickerValue(start: d));
        // 7. After the start: the end, unless a blackout lies on the way.
        for (DateTime day = start; !day.isAfter(d); day = shiftCalendarDate(day, 1)) {
          final AuraDatePickerBlackout? blocking = blackoutFor(day);
          if (blocking != null) return refuse(AuraDateSelectionRejection.rangeCrossesBlackout, blocking);
        }
        return AuraDateSelectionResult(
          value: AuraDatePickerValue(start: start, end: d),
        );
    }
  }

  /// [date] at the start of its calendar day, in its own year, month and day.
  static DateTime normalize(DateTime date) => DateTime(date.year, date.month, date.day);

  /// [normalize], passing null through.
  static DateTime? normalizeNullable(DateTime? date) => date == null ? null : normalize(date);

  /// The calendar date [days] days after [date] (before it when negative): the day number moves,
  /// not the clock.
  static DateTime shiftCalendarDate(DateTime date, int days) =>
      DateTime(date.year, date.month, date.day + days);

  /// The first day of [date]'s week, for weeks starting on [firstDayOfWeek] (1 Monday to 7
  /// Sunday).
  static DateTime startOfWeek(DateTime date, int firstDayOfWeek) {
    assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)');
    return shiftCalendarDate(date, -((date.weekday - firstDayOfWeek + 7) % 7));
  }

  /// Whether [a] and [b] are the same calendar day; false when either is null.
  static bool sameDay(DateTime? a, DateTime? b) =>
      a != null && b != null && a.year == b.year && a.month == b.month && a.day == b.day;
}
