// The arithmetic of AuraRangePicker (range-picker.md, Layout & behaviour), kept apart from the
// widgets so it can be tested alone. Every position here is logical: measured from the start
// edge, before a right-to-left rail is mirrored.
import 'dart:math' as math;

/// The stops the rail keeps when it is too short to give each step `minStep` of width
/// (range-picker.md, Step guard): every `stride`-th stop from the first, and always the last.
/// Returned as indices into the caller's stops, ascending.
List<int> rangeKeptStops(int count, double railWidth, double minStep) {
  final List<int> all = List<int>.generate(count, (int i) => i);
  if (count <= 2 || minStep <= 0) return all;
  final int maxSegments = math.max(1, (railWidth / minStep).floor());
  if (count - 1 <= maxSegments) return all;
  final int stride = ((count - 1) / maxSegments).ceil();
  final List<int> kept = <int>[for (int i = 0; i < count - 1; i += stride) i];
  if (kept.last != count - 1) kept.add(count - 1);
  return kept;
}

/// The index of the value in [values] nearest to [v] by absolute difference; the lower index on
/// a tie (range-picker.md, Snapping).
int rangeNearest(List<double> values, double v) {
  int best = 0;
  double gap = double.infinity;
  for (int i = 0; i < values.length; i++) {
    final double d = (values[i] - v).abs();
    if (d < gap) {
      gap = d;
      best = i;
    }
  }
  return best;
}

/// The x of stop [i] of [n]: stops are evenly spaced along the rail whatever their values.
double rangeStopX(int i, int n, double inset, double railWidth) =>
    n < 2 ? inset : inset + i / (n - 1) * railWidth;

/// The stop under a pointer at logical [x] (range-picker.md, Snapping).
int rangeIndexAt(double x, int n, double inset, double railWidth) {
  if (n < 2 || railWidth <= 0) return 0;
  return (((x - inset) / railWidth).clamp(0.0, 1.0) * (n - 1)).round();
}

/// Whether a press at stop [pressed] takes the low thumb: the nearer by index distance, the low
/// one on a tie (range-picker.md, Pointer down).
bool rangePicksLow(int pressed, int low, int high) => (pressed - low).abs() <= (pressed - high).abs();

/// The low thumb moved toward [target]: it stays at least one stop below [high].
int rangeMoveLow(int target, int high) => target.clamp(0, math.max(0, high - 1));

/// The high thumb moved toward [target]: it stays at least one stop above [low], within [n].
int rangeMoveHigh(int target, int low, int n) => target.clamp(math.min(low + 1, n - 1), n - 1);

/// The (low, high) stops to show for two snapped indices: in order and at least one stop apart,
/// since two values may snap to one stop.
(int, int) rangeOrdered(int a, int b, int n) {
  int low = math.min(a, b), high = math.max(a, b);
  if (low == high) {
    if (high < n - 1) {
      high++;
    } else {
      low = math.max(0, low - 1);
    }
  }
  return (low, high);
}

/// The left edges of the value tags within [width] (range-picker.md, Tags). Each is centred on
/// its thumb and kept inside the width; when the two would come closer than [gap], both move
/// apart by half the overlap each, and one stopped by an edge passes the rest to the other.
/// [lowCentre] and [lowWidth] are null with one thumb.
({double? low, double high}) rangeTagLefts({
  required double? lowCentre,
  required double? lowWidth,
  required double highCentre,
  required double highWidth,
  required double width,
  required double gap,
}) {
  double clampLeft(double centre, double w) => (centre - w / 2).clamp(0.0, math.max(0.0, width - w));
  double high = clampLeft(highCentre, highWidth);
  if (lowCentre == null || lowWidth == null) return (low: null, high: high);
  double low = clampLeft(lowCentre, lowWidth);
  final double overlap = low + lowWidth + gap - high;
  if (overlap > 0) {
    low -= overlap / 2;
    high += overlap / 2;
    if (low < 0) {
      high -= low;
      low = 0;
    }
    if (high + highWidth > width) {
      low -= high + highWidth - width;
      high = width - highWidth;
    }
    low = math.max(0, low);
  }
  return (low: low, high: high);
}

/// The default text of a value: an integer when it is whole, else the double as Dart writes it.
String rangeDefaultFormat(double v) => v.isFinite && v == v.truncateToDouble() ? v.toInt().toString() : '$v';
