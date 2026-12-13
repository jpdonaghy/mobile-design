// The week picker's rules, as pure functions (week-picker.md, Layout & behaviour): which week is
// shown, where each week sits among the pages, the limits, and what a tap on a day, an arrow key
// or Clear leads to. No widgets and no clock. Day arithmetic and the selection reducer are the
// date picker's.
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../date_picker/date_picker_calendar.dart' show DatePickerDayWords;
import '../date_picker/date_picker_policy.dart';

/// Weeks on each side of the anchor week when nothing limits them: 200001 pages in all
/// (week-picker.md, Layout & behaviour: Paging).
const int weekPickerReach = 100000;

const int _week = DateTime.daysPerWeek;

/// Which weeks can be shown: every week from the one holding `minDate` to the one holding
/// `maxDate`, each starting on [firstDayOfWeek] (week-picker.md, Controlled visible week).
@immutable
class WeekPickerWindow {
  factory WeekPickerWindow({required int firstDayOfWeek, DateTime? minDate, DateTime? maxDate}) {
    assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)');
    DateTime? weekOf(DateTime? date) =>
        date == null ? null : AuraDateSelectionPolicy.startOfWeek(date, firstDayOfWeek);
    final DateTime? first = weekOf(minDate);
    DateTime? last = weekOf(maxDate);
    // A maximum before the minimum leaves one week, the minimum's, every day of it dead.
    if (first != null && last != null && last.isBefore(first)) last = first;
    return WeekPickerWindow._(firstDayOfWeek, first, last);
  }

  const WeekPickerWindow._(this.firstDayOfWeek, this.firstWeek, this.lastWeek);

  /// 1 Monday to 7 Sunday.
  final int firstDayOfWeek;

  /// The start of the week holding `minDate`, or null for no limit.
  final DateTime? firstWeek;

  /// The start of the week holding `maxDate`, or null for no limit.
  final DateTime? lastWeek;

  /// The start of [date]'s week.
  DateTime weekOf(DateTime date) => AuraDateSelectionPolicy.startOfWeek(date, firstDayOfWeek);

  /// The start of [date]'s week, brought inside the window.
  DateTime clamp(DateTime date) {
    final DateTime week = weekOf(date);
    final DateTime? first = firstWeek, last = lastWeek;
    if (first != null && week.isBefore(first)) return first;
    if (last != null && week.isAfter(last)) return last;
    return week;
  }

  /// The week before [week]'s, or null when it lies outside the window: the previous arrow is
  /// then off.
  DateTime? previous(DateTime week) {
    final DateTime to = AuraDateSelectionPolicy.shiftCalendarDate(weekOf(week), -_week);
    final DateTime? first = firstWeek;
    return first != null && to.isBefore(first) ? null : to;
  }

  /// The week after [week]'s, or null when it lies outside the window: the next arrow is then
  /// off.
  DateTime? next(DateTime week) {
    final DateTime to = AuraDateSelectionPolicy.shiftCalendarDate(weekOf(week), _week);
    final DateTime? last = lastWeek;
    return last != null && to.isAfter(last) ? null : to;
  }

  /// The seven days of the week starting [weekStart], in column order.
  List<DateTime> daysOf(DateTime weekStart) => <DateTime>[
    for (int i = 0; i < _week; i++) AuraDateSelectionPolicy.shiftCalendarDate(weekStart, i),
  ];

  /// Whole weeks from the week starting [from] to the week starting [to]; negative when [to]
  /// comes first. Counted in calendar days, so a change of clock cannot shift it.
  static int weeksBetween(DateTime from, DateTime to) =>
      DateTime.utc(to.year, to.month, to.day).difference(DateTime.utc(from.year, from.month, from.day)).inDays ~/
      _week;

  @override
  bool operator ==(Object other) =>
      other is WeekPickerWindow &&
      other.firstDayOfWeek == firstDayOfWeek &&
      other.firstWeek == firstWeek &&
      other.lastWeek == lastWeek;

  @override
  int get hashCode => Object.hash(firstDayOfWeek, firstWeek, lastWeek);
}

