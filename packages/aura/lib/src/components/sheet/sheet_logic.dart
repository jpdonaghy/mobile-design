// The arithmetic of a sheet's height (sheet.md, Detents; Layout & behaviour; AuraSheetStack):
// where it rests, where a released drag takes it, and how tall a second layer stands. Kept apart
// from the widgets so it can be checked on its own.
import 'dart:math' as math;

import '../../tokens/spacing.g.dart';

/// The three resting heights of a detented sheet, as shares of the height available to its modal
/// (sheet.md, Detents).
enum AuraSheetDetent {
  /// The lowest rest.
  peek(0.46),

  /// Where a sheet opens unless told otherwise.
  half(0.68),

  /// The highest rest, and the cap of a sheet that fits its content.
  full(0.93);

  const AuraSheetDetent(this.fraction);

  /// The share of the available height.
  final double fraction;
}

/// A release faster than this, in logical pixels a second, is a fling: it carries the sheet on to
/// the next rest in its direction, or away (the action sheet's own threshold, so the two agree).
const double sheetFlingVelocity = 700;

/// Two heights this close, as shares, are the same rest.
const double _same = 1e-6;

/// Where a sheet put at [fraction] of [available] stands (sheet.md, Detents: A rest never hides
/// what is pinned). Where its [pinned] parts, in logical pixels, take more than that gives, it is
/// as tall as they take plus one [row] of body, and no taller than full; otherwise where it was
/// put.
double sheetRaised(double fraction, {required double pinned, required double row, required double available}) {
  if (available <= 0 || pinned <= sheetHeight(available, fraction)) return fraction;
  return math.max(fraction, math.min(AuraSheetDetent.full.fraction, (pinned + row) / available));
}

/// The rests of a detented sheet as they come out, lowest first: each detent as [raise] leaves it
/// (see [sheetRaised]); rests that come out equal are one (sheet.md, Detents).
List<double> sheetRests(double Function(double fraction) raise) {
  final List<double> raised = <double>[for (final AuraSheetDetent d in AuraSheetDetent.values) raise(d.fraction)]
    ..sort();
  final List<double> rests = <double>[];
  for (final double rest in raised) {
    if (rests.isEmpty || rest > rests.last + _same) rests.add(rest);
  }
  return rests;
}

/// How far a sheet must be pulled below its lowest rest to go when let go slowly: `s9`, the
/// stack's pull-to-close travel (sheet.md, AuraSheetStack: Pull to close).
double sheetDismissDistance(AuraSpacing spacing) => spacing.s9;

/// Where a released sheet comes to rest, as a share of the available height, or null when it
/// leaves (sheet.md, Detents; Layout & behaviour: Dismissal).
///
/// [rests] are the heights it may rest at, lowest first: the three detents, or its one height.
/// [extent] is where it is, [pull] how far it has been drawn below the lowest rest in logical
/// pixels, [velocity] how fast the finger left, down positive. [canLeave] is false when nothing
/// lets a drag dismiss it.
///
/// - Drawn below the lowest rest, it leaves on a downward fling or once pulled [dismissDistance]
///   or more; otherwise it returns to the lowest rest.
/// - A fling goes on to the next rest in its direction (the last one at either end).
/// - A slow release settles on the nearest rest.
double? settleSheet({
  required List<double> rests,
  required double extent,
  required double pull,
  required double velocity,
  required bool canLeave,
  required double dismissDistance,
}) {
  assert(rests.isNotEmpty, 'a sheet needs somewhere to rest');
  if (pull > 0) {
    if (canLeave && (pull >= dismissDistance || velocity >= sheetFlingVelocity)) return null;
    return rests.first;
  }
  if (velocity >= sheetFlingVelocity) {
    return rests.lastWhere((double r) => r < extent - _same, orElse: () => rests.first);
  }
  if (velocity <= -sheetFlingVelocity) {
    return rests.firstWhere((double r) => r > extent + _same, orElse: () => rests.last);
  }
  double nearest = rests.first;
  for (final double r in rests) {
    if ((r - extent).abs() < (nearest - extent).abs()) nearest = r;
  }
  return nearest;
}

/// The fixed height of a second layer: its top edge `s5 + s1 / 2` (22) below the full detent's
/// top, so the receded first layer, inset by `s3`, shows 10 above it; never below peek or above
/// full (sheet.md, AuraSheetStack: Layer two size).
double sheetLayerTwoFraction(double available, AuraSpacing spacing) {
  if (available <= 0) return AuraSheetDetent.full.fraction;
  final double fraction = AuraSheetDetent.full.fraction - (spacing.s5 + spacing.s1 / 2) / available;
  return fraction.clamp(AuraSheetDetent.peek.fraction, AuraSheetDetent.full.fraction);
}

/// The height of [available] the sheet may take at [fraction], never less than none.
double sheetHeight(double available, double fraction) => math.max(0, available * fraction);
