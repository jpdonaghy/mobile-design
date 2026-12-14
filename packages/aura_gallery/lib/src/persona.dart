/// The one person every feature's screens are about, so that a schedule, a timecard, a clock
/// and a request for time off tell one story. A feature scene takes its names, dates and hours
/// from here and writes none of its own.
///
/// It is Friday 11 December 2026, two minutes past nine in the morning. They drive a delivery
/// route out of the North depot. They clocked in at 9:00 and are due out at 4:00, with a meal
/// at noon and a break at half past two. Yesterday they left without clocking out. The clock
/// plays the same day from before they clock in, and punches at those times.
///
/// Weeks run Sunday to Saturday. A pay period is two of them: the current one is last week and
/// this week, and the next is the two weeks after.
///
/// They have leave of five kinds left and have asked for days off before. Three of those days
/// are in the weeks the schedule shows: Monday 7 December, a sick day, and Thursday 17 December,
/// a day of vacation, both approved and with no shift on them; and Tuesday 22 December, still
/// waiting, beside its shift. None is a day they worked, so the timecard holds no time for
/// them. They are about to ask for Monday 21 December, a day they are scheduled to work.
library;

import 'package:aura/aura.dart';

/// A shift: the hours of the day it starts and ends at.
typedef Shift = ({int from, int to});

/// What the timecard holds for a day: the hour they clocked in at, and out if they did.
typedef Recorded = ({int from, int? to});

/// A kind of leave and the whole hours left of it.
typedef Leave = ({String name, int hours});

/// A request for a day off: the day, the kind of leave, the whole hours it counts for, and
/// whether it has been approved yet.
typedef TimeOff = ({DateTime day, String kind, int hours, bool approved});

const Shift _day = (from: 8, to: 16);
const Shift _long = (from: 7, to: 17);

/// Every shift from 1 November to 26 December 2026, by month and day (`1130`, `1204`). Thursday
/// 26 November is a holiday.
const Map<int, Shift> _shifts = <int, Shift>{
  // Two pay periods ago, 1 to 14 November.
  1102: _day, 1103: _day, 1104: _day, 1105: _day, 1106: _day,
  1109: _day, 1110: _day, 1111: _day, 1112: _day, 1113: _day,
  // The last pay period, 15 to 28 November.
  1116: _day, 1117: _day, 1118: _day, 1119: _day, 1120: _day,
  1123: _day, 1124: _day, 1125: _day,
  // The current one: last week, then this week.
  1130: _day, 1201: _day, 1202: _day, 1203: _long, 1204: (from: 8, to: 15),
  1208: _day, 1209: _day, 1210: _long, 1211: (from: 9, to: 16), 1212: (from: 9, to: 13),
  // The next: next week, then the week after.
  1214: _day, 1215: _day, 1216: _long, 1218: _day,
  1221: _day, 1222: _day, 1223: (from: 8, to: 14),
};

