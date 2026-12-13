import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import 'date_patterns.dart';
import 'percent_text.dart';

/// A pill's padding above and below its text (value-primitives.md, AuraPercent > Dimensions:
/// "vertical 2"). No token holds it.
const double _pillPadY = 2;

/// The percent's font size by size (value-primitives.md, AuraPercent > Dimensions: sm 10, md 12,
/// lg 16). The `metadata` role at another size; no token holds these.
const double _percentSm = 10, _percentMd = 12, _percentLg = 16;

/// The OpenType feature that makes figures tabular (typography.md, Tabular figures).
const String _tnum = 'tnum';

// Runs of a string, in order: digits, bidi controls (LRM, RLM, the isolates), anything else.
final RegExp _runs = RegExp('[0-9]+|[\u200E\u200F\u2066-\u2069]+|[^0-9\u200E\u200F\u2066-\u2069]+');
final RegExp _digits = RegExp('[0-9]');
final RegExp _marks = RegExp('[\u200E\u200F\u2066-\u2069]');
final RegExp _bidiOnly = RegExp('^[\u200E\u200F\u2066-\u2069]+\$');

/// Turns a number into the text that is drawn for it: the one type every component that takes
/// a number format names (value-primitives.md, Animated value: `formatter`).
typedef AuraNumberFormatter = String Function(num value);

// ---------------------------------------------------------------------------------------------
// Tabular figures

/// Tabular figures on digits only (value-primitives.md, Tabular figures; typography.md).
extension AuraTabularSpan on AuraTypography {
  /// [text] in [style], as one span. When [style] asks for tabular figures, only runs of `0-9`
  /// carry them; letters, spaces, punctuation and currency signs keep their proportional widths,
  /// because some faces' tabular feature also widens the space. Text with no digits is drawn
  /// proportional. A run made only of bidi marks takes zero letter spacing, so a mark carrying
  /// negative tracking cannot clip the digit beside it.
  TextSpan tabularSpan(String text, TextStyle style) {
    final List<FontFeature> features = style.fontFeatures ?? const <FontFeature>[];
    final bool tabular = features.any((FontFeature f) => f.feature == _tnum);
    final bool marks = text.contains(_marks);
    if (!tabular && !marks) return TextSpan(text: text, style: style);
    // The base drops `tnum` and sets the list outright, so no tabular feature is inherited.
    final TextStyle base = tabular
        ? style.copyWith(
            fontFeatures: <FontFeature>[
              for (final f in features)
                if (f.feature != _tnum) f,
            ],
          )
        : style;
    if (!marks && !text.contains(_digits)) return TextSpan(text: text, style: base);
    final TextStyle figures = TextStyle(fontFeatures: features);
    const TextStyle untracked = TextStyle(letterSpacing: 0);
    return TextSpan(
      style: base,
      children: <InlineSpan>[
        for (final Match m in _runs.allMatches(text))
          TextSpan(
            text: m[0],
            style: _bidiOnly.hasMatch(m[0]!)
                ? untracked
                : tabular && _digits.hasMatch(m[0]!)
                ? figures
                : null,
          ),
      ],
    );
  }
}

/// [style] with tabular figures added to whatever features it has.
TextStyle _withTabular(TextStyle style, AuraTypography typography) {
  final List<FontFeature> own = style.fontFeatures ?? const <FontFeature>[];
  return style.copyWith(
    fontFeatures: <FontFeature>[
      ...own,
      for (final FontFeature f in typography.tabularFeatures)
        if (!own.any((FontFeature o) => o.feature == f.feature)) f,
    ],
  );
}

// ---------------------------------------------------------------------------------------------
// AuraTweenNumber

/// A tabular number that tweens between live values (value-primitives.md, AuraTweenNumber).
///
/// The first value shows at once. A new [value] counts from what is on screen to the new one
/// over `motion.compositionValueTween` on `motion.decelerate`; a change mid-count starts again
/// from what is on screen. It snaps when [tween] is false or the platform asks for reduced
/// motion. Each frame goes through [formatter] and is drawn as one tabular span in [style]; the
/// number adds no colour, size or padding of its own.
class AuraTweenNumber extends StatefulWidget {
  const AuraTweenNumber({
    super.key,
    required this.value,
    this.formatter,
    this.style,
    this.textAlign,
    this.semanticLabel,
    this.tween = true,
  });

  /// The target value.
  final num value;

