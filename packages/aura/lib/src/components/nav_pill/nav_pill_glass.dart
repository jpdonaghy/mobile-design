import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';

/// The light glass tints' base, `rgba(32,32,32,a)` (nav-pill.md, Glass recipes; Selection-indicator
/// recipe: Light). No token holds it.
const Color _lightGlassBase = Color(0xFF202020);

/// The light capsule's tint alpha, 12/255 (nav-pill.md, Glass recipes: Tint).
const double _lightCapsuleTint = 12 / 255;

/// The light selector's tint alpha, 22/255 (nav-pill.md, Selection-indicator recipe: Glass tint).
const double _lightIndicatorTint = 22 / 255;

/// The dark capsule's tint alpha over white. The spec gives no figure;
/// this mirrors the light recipe (12/255) toward white (nav-pill.md, Glass recipes: Tint, Dark).
const double _darkCapsuleTint = 12 / 255;

/// The dark selector's tint alpha over white, 38/255 (nav-pill.md, Selection-indicator recipe).
const double _darkIndicatorTint = 38 / 255;

/// The dark selector's extra fill, `ink.primary` at 10% (nav-pill.md, Selection-indicator recipe).
const double _darkIndicatorExtra = 0.10;

/// The capsule's backdrop blur (nav-pill.md, Glass recipes: Blur).
const double _capsuleBlur = 5;

/// The satellite's press glow, `hairlines.lineControl` at 10% (nav-pill.md, States: Satellite).
const double _glowAlpha = 0.10;

/// The lit rim stands in for the shader's Fresnel and edge light, with the gallery chrome's glass
/// values: an all-round rim, the top-start edge lit, the bottom-end edge lit less (light: 50%,
/// 100%, 70% of white; dark: 11%, 44%, 24%).
const double _hairline = 1;
const ({double rim, double lit, double far}) _lightRims = (rim: 0.5, lit: 1, far: 0.7);
const ({double rim, double lit, double far}) _darkRims = (rim: 0.11, lit: 0.44, far: 0.24);

/// The Increase Contrast outline (nav-pill.md, Reduce Transparency / Increase Contrast).
const double _outlineWidth = 1;

/// The three edges of lit glass, from back to front.
@immutable
class NavGlassRims {
  const NavGlassRims({required this.rim, required this.lit, required this.far});

  final Color rim;
  final Color lit;
  final Color far;

  @override
  bool operator ==(Object other) =>
      other is NavGlassRims && other.rim == rim && other.lit == lit && other.far == far;

  @override
  int get hashCode => Object.hash(rim, lit, far);
}

/// The glass recipe for one brightness and one accessibility state (nav-pill.md, Glass recipes;
/// Selection-indicator recipe; Reduce Transparency / Increase Contrast).
@immutable
class NavGlassLook {
  const NavGlassLook({
    required this.capsule,
    required this.indicator,
    required this.indicatorExtra,
    required this.blur,
    required this.rims,
    required this.outline,
    required this.glow,
    required this.resting,
    required this.lifted,
  });

  /// The capsule's and the satellite's fill: translucent tint, or opaque when flattened.
  final Color capsule;

  /// The selector's fill.
  final Color indicator;

  /// Drawn over [indicator]: dark glass only.
  final Color? indicatorExtra;

  /// Backdrop blur sigma; 0 samples nothing behind.
  final double blur;

  /// Null: optics off.
  final NavGlassRims? rims;

  /// Increase Contrast only.
  final Color? outline;

  /// The satellite's press glow: light glass only.
  final Color? glow;

  /// Shadows at rest and while pressed or dragged; empty when flattened.
  final List<BoxShadow> resting;
  final List<BoxShadow> lifted;

  static NavGlassLook resolve(
    AuraThemeData aura, {
    required bool reduceTransparency,
    required bool highContrast,
  }) {
    final colors = aura.colors;
    final bool light = aura.brightness == Brightness.light;
    // White, in both brightnesses: what glass catches and what the dark recipe tints toward.
    final Color white = colors.ink.onInverse;
    Color alpha(Color c, double a) => c.withValues(alpha: c.a * a);

    final Color capsuleTint = light ? alpha(_lightGlassBase, _lightCapsuleTint) : alpha(white, _darkCapsuleTint);
    final Color indicatorTint = light
        ? alpha(_lightGlassBase, _lightIndicatorTint)
        : alpha(white, _darkIndicatorTint);

    if (reduceTransparency || highContrast) {
      // Flattened: the tint composited over paper and made opaque, the selector's tint over that.
      final Color flat = Color.alphaBlend(capsuleTint, colors.surfaces.paper).withValues(alpha: 1);
      return NavGlassLook(
        capsule: flat,
        indicator: Color.alphaBlend(indicatorTint, flat).withValues(alpha: 1),
        indicatorExtra: null,
        blur: 0,
        rims: null,
        outline: highContrast ? colors.ink.tertiary : null,
        glow: null,
        resting: const <BoxShadow>[],
        lifted: const <BoxShadow>[],
      );
    }
    final rims = light ? _lightRims : _darkRims;
    return NavGlassLook(
      capsule: capsuleTint,
      indicator: indicatorTint,
      indicatorExtra: light ? null : alpha(colors.ink.primary, _darkIndicatorExtra),
      blur: _capsuleBlur,
      rims: NavGlassRims(rim: alpha(white, rims.rim), lit: alpha(white, rims.lit), far: alpha(white, rims.far)),
      outline: null,
      glow: light ? alpha(colors.hairlines.lineControl, _glowAlpha) : null,
      resting: aura.shadows.navResting,
      lifted: aura.shadows.navLifted,
    );
  }
}

