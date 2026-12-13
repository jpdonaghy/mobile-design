// The words of an AuraPercent: what it draws and what it says (value-primitives.md, AuraPercent >
// Formatting algorithm; Accessibility). Not exported: AuraPercent is the way in.

/// U+2212, the true minus. A hyphen is never a sign.
const String percentMinus = '\u2212';

/// U+00D7, the times sign of the times-notation.
const String percentTimes = '\u00D7';

/// Whether [value] reads as no change: `abs(value) <= flatThreshold`.
bool percentIsFlat(double value, double flatThreshold) => value.abs() <= flatThreshold;

/// The visible text, by the spec's algorithm: `0%` when flat (never signed); otherwise a true
/// minus, a plus or nothing, then one decimal under 10 and none from 10, as `%` or, from
/// [multiplierThreshold], as times (`245` is `+2.5×`).
String percentText(
  double value, {
  required bool signPositives,
  required double flatThreshold,
  required double multiplierThreshold,
}) {
  if (percentIsFlat(value, flatThreshold)) return '0%';
  final String sign = value < 0
      ? percentMinus
      : signPositives
      ? '+'
      : '';
  final double a = value.abs();
  if (a >= multiplierThreshold) {
    final double m = a / 100;
    return '$sign${m.toStringAsFixed(m < 10 ? 1 : 0)}$percentTimes';
  }
  return '$sign${a.toStringAsFixed(a < 10 ? 1 : 0)}%';
}

/// The one label assistive tech reads in place of [text]: signs and units as words
/// ("positive 12 percent", "negative 2.5 times", "0 percent").
String percentSpoken(String text) => text
    .replaceAll(percentMinus, 'negative ')
    .replaceAll('+', 'positive ')
    .replaceAll('%', ' percent')
    .replaceAll(percentTimes, ' times');