  /// Formats each frame. Null: a whole value prints as an integer (`12`), any other as the
  /// plain double string; frames between print with the target's decimal places. Money,
  /// percent and units belong in a formatter of the caller's.
  final AuraNumberFormatter? formatter;

  /// The type style. Null: the surrounding text style.
  final TextStyle? style;

  final TextAlign? textAlign;

  /// Read by assistive tech in place of the digits.
  final String? semanticLabel;

  /// Animate changes.
  final bool tween;

  @override
  State<AuraTweenNumber> createState() => _AuraTweenNumberState();
}

class _AuraTweenNumberState extends State<AuraTweenNumber> with SingleTickerProviderStateMixin {
  // 0 to 1, linear; the curve is applied when a frame is drawn. At 1 the target shows.
  late final AnimationController _progress = AnimationController(vsync: this, value: 1);

  // Where the running count started.
  double _from = 0;

  bool get _still => !widget.tween || (MediaQuery.maybeDisableAnimationsOf(context) ?? false);

  /// The value on screen while counting toward [target]; null when the count is done.
  double? _counting(num target, Curve curve) {
    if (_progress.value >= 1) return null;
    return _from + (target - _from) * curve.transform(_progress.value);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_still) _settle();
  }

  @override
  void didUpdateWidget(AuraTweenNumber oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_still) {
      _settle();
      return;
    }
    if (widget.value == oldWidget.value) return;
    final AuraMotion motion = context.aura.motion;
    _from = _counting(oldWidget.value, motion.decelerate) ?? oldWidget.value.toDouble();
    _progress
      ..duration = motion.compositionValueTween
      ..forward(from: 0);
  }

  void _settle() {
    _progress
      ..stop()
      ..value = 1;
  }

  @override
  void dispose() {
    _progress.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final TextStyle style = _withTabular(widget.style ?? const TextStyle(), aura.typography);
    final AuraNumberFormatter format = widget.formatter ?? _defaultFormat(widget.value);
    return AuraPart(
      id: 'number',
      child: AnimatedBuilder(
        animation: _progress,
        builder: (BuildContext context, Widget? _) {
          final num shown = (_still ? null : _counting(widget.value, aura.motion.decelerate)) ?? widget.value;
          return Text.rich(
            aura.typography.tabularSpan(format(shown), style),
            textAlign: widget.textAlign,
            semanticsLabel: widget.semanticLabel,
          );
        },
      ),
    );
  }
}

/// The default formatter for counting toward [target]: at rest, an integer when whole, else the
/// plain double string; between, the target's decimal places, so 12 to 20 never shows
/// `14.372600000000002`.
AuraNumberFormatter _defaultFormat(num target) {
  String plain(num v) => v.isFinite && v == v.truncate() ? v.truncate().toString() : v.toString();
  final String written = plain(target);
  if (!target.isFinite || written.contains('e')) return plain;
  final int dot = written.indexOf('.');
  // toStringAsFixed takes at most 20 places.
  final int places = dot < 0 ? 0 : (written.length - dot - 1).clamp(0, 20);
  return (num v) => v == target ? written : (places == 0 ? v.round().toString() : v.toStringAsFixed(places));
}

// ---------------------------------------------------------------------------------------------
// AuraSemanticValue

/// Whether a semantic value takes part in the bidi order of the text around it.
enum AuraSemanticValueDirection {
  /// Drawn as written, inside the surrounding order.
  contextual,

  /// Wrapped in a bidi isolate, so its own order survives the text around it.
  isolated,
}

/// What a semantic value is.
enum AuraSemanticValueKind {
  /// A clock time, date, duration or range.
  temporal,

  /// A status.
  status,

  /// A marker for nothing there, such as "none" or a dash.
  absence,
}

/// A fact already formatted, with what is drawn and what is spoken kept apart
/// (value-primitives.md, AuraSemanticValue). Data only: no widget, no styling.
///
/// Callers localise both strings. The screen draws [displayText] and gives [spokenText] to
/// assistive tech. Isolate clocks, dates, durations, ranges and absence markers whose own order
/// must survive the text around them.
@immutable
class AuraSemanticValue {
  const AuraSemanticValue({
    required this.visibleText,
    required this.spokenText,
    required this.direction,
    required this.kind,
    this.isolatedTextDirection,
  }) : assert(
         isolatedTextDirection == null || direction == AuraSemanticValueDirection.isolated,
         'isolatedTextDirection is set only with AuraSemanticValueDirection.isolated',
       );

