// The arithmetic of a staggered reveal (motion-primitives.md, AuraStagger > Timing modes): how
// long a scope's one timeline runs and which slice of it each item rides. Kept apart from the
// widgets so the table can be checked on its own.
import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../../tokens/motion.g.dart';

/// When a stagger scope's timeline runs, and how its items share it (motion-primitives.md,
/// AuraStagger > Timing modes).
enum AuraStaggerTiming {
  /// After the enclosing route has arrived, or at once with none: each item takes `durSlow`,
  /// `step` apart. The default.
  afterArrival,

  /// Also after the route has arrived, but the whole cascade fits in `durMedium`: each item
  /// takes `durReveal`, at most `stagger` apart. Sheets use it.
  afterRouteArrival,

  /// Rides the route's own arrival, frame for frame, on the `afterRouteArrival` slices pushed
  /// back by one `stagger`. With no route arriving, everything shows at once.
  withRouteArrival,
}

/// A scope's timeline: its length, and where each item's slice of it begins and ends.
@immutable
class StaggerPlan {
  const StaggerPlan._({
    required this.itemCount,
    required this.total,
    required this.window,
    required this.startDelay,
    required this.offset,
  });

  /// The plan for [itemCount] items in [timing]. [step] is the gap between item starts in
  /// [AuraStaggerTiming.afterArrival] (null: `motion.stagger`); the other modes work theirs out.
  factory StaggerPlan.resolve({
    required AuraStaggerTiming timing,
    required int itemCount,
    required AuraMotion motion,
    Duration? step,
  }) {
    final int n = math.max(itemCount, 1);
    switch (timing) {
      case AuraStaggerTiming.afterArrival:
        final Duration gap = step ?? motion.stagger;
        return StaggerPlan._(
          itemCount: n,
          total: gap * (n - 1) + motion.durSlow,
          window: motion.durSlow,
          startDelay: Duration.zero,
          offset: gap,
        );
      case AuraStaggerTiming.afterRouteArrival:
      case AuraStaggerTiming.withRouteArrival:
        final Duration total = motion.durMedium;
        final Duration window = _min(motion.durReveal, total);
        final Duration startDelay = timing == AuraStaggerTiming.withRouteArrival
            ? _min(motion.stagger, total - window)
            : Duration.zero;
        // Whatever the window and the delay leave, shared between the gaps, never above `stagger`.
        final Duration offset = n == 1
            ? Duration.zero
            : _clamp((total - window - startDelay) ~/ (n - 1), Duration.zero, motion.stagger);
        return StaggerPlan._(
          itemCount: n,
          total: total,
          window: window,
          startDelay: startDelay,
          offset: offset,
        );
    }
  }

  /// The items the plan was made for, at least one.
  final int itemCount;

  /// The timeline's whole length.
  final Duration total;

  /// How long one item takes to fade and rise.
  final Duration window;

  /// When the first item starts.
  final Duration startDelay;

  /// The gap between one item's start and the next's.
  final Duration offset;

  /// When item [index] starts.
  Duration startOf(int index) => startDelay + offset * index;

  /// Item [index]'s slice as fractions of [total]: `start / T` to `min(1, start / T + window / T)`.
  (double, double) sliceOf(int index) {
    final double t = total.inMicroseconds.toDouble();
    if (t == 0) return (0, 1);
    final double start = math.min(1, startOf(index).inMicroseconds / t);
    return (start, math.min(1, start + window.inMicroseconds / t));
  }

  @override
  bool operator ==(Object other) =>
      other is StaggerPlan &&
      other.itemCount == itemCount &&
      other.total == total &&
      other.window == window &&
      other.startDelay == startDelay &&
      other.offset == offset;

  @override
  int get hashCode => Object.hash(itemCount, total, window, startDelay, offset);

  @override
  String toString() =>
      'StaggerPlan(n: $itemCount, T: $total, window: $window, delay: $startDelay, '
      'offset: $offset)';
}

Duration _min(Duration a, Duration b) => a < b ? a : b;

Duration _clamp(Duration value, Duration low, Duration high) => value < low
    ? low
    : value > high
    ? high
    : value;
