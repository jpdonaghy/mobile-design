import 'package:flutter/widgets.dart';

import '../tokens/axes.g.dart';
import '../tokens/colors.g.dart';
import '../tokens/elevation.g.dart';
import '../tokens/motion.g.dart';
import '../tokens/radii.g.dart';
import '../tokens/spacing.g.dart';
import '../tokens/typography.g.dart';
import 'aura_glass.dart';

/// One composition of the Aura tokens (theming.md).
///
/// Six axes compose every theme: brightness, palette, density, radius, card style and material. The type
/// family is a theme input, not an axis: unset, it is the bundled default face
/// ([bundledFontFamily]). Every value comes from the generated token data; this class only
/// selects and assembles it, following the composition rules:
///
/// - palette x brightness choose the colour set; `rating`, `reaction` and `avatar` follow
///   brightness only; the derived sets pinned to a brightness (`onInverse`, `paperCards`,
///   `ambient`) follow the palette only;
/// - density chooses the five density metrics; radius chooses `xs..xxl`; card picks border and
///   shadow over `surfaces.surface`;
/// - the glass tokens follow brightness only (glass.md, Tokens);
/// - the type roles and slots, the static ladder, shadows, motion, affordance and overlay tokens are
///   fixed.
///
/// Equal inputs give equal themes, so recomposing on every rebuild is safe.
@immutable
class AuraThemeData {
  const AuraThemeData._({
    required this.brightness,
    required this.palette,
    required this.density,
    required this.radius,
    required this.cardStyle,
    required this.material,
    required this.fontFamily,
    required this.fontFamilyFallback,
    required this.colors,
    required this.spacing,
    required this.radii,
    required this.shadows,
    required this.card,
    required this.typography,
    required this.motion,
    required this.affordance,
    required this.overlay,
    required this.glass,
  });

  /// Composes the tokens for one set of axis values. The defaults are the default composition
  /// every component spec assumes. [fontFamily] names a family the host registered; unset, the
  /// styles draw in the face bundled with this package.
  factory AuraThemeData.compose({
    Brightness brightness = auraDefaultBrightness,
    AuraPalette palette = auraDefaultPalette,
    AuraDensity density = auraDefaultDensity,
    AuraRadiusScale radius = auraDefaultRadius,
    AuraCardStyle card = auraDefaultCardStyle,
    AuraMaterial material = auraDefaultMaterial,
    String? fontFamily,
    List<String>? fontFamilyFallback,
  }) {
    final colors = AuraColors(
      AuraPaletteColors.of(palette, brightness),
      AuraBrightnessColors.of(brightness),
      AuraPinnedColors.of(palette),
    );
    const shadows = AuraShadows();
    final family = fontFamily ?? bundledFontFamily;
    final fallback = fontFamilyFallback == null ? null : List<String>.unmodifiable(fontFamilyFallback);
    return AuraThemeData._(
      brightness: brightness,
      palette: palette,
      density: density,
      radius: radius,
      cardStyle: card,
      material: material,
      fontFamily: family,
      fontFamilyFallback: fallback,
      colors: colors,
      spacing: AuraSpacing.of(density),
      radii: AuraRadii.of(radius),
      shadows: shadows,
      card: AuraCardTokens.resolve(card, colors, shadows),
      typography: AuraTypography(fontFamily: family, fontFamilyFallback: fallback),
      motion: const AuraMotion(),
      affordance: const AuraAffordance(),
      overlay: const AuraOverlayTokens(),
      glass: AuraGlassTokens.of(brightness),
    );
  }

  /// The default face, as Flutter names a font family that package:aura declares: the generated
  /// family name behind the `packages/aura/` prefix that `TextStyle(package: 'aura')` would add.
  /// The prefix is written into the name rather than passed as `package`, because a style with a
  /// package also prefixes every fallback family and every family a later `copyWith` sets, which
  /// would break a host's fallback list.
  static String get bundledFontFamily => 'packages/aura/${const AuraTypeFamily().name}';

