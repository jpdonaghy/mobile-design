import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../paper/paper.dart';
import '../part/part.dart';
import '../progress_bar/progress_tone.dart';

/// Default outer diameter (progress-ring.md, Sizes).
const double _defaultSize = 160;

/// Default ring width (progress-ring.md, Sizes).
const double _defaultThickness = 12;

/// The ring starts at 12 o'clock (progress-ring.md, Sizes: start angle -90 degrees).
const double _startAngle = -math.pi / 2;

/// A round progress ring that fills clockwise, with a number or label in the middle
/// (progress-ring.md).
///
/// The track and the arc are cut from paper: a ring of card lifted by `printed`, and a
/// round-capped strip lifted by `strip`. Their shadows fall outside the box, so a host that clips
/// must leave room. The ring is not mirrored in right to left. A new value moves the arc there
/// over `motion.ringFill`; the first value is drawn at once.
class AuraProgressRing extends StatelessWidget {
  const AuraProgressRing({
    super.key,
    required this.value,
    this.size = _defaultSize,
    this.thickness = _defaultThickness,
    this.tone = AuraProgressTone.brand,
    required this.semanticLabel,
    this.semanticValue,
    this.child,
  });

  /// Percent 0 to 100, clamped.
  final double value;

  /// Outer diameter.
  final double size;

  /// Ring width.
  final double thickness;

  /// Sets the arc and the track colours together.
  final AuraProgressTone tone;

  /// Names what is measured.
  final String semanticLabel;

  /// Spoken in place of the percent.
  final String? semanticValue;

  /// Centred readout.
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double target = value.isNaN ? 0 : value.clamp(0.0, 100.0);
    final AuraProgressToneColors tones = tone.of(aura.colors);
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final double outer = size / 2;
    final double inner = math.max(0, outer - thickness);
    final double lineRadius = math.max(0, outer - thickness / 2);

    Widget layer(String id, CustomPainter Function() painter) => AuraPart(
      id: id,
      child: CustomPaint(size: Size.square(size), painter: painter()),
    );

    // No begin value: the first build is drawn at its value, later ones travel there.
    return Semantics(
      container: true,
      label: semanticLabel,
      // Truncated toward zero, unlike the bar.
      value: semanticValue ?? '${target.truncate()}%',
      child: SizedBox.square(
        dimension: size,
        child: TweenAnimationBuilder<double>(
          tween: Tween<double>(end: target),
          duration: still ? Duration.zero : aura.motion.ringFill,
          curve: aura.motion.easeOut,
          builder: (BuildContext context, double percent, Widget? _) => Stack(
            alignment: Alignment.center,
            clipBehavior: Clip.none,
            children: <Widget>[
              layer(
                'track',
                () => _TrackPainter(
                  color: tones.track,
                  inner: inner,
                  outer: outer,
                  k: aura.shadows.paper.lift.printed,
                  theme: aura,
                ),
              ),
              if (percent > 0)
                layer(
                  'progress-arc',
                  () => _ArcPainter(
                    color: tones.fill,
                    radius: lineRadius,
                    width: thickness,
                    sweep: 2 * math.pi * percent / 100,
                    full: percent >= 100,
                    k: aura.shadows.paper.lift.strip,
                    theme: aura,
                  ),
                ),
              if (child != null) AuraPart(id: 'center-slot', child: child!),
            ],
          ),
        ),
      ),
    );
  }
}

class _TrackPainter extends CustomPainter {
  const _TrackPainter({
    required this.color,
    required this.inner,
    required this.outer,
    required this.k,
    required this.theme,
  });

  final Color color;
  final double inner;
  final double outer;
  final double k;
  final AuraThemeData theme;

  @override
  void paint(Canvas canvas, Size size) {
    final Path ring = auraPaperArc(size.center(Offset.zero), inner, outer, _startAngle, 2 * math.pi, 0);
    AuraPaperPainter.of(canvas, theme).sheet(ring, color, k);
  }

  @override
  bool shouldRepaint(_TrackPainter old) =>
      old.color != color || old.inner != inner || old.outer != outer || old.k != k || !identical(old.theme, theme);
}

class _ArcPainter extends CustomPainter {
  const _ArcPainter({
    required this.color,
    required this.radius,
    required this.width,
    required this.sweep,
    required this.full,
    required this.k,
    required this.theme,
  });

  final Color color;
  final double radius;
  final double width;
  final double sweep;
  final bool full;
  final double k;
  final AuraThemeData theme;

  @override
  void paint(Canvas canvas, Size size) {
    final Offset center = size.center(Offset.zero);
    final Rect line = Rect.fromCircle(center: center, radius: radius);
    // A full turn is a circle: a zero-length seam would otherwise leave two stacked caps.
    final Path path = full
        ? (Path()..addOval(line))
        : (Path()..addArc(line, _startAngle, sweep));
    AuraPaperPainter.of(canvas, theme).strip(path, color, width, k);
  }

  @override
  bool shouldRepaint(_ArcPainter old) =>
      old.color != color ||
      old.radius != radius ||
      old.width != width ||
      old.sweep != sweep ||
      old.full != full ||
      old.k != k ||
      !identical(old.theme, theme);
}
