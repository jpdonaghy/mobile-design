import 'package:flutter/widgets.dart';

/// A spring: [omega] is its speed in radians a second, [zeta] its damping ratio (under 1 it
/// overshoots). Glass moves on springs (glass.md, Tokens > Motion).
typedef AuraGlassSpring = ({double omega, double zeta});

/// The glass material's tokens (glass.md, Tokens), chosen by brightness only.
///
/// Kept by hand: the token tool does not read glass.md's tables yet. Every value here is a row of
/// those tables, under the same name. The optics are in design units: a pane is 120 units tall,
/// a lens at rest 80, so every length scales with the glass. The glass primitive reads them, and so
/// do the controls that drive a lens of their own: switch, range picker and slide confirm.
@immutable
class AuraGlassTokens {
  const AuraGlassTokens({
    required this.paneFrost,
    required this.paneBlur,
    required this.paneFarBlur,
    required this.paneSaturation,
    required this.paneBevel,
    required this.paneBand,
    required this.paneRefract,
    required this.paneDispersion,
    required this.paneLight,
    required this.paneMirror,
    required this.paneShadow,
    required this.paneShadowSoftness,
    required this.paneShadowOffset,
    this.paneOpticsHeight = 64,
    required this.lensBevel,
    required this.lensRefract,
    required this.lensMagnify,
    required this.lensDispersion,
    required this.lensBlurCenter,
    required this.lensBlurEdge,
    required this.lensShadow,
    required this.lensShadowSoftness,
    required this.lensShadowOffset,
    required this.trackSwell,
    required this.behindShift,
    required this.behindReach,
    required this.behindSplit,
    required this.joinReach,
    required this.joinSoftness,
    required this.springPress,
    required this.springSlide,
    required this.springDrag,
    required this.stretchPerSpeed,
    required this.stretchMax,
    required this.endReach,
  });

  /// The tokens for [brightness].
  static AuraGlassTokens of(Brightness brightness) => brightness == Brightness.dark ? dark : light;

  static const AuraGlassTokens light = AuraGlassTokens(
    paneFrost: 0.5,
    paneBlur: 1.5,
    paneFarBlur: 7,
    paneSaturation: 1.25,
    paneBevel: 34,
    paneBand: 12,
    paneRefract: 16,
    paneDispersion: 0.1,
    paneLight: 0.7,
    paneMirror: 0.6,
    paneShadow: 0.1,
    paneShadowSoftness: 26,
    paneShadowOffset: 14,
    paneOpticsHeight: 64,
    lensBevel: 55.8,
    lensRefract: 33.3,
    lensMagnify: 0.12,
    lensDispersion: 0.12,
    lensBlurCenter: 0.35,
    lensBlurEdge: 2.2,
    lensShadow: 0.12,
    lensShadowSoftness: 30.6,
    lensShadowOffset: 19.8,
    trackSwell: 0.071,
    behindShift: 0.05,
    behindReach: 0.033,
    behindSplit: 0.1,
    joinReach: 8,
    joinSoftness: 14,
    springPress: (omega: 16, zeta: 0.6),
    springSlide: (omega: 14, zeta: 0.75),
    springDrag: (omega: 40, zeta: 0.999),
    stretchPerSpeed: 0.00016,
    stretchMax: 0.2,
    endReach: 10,
  );

  static const AuraGlassTokens dark = AuraGlassTokens(
    paneFrost: 0.6,
    paneBlur: 1.5,
    paneFarBlur: 7,
    paneSaturation: 1.25,
    paneBevel: 34,
    paneBand: 12,
    paneRefract: 16,
    paneDispersion: 0.1,
    paneLight: 0.7,
    paneMirror: 0.6,
    paneShadow: 0.1,
    paneShadowSoftness: 26,
    paneShadowOffset: 14,
    paneOpticsHeight: 64,
    lensBevel: 55.8,
    lensRefract: 33.3,
    lensMagnify: 0.12,
    lensDispersion: 0.12,
    lensBlurCenter: 0.35,
    lensBlurEdge: 2.2,
    lensShadow: 0.12,
    lensShadowSoftness: 30.6,
    lensShadowOffset: 19.8,
    trackSwell: 0.071,
    behindShift: 0.05,
    behindReach: 0.033,
    behindSplit: 0.1,
    joinReach: 8,
    joinSoftness: 14,
    springPress: (omega: 16, zeta: 0.6),
    springSlide: (omega: 14, zeta: 0.75),
    springDrag: (omega: 40, zeta: 0.999),
    stretchPerSpeed: 0.00016,
    stretchMax: 0.2,
    endReach: 10,
  );