const List<String> _dows = <String>['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const List<String> _months = <String>[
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

abstract final class Persona {
  static const String initials = 'MA';

  /// What they do on a shift.
  static const String work = 'Delivery route';

  /// Where a shift's hours are charged.
  static const String location = 'North depot';
  static const String department = 'Delivery';

  static final DateTime today = DateTime(2026, 12, 11);

  /// The time it is, as a clock shows it.
  static const String now = '9:02 AM';

  /// A time of day today.
  static DateTime _today(int hour, [int minute = 0]) => DateTime(today.year, today.month, today.day, hour, minute);

  /// The moment today's shift starts, which is when they clock in, and the moment it ends.
  static DateTime get shiftStart => _today(shiftOn(today)!.from);
  static DateTime get shiftEnd => _today(shiftOn(today)!.to);

  /// Yesterday: clocked in, never out.
  static final DateTime missed = DateTime(2026, 12, 10);

  /// The meal and the break of a full shift.
  static const String meal = 'Meal 30m';
  static const String mealTimes = '12:00 – 12:30 PM';
  static const String rest = 'Break 15m';
  static const String restTimes = '2:30 – 2:45 PM';

  /// The same meal and break as moments of today, for a clock to punch at.
  static DateTime get mealStart => _today(12);
  static const Duration mealLength = Duration(minutes: 30);
  static DateTime get restStart => _today(14, 30);
  static const Duration restLength = Duration(minutes: 15);

  /// The shift scheduled on [day], or none.
  static Shift? shiftOn(DateTime day) => _shifts[day.month * 100 + day.day];

  /// What the timecard holds for [day]: nothing for a day off or a day to come, and no out
  /// time for today, which is not over, or for [missed].
  static Recorded? recordedOn(DateTime day) {
    final Shift? shift = shiftOn(day);
    if (shift == null || day.isAfter(today)) return null;
    return (from: shift.from, to: day == today || day == missed ? null : shift.to);
  }

  /// The whole hours the timecard holds for [days]: a day with no out time counts for none.
  static int worked(Iterable<DateTime> days) {
    int sum = 0;
    for (final DateTime day in days) {
      if (recordedOn(day) case (:final int from, :final int to?)) sum += to - from;
    }
    return sum;
  }

  /// The seven days of a week, counted from this one: -1 is last week.
  static List<DateTime> week(int n) => <DateTime>[for (int i = 0; i < 7; i++) DateTime(2026, 12, 6 + 7 * n + i)];

  /// The fourteen days of a pay period, counted from the current one: -1 is the last.
  static List<DateTime> period(int n) => <DateTime>[
    for (int i = 0; i < 14; i++) DateTime(2026, 11, 29 + 14 * n + i),
  ];

  /// Whether [day] is behind today, today, or ahead.
  static AuraDateBlockTime timeOf(DateTime day) => day == today
      ? AuraDateBlockTime.today
      : (day.isBefore(today) ? AuraDateBlockTime.past : AuraDateBlockTime.future);

  /// `Fri`.
  static String dow(DateTime day) => _dows[day.weekday - 1];

  /// `December 2026`.
  static String month(DateTime day) => '${_months[day.month - 1]} ${day.year}';

  static String _mon(DateTime day) => _months[day.month - 1].substring(0, 3);

  /// `Fri, Dec 11`.
  static String title(DateTime day) => '${dow(day)}, ${_mon(day)} ${day.day}';

  /// A run of days by its ends: `Dec 6 – 12`, `Nov 29 – Dec 5`.
  static String range(List<DateTime> days) => days.first.month == days.last.month
      ? '${_mon(days.first)} ${days.first.day} – ${days.last.day}'
      : '${_mon(days.first)} ${days.first.day} – ${_mon(days.last)} ${days.last.day}';

  /// An hour of the day as a clock with two halves shows it: `8:00 AM`, `12:00 PM`.
  static String clock(int hour) => '${hour % 12 == 0 ? 12 : hour % 12}:00 ${hour < 12 ? 'AM' : 'PM'}';

  /// A moment as a clock with two halves shows it, to the minute: `9:02 AM`.
  static String time(DateTime at) =>
      '${at.hour % 12 == 0 ? 12 : at.hour % 12}:${at.minute.toString().padLeft(2, '0')} ${at.hour < 12 ? 'AM' : 'PM'}';

  /// The same hour, said: `8 AM`.
  static String said(int hour) => '${hour % 12 == 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}';

  /// From one hour to another: `8:00 AM – 4:00 PM`.
  static String span(int from, int to) => '${clock(from)} – ${clock(to)}';

  /// A count of whole hours as a timecard writes it: `8:00`.
  static String hours(int count) => '$count:00';

  /// `Dec 21`.
  static String day(DateTime day) => '${_mon(day)} ${day.day}';

  /// `Dec 21, 2026`.
  static String dated(DateTime day) => '${_mon(day)} ${day.day}, ${day.year}';

  // Time off.

  /// The leave they have left today, the most first.
  static const List<Leave> leave = <Leave>[
    (name: 'Vacation', hours: 96),
    (name: 'Jury duty', hours: 80),
    (name: 'Sick', hours: 56),
    (name: 'Bereavement', hours: 40),
    (name: 'Volunteer service', hours: 16),
  ];

  /// The day they are about to ask for, and the kind of leave they ask for it as.
  static final DateTime away = DateTime(2026, 12, 21);
  static const String awayKind = 'Vacation';

  /// The whole hours a full day off on [day] counts for: those of the shift it replaces, or of
  /// an ordinary day where there is none.
  static int offHours(DateTime day) => switch (shiftOn(day)) {
    final Shift shift => shift.to - shift.from,
    null => _day.to - _day.from,
  };

  /// The days off they have asked for before, the earliest first. None is a day the timecard
  /// holds time for.
  static final List<TimeOff> timeOff = <TimeOff>[
    (day: DateTime(2026, 7, 3), kind: 'Vacation', hours: 8, approved: true),
    (day: DateTime(2026, 10, 9), kind: 'Vacation', hours: 8, approved: true),
    // This week, a day with no shift.
    (day: DateTime(2026, 12, 7), kind: 'Sick', hours: 8, approved: true),
    // Next week, a day with no shift.
    (day: DateTime(2026, 12, 17), kind: 'Vacation', hours: 8, approved: true),
    // The week after, beside its shift until it is approved.
    (day: DateTime(2026, 12, 22), kind: 'Volunteer service', hours: 8, approved: false),
    (day: DateTime(2026, 12, 31), kind: 'Vacation', hours: 8, approved: true),
    (day: DateTime(2027, 3, 19), kind: 'Volunteer service', hours: 8, approved: true),
  ];

  /// The day off asked for on [day], or none.
  static TimeOff? offOn(DateTime day) {
    for (final TimeOff off in timeOff) {
      if (off.day == day) return off;
    }
    return null;
  }

  /// How many months [day] is from today, in parts: -3 is three months back to the day.
  static double monthsFrom(DateTime day) =>
      (day.year - today.year) * 12 + (day.month - today.month) + (day.day - today.day) / 31;

  /// The day [months] whole months from today.
  static DateTime monthsOn(int months) => DateTime(today.year, today.month + months, today.day);
}
