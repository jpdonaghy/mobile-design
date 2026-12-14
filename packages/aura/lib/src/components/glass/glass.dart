// AuraGlass: draws the glass material (specs/components/00-primitives/glass.md;
// specs/foundations/glass.md). Components with a glass form ask AuraGlass.of what they may draw
// and build it from these pieces; none draws the material itself. Switch, range picker and slide
// confirm drive a lens with springs of their own, through `AuraLensField`.
import 'package:flutter/widgets.dart';

import '../../theme/aura_theme.dart';
import '../../tokens/axes.g.dart';
import 'backdrop.dart';
import 'lens.dart';
import 'reduce_transparency.dart';

export 'backdrop.dart' show AuraBackdropPainter, AuraGlassBackdrop, AuraGlassCovered;
export 'reduce_transparency.dart' show AuraReduceTransparency;
export 'lens.dart' show AuraGlassCut;
export 'lens_field.dart' show AuraFieldLens, AuraLensField, AuraLensFieldPainter;
export 'lens_track.dart'
    show AuraLensLayer, AuraLensPainter, AuraLensTrack, AuraLensTrackGeometry, AuraLensTrackLook;
export 'motion.dart' show AuraLensMotion;
export 'pane.dart' show AuraGlassPane;
export 'picture.dart' show AuraGlassHost, AuraGlassPicture, AuraGlassPictured;
export 'press.dart' show AuraGlassPress;

/// What a component may draw of glass where it stands (glass.md, What stands in).
enum AuraGlassForm {
  /// Nothing of glass: the component as its spec's body describes. The material is `flat`, the
  /// shader cannot load, or glass is turned down where nothing is declared behind.
  none,

  /// Transparency is turned off: a pane is opaque, its tint laid over `surfaces.paper` (the pane
  /// draws it), and a selection is the flat one.
  opaque,

  /// More contrast is asked for: as [opaque], with a hairline round the pane.
  outlined,

  /// Nothing is declared behind: a surface is drawn as in `flat`, and a selection opens as a lens.
  lens,

  /// Panes over what is declared behind them, and lenses.
  full;

  /// Whether a surface that floats is an [AuraGlassPane]: glass, or its opaque stand-in.
  bool get pane => this == full || this == opaque || this == outlined;

  /// Whether a selection that moves is an [AuraLensTrack]'s lens.
  bool get lenses => this == lens || this == full;
}

/// Asks what glass a component may draw.
abstract final class AuraGlass {
  /// What a component at [context] may draw (glass.md, What stands in), from the theme's
  /// `material`, whether the shader loaded, the host's [AuraReduceTransparency], the platform's
  /// ask for more contrast, and whether a backdrop is declared behind.
  ///
  /// While the shader is still loading the answer assumes it will load, and the pieces draw a
  /// stand-in until it has; should it fail, [context] is built again and told [AuraGlassForm.none].
  static AuraGlassForm of(BuildContext context) {
    if (context.aura.material != AuraMaterial.glass) return AuraGlassForm.none;
    if (!_shaderAvailable(context)) return AuraGlassForm.none;
    final bool contrast = MediaQuery.maybeHighContrastOf(context) ?? false;
    final bool solid = contrast || AuraReduceTransparency.enabledOf(context);
    if (!AuraGlassBackdrop.isDeclared(context)) return solid ? AuraGlassForm.none : AuraGlassForm.lens;
    if (contrast) return AuraGlassForm.outlined;
    if (solid) return AuraGlassForm.opaque;
    return AuraGlassForm.full;
  }

  /// Loads the shader now, rather than when the first glass is built: true once it has, false
  /// where it cannot. A test that draws glass waits for this first, outside the fake clock
  /// (`tester.runAsync(AuraGlass.load)`).
  static Future<bool> load() async => await LiquidGlass.load() != null;

  /// Stands in for whether the shader loaded, in tests of what [of] answers; null is the truth.
  @visibleForTesting
  static bool? debugShaderLoads;

  static bool _shaderAvailable(BuildContext context) {
    final bool? forced = debugShaderLoads;
    if (forced != null) return forced;
    if (LiquidGlass.settled) return LiquidGlass.loaded != null;
    LiquidGlass.load().then((LiquidGlass? glass) {
      if (glass == null && context.mounted) (context as Element).markNeedsBuild();
    });
    return true;
  }
}