  /// What is drawn, already localised.
  final String visibleText;

  /// What assistive tech reads, already localised.
  final String spokenText;

  final AuraSemanticValueDirection direction;
  final AuraSemanticValueKind kind;

  /// Only with [AuraSemanticValueDirection.isolated]: forces left to right or right to left.
  /// Null: the first strong character decides.
  final TextDirection? isolatedTextDirection;

  /// [visibleText], wrapped in an isolate when [direction] is isolated: U+2066 (left to right),
  /// U+2067 (right to left) or U+2068 (first strong), closed by U+2069.
  String get displayText {
    if (direction == AuraSemanticValueDirection.contextual) return visibleText;
    final String open = switch (isolatedTextDirection) {
      TextDirection.ltr => '\u2066',
      TextDirection.rtl => '\u2067',
      null => '\u2068',
    };
    return '$open$visibleText\u2069';
  }

  @override
  bool operator ==(Object other) =>
      other is AuraSemanticValue &&
      other.visibleText == visibleText &&
      other.spokenText == spokenText &&
      other.direction == direction &&
      other.kind == kind &&
      other.isolatedTextDirection == isolatedTextDirection;

  @override
  int get hashCode => Object.hash(visibleText, spokenText, direction, kind, isolatedTextDirection);

  @override
  String toString() => 'AuraSemanticValue(${direction.name} ${kind.name}: $visibleText / $spokenText)';
}

// ---------------------------------------------------------------------------------------------
// AuraPercent

/// What a percent means, which picks its colour (value-primitives.md, AuraPercent > Colour).
enum AuraPercentKind {
  /// A change: good or bad by sign and [AuraPercentMetric].
  delta,

  /// A share of a whole.
  composition,

  /// A level to watch.
  warning,

  /// How far along.
  progress,
}

/// Which way is good for a [AuraPercentKind.delta].
enum AuraPercentMetric {
  /// Up is good.
  gain,

  /// Up is bad: costs, taxes, spending.
  cost,
}

/// The percent's font size: 10, 12 or 16.
enum AuraPercentSize { sm, md, lg }

/// Plain text, or text in a filled chip.
enum AuraPercentShape { inline, pill }

/// A percentage typed by meaning: formatted, signed and coloured (value-primitives.md,
/// AuraPercent).
///
/// [value] is the percent as written: `11.65` draws `+12%`. At or under [flatThreshold] it reads
/// as no change, `0%`; from [multiplierThreshold] it switches to times (`245` draws `+2.5×`).
/// Meaning rides on the sign and on the words around it, never on colour alone. Assistive tech
/// hears one label in place of the text: "positive 12 percent".
class AuraPercent extends StatelessWidget {
  const AuraPercent({
    super.key,
    required this.value,
    this.kind = AuraPercentKind.delta,
    this.metric = AuraPercentMetric.gain,
    this.size = AuraPercentSize.md,
    this.shape = AuraPercentShape.inline,
    this.flatThreshold = 0.1,
    this.multiplierThreshold = 100,
    this.showSign,
  });

  /// The percent as written: `11.65` is 11.65%.
  final double value;

  final AuraPercentKind kind;

  /// Which way is good, for [AuraPercentKind.delta]; [AuraPercentMetric.cost] swaps good and
  /// bad.
  final AuraPercentMetric metric;

  final AuraPercentSize size;
  final AuraPercentShape shape;

  /// `abs(value) <= flatThreshold` reads as no change.
  final double flatThreshold;

  /// `abs(value) >= multiplierThreshold` is written in times.
  final double multiplierThreshold;

