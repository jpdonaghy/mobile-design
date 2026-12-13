import 'package:flutter/widgets.dart';

/// Languages that write the decimal mark as a comma (badge.md, Layout & behaviour: other
/// locales' formats differ in length).
const Set<String> _commaDecimal = <String>{
  'de', 'fr', 'es', 'it', 'pt', 'nl', 'ru', 'uk', 'pl', 'cs', 'sk', 'sv', 'da', 'nb', 'no', 'fi',
  'tr', 'id', 'vi', 'hu', 'ro', 'bg', 'hr', 'sl', 'el',
};

const List<String> _units = <String>['', 'K', 'M', 'B'];

/// The count at two significant digits: exact below 1,000, then `1.2K`, `12K`, `123K`, `1.2M`
/// (badge.md, Layout & behaviour: impressions). Rounds half up and rolls over to the next unit
/// (999,950 reads `1M`, not `1000K`).
String formatBadgeCount(int count, {Locale? locale}) {
  assert(count >= 0, 'a badge count is never negative');
  if (count < 1000) return '$count';
  final String mark = _commaDecimal.contains(locale?.languageCode) ? ',' : '.';
  int scale = 1000;
  for (int unit = 1; unit < _units.length; unit++, scale *= 1000) {
    // Tenths of the unit, rounded half up.
    final int tenths = (count * 10 + scale ~/ 2) ~/ scale;
    if (tenths < 100) {
      final int whole = tenths ~/ 10, tenth = tenths % 10;
      return '$whole${tenth == 0 ? '' : '$mark$tenth'}${_units[unit]}';
    }
    final int whole = (count + scale ~/ 2) ~/ scale;
    if (whole < 1000 || unit == _units.length - 1) return '$whole${_units[unit]}';
  }
  return '$count';
}