  // ---- Pane --------------------------------------------------------------------------------

  /// Share of the tint over the picture. 0.6 in dark gives light ink 4.6:1 over strong colour.
  final double paneFrost;

  /// Deviation of the light blur every glass reads, logical pixels: over the whole of a pane.
  final double paneBlur;

  /// Deviation of the far picture the rim mirrors, logical pixels.
  final double paneFarBlur;

  /// Colour of what is behind, lifted so the tint does not grey it.
  final double paneSaturation;

  /// Width of the bending rim, units; never more than 1.2 x the corner radius.
  final double paneBevel;

  /// Width of the band that bends when it does not follow the bevel, units.
  final double paneBand;

  /// How far the rim moves the picture, units.
  final double paneRefract;

  /// Colour split at the rim.
  final double paneDispersion;

  /// Strength of the rim's light and the shadow: 0 flat, 1 full.
  final double paneLight;

  /// How much of its surroundings the rim mirrors.
  final double paneMirror;

  /// Shadow opacity.
  final double paneShadow;

  /// Shadow blur, units.
  final double paneShadowSoftness;

  /// Shadow drop, units.
  final double paneShadowOffset;

  /// A pane taller than this keeps the optics of a pane this tall, logical pixels: its bevel,
  /// band, bend and shadow are a bar's, not grown with its height. Estimated.
  final double paneOpticsHeight;

  // ---- Lens: fully open; between rest and open every value moves with the press -----------

  /// Width of the bending rim, units.
  final double lensBevel;

  /// How far the rim moves the picture, units.
  final double lensRefract;

  /// How much what is under the lens is enlarged.
  final double lensMagnify;

  /// Colour split at the rim.
  final double lensDispersion;

  /// Blur in the middle of the lens.
  final double lensBlurCenter;

  /// Blur at its rim.
  final double lensBlurEdge;

  /// Shadow opacity.
  final double lensShadow;

  /// Shadow blur, units.
  final double lensShadowSoftness;

  /// Shadow drop, units.
  final double lensShadowOffset;

  // ---- Press: what a rail and its lens do while the lens is open ---------------------------

  /// A rail grows by this share of its height, about its centre, while its lens is open.
  final double trackSwell;

  /// Through the lens the rail's edge is seen moved inward by this share of the lens's height.
  final double behindShift;

  /// That shift comes in over this share of the lens's height from the lens's wall.
  final double behindReach;

  /// Colour split on the rail's edge seen through the lens.
  final double behindSplit;

  // ---- Joining -----------------------------------------------------------------------------

  /// Two bodies begin to join once the gap between them is under this, logical pixels; they are
  /// one at half of it.
  final double joinReach;

  /// How soft the bridge between them is once they are one, logical pixels.
  final double joinSoftness;

  // ---- Motion ------------------------------------------------------------------------------

  /// The lens opening and closing.
  final AuraGlassSpring springPress;

  /// The lens gliding to a new selection.
  final AuraGlassSpring springSlide;

  /// A dragged lens following the finger.
  final AuraGlassSpring springDrag;

  /// A travelling lens lengthens along its travel by this x its speed in pixels a second, and
  /// thins across by the square root of that.
  final double stretchPerSpeed;

  /// The most it lengthens.
  final double stretchMax;

  /// How far a finger past the rail's end pulls the lens after it, through a rubber band,
  /// logical pixels.
  final double endReach;

  List<Object> get _values => <Object>[
    paneFrost,
    paneBlur,
    paneFarBlur,
    paneSaturation,
    paneBevel,
    paneBand,
    paneRefract,
    paneDispersion,
    paneLight,
    paneMirror,
    paneShadow,
    paneShadowSoftness,
    paneShadowOffset,
    paneOpticsHeight,
    lensBevel,
    lensRefract,
    lensMagnify,
    lensDispersion,
    lensBlurCenter,
    lensBlurEdge,
    lensShadow,
    lensShadowSoftness,
    lensShadowOffset,
    trackSwell,
    behindShift,
    behindReach,
    behindSplit,
    joinReach,
    joinSoftness,
    springPress,
    springSlide,
    springDrag,
    stretchPerSpeed,
    stretchMax,
    endReach,
  ];

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    if (other is! AuraGlassTokens) return false;
    final List<Object> a = _values, b = other._values;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  @override
  int get hashCode => Object.hashAll(_values);
}