/// The pager's pages, anchored at one week: [count] weeks with [anchor] at [anchorIndex], and
/// as far either side as the window allows, up to [weekPickerReach] (week-picker.md, Paging).
@immutable
class WeekPickerPages {
  /// Anchored at [week]'s week, brought inside [window].
  factory WeekPickerPages(WeekPickerWindow window, DateTime week) {
    final DateTime anchor = window.clamp(week);
    final DateTime? first = window.firstWeek, last = window.lastWeek;
    final int before = first == null ? weekPickerReach : WeekPickerWindow.weeksBetween(first, anchor);
    final int after = last == null ? weekPickerReach : WeekPickerWindow.weeksBetween(anchor, last);
    return WeekPickerPages._(anchor, before, before + after + 1);
  }

  const WeekPickerPages._(this.anchor, this.anchorIndex, this.count);

  /// The week the pager opens on.
  final DateTime anchor;
  final int anchorIndex;
  final int count;

  /// The start of the week on page [index].
  DateTime weekAt(int index) => AuraDateSelectionPolicy.shiftCalendarDate(anchor, (index - anchorIndex) * _week);

  /// The page of the week starting [weekStart]; outside `0 ..< count` when it is not a page.
  int indexOf(DateTime weekStart) => anchorIndex + WeekPickerWindow.weeksBetween(anchor, weekStart);

  bool contains(int index) => index >= 0 && index < count;
}

/// How far an arrow key moves focus, in days: a day either side, a week up or down; 0 for any
/// other key. Left and right follow the eye, so in right to left, left is the next day
/// (week-picker.md, Keyboard).
int weekPickerKeyDelta(LogicalKeyboardKey key, TextDirection direction) {
  final int ahead = direction == TextDirection.rtl ? -1 : 1;
  if (key == LogicalKeyboardKey.arrowLeft) return -ahead;
  if (key == LogicalKeyboardKey.arrowRight) return ahead;
  if (key == LogicalKeyboardKey.arrowUp) return -_week;
  if (key == LogicalKeyboardKey.arrowDown) return _week;
  return 0;
}

/// The day focus moves to from [from] by [delta] days, or null when that day is outside the
/// window: the key then does nothing (week-picker.md, Keyboard).
DateTime? weekPickerKeyTarget(DateTime from, int delta, AuraDateSelectionPolicy policy) {
  if (delta == 0) return null;
  final DateTime to = AuraDateSelectionPolicy.shiftCalendarDate(from, delta);
  return policy.isUnavailable(to) ? null : to;
}

/// What a tap on a day led to: a new value, words for the live region, or neither.
@immutable
class WeekPickerTap {
  const WeekPickerTap({this.value, this.refusal});

  /// The new selection, when the tap was accepted. [AuraWeekPicker] commits it at once.
  final AuraDatePickerValue? value;

  /// What the live region says when a blackout refused the tap.
  final String? refusal;

  bool get accepted => value != null;

  @override
  bool operator ==(Object other) => other is WeekPickerTap && other.value == value && other.refusal == refusal;

  @override
  int get hashCode => Object.hash(value, refusal);

  @override
  String toString() => 'WeekPickerTap(value: $value, refusal: $refusal)';
}

/// What a tap (or Enter, or Space) on [day] does: the date picker's reducer, and the refusal in
/// the host's words. A dead day or a picker that is off answers nothing (week-picker.md,
/// Selection).
WeekPickerTap weekPickerTap(
  AuraDateSelectionPolicy policy,
  DateTime day, {
  required bool enabled,
  required String Function(DateTime date) dayLabel,
  required String rangeCrossesBlackoutPrefix,
}) {
  final AuraDateSelectionResult result = policy.select(day, enabled: enabled);
  final AuraDatePickerBlackout? blocking = result.blockingBlackout;
  return switch (result.rejection) {
    null => WeekPickerTap(value: result.value),
    AuraDateSelectionRejection.blackout => WeekPickerTap(refusal: '${dayLabel(day)} · ${blocking!.label}'),
    AuraDateSelectionRejection.rangeCrossesBlackout => WeekPickerTap(
      refusal: '$rangeCrossesBlackoutPrefix ${dayLabel(blocking!.date)} · ${blocking.label}',
    ),
    AuraDateSelectionRejection.disabled || AuraDateSelectionRejection.unavailable => const WeekPickerTap(),
  };
}