  /// The palette for a stored id. Unknown or missing ids resolve to the default palette.
  static AuraPalette paletteFromId(String? id) {
    for (final palette in AuraPalette.values) {
      if (palette.name == id) return palette;
    }
    return auraDefaultPalette;
  }

  final Brightness brightness;
  final AuraPalette palette;
  final AuraDensity density;
  final AuraRadiusScale radius;

  /// The card axis. The resolved card tokens are [card].
  final AuraCardStyle cardStyle;

  /// The material axis: whether the components that have a glass form draw it (glass.md). It
  /// changes no token value.
  final AuraMaterial material;

  /// The family every style draws in: the host's, or [bundledFontFamily].
  final String fontFamily;
  final List<String>? fontFamilyFallback;

  final AuraColors colors;
  final AuraSpacing spacing;
  final AuraRadii radii;
  final AuraShadows shadows;
  final AuraCardTokens card;
  final AuraTypography typography;
  final AuraMotion motion;
  final AuraAffordance affordance;
  final AuraOverlayTokens overlay;

  /// The glass material's tokens (glass.md, Tokens), by brightness. Only the glass primitive
  /// reads them.
  final AuraGlassTokens glass;

  /// The share of the page dim drawn under a pane of glass (overlays.md, Glass: the page dim under
  /// glass is halved).
  static const double pageDimGlassShare = 0.5;

  /// The page dim: the one colour behind whatever covers the page, a sheet, a dialog or an action
  /// sheet (overlays.md, Scrim and barrier tokens). `surfaces.scrim` at `pageDimOpacityLight` in the
  /// light theme and `pageDimOpacityDark` in the dark one; [pageDimGlassShare] of that where the
  /// covering surface is a pane of glass.
  Color pageDim({bool glass = false}) {
    final double dim = brightness == Brightness.dark ? overlay.pageDimOpacityDark : overlay.pageDimOpacityLight;
    return colors.surfaces.scrim.withValues(alpha: glass ? dim * pageDimGlassShare : dim);
  }

  /// A theme change between two compositions: colours, the card and the axis ids switch at the
  /// halfway point (no muddy mid-blends); the numeric tokens (density metrics, radii) interpolate
  /// linearly.
  static AuraThemeData lerp(AuraThemeData a, AuraThemeData b, double t) {
    if (identical(a, b)) return a;
    final snap = t < 0.5 ? a : b;
    return AuraThemeData._(
      brightness: snap.brightness,
      palette: snap.palette,
      density: snap.density,
      radius: snap.radius,
      cardStyle: snap.cardStyle,
      material: snap.material,
      fontFamily: snap.fontFamily,
      fontFamilyFallback: snap.fontFamilyFallback,
      colors: snap.colors,
      spacing: AuraSpacing.lerp(a.spacing, b.spacing, t),
      radii: AuraRadii.lerp(a.radii, b.radii, t),
      shadows: snap.shadows,
      card: snap.card,
      typography: snap.typography,
      motion: snap.motion,
      affordance: snap.affordance,
      overlay: snap.overlay,
      glass: snap.glass,
    );
  }

  // Equality is over the inputs. Spacing and radii are included because a theme mid-lerp carries
  // interpolated values its axis ids alone do not describe; for a composed theme they follow the
  // axes. The glass tokens follow brightness, so they are not compared apart.
  @override
  bool operator ==(Object other) =>
      other is AuraThemeData &&
      other.brightness == brightness &&
      other.palette == palette &&
      other.density == density &&
      other.radius == radius &&
      other.cardStyle == cardStyle &&
      other.material == material &&
      other.fontFamily == fontFamily &&
      _sameList(other.fontFamilyFallback, fontFamilyFallback) &&
      other.spacing == spacing &&
      other.radii == radii;

  @override
  int get hashCode => Object.hash(
    brightness,
    palette,
    density,
    radius,
    cardStyle,
    material,
    fontFamily,
    fontFamilyFallback == null ? null : Object.hashAll(fontFamilyFallback!),
    spacing,
    radii,
  );
}

bool _sameList(List<String>? a, List<String>? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null || a.length != b.length) return false;
  for (var i = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}