/// One glass surface, fully rounded at its shortest side: a shadow cast outside it only, the
/// backdrop blurred inside it, its tint, an optional glow, the lit rim and the outline.
class NavGlass extends StatelessWidget {
  const NavGlass({
    super.key,
    required this.fill,
    this.extraFill,
    this.blur = 0,
    this.rims,
    this.outline,
    this.glow,
    this.glowStrength = 0,
    this.shadow = const <BoxShadow>[],
  });

  final Color fill;
  final Color? extraFill;
  final double blur;
  final NavGlassRims? rims;
  final Color? outline;

  /// A radial wash from the centre, at [glowStrength] (0 to 1).
  final Color? glow;
  final double glowStrength;
  final List<BoxShadow> shadow;

  @override
  Widget build(BuildContext context) {
    final bool rtl = Directionality.maybeOf(context) == TextDirection.rtl;
    Widget body = CustomPaint(
      painter: _BodyPainter(
        fill: fill,
        extraFill: extraFill,
        rims: rims,
        outline: outline,
        glow: glow,
        glowStrength: glowStrength,
        litFromRight: rtl,
      ),
      child: const SizedBox.expand(),
    );
    if (blur > 0) {
      body = ClipRRect(
        clipper: const _StadiumClipper(),
        child: BackdropFilter(
          filter: ui.ImageFilter.blur(sigmaX: blur, sigmaY: blur),
          child: body,
        ),
      );
    }
    return CustomPaint(
      painter: shadow.isEmpty ? null : _OutsideShadowPainter(shadow),
      child: body,
    );
  }
}

RRect _stadium(Size size) =>
    RRect.fromRectAndRadius(Offset.zero & size, Radius.circular(size.shortestSide / 2));

class _StadiumClipper extends CustomClipper<RRect> {
  const _StadiumClipper();

  @override
  RRect getClip(Size size) => _stadium(size);

  @override
  bool shouldReclip(_StadiumClipper oldClipper) => false;
}

/// Shadows clipped to outside the shape, so they never darken the glass from below.
class _OutsideShadowPainter extends CustomPainter {
  const _OutsideShadowPainter(this.shadows);

  final List<BoxShadow> shadows;

  @override
  void paint(Canvas canvas, Size size) {
    final RRect shape = _stadium(size);
    double reach = 0;
    for (final BoxShadow s in shadows) {
      reach = math.max(reach, s.offset.distance + s.blurRadius * 2 + s.spreadRadius);
    }
    canvas
      ..save()
      ..clipPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect((Offset.zero & size).inflate(reach))
          ..addRRect(shape),
      );
    for (final BoxShadow s in shadows) {
      canvas.drawRRect(shape.shift(s.offset).inflate(s.spreadRadius), s.toPaint());
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_OutsideShadowPainter old) => !_sameShadows(old.shadows, shadows);

  static bool _sameShadows(List<BoxShadow> a, List<BoxShadow> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }
}

class _BodyPainter extends CustomPainter {
  const _BodyPainter({
    required this.fill,
    required this.extraFill,
    required this.rims,
    required this.outline,
    required this.glow,
    required this.glowStrength,
    required this.litFromRight,
  });

  final Color fill;
  final Color? extraFill;
  final NavGlassRims? rims;
  final Color? outline;
  final Color? glow;
  final double glowStrength;

  /// The light comes from the top-start: the right in right-to-left.
  final bool litFromRight;

  @override
  void paint(Canvas canvas, Size size) {
    final RRect shape = _stadium(size);
    canvas.drawRRect(shape, Paint()..color = fill);
    final Color? extra = extraFill;
    if (extra != null) canvas.drawRRect(shape, Paint()..color = extra);

    final Color? glow = this.glow;
    if (glow != null && glowStrength > 0) {
      final Color centre = glow.withValues(alpha: glow.a * glowStrength);
      canvas.drawRRect(
        shape,
        Paint()
          ..shader = ui.Gradient.radial(
            shape.center,
            size.shortestSide / 2,
            <Color>[centre, centre.withValues(alpha: 0)],
          ),
      );
    }

    final NavGlassRims? rims = this.rims;
    if (rims != null) {
      final Path body = Path()..addRRect(shape);
      final double dx = litFromRight ? -_hairline : _hairline;
      Path crescent(Offset by) =>
          Path.combine(PathOperation.difference, body, Path()..addRRect(shape.shift(by)));
      canvas
        ..drawRRect(
          shape.deflate(_hairline / 2),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = _hairline
            ..color = rims.rim,
        )
        ..drawPath(crescent(Offset(-dx, -_hairline)), Paint()..color = rims.far)
        ..drawPath(crescent(Offset(dx, _hairline)), Paint()..color = rims.lit);
    }

    final Color? outline = this.outline;
    if (outline != null) {
      canvas.drawRRect(
        shape.deflate(_outlineWidth / 2),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = _outlineWidth
          ..color = outline,
      );
    }
  }

  @override
  bool shouldRepaint(_BodyPainter old) =>
      old.fill != fill ||
      old.extraFill != extraFill ||
      old.rims != rims ||
      old.outline != outline ||
      old.glow != glow ||
      old.glowStrength != glowStrength ||
      old.litFromRight != litFromRight;
}