/// Whether Clear can empty [value]: only while the picker is on and something is chosen
/// (week-picker.md, Clear).
bool weekPickerCanClear({required bool enabled, required AuraDatePickerValue value}) =>
    enabled && value.start != null;

/// What the live region says: a refusal, else the host's announcement, else the summary
/// (week-picker.md, Accessibility).
String weekPickerLiveText({String? refusal, String? announcement, required String summary}) =>
    refusal ?? announcement ?? summary;

/// Whether a band tab carries a range past the week's start edge and past its end edge: only
/// for a whole range (two different days) that runs on beyond the week (week-picker.md, Range
/// continuation).
({bool start, bool end}) weekPickerContinuation(
  AuraDatePickerMode mode,
  AuraDatePickerValue value,
  DateTime weekStart,
) {
  final DateTime? a = value.start, b = value.end;
  if (mode != AuraDatePickerMode.range || a == null || b == null || AuraDateSelectionPolicy.sameDay(a, b)) {
    return (start: false, end: false);
  }
  // A range handed in back to front is drawn front to back.
  final DateTime first = a.isBefore(b) ? a : b, last = a.isBefore(b) ? b : a;
  final DateTime start = AuraDateSelectionPolicy.normalize(weekStart);
  final DateTime end = AuraDateSelectionPolicy.shiftCalendarDate(start, _week - 1);
  return (
    start: first.isBefore(start) && !last.isBefore(start),
    end: last.isAfter(end) && !first.isAfter(end),
  );
}

/// Half-columns in a week: the unit of the range band, as an endpoint's band stops at its
/// centre.
const int weekPickerHalves = _week * 2;

/// The stretches of range band in a week, in half-columns from the start edge: a span fills its
/// column, a start its end half, an end its start half, and neighbours join into one stretch so
/// no seam shows (week-picker.md, Variants).
List<(int, int)> weekPickerBandRuns(List<AuraDateSelectionVisual> visuals) {
  final List<(int, int)> runs = <(int, int)>[];
  for (int col = 0; col < visuals.length; col++) {
    final (int, int)? piece = switch (visuals[col]) {
      AuraDateSelectionVisual.rangeSpan => (col * 2, col * 2 + 2),
      AuraDateSelectionVisual.rangeStart => (col * 2 + 1, col * 2 + 2),
      AuraDateSelectionVisual.rangeEnd => (col * 2, col * 2 + 1),
      _ => null,
    };
    if (piece == null) continue;
    if (runs.isNotEmpty && runs.last.$2 == piece.$1) {
      runs[runs.length - 1] = (runs.last.$1, piece.$2);
    } else {
      runs.add(piece);
    }
  }
  return runs;
}

/// A day's spoken name: the host's date, then each status word that applies, joined by commas
/// (week-picker.md, Accessibility: Day).
String weekPickerDaySemantics({
  required String date,
  required AuraDateSelectionVisual visual,
  required DatePickerDayWords words,
  AuraDatePickerBlackout? blackout,
  bool today = false,
}) => <String>[
  date,
  if (visual == AuraDateSelectionVisual.unavailable) words.unavailable,
  if (visual == AuraDateSelectionVisual.blackout && blackout != null) '${words.blackout}: ${blackout.label}',
  ...switch (visual) {
    AuraDateSelectionVisual.selected => <String>[words.selected],
    AuraDateSelectionVisual.rangeStart => <String>[words.rangeStart],
    AuraDateSelectionVisual.rangeEnd => <String>[words.rangeEnd],
    AuraDateSelectionVisual.rangeSpan => <String>[words.rangeSpan],
    _ => const <String>[],
  },
  if (today) words.today,
].join(', ');
