// The calendar words and date patterns AuraDateRangeFormat draws with, for the locales the
// package carries (value-primitives.md, AuraDateRangeFormat). Not exported.
//
// The package has no locale database, so this holds the CLDR data for the locales the spec
// names: English as written in the United States (also every other English region but Britain,
// and every language not listed), English as written in Britain, Japanese and Chinese. The
// range logic reads only the order of `y`, `M` and `d` in a pattern, so a fuller source of
// patterns can replace this table without touching it.
import 'dart:ui' show Locale;

/// One locale's date patterns and names.
class DatePatterns {
  const DatePatterns({
    required this.abbreviated,
    required this.full,
    required this.monthsShort,
    required this.monthsLong,
    required this.weekdays,
  });

  /// The abbreviated-month date (`yMMMd`): en-US `MMM d, y`.
  final String abbreviated;

  /// The full date with weekday (`yMMMMEEEEd`): en-US `EEEE, MMMM d, y`.
  final String full;

  /// January first.
  final List<String> monthsShort;
  final List<String> monthsLong;

  /// Monday first, as [DateTime.weekday] counts.
  final List<String> weekdays;

  static DatePatterns of(Locale locale) => switch (locale.languageCode) {
    'ja' => _ja,
    'zh' => _zh,
    'en' when locale.countryCode == 'GB' => _enGB,
    _ => _enUS,
  };
}

const List<String> _englishMonthsLong = <String>[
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

const List<String> _englishWeekdays = <String>[
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const List<String> _numberedMonths = <String>[
  '1月',
  '2月',
  '3月',
  '4月',
  '5月',
  '6月',
  '7月',
  '8月',
  '9月',
  '10月',
  '11月',
  '12月',
];

const DatePatterns _enUS = DatePatterns(
  abbreviated: 'MMM d, y',
  full: 'EEEE, MMMM d, y',
  monthsShort: <String>['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  monthsLong: _englishMonthsLong,
  weekdays: _englishWeekdays,
);

const DatePatterns _enGB = DatePatterns(
  abbreviated: 'd MMM y',
  full: 'EEEE, d MMMM y',
  monthsShort: <String>['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'],
  monthsLong: _englishMonthsLong,
  weekdays: _englishWeekdays,
);

const DatePatterns _ja = DatePatterns(
  abbreviated: 'y年M月d日',
  full: 'y年M月d日EEEE',
  monthsShort: _numberedMonths,
  monthsLong: _numberedMonths,
  weekdays: <String>['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日'],
);

const DatePatterns _zh = DatePatterns(
  abbreviated: 'y年M月d日',
  full: 'y年M月d日EEEE',
  monthsShort: _numberedMonths,
  monthsLong: <String>['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
  weekdays: <String>['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'],
);

/// One piece of a pattern: a field (`y`, `MMM`, `d`, `EEEE`) or literal text.
class DateToken {
  const DateToken.field(this.text) : isField = true;
  const DateToken.literal(this.text) : isField = false;

  final String text;
  final bool isField;

  /// The field's letter, or null for a literal.
  String? get letter => isField ? text[0] : null;
}

/// Splits a CLDR pattern into fields and literals. Text in single quotes is literal; two single
/// quotes are one quote.
List<DateToken> tokenize(String pattern) {
  final List<DateToken> out = <DateToken>[];
  final StringBuffer literal = StringBuffer();
  void flush() {
    if (literal.isEmpty) return;
    out.add(DateToken.literal(literal.toString()));
    literal.clear();
  }

  int i = 0;
  while (i < pattern.length) {
    final String c = pattern[i];
    if (c == "'") {
      if (i + 1 < pattern.length && pattern[i + 1] == "'") {
        literal.write("'");
        i += 2;
        continue;
      }
      final int close = pattern.indexOf("'", i + 1);
      final int end = close < 0 ? pattern.length : close;
      literal.write(pattern.substring(i + 1, end));
      i = end + 1;
      continue;
    }
    if (RegExp('[A-Za-z]').hasMatch(c)) {
      flush();
      int j = i;
      while (j < pattern.length && pattern[j] == c) {
        j++;
      }
      out.add(DateToken.field(pattern.substring(i, j)));
      i = j;
      continue;
    }
    literal.write(c);
    i++;
  }
  flush();
  return out;
}

/// Draws [tokens] for [date] in [patterns]' words.
String formatTokens(Iterable<DateToken> tokens, DateTime date, DatePatterns patterns) {
  final StringBuffer out = StringBuffer();
  for (final DateToken token in tokens) {
    if (!token.isField) {
      out.write(token.text);
      continue;
    }
    final int n = token.text.length;
    out.write(switch (token.letter) {
      'y' => n == 2 ? (date.year % 100).toString().padLeft(2, '0') : date.year.toString(),
      'M' || 'L' => switch (n) {
        1 => date.month.toString(),
        2 => date.month.toString().padLeft(2, '0'),
        3 => patterns.monthsShort[date.month - 1],
        _ => patterns.monthsLong[date.month - 1],
      },
      'd' => n == 2 ? date.day.toString().padLeft(2, '0') : date.day.toString(),
      'E' => patterns.weekdays[date.weekday - 1],
      _ => token.text,
    });
  }
  return out.toString();
}