  /// Put `+` on positives. Null: only for [AuraPercentKind.delta].
  final bool? showSign;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final String text = percentText(
      value,
      signPositives: showSign ?? kind == AuraPercentKind.delta,
      flatThreshold: flatThreshold,
      multiplierThreshold: multiplierThreshold,
    );
    final (Color ink, Color fill) = _look(aura.colors);
    final TextStyle style = aura.typography.metadata.copyWith(
      // The role's line height is a ratio, so it follows the size (16/12).
      fontSize: switch (size) {
        AuraPercentSize.sm => _percentSm,
        AuraPercentSize.md => _percentMd,
        AuraPercentSize.lg => _percentLg,
      },
      color: ink,
    );
    final Widget label = AuraPart(
      id: 'label',
      child: Text.rich(aura.typography.tabularSpan(text, style), semanticsLabel: percentSpoken(text)),
    );
    if (shape == AuraPercentShape.inline) return label;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    return AuraPart.around(
      id: 'container',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn ? BoxDecoration(color: fill, borderRadius: corners) : const BoxDecoration(),
        child: child,
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s2, vertical: _pillPadY),
        child: label,
      ),
    );
  }

  /// The text colour and the pill's fill (value-primitives.md, AuraPercent > Colour).
  (Color, Color) _look(AuraColors colors) {
    if (percentIsFlat(value, flatThreshold)) return (colors.ink.secondary, colors.surfaces.surface2);
    return switch (kind) {
      AuraPercentKind.delta =>
        (metric == AuraPercentMetric.gain ? value < 0 : value > 0)
            ? (colors.negative.color, colors.negative.soft)
            : (colors.positive.color, colors.positive.soft),
      AuraPercentKind.composition => (colors.ink.primary, colors.surfaces.surface2),
      AuraPercentKind.warning => (colors.warning.color, colors.warning.soft),
      AuraPercentKind.progress => (colors.brand.primary, colors.brand.soft),
    };
  }
}

// ---------------------------------------------------------------------------------------------
// AuraDateRangeFormat

/// Dates of an exact calendar range, written for a locale (value-primitives.md,
/// AuraDateRangeFormat).
///
/// It formats only the endpoints it is given: it never derives, sorts or normalises them. Only
/// the calendar date of each endpoint counts. A start after the end is an [ArgumentError].
///
/// The locales carried today: English (United States, and the default for any locale not
/// listed), English (United Kingdom), Japanese and Chinese.
abstract final class AuraDateRangeFormat {
  /// A spaced en dash.
  static const String _separator = ' \u2013 ';

  /// The range in short form, with repeated parts written once: `Oct 1 – 5, 2026`,
  /// `Oct 30 – Nov 3, 2026`, `Dec 30, 2026 – Jan 3, 2027`, or one date for a single day. With
  /// [includeYearWithinSameYear] false, a range inside one year leaves the year out. With
  /// [isolateEndpoints], each side of the dash is wrapped in U+2068 and U+2069, so a side in
  /// another direction keeps its order.
  static String compactVisible(
    DateTime start,
    DateTime end, {
    required Locale locale,
    bool isolateEndpoints = false,
    bool includeYearWithinSameYear = true,
  }) {
    _checkOrder(start, end);
    final DatePatterns words = DatePatterns.of(locale);
    final _RangeShape shape = _RangeShape.of(words.abbreviated);
    String draw(List<DateToken> tokens, DateTime date) => formatTokens(tokens, date, words);
    String side(String s) => isolateEndpoints ? _isolate(s) : s;
    final bool year = includeYearWithinSameYear;

    if (_sameDay(start, end)) return side(draw(year || !shape.ordered ? shape.all : shape.monthDay, start));
    if (start.year != end.year || !shape.ordered) {
      return '${side(draw(shape.all, start))}$_separator${side(draw(shape.all, end))}';
    }
    // One year: the year is written once, on the side the locale puts it, or left out.
    final bool yearOnStart = year && shape.yearFirst, yearOnEnd = year && !shape.yearFirst;
    final String left, right;
    if (start.month != end.month) {
      left = draw(yearOnStart ? shape.all : shape.monthDay, start);
      right = draw(yearOnEnd ? shape.all : shape.monthDay, end);
    } else if (shape.dayFirst) {
      // `1 – 5 Oct 2026`: the start is its day alone.
      left = draw(<DateToken>[if (yearOnStart) ...shape.yearHead, ...shape.dayHead], start);
      right = draw(yearOnEnd ? shape.all : shape.monthDay, end);
    } else {
      // `Oct 1 – 5, 2026`, `2026年10月1日 – 5日`: the end is its day alone.
      left = draw(yearOnStart ? shape.all : shape.monthDay, start);
      right = draw(<DateToken>[...shape.dayTail, if (yearOnEnd) ...shape.yearTail], end);
    }
    return '${side(left)}$_separator${side(right)}';
  }

