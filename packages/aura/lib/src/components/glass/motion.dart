import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../../theme/aura_glass.dart';

/// The motion half of glass.
///
/// The spring and its tunings are those of Liquid Glass UI (MIT,
/// https://github.com/bilalgursen/liquid-glass): `stepSpring`, `SPRINGS`, `LIGHT`, `GLOW`. The
/// springs a lens travels on are the theme's glass tokens (glass.md, Tokens > Motion); the
/// lights and the pull below are the reference's own, inside the model.

/// A damped spring's state.
class Spring {
  Spring([this.x = 0]);

  double x;
  double v = 0;

  void rest(double at) {
    x = at;
    v = 0;
  }
}

/// Advances [s] towards [target] by [dt] seconds, exactly (no step error). True while it moves.
bool stepSpring(Spring s, double target, AuraGlassSpring tune, double dt) {
  final double omega = tune.omega;
  final double zeta = tune.zeta;
  final double d = s.x - target;
  if (zeta > 0.9995) {
    final double b = s.v + omega * d;
    final double e = math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    final double wd = omega * math.sqrt(1 - zeta * zeta);
    final double b = (s.v + zeta * omega * d) / wd;
    final double e = math.exp(-zeta * omega * dt);
    final double cos = math.cos(wd * dt);
    final double sin = math.sin(wd * dt);
    final double x = (d * cos + b * sin) * e;
    s.x = target + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }
  // Thresholds scale with the target so pixel springs do not idle on an invisible tail.
  final double scale = math.max(1, target.abs());
  final bool settled = (s.x - target).abs() < 5e-4 * scale && s.v.abs() < 0.005 * scale;
  if (settled) s.rest(target);
  return !settled;
}

/// How far glass pulled [offset] past a limit follows: a scroll view's rubber band.
double rubberBand(double offset, double limit, [double resistance = 0.55]) {
  if (limit <= 0) return 0;
  final double a = offset.abs();
  return offset.sign * (1 - 1 / (a * resistance / limit + 1)) * limit;
}

/// How a lens moves: the theme's glass springs ([AuraLensMotion.of]), or [calm], the same travel
/// without overshoot, stretch or rubber band, to hold beside it.
@immutable
class AuraLensMotion {
  const AuraLensMotion({
    required this.press,
    required this.slide,
    required this.drag,
    required this.stretchPerSpeed,
    required this.stretchMax,
    required this.endReach,
  });

  /// The theme's own (glass.md, Tokens > Motion).
  factory AuraLensMotion.of(AuraGlassTokens glass) => AuraLensMotion(
    press: glass.springPress,
    slide: glass.springSlide,
    drag: glass.springDrag,
    stretchPerSpeed: glass.stretchPerSpeed,
    stretchMax: glass.stretchMax,
    endReach: glass.endReach,
  );

  /// The glass opening and closing.
  final AuraGlassSpring press;

  /// The lens sliding to the newly selected option.
  final AuraGlassSpring slide;

  /// A dragged lens following the finger.
  final AuraGlassSpring drag;

  /// The lens lengthens along its travel by this x its speed (px/s), [stretchMax] at most, and
  /// thins across by the square root of that.
  final double stretchPerSpeed;
  final double stretchMax;

  /// How far (px) a finger past the track's end pulls the lens after it, through a rubber band.
  final double endReach;

  /// The same speeds with damping 1, and no stretch or rubber band.
  AuraLensMotion get calm => AuraLensMotion(
    press: (omega: press.omega, zeta: 1),
    slide: (omega: slide.omega, zeta: 1),
    drag: drag,
    stretchPerSpeed: 0,
    stretchMax: 0,
    endReach: 0,
  );

  @override
  bool operator ==(Object other) =>
      other is AuraLensMotion &&
      other.press == press &&
      other.slide == slide &&
      other.drag == drag &&
      other.stretchPerSpeed == stretchPerSpeed &&
      other.stretchMax == stretchMax &&
      other.endReach == endReach;

  @override
  int get hashCode => Object.hash(press, slide, drag, stretchPerSpeed, stretchMax, endReach);
}

/// The light every glass takes under a press (the reference's `LIGHT`).
abstract final class PressLight {
  static const double strength = 0.3;
  static const double strengthDark = 0.16;
  static const double size = 0.9;
  static const double sizeMin = 36;
  static const double sizeMax = 180;
  static const double rise = 0.24;
  static const double riseBounce = 0.2;
  static const double fade = 0.42;
}

/// The soft light of a lens that lands by itself (the reference's `GLOW`, its `select` values,
/// on `GLOW_BRIEF`'s clock).
abstract final class LandLight {
  static const double amount = 3.55;
  static const double select = 0.45;
  static const double reach = 1.6;
  static const double spread = 1.2;
  static const double hold = 0.05;
  static const double riseSpeed = 90;
  static const double fadeSpeed = 11;
  static const double spreadSpeed = 10;
}

/// Glass a held pointer pulls after itself (the reference's `PULL`, whose numbers are Glass HQ's
/// liquid-glass 0.0.2, MIT): it follows a little way through a rubber band, stretches along the
/// pull and thins across it, and swings back like gel when let go. It is for pressed panes.
abstract final class Pull {
  /// Glass whose longer side is at most this is small: it follows the pointer from the point it
  /// was pressed at. Larger glass moves only once the pointer is past its edge.
  static const double smallUntil = 72;

  /// The furthest the pull moves small glass: `smallReach + smallReachPerPx x its longer side`.
  static const double smallReach = 4;
  static const double smallReachPerPx = 0.15;

  /// The same for larger glass, [reachMax] at most.
  static const double reach = 3;
  static const double reachPerPx = 0.04;
  static const double reachMax = 10;
  static const double resistance = 0.55;

  /// Following takes `follow + followPerPx x the longer side` seconds, without bounce.
  static const double follow = 0.18;
  static const double followPerPx = 5e-4;

  /// Let go: back in about [release] seconds, past its place and back by [releaseBounce].
  static const double release = 0.5;
  static const double releaseBounce = 0.42;

  /// The stretch along an axis: `stretch x the pull / the glass's size that way`, plus
  /// [stretchPerSpeed] x the pull's speed; across, the glass thins by the square root of it.
  static const double stretch = 0.5;
  static const double stretchPerSpeed = 7e-5;
  static const double smallStretchMax = 0.2;
  static const double stretchMax = 0.12;

  static bool small(double size) => size <= smallUntil;

  /// How far glass of [size] can be pulled.
  static double limit(double size) =>
      small(size) ? smallReach + smallReachPerPx * size : math.min(reachMax, reach + reachPerPx * size);
}

/// The clock glass ticks on: [scale] x the time since the last tick, a thirtieth of a second at
/// most so a stalled frame does not throw the springs. 1 is real time.
double glassStep(Duration? last, Duration now, double scale) {
  final double dt = last == null ? 1 / 60 : math.min((now - last).inMicroseconds / 1e6, 1 / 30);
  return dt * scale;
}
