import 'package:flutter/animation.dart';

/// One value on the clock: from where it was to where it is going, starting at [start].
class _Track {
  _Track(this.from, this.to, this.start, this.duration, this.curve);

  _Track.at(double value) : this(value, value, Duration.zero, Duration.zero, Curves.linear);

  final double from, to;
  final Duration start, duration;
  final Curve curve;

  Duration get end => start + duration;

  double at(Duration now) {
    if (now <= start) return from;
    if (now >= end || duration == Duration.zero) return to;
    final double t = (now - start).inMicroseconds / duration.inMicroseconds;
    return from + (to - from) * curve.transform(t);
  }
}

/// The view's one clock: every animated value in the schematic is a track on it.
///
/// A new target starts from wherever the value is now, so a reversal mid-flight never jumps.
class LayerClock {
  /// The clock's time. It runs only while something moves.
  Duration now = Duration.zero;

  final Map<String, _Track> _tracks = <String, _Track>{};

  double operator [](String key) => _tracks[key]?.at(now) ?? 0;

  double value(String key, double otherwise) => _tracks[key]?.at(now) ?? otherwise;

  /// Where [key] is going.
  double target(String key, double otherwise) => _tracks[key]?.to ?? otherwise;

  /// Moves [key] from its value now to [to], after [delay], over [duration].
  /// A value with no track yet starts from [from].
  void animate(
    String key,
    double to, {
    Duration delay = Duration.zero,
    required Duration duration,
    required Curve curve,
    double from = 0,
  }) {
    final _Track? track = _tracks[key];
    if (track != null && track.to == to) return; // Already there, or on its way.
    _tracks[key] = _Track(track?.at(now) ?? from, to, now + delay, duration, curve);
  }

  /// Puts [key] at [value] now, cancelling any motion.
  void jump(String key, double value) => _tracks[key] = _Track.at(value);

  /// Whether any value is still on its way.
  bool get moving => _tracks.values.any((_Track t) => now < t.end);
}