  /// The range in full words for assistive tech: `Thursday, October 1, 2026`, or
  /// `<start> <rangeSeparator> <end>`. [rangeSeparator] is the caller's localised word ("to")
  /// and must not be blank. Each endpoint is isolated unless [isolateEndpoints] is false.
  static String fullSpoken(
    DateTime start,
    DateTime end, {
    required String rangeSeparator,
    required Locale locale,
    bool isolateEndpoints = true,
  }) {
    if (rangeSeparator.trim().isEmpty) {
      throw ArgumentError.value(rangeSeparator, 'rangeSeparator', 'must not be blank');
    }
    _checkOrder(start, end);
    final DatePatterns words = DatePatterns.of(locale);
    final List<DateToken> full = tokenize(words.full);
    String endpoint(DateTime date) {
      final String s = formatTokens(full, date, words);
      return isolateEndpoints ? _isolate(s) : s;
    }

    if (_sameDay(start, end)) return endpoint(start);
    return '${endpoint(start)} $rangeSeparator ${endpoint(end)}';
  }

  static String _isolate(String s) => '\u2068$s\u2069';

  static bool _sameDay(DateTime a, DateTime b) => a.year == b.year && a.month == b.month && a.day == b.day;

  static void _checkOrder(DateTime start, DateTime end) {
    if (DateTime.utc(
      start.year,
      start.month,
      start.day,
    ).isAfter(DateTime.utc(end.year, end.month, end.day))) {
      throw ArgumentError('start must not be after end');
    }
  }
}

/// The pieces of an abbreviated-month pattern a range is cut from, read from where `y`, `M` and
/// `d` sit in it.
class _RangeShape {
  _RangeShape._({
    required this.all,
    required this.ordered,
    this.yearFirst = false,
    this.dayFirst = false,
    this.monthDay = const <DateToken>[],
    this.yearHead = const <DateToken>[],
    this.yearTail = const <DateToken>[],
    this.dayHead = const <DateToken>[],
    this.dayTail = const <DateToken>[],
  });

  factory _RangeShape.of(String pattern) {
    final List<DateToken> all = tokenize(pattern);
    int at(bool Function(String? letter) test) => all.indexWhere((DateToken t) => test(t.letter));
    final int y = at((String? l) => l == 'y');
    final int m = at((String? l) => l == 'M' || l == 'L');
    final int d = at((String? l) => l == 'd');
    final bool yearFirst = y >= 0 && y < m && y < d;
    final bool yearLast = y > m && y > d && m >= 0 && d >= 0;
    // A year between month and day: ranges are written as two whole dates.
    if (!yearFirst && !yearLast) return _RangeShape._(all: all, ordered: false);

    final List<DateToken> yearHead, yearTail, monthDay;
    if (yearFirst) {
      final int cut = y + 1 < all.length && !all[y + 1].isField ? y + 2 : y + 1;
      yearHead = all.sublist(0, cut);
      yearTail = const <DateToken>[];
      monthDay = all.sublist(cut);
    } else {
      final int cut = y > 0 && !all[y - 1].isField ? y - 1 : y;
      yearHead = const <DateToken>[];
      yearTail = all.sublist(cut);
      monthDay = all.sublist(0, cut);
    }
    final int dd = monthDay.indexWhere((DateToken t) => t.letter == 'd');
    final int mm = monthDay.indexWhere((DateToken t) => t.letter == 'M' || t.letter == 'L');
    final bool dayFirst = dd < mm;
    // The day alone at the start of a range keeps a mark that follows it (`d.`), not a space.
    final String after = dd + 1 < monthDay.length && !monthDay[dd + 1].isField
        ? monthDay[dd + 1].text.trim()
        : '';
    return _RangeShape._(
      all: all,
      ordered: true,
      yearFirst: yearFirst,
      dayFirst: dayFirst,
      monthDay: monthDay,
      yearHead: yearHead,
      yearTail: yearTail,
      dayHead: <DateToken>[...monthDay.sublist(0, dd + 1), if (after.isNotEmpty) DateToken.literal(after)],
      dayTail: monthDay.sublist(dd),
    );
  }

  /// The whole date.
  final List<DateToken> all;

  /// False when the year sits between month and day.
  final bool ordered;

  final bool yearFirst;

  /// Day before month, apart from the year.
  final bool dayFirst;

  /// The date without its year.
  final List<DateToken> monthDay;

  /// Year first: the year and what follows it (`y年`).
  final List<DateToken> yearHead;

  /// Year last: what precedes the year, and the year (`, y`).
  final List<DateToken> yearTail;

  /// Day first: the day alone (`d`).
  final List<DateToken> dayHead;

  /// Month first: the day to the end of the date without its year (`d`, `d日`).
  final List<DateToken> dayTail;
}
