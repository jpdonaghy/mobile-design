// The arithmetic of AuraTimePicker (time-picker.md, Layout & behaviour), kept apart from the
// widgets so it can be tested alone.
import 'package:flutter/foundation.dart';

/// A time of day: [hour] 0 to 23, [minute] 0 to 59 (time-picker.md, API).
///
/// The picker's own value type, so the package stays in the widgets layer.
@immutable
class AuraTimeOfDay {
  const AuraTimeOfDay({required this.hour, required this.minute})
    : assert(hour >= 0 && hour <= 23),
      assert(minute >= 0 && minute <= 59);

  /// 0 to 23.
  final int hour;

  /// 0 to 59.
  final int minute;

  @override
  bool operator ==(Object other) => other is AuraTimeOfDay && other.hour == hour && other.minute == minute;

  @override
  int get hashCode => Object.hash(hour, minute);

  @override
  String toString() => 'AuraTimeOfDay(${hour.toString().padLeft(2, '0')}:${minute.toString().padLeft(2, '0')})';
}

/// Which half of the day a 12-hour answer is in.
enum AuraMeridiem { am, pm }

/// What the picker holds while someone types: the two segments' text and, in 12-hour mode, the
/// half of the day.
typedef AuraTimeDraft = ({String hour, String minute, AuraMeridiem? meridiem});

/// The empty draft: dashes, no thumb.
const AuraTimeDraft auraTimeEmpty = (hour: '', minute: '', meridiem: null);

/// The largest minute.
const int auraMinuteMax = 59;

/// The hour range for a clock mode (time-picker.md, 12h / 24h): 1 to 12, or 0 to 23.
(int min, int max) auraHourRange({required bool use24HourFormat}) => use24HourFormat ? (0, 23) : (1, 12);

/// Whether an edit from [before] to [after] typed at least one digit, as opposed to deleting,
/// moving the caret or typing something that is not a digit.
bool auraTimeTyped(String before, String after) => _typedDigit(before, after) != null;

/// The text a segment keeps after an edit from [before] to [after] (time-picker.md, Hour typing;
/// Minute typing). Non-digits are stripped. More than two digits, or a value above [max],
/// collapses to the last digit typed. An edit that types no digit and leaves something invalid
/// keeps [before].
String auraTimeSegmentEdit(String before, String after, {required int max}) {
  final String digits = _digits(after);
  final String? typed = _typedDigit(before, after);
  bool fits(String s) => s.length <= 2 && (s.isEmpty || int.parse(s) <= max);
  if (fits(digits)) return digits;
  return typed ?? _digits(before);
}

/// Whether the hour, just typed, moves on to the minute (time-picker.md, Hour typing): after two
/// digits, or after one whose tenfold is past [max].
bool auraTimeHourAdvances(String hour, {required int max}) {
  if (hour.length == 2) return true;
  if (hour.length != 1) return false;
  return int.parse(hour) * 10 > max;
}

/// One arrow press on a segment (time-picker.md, Arrow Up/Down): [delta] of +1 or -1, wrapping
/// within [min]..[max]. From empty, up goes to [min] and down to [max].
int auraTimeNudge(int? value, int delta, {required int min, required int max}) {
  if (value == null) return delta > 0 ? min : max;
  final int next = value + delta;
  if (next > max) return min;
  if (next < min) return max;
  return next;
}

/// The segment text for a minute: always two digits.
String auraMinuteText(int minute) => minute.toString().padLeft(2, '0');

/// The hour as a 12-hour clock shows it: 12 for 0 and 12.
int auraHour12(int hour24) => hour24 % 12 == 0 ? 12 : hour24 % 12;

/// The answer a draft composes to, or null while it is partial (time-picker.md, Meridiem): an
/// hour in range, a minute 0 to 59, and in 12-hour mode a half of the day. In 12-hour mode an
/// hour of 0 is incomplete.
AuraTimeOfDay? auraTimeCompose(AuraTimeDraft draft, {required bool use24HourFormat}) {
  final int? hour = int.tryParse(draft.hour);
  final int? minute = int.tryParse(draft.minute);
  if (hour == null || minute == null || minute < 0 || minute > auraMinuteMax) return null;
  final (int min, int max) = auraHourRange(use24HourFormat: use24HourFormat);
  if (hour < min || hour > max) return null;
  if (use24HourFormat) return AuraTimeOfDay(hour: hour, minute: minute);
  final AuraMeridiem? meridiem = draft.meridiem;
  if (meridiem == null) return null;
  return AuraTimeOfDay(hour: hour % 12 + (meridiem == AuraMeridiem.pm ? 12 : 0), minute: minute);
}

/// The draft that shows [time] (time-picker.md, Value model): empty for null; in 12-hour mode
/// `h24 mod 12` (12 for 0 and 12) and the half of the day; the minute always two digits.
AuraTimeDraft auraTimeSeed(AuraTimeOfDay? time, {required bool use24HourFormat}) {
  if (time == null) return auraTimeEmpty;
  final String minute = auraMinuteText(time.minute);
  if (use24HourFormat) return (hour: '${time.hour}', minute: minute, meridiem: null);
  return (
    hour: '${auraHour12(time.hour)}',
    minute: minute,
    meridiem: time.hour >= 12 ? AuraMeridiem.pm : AuraMeridiem.am,
  );
}

/// The draft after the clock mode flips (time-picker.md, 12h / 24h): a whole answer is composed
/// in the old mode and shown in the new one (5 PM becomes 17). A partial one keeps what means the
/// same in the new mode: the minute always; the hour when it converts without a guess (a 12-hour
/// hour needs its half of the day).
AuraTimeDraft auraTimeSwitchClock(AuraTimeDraft draft, {required bool toUse24HourFormat}) {
  final AuraTimeOfDay? whole = auraTimeCompose(draft, use24HourFormat: !toUse24HourFormat);
  if (whole != null) return auraTimeSeed(whole, use24HourFormat: toUse24HourFormat);
  final int? hour = int.tryParse(draft.hour);
  if (toUse24HourFormat) {
    final AuraMeridiem? meridiem = draft.meridiem;
    if (hour == null || hour < 1 || hour > 12 || meridiem == null) {
      return (hour: '', minute: draft.minute, meridiem: null);
    }
    return (hour: '${hour % 12 + (meridiem == AuraMeridiem.pm ? 12 : 0)}', minute: draft.minute, meridiem: null);
  }
  if (hour == null || hour > 23) return (hour: '', minute: draft.minute, meridiem: null);
  return (
    hour: '${auraHour12(hour)}',
    minute: draft.minute,
    meridiem: hour >= 12 ? AuraMeridiem.pm : AuraMeridiem.am,
  );
}

String _digits(String s) => s.replaceAll(RegExp('[^0-9]'), '');

/// The last digit an edit inserted, found from what the two texts share at each end.
String? _typedDigit(String before, String after) {
  final int shortest = before.length < after.length ? before.length : after.length;
  int head = 0;
  while (head < shortest && before.codeUnitAt(head) == after.codeUnitAt(head)) {
    head++;
  }
  int tail = 0;
  while (tail < shortest - head &&
      before.codeUnitAt(before.length - 1 - tail) == after.codeUnitAt(after.length - 1 - tail)) {
    tail++;
  }
  final String inserted = after.substring(head, after.length - tail);
  for (int i = inserted.length - 1; i >= 0; i--) {
    final int c = inserted.codeUnitAt(i);
    if (c >= 0x30 && c <= 0x39) return inserted[i];
  }
  return null;
}
